/**
 * Gesture Panel — panel "Điều khiển bằng cử chỉ tay" trong sidebar phải của
 * Không gian 3D (Phase 5). Chỉ hiển thị: khung preview webcam (video ẩn + canvas
 * vẽ lại đã lật gương), skeleton bàn tay, vùng hiệu chỉnh, trạng thái nhận diện,
 * tên cử chỉ + hành động đang thực hiện, nút Bật/Tắt camera + Tay giả lập (demo),
 * hướng dẫn thao tác. Logic nhận diện nằm ở GestureRecognition, ánh xạ hành động
 * nằm ở GestureActionController — panel không ra lệnh.
 */
import type { AppSettings } from '../core/settings';
import type {
  GestureEngineStatus,
  GestureFrameResult,
  HandInput,
} from './gestureRecognition';
import { HAND_CONNECTIONS } from './gestureRecognition';
import { handCenter, type SwipeHint } from './gestureActions';
import type { GestureDwellState } from './gestureDwell';
import { SWIPE_GAIN } from './swipeRotate';
import { HAND_SIGNAL_NONE, type HandSignal } from './handSignal';

export interface GesturePanelCallbacks {
  onToggleCamera: () => void;
  onToggleDemo: () => void;
  /** Mở modal "Hướng dẫn cử chỉ tay" (Phase 10). */
  onOpenGuide: () => void;
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[GesturePanel] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

const STATUS_KIND_CLASS: Record<GestureEngineStatus, string> = {
  idle: '',
  'loading-model': '',
  'camera-starting': '',
  running: 'ok',
  demo: 'ok',
  'no-camera': 'bad',
  denied: 'bad',
  error: 'bad',
};

export class GesturePanel {
  private previewEmpty = el<HTMLSpanElement>('gesture-preview-empty');
  private video = el<HTMLVideoElement>('gesture-video');
  private canvas = el<HTMLCanvasElement>('gesture-canvas');
  private ctx: CanvasRenderingContext2D;
  private status = el<HTMLParagraphElement>('gesture-status');
  private gestureName = el<HTMLSpanElement>('gesture-name');
  private gestureHands = el<HTMLSpanElement>('gesture-hands');
  private gestureAction = el<HTMLParagraphElement>('gesture-action');
  private toggleButton = el<HTMLButtonElement>('btn-gesture-toggle');
  private demoButton = el<HTMLButtonElement>('btn-gesture-demo');
  private settingsNote = el<HTMLParagraphElement>('gesture-settings-note');
  /** Phase 14 — trạng thái vùng giữ-tay-2-giây (để vẽ khung + vòng tiến độ). */
  private dwellState: GestureDwellState = 'locked';
  private dwellProgress = 0;
  private dwellRemainingSec = 0;
  private dwellLine = el<HTMLParagraphElement>('gesture-dwell');
  /** Phase 15 — chỉ báo tín hiệu tay trực tiếp (panel). */
  private signalBox = el<HTMLDivElement>('gesture-signal');
  private signalBars = el<HTMLSpanElement>('gesture-signal-bars');
  private signalLabel = el<HTMLSpanElement>('gesture-signal-label');
  private signalPct = el<HTMLSpanElement>('gesture-signal-pct');
  private signalHint = el<HTMLParagraphElement>('gesture-signal-hint');

  constructor(callbacks: GesturePanelCallbacks) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('[GesturePanel] Không lấy được 2D context của #gesture-canvas.');
    this.ctx = ctx;
    this.toggleButton.addEventListener('click', () => callbacks.onToggleCamera());
    this.demoButton.addEventListener('click', () => callbacks.onToggleDemo());
    el<HTMLButtonElement>('btn-gesture-guide-open').addEventListener('click', () => callbacks.onOpenGuide());
    this.clearCanvas();
  }

  /** Phóng to/thu nhỏ khung preview (Phase 10): xem skeleton tay rõ hơn khi demo. */
  setPreviewLarge(large: boolean): void {
    const panel = this.canvas.closest('.panel');
    if (panel) panel.classList.toggle('gesture-preview-large', large);
    this.canvas.width = large ? 640 : 320;
    this.canvas.height = large ? 480 : 240;
    this.clearCanvas();
  }

  getVideoElement(): HTMLVideoElement {
    return this.video;
  }

  /** Cập nhật trạng thái engine (đang tải model / đang chạy / lỗi quyền /…). */
  setEngineStatus(status: GestureEngineStatus, message: string): void {
    this.status.textContent = message;
    this.status.className = `status-line ${STATUS_KIND_CLASS[status]}`.trim();
    const running = status === 'running' || status === 'demo';
    this.previewEmpty.hidden = running;
    this.toggleButton.textContent = status === 'running' ? 'Tắt camera' : 'Bật camera';
    this.toggleButton.setAttribute('aria-pressed', String(status === 'running'));
    if (status !== 'running') {
      this.demoButton.setAttribute('aria-pressed', String(status === 'demo'));
      this.demoButton.textContent = status === 'demo' ? 'Dừng tay giả lập' : 'Tay giả lập (demo)';
    }
    if (!running) {
      this.gestureName.textContent = '—';
      this.gestureHands.textContent = '0 tay';
      this.gestureAction.textContent = '—';
      this.clearCanvas();
      this.setHandSignal(HAND_SIGNAL_NONE);
    }
  }

