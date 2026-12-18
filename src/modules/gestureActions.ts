/**
 * Gesture → Action (Phase 5) — ánh xạ cử chỉ tay đã nhận diện chắc chắn thành
 * hành động thật trong Viewer/Assembly (master prompt §23):
 * - Bàn tay mở: bật chế độ điều khiển (di chuyển tay → xoay mô hình quanh trục Y
 *   / nghiêng góc nhìn; chỉ khi tay ổn định qua N frame và trên ngưỡng tin cậy).
 * - Chụm ngón cái–trỏ (pinch): chọn linh kiện tại vị trí tay (raycast như click
 *   chuột); giữ chụm thì kéo linh kiện đó (cùng cơ chế kéo Phase 3: mặt phẳng kéo,
 *   Smart Snap, ghost wireframe — qua Viewer.begin/move/endGestureDrag).
 * - Nắm tay (fist): giữ/kéo linh kiện ĐANG CHỌN theo tay (cùng cơ chế kéo Phase 3);
 *   chưa chọn gì thì chỉ báo, không làm gì.
 * - Di chuyển bàn tay (mở, không giữ vật): xoay mô hình theo hướng tay.
 * - Hai tay mở rộng/thu hẹp: phóng to/thu nhỏ theo tỉ lệ khoảng cách 2 tay.
 * - Xoay cổ tay (tay mở, giữ yên vị trí): xoay mô hình quanh trục Y.
 * - Hai ngón tay: đổi chế độ công cụ (Chọn → Di chuyển → Xoay → Tỷ lệ).
 * - Chỉ 1 ngón: chọn linh kiện tại đầu ngón trỏ (raycast, không kéo).
 * - Phase 11: điểm trỏ tay trong khung 3D (vòng + chấm sáng theo tay, trỏ trúng
 *   linh kiện thì highlight kiểu 'selected'); nắm tay → xòe 5 ngón thì tách toàn
 *   bộ linh kiện (1 lần/chuyển đổi, chỉ khi chưa tách); Shaka (cái + út) thì
 *   lắp ráp lại toàn bộ (1 lần/nhận diện, chỉ khi đang tách lớp).
 * - Phase 14: vuốt tay mở ngang nhanh → xoay mô hình quanh trục Y theo tốc
 *   độ vuốt, có trớn sau khi dừng. Cổng giữ-tay-2-giây (dwell) nằm ở
 *   AppShell — controller chỉ nhận frame khi đã mở khóa (xem gestureDwell.ts).
 *
 * An toàn: không thực hiện lệnh khi tay ngoài vùng hiệu chỉnh, khi cử chỉ chưa
 * ổn định, hoặc khi tay đã rời khung hình (thả vật ngay). Mọi hành động đều có
 * phản hồi trực quan qua callback onDisplay (tên cử chỉ + hành động đang làm).
 */
import type { AppSettings } from '../core/settings';
import type { GestureFrameResult, HandInput } from './gestureRecognition';
import { toGestureName } from './gestureRecognition';
import { GestureDwellTracker, type GestureDwellSnapshot, type GestureDwellState } from './gestureDwell';
import { SwipeRotateTracker, SWIPE_GAIN } from './swipeRotate';
import { handDepthOffset } from './dragDepth';

/**
 * Tối thiểu API Viewer mà điều khiển cử chỉ cần (Viewer thật thỏa mãn —
 * kiểm tra cấu trúc lúc biên dịch, không import Viewer để test Node không
 * phải kéo three.js theo).
 */
export interface GestureViewer {
  selectAtNormalized(x: number, y: number): string | null;
  /** Raycast tại vị trí tay (0..1) mà KHÔNG đổi lựa chọn — dùng cho điểm trỏ. */
  pickComponentAtNormalized(x: number, y: number): string | null;
  /** Highlight linh kiện đang được điểm trỏ (kiểu highlight 'selected'). */
  setHoverComponent(componentId: string | null): void;
  getSelectedId(): string | null;
  beginGestureDrag(componentId: string, x: number, y: number): boolean;
  /** depthOffset (Phase 19): tay gần camera → dương (ra gần), xa → âm (vào sâu). */
  moveGestureDrag(x: number, y: number, depthOffset?: number): void;
  endGestureDrag(): void;
  orbitCamera(angleRadians: number): void;
  orbitCameraVertical(angleRadians: number): void;
  zoomBy(factor: number): void;
  rotateModelBy(angleRadians: number): void;
}

