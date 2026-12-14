/**
 * Settings Panel — trang Cài đặt (thật, Phase 2; Phase 7 thêm backend URL +
 * trạng thái kho lưu trữ + xóa toàn bộ dữ liệu local).
 * Các cài đặt lưu localStorage qua SettingsManager và áp dụng ngay: mô hình mặc định,
 * tự xoay (+ tốc độ), hiện lưới, màu nhấn (đổi biến CSS --cy toàn app). Không secret.
 */
import { SettingsManager, type AppSettings } from '../core/settings';
import { AI_NOT_CONFIGURED_TEXT } from './aiProviders';

export interface SettingsPanelCallbacks {
  /** Gọi sau mỗi lần cài đặt đổi (để AppShell áp dụng vào Viewer/CSS). */
  onChange: (settings: AppSettings) => void;
  /** Kiểm tra kết nối tới backend đang cấu hình (theo backendUrl vừa nhập). */
  onTestBackend: () => Promise<{ ok: boolean; reason: string }>;
  /** Xóa toàn bộ dữ liệu local (AppShell đã hỏi xác nhận trước khi gọi). */
  onWipeData: () => void;
  /** Dòng trạng thái kho lưu trữ (IndexedDB/localStorage/RAM) để hiển thị. */
  getStorageStatus: () => string;
  /** Mở modal "Hướng dẫn cử chỉ tay" (Phase 10). */
  onOpenGestureGuide?: () => void;
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[SettingsPanel] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

export const ACCENT_CHOICES: Array<{ value: string; label: string }> = [
  { value: '#5fe3ff', label: 'Cyan hologram (#5fe3ff)' },
  { value: '#ffb347', label: 'Cam nhấn (#ffb347)' },
  { value: '#34d399', label: 'Xanh lá (#34d399)' },
  { value: '#a78bfa', label: 'Tím (#a78bfa)' },
];

export class SettingsPanel {
  private manager: SettingsManager;
  private defaultModel = el<HTMLSelectElement>('set-default-model');
  private autoRotate = el<HTMLInputElement>('set-autorotate');
  private autoRotateSpeed = el<HTMLInputElement>('set-autorotate-speed');
  private autoRotateSpeedLabel = el<HTMLSpanElement>('set-autorotate-speed-label');
  private showGrid = el<HTMLInputElement>('set-show-grid');
  private accent = el<HTMLSelectElement>('set-accent');
  private speakResponses = el<HTMLInputElement>('set-speak-responses');
  private aiStatus = el<HTMLParagraphElement>('settings-ai-status');
  private gestureEnabled = el<HTMLInputElement>('set-gesture-enabled');
  private gestureReverseTurn = el<HTMLInputElement>('set-gesture-reverse-turn');
  private gestureConfidence = el<HTMLInputElement>('set-gesture-confidence');
  private gestureConfidenceLabel = el<HTMLSpanElement>('set-gesture-confidence-label');
  private gestureSmoothing = el<HTMLInputElement>('set-gesture-smoothing');
  private gestureSmoothingLabel = el<HTMLSpanElement>('set-gesture-smoothing-label');
  private gestureStableFrames = el<HTMLInputElement>('set-gesture-stable-frames');
  private gestureStableFramesLabel = el<HTMLSpanElement>('set-gesture-stable-frames-label');
  private gestureCalibration = el<HTMLInputElement>('set-gesture-calibration');
  private gestureCalibrationLabel = el<HTMLSpanElement>('set-gesture-calibration-label');
  /** Phase 7: URL backend HTTP (trống = chế độ demo local, không gọi mạng). */
  private backendUrl = el<HTMLInputElement>('set-backend-url');
  private backendStatus = el<HTMLParagraphElement>('settings-backend-status');
  private storageStatus = el<HTMLParagraphElement>('settings-storage-status');
  private status = el<HTMLParagraphElement>('settings-status');

  constructor(manager: SettingsManager, private callbacks: SettingsPanelCallbacks) {
    this.manager = manager;
    for (const choice of ACCENT_CHOICES) {
      const option = document.createElement('option');
      option.value = choice.value;
      option.textContent = choice.label;
      this.accent.appendChild(option);
    }
    // Trạng thái AI (Phase 4): provider local mặc định, Gemini/Groq chưa cấu hình.
    this.aiStatus.textContent = AI_NOT_CONFIGURED_TEXT;
    this.render(manager.get());
    this.defaultModel.addEventListener('change', () => this.apply());
    this.autoRotate.addEventListener('change', () => this.apply());
    this.autoRotateSpeed.addEventListener('input', () => this.apply());
    this.showGrid.addEventListener('change', () => this.apply());
    this.accent.addEventListener('change', () => this.apply());
    this.speakResponses.addEventListener('change', () => this.apply());
    // Cử chỉ tay (Phase 5): bật/tắt + ngưỡng tin cậy + làm mượt + ổn định + vùng hiệu chỉnh.
    this.gestureEnabled.addEventListener('change', () => this.apply());
    this.gestureReverseTurn.addEventListener('change', () => this.apply());
    // Phase 10: mở modal hướng dẫn cử chỉ từ Cài đặt.
    el<HTMLButtonElement>('btn-gesture-guide-settings').addEventListener('click', () =>
      this.callbacks.onOpenGestureGuide?.(),
    );
    this.gestureConfidence.addEventListener('input', () => this.apply());
    this.gestureSmoothing.addEventListener('input', () => this.apply());
    this.gestureStableFrames.addEventListener('input', () => this.apply());
    this.gestureCalibration.addEventListener('input', () => this.apply());
    // Backend (Phase 7): URL + kiểm tra kết nối; đổi URL thì lưu ngay (apply).
    this.backendUrl.addEventListener('change', () => this.apply());
    el<HTMLButtonElement>('btn-backend-test').addEventListener('click', () => {
      this.apply();
      this.backendStatus.textContent = 'Đang kiểm tra kết nối…';
      void this.callbacks.onTestBackend().then((result) => {
        this.backendStatus.textContent = result.ok
          ? `Kết nối OK — ${result.reason}`
          : `Không kết nối được — ${result.reason}`;
      });
    });
    el<HTMLButtonElement>('btn-settings-reset').addEventListener('click', () => {
      const reset = this.manager.reset();
      this.render(reset);
      this.callbacks.onChange(reset);
      this.status.textContent = 'Đã khôi phục cài đặt mặc định.';
    });
    // Xóa toàn bộ dữ liệu local (Phase 7): xác nhận 2 lớp — chỉ xóa dữ liệu demo
    // trong trình duyệt (báo cáo, lịch sử, tiến trình, cài đặt), không chạm file gốc.
    el<HTMLButtonElement>('btn-wipe-data').addEventListener('click', () => {
      if (
        !window.confirm(
          'Xóa TOÀN BỘ dữ liệu local của SpaceMotion trong trình duyệt này?\n\n' +
            'Bao gồm: tiến trình lắp ráp, báo cáo đã lưu, lịch sử thao tác, kết quả kiểm tra, cài đặt.\n' +
            'KHÔNG khôi phục được. Chỉ xóa dữ liệu demo trong trình duyệt — không chạm file gốc trên đĩa.',
        )
      ) {
        return;
      }
      this.callbacks.onWipeData();
    });
  }