  /** Chỉ đổi dòng trạng thái (dùng cho thông báo hành động, không đổi nút bấm). */
  setStatusText(text: string): void {
    this.status.textContent = text;
  }

  /** Phản hồi trực quan mỗi frame: tên cử chỉ + hành động + số tay. */
  setGesture(gestureLabel: string, actionLabel: string, handCount: number): void {
    this.gestureName.textContent = gestureLabel;
    this.gestureHands.textContent = handCount === 0 ? '0 tay' : `${handCount} tay`;
    this.gestureAction.textContent = actionLabel;
  }

  /**
   * Phase 15 — cập nhật chỉ báo tín hiệu tay trực tiếp: số vạch + nhãn +
   * % điểm tin cậy + gợi ý khắc phục. Phản ánh đúng điểm MediaPipe từng
   * frame (engine điền vào result.signal); camera tắt thì về "Không thấy tay".
   */
  setHandSignal(signal: HandSignal): void {
    this.signalBox.dataset.signal = signal.state;
    this.signalLabel.textContent = signal.label;
    this.signalPct.textContent = signal.state === 'none' ? '—' : `${Math.round(signal.confidence * 100)}%`;
    this.signalHint.textContent = signal.hint;
    const bars = this.signalBars.querySelectorAll('i');
    bars.forEach((bar, i) => bar.classList.toggle('on', i < signal.bars));
  }

  /**
   * Phase 14 (Item 2) — cập nhật trạng thái vùng giữ-tay-2-giây: dòng trạng
   * thái riêng + trạng thái để vẽ khung/vòng tiến độ ở drawFrame. Khi camera
   * tắt thì AppShell không gọi hàm này — dòng giữ nguyên lần cuối.
   */
  setDwell(state: GestureDwellState, progress: number, remainingSec: number): void {
    this.dwellState = state;
    this.dwellProgress = progress;
    this.dwellRemainingSec = remainingSec;
    if (state === 'unlocked') {
      this.dwellLine.textContent = 'Đã kích hoạt — cử chỉ sẵn sàng.';
      this.dwellLine.className = 'gesture-dwell gesture-dwell-unlocked';
    } else if (state === 'arming') {
      this.dwellLine.textContent = `Đang giữ tay trong khung… còn ${remainingSec.toFixed(1)} giây nữa là kích hoạt.`;
      this.dwellLine.className = 'gesture-dwell gesture-dwell-arming';
    } else {
      this.dwellLine.textContent = 'Cử chỉ đang khóa — đặt tay vào khung 2 giây để kích hoạt.';
      this.dwellLine.className = 'gesture-dwell gesture-dwell-locked';
    }
  }

  /** Dòng ghi chú thông số hiện tại (đồng bộ từ Cài đặt). */
  setSettingsNote(settings: AppSettings): void {
    this.settingsNote.textContent =
      `Ngưỡng tin cậy: ${settings.gestureConfidence.toFixed(2)} · ` +
      `Làm mượt: ${settings.gestureSmoothing.toFixed(2)} · ` +
      `Ổn định: ${settings.gestureStableFrames} frame · ` +
      `Vùng hiệu chỉnh: ${Math.round(settings.gestureCalibrationInset * 100)}% (chỉnh trong Cài đặt).`;
  }

  /**
   * Vẽ một frame lên canvas preview: video đã lật gương + skeleton tay +
   * vùng hiệu chỉnh (khung nét đứt) + vòng tròn con trỏ. Demo thì gắn nhãn
   * "TAY GIẢ LẬP (DEMO)" để không nhầm với camera thật.
   *
   * Phase 14 — khung vùng giữ-tay-2-giây đổi màu theo trạng thái: hổ phách
   * (đang khóa, kèm nhãn "ĐẶT TAY VÀO KHUNG 2 GIÂY ĐỂ KÍCH HOẠT"), xanh dương
   * + vòng tiến độ quanh tâm tay (đang giữ, kèm đếm ngược), xanh lá (đã kích
   * hoạt). Vuốt (swipe) thì vẽ mũi tên cong + tốc độ ở cuối khung preview.
   */
  drawFrame(
    hands: readonly HandInput[],
    result: GestureFrameResult,
    isDemo: boolean,
    zoneInset: number,
    swipe?: SwipeHint | null,
  ): void {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);