export const GESTURE_LABELS_VI: Record<string, string> = {
  'open-palm': 'Bàn tay mở',
  point: 'Chỉ 1 ngón',
  pinch: 'Chụm ngón',
  fist: 'Nắm tay',
  'two-fingers': 'Hai ngón tay',
  shaka: 'Shaka (cái + út)',
  cupped: 'Tay khum',
  none: '—',
};

export interface GestureActionCallbacks {
  /** Dòng trạng thái (panel cử chỉ + dòng trạng thái thanh công cụ). */
  onStatus(text: string): void;
  /** Phản hồi trực quan: tên cử chỉ + hành động đang thực hiện + số tay. */
  onDisplay(gestureLabel: string, actionLabel: string, handCount: number): void;
  /** Hai ngón tay: đổi chế độ công cụ (AppShell bấm nút toolbar tương ứng). */
  onCycleToolMode(): void;
  /** Ghi thao tác vào lịch sử gần đây (cho AI hiểu ngữ cảnh). */
  onRecordAction?(text: string): void;
  /** Phase 11 — điểm trỏ tay trong khung 3D: vị trí (0..1) + trạng thái. */
  onPointer?(visible: boolean, x: number, y: number, state: 'default' | 'hover' | 'grab'): void;
  /** Phase 11 — tách toàn bộ linh kiện (nắm tay → xòe 5 ngón). */
  onDetachAll?(): void;
  /** Phase 11 — lắp ráp lại toàn bộ linh kiện (Shaka). */
  onAssembleAll?(): void;
  /** Phase 11 — mô hình có đang tách lớp không (để chặn tách/lắp trùng). */
  isExploded?(): boolean;
}

/** Phase 14 — tùy chọn controller: cổng giữ-tay-2-giây. */
export interface GestureActionControllerOptions {
  /**
   * Bật cổng giữ-tay-2-giây (dwell): tay phải ở trong vùng liên tục 2 s cử
   * chỉ mới mở khóa; đang khóa thì bỏ qua MỌI cử chỉ. Mặc định TẮT để các
   * test controller cũ (Phase 5/11/12 — không truyền thời gian) không đổi;
   * AppShell luôn bật (tay thật + tay giả lập đều qua cổng này).
   */
  dwellEnabled?: boolean;
}

/** Tay có nằm trong vùng hiệu chỉnh không (lề inset, vd 0,1 = khung trong 80%). */
export function isInCalibrationZone(x: number, y: number, inset: number): boolean {
  return x >= inset && x <= 1 - inset && y >= inset && y <= 1 - inset;
}

/** Tâm bàn tay (trung bình cổ tay + 4 khớp MCP) — ổn định hơn đầu ngón tay, dùng cho vùng giữ-tay-2-giây. */
export function handCenter(hand: HandInput): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const idx of [0, 5, 9, 13, 17]) {
    const lm = hand.landmarks[idx];
    if (!lm) continue;
    x += lm.x;
    y += lm.y;
    n++;
  }
  if (n === 0) return { x: 0.5, y: 0.5 };
  return { x: x / n, y: y / n };
}

/**
 * Phase 19 — kích thước bàn tay (khoảng cách trung bình cổ tay → 4 khớp
 * MCP, chuẩn hóa 0..1): tay đưa gần camera thì lớn hơn, đẩy xa thì nhỏ
 * lại. Dùng làm tín hiệu chiều sâu khi đang giữ linh kiện.
 */
export function handSpreadOf(hand: HandInput): number {
  const wrist = hand.landmarks[0];
  if (!wrist) return 0;
  let sum = 0;
  let n = 0;
  for (const idx of [5, 9, 13, 17]) {
    const lm = hand.landmarks[idx];
    if (!lm) continue;
    sum += Math.hypot(lm.x - wrist.x, lm.y - wrist.y);
    n++;
  }
  return n === 0 ? 0 : sum / n;
}