  render(settings: AppSettings): void {
    this.defaultModel.value = settings.defaultModel;
    this.autoRotate.checked = settings.autoRotate;
    this.autoRotateSpeed.value = String(settings.autoRotateSpeed);
    this.autoRotateSpeedLabel.textContent = settings.autoRotateSpeed.toFixed(1);
    this.showGrid.checked = settings.showGrid;
    this.accent.value = settings.accentColor;
    this.speakResponses.checked = settings.speakResponses;
    this.gestureEnabled.checked = settings.gestureEnabled;
    this.gestureReverseTurn.checked = settings.gestureReverseTurn ?? false;
    this.gestureConfidence.value = String(settings.gestureConfidence);
    this.gestureConfidenceLabel.textContent = settings.gestureConfidence.toFixed(2);
    this.gestureSmoothing.value = String(settings.gestureSmoothing);
    this.gestureSmoothingLabel.textContent = settings.gestureSmoothing.toFixed(2);
    this.gestureStableFrames.value = String(settings.gestureStableFrames);
    this.gestureStableFramesLabel.textContent = String(settings.gestureStableFrames);
    this.gestureCalibration.value = String(settings.gestureCalibrationInset);
    this.gestureCalibrationLabel.textContent = `${Math.round(settings.gestureCalibrationInset * 100)}%`;
    this.backendUrl.value = settings.backendUrl;
    this.backendStatus.textContent = settings.backendUrl
      ? `Backend HTTP đang cấu hình: ${settings.backendUrl} — bấm “Kiểm tra kết nối” để thử.`
      : 'Chế độ demo local — không có backend, dữ liệu lưu trên trình duyệt.';
    this.storageStatus.textContent = this.callbacks.getStorageStatus();
  }

  /** Cập nhật dòng trạng thái kho lưu trữ (gọi sau khi DataStore khởi tạo xong). */
  setStorageStatus(text: string): void {
    this.storageStatus.textContent = text;
  }

  private apply(): void {
    // Làm mượt = 0 là hợp lệ (không làm mượt) nên không dùng `||` fallback ở đây.
    const smoothing = Number(this.gestureSmoothing.value);
    const calibration = Number(this.gestureCalibration.value);
    const next = this.manager.update({
      defaultModel: this.defaultModel.value as AppSettings['defaultModel'],
      autoRotate: this.autoRotate.checked,
      autoRotateSpeed: Number(this.autoRotateSpeed.value) || 0.8,
      showGrid: this.showGrid.checked,
      accentColor: this.accent.value,
      speakResponses: this.speakResponses.checked,
      gestureEnabled: this.gestureEnabled.checked,
      gestureReverseTurn: this.gestureReverseTurn.checked,
      gestureConfidence: Number(this.gestureConfidence.value) || 0.6,
      gestureSmoothing: Number.isFinite(smoothing) ? smoothing : 0.72,
      gestureStableFrames: Math.round(Number(this.gestureStableFrames.value)) || 4,
      gestureCalibrationInset: Number.isFinite(calibration) ? calibration : 0.1,
      backendUrl: this.backendUrl.value.trim(),
    });
    this.autoRotateSpeedLabel.textContent = next.autoRotateSpeed.toFixed(1);
    this.gestureConfidenceLabel.textContent = next.gestureConfidence.toFixed(2);
    this.gestureSmoothingLabel.textContent = next.gestureSmoothing.toFixed(2);
    this.gestureStableFramesLabel.textContent = String(next.gestureStableFrames);
    this.gestureCalibrationLabel.textContent = `${Math.round(next.gestureCalibrationInset * 100)}%`;
    this.backendStatus.textContent = next.backendUrl
      ? `Backend HTTP đang cấu hình: ${next.backendUrl} — bấm “Kiểm tra kết nối” để thử.`
      : 'Chế độ demo local — không có backend, dữ liệu lưu trên trình duyệt.';
    this.status.textContent = 'Đã lưu và áp dụng ngay.';
    this.callbacks.onChange(next);
  }
}