    const video = this.video;
    if (!isDemo && video.readyState >= 2 && video.videoWidth > 0) {
      ctx.save();
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      ctx.globalAlpha = 0.72;
      ctx.drawImage(video, 0, 0, W, H);
      ctx.restore();
    } else {
      ctx.fillStyle = '#09101d';
      ctx.fillRect(0, 0, W, H);
    }

    // Vùng kích hoạt (khung nét đứt = vùng hiệu chỉnh): tay chỉ có hiệu lực
    // khi tâm tay nằm trong khung này — và phải giữ 2 giây liên tục (Phase 14).
    const zoneColor =
      this.dwellState === 'unlocked'
        ? 'rgba(52, 211, 153, 0.95)'
        : this.dwellState === 'arming'
          ? 'rgba(95, 227, 255, 0.95)'
          : 'rgba(251, 191, 36, 0.9)';
    ctx.strokeStyle = zoneColor;
    ctx.lineWidth = this.dwellState === 'unlocked' ? 2.5 : 1.5;
    ctx.setLineDash(this.dwellState === 'unlocked' ? [] : [6, 4]);
    ctx.strokeRect(W * zoneInset, H * zoneInset, W * (1 - 2 * zoneInset), H * (1 - 2 * zoneInset));
    ctx.setLineDash([]);
    ctx.fillStyle = zoneColor;
    ctx.font = '600 11px ui-monospace, monospace';
    const zoneLabel =
      this.dwellState === 'unlocked'
        ? 'ĐÃ KÍCH HOẠT — CỬ CHỈ SẴN SÀNG'
        : this.dwellState === 'arming'
          ? `ĐANG GIỮ TAY… CÒN ${this.dwellRemainingSec.toFixed(1)} GIÂY`
          : 'ĐẶT TAY VÀO KHUNG 2 GIÂY ĐỂ KÍCH HOẠT';
    ctx.fillText(zoneLabel, W * zoneInset + 6, H * zoneInset + 14);

    // Vòng tiến độ giữ-tay: vòng tròn quanh tâm tay, đầy dần 0 → 2 giây.
    if (this.dwellState === 'arming' && hands.length > 0 && hands[0].landmarks.length >= 21) {
      const c = handCenter(hands[0]);
      const cx = c.x * W;
      const cy = c.y * H;
      const r = 26;
      ctx.strokeStyle = 'rgba(95, 227, 255, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#5fe3ff';
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.dwellProgress);
      ctx.stroke();
      ctx.fillStyle = '#5fe3ff';
      ctx.font = '600 12px ui-monospace, monospace';
      ctx.fillText(`${this.dwellRemainingSec.toFixed(1)}s`, cx - 10, cy + 4);
    }

    for (const hand of hands) {
      const lm = hand.landmarks;
      if (lm.length < 21) continue;
      const isPinch = result.gesture === 'pinch';
      ctx.strokeStyle = isPinch ? '#fb923c' : '#38bdf8';
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.beginPath();
        ctx.moveTo(lm[a].x * W, lm[a].y * H);
        ctx.lineTo(lm[b].x * W, lm[b].y * H);
        ctx.stroke();
      }
      for (let i = 0; i < 21; i++) {
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.fillStyle = isTip ? '#f97316' : '#f8fafc';
        ctx.beginPath();
        ctx.arc(lm[i].x * W, lm[i].y * H, isTip ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (result.pointer) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(result.pointer[0] * W, result.pointer[1] * H, 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Phase 14 (Item 3d) — gợi ý vuốt: mũi tên cong theo hướng vuốt + tốc độ
    // xoay (độ/giây), vẽ ở cuối khung preview để người demo thấy ngay.
    if (swipe) {
      const degPerSec = swipe.speed * SWIPE_GAIN * (180 / Math.PI);
      const cy = H - 26;
      const cx = W / 2;
      const dir = swipe.direction === 'right' ? 1 : -1;
      ctx.strokeStyle = '#34d399';
      ctx.fillStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, dir > 0 ? Math.PI * 0.75 : Math.PI * 0.25, dir > 0 ? Math.PI * 1.25 : Math.PI * 1.75);
      ctx.stroke();
      const tipX = cx + dir * 18 * Math.cos(Math.PI * 0.25);
      const tipY = cy - 18 * Math.sin(Math.PI * 0.25);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - dir * 8, tipY - 2);
      ctx.lineTo(tipX - dir * 2, tipY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(`VUỐT ${dir > 0 ? '→' : '←'} ~${degPerSec.toFixed(0)}°/s`, cx + dir * 30 - (dir > 0 ? 0 : 78), cy + 4);
    }

    if (isDemo) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText('TAY GIẢ LẬP (DEMO)', 10, H - 10);
    }
  }

  private clearCanvas(): void {
    const W = this.canvas.width;
    const H = this.canvas.height;
    this.ctx.fillStyle = '#09101d';
    this.ctx.fillRect(0, 0, W, H);
  }
}