export interface SwipeHint {
  direction: 'left' | 'right';
  /** Tốc độ vuốt (NDC/giây) — dùng vẽ mũi tên + hiển thị tốc độ. */
  speed: number;
}

/** Phase 24 — nắm tay rồi xòe trong khoảng này vẫn tính là “nắm → xòe”, dù ở giữa có lúc không rõ dáng tay. */
export const FIST_MEMORY_MS = 1000;
const ORBIT_DEADZONE = 0.002; // Phase 16: hạ từ 0,004 — detect ~60 fps thì dịch tay mỗi frame nhỏ đi một nửa; giữ 0,004 sẽ nuốt mất chuyển động xoay chậm. Dịch nhỏ hơn ngưỡng được cộng dồn (mốc giữ nguyên) chứ không bỏ. Rung đã do One-Euro ở engine nén.
const TURN_MAX_PER_FRAME = 0.4; // chỉ chặn nhảy điểm khi nhận nhầm tay; thấp hơn thì tay đưa nhanh mô hình theo không kịp.
const WRIST_IDLE_MS = 300; // tay vừa đi chuyển thì cổ tay nghiêng theo tự nhiên, không phải lệnh xoay.
const ZOOM_MIN_RATIO_DELTA = 0.015; // |tỉ lệ - 1| nhỏ hơn thì không zoom.
const WRIST_MAX_PER_EVENT = 0.3; // kẹp xoay mỗi sự kiện cổ tay.

export class GestureActionController {
  private viewer: GestureViewer;
  private getSettings: () => AppSettings;
  private callbacks: GestureActionCallbacks;
  private dragging = false;
  private dragKind: 'pinch' | 'fist' | null = null;
  /** Phase 19 — kích thước tay lúc bắt đầu cầm (mốc chiều sâu 0) + depth đã làm mượt. */
  private dragStartSpread = 0;
  private dragDepthSmoothed = 0;
  private controlActive = false;
  private lastPointer: { x: number; y: number } | null = null;
  /** Lần gần nhất mô hình xoay theo tay đi (để bỏ qua xoay cổ tay đi kèm). */
  private lastTurnMs = -Infinity;
  /** Tỉ lệ zoom hai tay tích lũy, chưa đủ ngưỡng để áp. */
  private zoomRatio = 1;
  private lastActionLabel = '—';
  /** Cử chỉ ổn định của frame trước — dùng phát hiện chuyển đổi nắm tay → xòe tay. */
  private lastStableGesture: string = 'none';
  /** Lần cuối thấy nắm tay (không cầm linh kiện); -Infinity là không có. */
  private lastFistMs = -Infinity;
  /** Phase 14 — cổng giữ-tay-2-giây + vuốt xoay mô hình (trớn sau khi vuốt kết thúc). */
  private readonly dwellEnabled: boolean;
  private dwell = new GestureDwellTracker();
  private swipe = new SwipeRotateTracker();
  private swipeHint: SwipeHint | null = null;

  constructor(
    viewer: GestureViewer,
    getSettings: () => AppSettings,
    callbacks: GestureActionCallbacks,
    options: GestureActionControllerOptions = {},
  ) {
    this.viewer = viewer;
    this.getSettings = getSettings;
    this.callbacks = callbacks;
    this.dwellEnabled = options.dwellEnabled ?? false;
  }

  /** Reset khi tắt camera / đổi mô hình / tay rời khung hình (dừng lệnh đang giữ). */
  reset(): void {
    this.endDrag('Đã dừng điều khiển bằng tay.');
    this.dragStartSpread = 0;
    this.dragDepthSmoothed = 0;
    this.controlActive = false;
    this.lastPointer = null;
    this.zoomRatio = 1;
    this.lastActionLabel = '—';
    this.lastStableGesture = 'none';
    this.lastFistMs = -Infinity;
    this.dwell.reset();
    this.swipe.reset();
    this.swipeHint = null;
    this.hidePointer();
  }

  isDragging(): boolean {
    return this.dragging;
  }

  isControlActive(): boolean {
    return this.controlActive;
  }

  /** Phase 14 — cổng giữ-tay-2-giây có đang bật ở controller này không. */
  isDwellEnabled(): boolean {
    return this.dwellEnabled;
  }

  /** Phase 14 — trạng thái vùng giữ-tay hiện tại (để vẽ khung + vòng tiến độ). */
  getDwellState(): GestureDwellState {
    return this.dwell.getState();
  }

  /** Phase 14 — snapshot vùng giữ-tay tại thời điểm cho trước. */
  getDwellSnapshot(nowMs: number): GestureDwellSnapshot {
    return this.dwell.snapshot(nowMs);
  }

  /** Phase 14 — gợi ý vuốt đang diễn ra (để vẽ mũi tên cong + tốc độ). */
  getSwipeHint(): SwipeHint | null {
    return this.swipeHint;
  }

  private turnSign(): 1 | -1 {
    return this.getSettings().gestureReverseTurn ? -1 : 1;
  }

  /** Xoay mô hình theo tay sang phải (+), đã tính cài đặt đảo chiều. */
  private turnModel(angle: number): void {
    this.viewer.rotateModelBy(this.turnSign() * angle);
  }

  /**
   * Phase 14 — áp trớn vuốt còn lại (gọi mỗi frame kể cả khi không có tay:
   * mô hình trớn dần rồi dừng hẳn sau khi vuốt kết thúc).
   */
  private applyMomentum(nowSec: number): string | null {
    if (this.dragging) return null;
    const mom = this.swipe.tick(nowSec);
    if (!mom.active) return null;
    this.turnModel(mom.angleDelta);
    return 'Đang trớn sau cú vuốt — mô hình xoay chậm dần rồi dừng';
  }

  /**
   * Trớn theo khung hình vẽ (AppShell gọi từ Viewer.onTick) để mô hình không trớn giật theo
   * nhịp camera. Dùng cùng đồng hồ với handleFrame: tracker tính theo mốc thời gian nên gọi
   * xen kẽ hai nơi vẫn ra đúng tổng góc.
   */
  tick(nowMs = Date.now()): void {
    if (this.swipeHint) return; // Đang vuốt: handleFrame xoay theo tay.
    if (this.dwellEnabled && this.dwell.getState() !== 'unlocked') return;
    this.applyMomentum(nowMs / 1000);
  }

  handleFrame(result: GestureFrameResult, hands: readonly HandInput[], _isDemo: boolean, nowMs?: number): void {
    void _isDemo;
    const settings = this.getSettings();
    const pointer = result.pointer;
    const now = nowMs ?? Date.now();
    const nowSec = now / 1000;
    let actionLabel = this.lastActionLabel;
    // Cử chỉ ổn định frame trước (để phát hiện chuyển đổi nắm tay → xòe tay);
    // cập nhật ngay để frame sau so đúng, kể cả khi frame này về sớm.
    const prevGesture = this.lastStableGesture;
    this.lastStableGesture = result.gesture;
    // Phase 24 — xòe chậm thì giữa nắm và xòe có vài frame khum/không rõ: vẫn nhớ lần nắm.
    // Cử chỉ khác chen vào, mất tay hẳn, hoặc nắm để cầm linh kiện thì không tính.
    const fistRecently = now - this.lastFistMs <= FIST_MEMORY_MS;
    if (result.gesture === 'fist') this.lastFistMs = this.dragging ? -Infinity : now;
    else if ((result.gesture !== 'none' && result.gesture !== 'cupped') || result.state === 'NO_HAND') {
      this.lastFistMs = -Infinity;
    }

    // ---------- Phase 14 (Item 2) — cổng giữ-tay 2 giây (chỉ khi AppShell bật).
    // Tay giả lập (demo) cũng phải qua cổng này như tay thật — tay tổng hợp
    // luôn ở giữa khung nên sau 2 s sẽ mở khóa và demo chạy bình thường.
    if (this.dwellEnabled) {
      const hand = hands.length > 0 && hands[0].landmarks.length >= 21 ? hands[0] : null;
      const center = hand ? handCenter(hand) : null;
      const insideZone =
        center !== null && isInCalibrationZone(center.x, center.y, settings.gestureCalibrationInset);
      const dwellChanged = this.dwell.update(insideZone, now);
      const dwellSnap = this.dwell.snapshot(now);
      if (dwellSnap.state !== 'unlocked') {
        // Đang khóa: BỎ QUA MỌI cử chỉ (đây là cách diệt nhận nhầm của owner) —
        // kể cả khi classifier đã chốt một cử chỉ, không ra lệnh gì cả.
        if (this.dragging) this.endDrag('Cử chỉ bị khóa lại — đã thả linh kiện.');
        if (dwellChanged && dwellSnap.state === 'locked') this.swipe.reset();
        this.controlActive = false;
        this.lastPointer = null;
        this.swipeHint = null;
        this.hidePointer();
        actionLabel =
          dwellSnap.state === 'arming'
            ? `Đang giữ tay trong khung… còn ${dwellSnap.remainingSec.toFixed(1)} giây nữa là kích hoạt cử chỉ`
            : 'Đặt tay vào khung 2 giây để kích hoạt cử chỉ (tay trong khung nét đứt)';
        this.lastActionLabel = actionLabel;
        this.callbacks.onDisplay(
          GESTURE_LABELS_VI[result.gesture] ?? '—',
          actionLabel,
          result.handCount,
        );
        return;
      }
      if (dwellChanged) {
        actionLabel = 'Đã kích hoạt — cử chỉ sẵn sàng';
        this.callbacks.onStatus(actionLabel);
      }
      // Tay thường xòe sẵn trong lúc chờ mở khóa: ACTIVATE đã phát từ lúc còn khóa và
      // không phát lại, nên phải bật ở đây — nếu không, đưa tay đi mô hình không xoay.
      if (result.gesture === 'open-palm') this.controlActive = true;
    }

    // Tay rời khung hình → thả vật ngay, dừng xoay (chế độ điều khiển vẫn giữ
    // để giơ tay lại là dùng tiếp; tay mở lại sẽ ACTIVATE lại). Trớn vuốt
    // (Phase 14) vẫn tiếp tục decay — mô hình xoay chậm dần rồi dừng hẳn.
    if (result.handCount === 0) {
      if (this.dragging) {
        this.endDrag('Tay đã rời khung hình — đã thả linh kiện.');
        actionLabel = 'Tay rời khung hình — đã thả linh kiện';
      } else {
        actionLabel = 'Không thấy tay trong khung hình';
      }
      this.swipe.endSwipe();
      this.swipeHint = null;
      const momentumLabel = this.applyMomentum(nowSec);
      if (momentumLabel) actionLabel = momentumLabel;
      this.lastPointer = null;
      this.lastActionLabel = actionLabel;
      this.hidePointer();
      this.callbacks.onDisplay(
        GESTURE_LABELS_VI[result.gesture] ?? '—',
        actionLabel,
        0,
      );
      return;
    }

    // Tay ngoài vùng hiệu chỉnh → không ra lệnh (vẫn hiển thị tên cử chỉ).
    if (pointer && !isInCalibrationZone(pointer[0], pointer[1], settings.gestureCalibrationInset)) {
      if (this.dragging) {
        this.endDrag('Tay ra khỏi vùng hiệu chỉnh — đã thả linh kiện.');
      }
      this.swipe.endSwipe();
      this.swipeHint = null;
      const momentumLabel = this.applyMomentum(nowSec);
      this.lastPointer = null;
      actionLabel = momentumLabel ?? 'Tay ngoài vùng hiệu chỉnh (khung nét đứt) — đưa tay vào trong khung';
      this.lastActionLabel = actionLabel;
      this.hidePointer();
      this.callbacks.onDisplay(
        GESTURE_LABELS_VI[result.gesture] ?? '—',
        actionLabel,
        result.handCount,
      );
      return;
    }

    if (result.handCount < 2) this.zoomRatio = 1;
    let keepAnchor = false;
    const position = result.palm ?? pointer;

    // Xử lý sự kiện cử chỉ theo thứ tự (GRAB/HOLD/RELEASE/SELECT/...).
    for (const event of result.events) {
      switch (event.action) {
        case 'ACTIVATE':
          this.controlActive = true;
          actionLabel = 'Đã bật chế độ điều khiển bằng tay — di chuyển tay để xoay mô hình';
          // Phase 11 — nắm tay rồi xòe 5 ngón (FIST → OPEN_PALM): tách toàn bộ
          // linh kiện ra, đúng một lần mỗi lần chuyển đổi, chỉ khi chưa tách lớp.
          // ACTIVATE chỉ phát một lần mỗi lần đổi cử chỉ nên không lặp khi giữ tay mở.
          if ((prevGesture === 'fist' || fistRecently) && this.callbacks.isExploded?.() === false) {
            this.callbacks.onDetachAll?.();
            actionLabel = 'Nắm tay rồi xòe 5 ngón — đã tách toàn bộ linh kiện ra';
            this.callbacks.onRecordAction?.('Tách toàn bộ linh kiện bằng cử chỉ nắm tay → xòe 5 ngón');
          }
          this.callbacks.onStatus(actionLabel);
          break;
        case 'SELECT': {
          // Chỉ 1 ngón: chọn tại đầu ngón trỏ (raycast như click, không kéo).
          if (!pointer) break;
          const id = this.viewer.selectAtNormalized(pointer[0], pointer[1]);
          actionLabel = id
            ? `Đã chọn linh kiện tại đầu ngón tay (chỉ 1 ngón)`
            : 'Chỉ vào khoảng trống — chưa trúng linh kiện nào';
          if (id) this.callbacks.onRecordAction?.(`Chọn linh kiện bằng cử chỉ chỉ tay`);
          break;
        }
        case 'GRAB': {
          // Chụm ngón: chọn tại vị trí chụm rồi kéo luôn linh kiện đó.
          if (this.dragging || !pointer) break;
          const id = this.viewer.selectAtNormalized(pointer[0], pointer[1]);
          if (!id) {
            actionLabel = 'Chụm ngón nhưng không trúng linh kiện nào';
            break;
          }
          if (this.viewer.beginGestureDrag(id, pointer[0], pointer[1])) {
            this.dragging = true;
            this.dragKind = 'pinch';
            this.captureDragDepthBase(hands);
            actionLabel = 'Đang giữ linh kiện bằng chụm ngón — di chuyển tay để kéo, đưa tay gần/xa camera để đổi chiều sâu, mở tay để thả';
            this.callbacks.onRecordAction?.('Giữ linh kiện bằng cử chỉ chụm ngón');
          }
          break;
        }
        case 'HOLD': {
          // Nắm tay: giữ/kéo linh kiện ĐANG CHỌN (chưa chọn thì chỉ báo).
          if (this.dragging || !pointer) break;
          const selected = this.viewer.getSelectedId();
          if (!selected) {
            actionLabel = 'Nắm tay nhưng chưa chọn linh kiện nào — chụm ngón để chọn trước';
            break;
          }
          if (this.viewer.beginGestureDrag(selected, pointer[0], pointer[1])) {
            this.dragging = true;
            this.dragKind = 'fist';
            this.captureDragDepthBase(hands);
            actionLabel = 'Đang giữ linh kiện bằng nắm tay — di chuyển tay để kéo, đưa tay gần/xa camera để đổi chiều sâu, mở tay để thả';
            this.callbacks.onRecordAction?.('Giữ linh kiện bằng cử chỉ nắm tay');
          }
          break;
        }
        case 'RELEASE':
          if (this.dragging) {
            const kind = this.dragKind === 'pinch' ? 'chụm ngón' : 'nắm tay';
            this.endDrag('');
            actionLabel = `Đã thả linh kiện (${kind}) — Smart Snap sẽ hút vào nếu gần đích`;
          }
          break;
        case 'MOVE':
          // Kéo bằng pinch: vị trí kéo lấy từ con trỏ đã làm mượt ở cuối hàm.
          break;
        case 'TWO_HANDS': {
          // Hai tay: mở rộng → phóng to, thu hẹp → thu nhỏ (theo tỉ lệ khoảng cách).
          if (!event.ratio) break;
          this.zoomRatio *= event.ratio;
          if (Math.abs(this.zoomRatio - 1) < ZOOM_MIN_RATIO_DELTA) break;
          const factor = Math.max(0.9, Math.min(1.1, 1 / this.zoomRatio));
          this.zoomRatio = 1;
          this.viewer.zoomBy(factor);
          actionLabel =
            event.ratio > 1
              ? 'Hai tay mở rộng — đang phóng to'
              : 'Hai tay thu hẹp — đang thu nhỏ';
          break;
        }
        case 'WRIST_ROTATE': {
          // Xoay cổ tay (tay mở, giữ yên): xoay mô hình quanh trục Y.
          if (!event.angleDelta || now - this.lastTurnMs < WRIST_IDLE_MS) break;
          const delta = Math.max(-WRIST_MAX_PER_EVENT, Math.min(WRIST_MAX_PER_EVENT, event.angleDelta));
          this.turnModel(delta);
          actionLabel = `Xoay cổ tay — đang xoay mô hình (${(delta * 180 / Math.PI).toFixed(0)}°)`;
          break;
        }
        case 'SWITCH_MODE':
          this.callbacks.onCycleToolMode();
          actionLabel = 'Hai ngón tay — đã đổi chế độ công cụ (Chọn/Di chuyển/Xoay/Tỷ lệ)';
          break;
        case 'REASSEMBLE': {
          // Phase 11 — Shaka (cái + út): lắp ráp lại toàn bộ, đúng một lần mỗi
          // lần nhận diện, chỉ khi mô hình đang tách lớp.
          if (this.callbacks.isExploded?.() === true) {
            this.callbacks.onAssembleAll?.();
            actionLabel = 'Shaka (cái + út) — đã lắp ráp lại toàn bộ linh kiện';
            this.callbacks.onRecordAction?.('Lắp ráp lại toàn bộ bằng cử chỉ Shaka');
          } else {
            actionLabel = 'Shaka nhưng mô hình đã lắp xong — không cần lắp lại';
          }
          break;
        }
        default:
          break;
      }
    }

    // Kéo vật đang giữ: con trỏ tay di chuyển → linh kiện theo tay.
    // Phase 19 — chiều sâu theo kích thước bàn tay so với lúc cầm: đưa tay
    // gần camera linh kiện ra gần, đẩy tay xa linh kiện vào sâu (làm mượt
    // EMA để không rung sâu). Không đo được tay thì giữ độ sâu hiện tại.
    if (this.dragging && pointer) {
      const hand = hands.length > 0 && hands[0].landmarks.length >= 21 ? hands[0] : null;
      if (hand && this.dragStartSpread > 0) {
        const target = handDepthOffset(this.dragStartSpread, handSpreadOf(hand));
        this.dragDepthSmoothed += (target - this.dragDepthSmoothed) * 0.35;
      }
      this.viewer.moveGestureDrag(pointer[0], pointer[1], this.dragDepthSmoothed);
      actionLabel =
        this.dragKind === 'pinch'
          ? 'Đang kéo linh kiện bằng chụm ngón — đưa tay gần/xa camera để đổi chiều sâu, mở tay để thả'
          : 'Đang kéo linh kiện bằng nắm tay — đưa tay gần/xa camera để đổi chiều sâu, mở tay để thả';
    }

    // Bàn tay mở, không giữ vật: di chuyển tay CHẬM → xoay camera như cũ
    // (Phase 5); vuốt ngang NHANH → xoay MÔ HÌNH quanh trục Y (Phase 14,
    // Item 3). Phân biệt bằng tốc độ ngang — vuốt nhanh mới thành vuốt,
    // di chuyển chậm vẫn là xoay camera tinh chỉnh như trước.
    // Chỉ khi chế độ điều khiển đã bật và cử chỉ đang là bàn tay mở ổn định.
    if (
      !this.dragging &&
      this.controlActive &&
      result.gesture === 'open-palm' &&
      position &&
      result.handCount === 1
    ) {
      const swipe = this.swipe.update(position[0], position[1], nowSec);
      const turn = (delta: number): number =>
        Math.max(-TURN_MAX_PER_FRAME, Math.min(TURN_MAX_PER_FRAME, delta * SWIPE_GAIN));
      if (swipe.swiping) {
        // Xoay theo quãng tay đi thật, không theo vận tốc đã làm mượt (trễ ~0,1 giây).
        if (this.lastPointer) this.turnModel(turn(position[0] - this.lastPointer.x));
        this.lastTurnMs = now;
        const dir = swipe.direction === 'right' ? 'phải' : 'trái';
        const degPerSec = Math.abs(swipe.velocity) * SWIPE_GAIN * (180 / Math.PI);
        actionLabel = `Vuốt sang ${dir} — đang xoay mô hình (~${degPerSec.toFixed(0)}°/giây)`;
        this.swipeHint = { direction: swipe.direction!, speed: Math.abs(swipe.velocity) };
      } else {
        this.swipeHint = null;
        if (this.lastPointer) {
          const dx = position[0] - this.lastPointer.x;
          const dy = position[1] - this.lastPointer.y;
          if (Math.hypot(dx, dy) >= ORBIT_DEADZONE) {
            // Camera đi ngược chiều mô hình nên đổi dấu; tay lên = camera xuống.
            this.viewer.orbitCamera(-this.turnSign() * turn(dx));
            this.viewer.orbitCameraVertical(turn(dy));
            this.lastTurnMs = now;
            actionLabel = 'Bàn tay mở — đang xoay mô hình theo tay';
          } else {
            keepAnchor = true;
          }
        }
        // Tay mở nhưng không vuốt (đứng yên / di chuyển chậm): trớn cũ decay.
        const momentumLabel = this.applyMomentum(nowSec);
        if (momentumLabel) actionLabel = momentumLabel;
      }
    } else {
      // Không phải bàn tay mở / đang kéo vật: dừng ghi mẫu vuốt, trớn cũ
      // (nếu có) vẫn decay — nhưng KHÔNG trớn khi đang kéo linh kiện.
      this.swipe.endSwipe();
      this.swipeHint = null;
      const momentumLabel = this.applyMomentum(nowSec);
      if (momentumLabel) actionLabel = momentumLabel;
    }

    if (!position) this.lastPointer = null;
    else if (!keepAnchor) this.lastPointer = { x: position[0], y: position[1] };

    // An toàn: cử chỉ đổi sang dạng khác mà không có RELEASE (vd: mất dấu rồi
    // nhận lại) thì cũng thả vật — không bao giờ kéo "ma".
    if (this.dragging && result.gesture !== 'pinch' && result.gesture !== 'fist') {
      const hadRelease = result.events.some((e) => e.action === 'RELEASE');
      if (!hadRelease) {
        this.endDrag('Cử chỉ đổi — đã thả linh kiện.');
        actionLabel = 'Cử chỉ đổi — đã thả linh kiện';
      }
    }

    // Phase 11 — điểm trỏ tay trong khung 3D: vòng + chấm sáng theo vị trí tay,
    // trỏ trúng linh kiện thì highlight linh kiện đó (kiểu highlight 'selected').
    // Đang kéo thì điểm trỏ ở trạng thái "đang giữ", không đổi highlight trỏ.
    if (pointer) {
      if (this.dragging) {
        this.callbacks.onPointer?.(true, pointer[0], pointer[1], 'grab');
      } else {
        const hoveredId = this.viewer.pickComponentAtNormalized(pointer[0], pointer[1]);
        this.viewer.setHoverComponent(hoveredId);
        this.callbacks.onPointer?.(true, pointer[0], pointer[1], hoveredId ? 'hover' : 'default');
      }
    }

    this.lastActionLabel = actionLabel;
    this.callbacks.onDisplay(
      GESTURE_LABELS_VI[result.gesture] ?? toGestureName(result.raw),
      actionLabel,
      result.handCount,
    );
  }

  /** Phase 19 — ghi mốc kích thước tay khi bắt đầu cầm (chiều sâu = 0). */
  private captureDragDepthBase(hands: readonly HandInput[]): void {
    const hand = hands.length > 0 && hands[0].landmarks.length >= 21 ? hands[0] : null;
    this.dragStartSpread = hand ? handSpreadOf(hand) : 0;
    this.dragDepthSmoothed = 0;
  }

  private endDrag(statusText: string): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.dragKind = null;
    this.dragStartSpread = 0;
    this.dragDepthSmoothed = 0;
    this.viewer.endGestureDrag();
    if (statusText) this.callbacks.onStatus(statusText);
  }

  /** Ẩn điểm trỏ tay + bỏ highlight trỏ (không tay / ngoài vùng / tắt điều khiển). */
  private hidePointer(): void {
    this.viewer.setHoverComponent(null);
    this.callbacks.onPointer?.(false, 0, 0, 'default');
  }
}
