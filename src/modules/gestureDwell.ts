/**
 * Gesture Dwell — vùng "giữ tay 2 giây để kích hoạt" (Phase 14, Item 2).
 *
 * Vấn đề (owner test thật 08/12): nhận diện tay hay nhận nhầm — cử chỉ kích
 * hoạt ngay khi tay vừa lướt qua khung hình. Giải pháp: tay phải NẰM YÊN trong
 * vùng kích hoạt (khung nét đứt = vùng hiệu chỉnh sẵn có) liên tục 2 giây thì
 * cử chỉ mới mở khóa; tay rời vùng quá 1 giây "ân hạn" thì khóa lại, tính lại
 * từ đầu. Khi đang khóa, mọi cử chỉ đều bị bỏ qua — nhận nhầm không còn đường
 * vào hành động.
 *
 * Logic thuần, không DOM — unit test được bằng Node. Thời gian truyền vào
 * (ms) để test kiểm soát được đồng hồ; runtime truyền Date.now().
 */

export type GestureDwellState = 'locked' | 'arming' | 'unlocked';

/** Tay phải ở trong vùng liên tục 2.000 ms mới mở khóa (đề xuất đúng của owner). */
export const DWELL_MS = 2000;
/** Sau khi mở khóa, tay rời vùng tối đa 1.000 ms vẫn giữ mở (chống khóa nhấp nháy khi tay rung). */
export const DWELL_GRACE_MS = 1000;

export interface GestureDwellConfig {
  dwellMs?: number;
  graceMs?: number;
}

export interface GestureDwellSnapshot {
  state: GestureDwellState;
  /** Tiến độ giữ tay 0..1 (arming: đã giữ bao nhiêu / 2 s; unlocked: 1). */
  progress: number;
  /** Số giây còn lại để mở khóa (arming); 0 khi đã mở hoặc chưa bắt đầu giữ. */
  remainingSec: number;
}

export class GestureDwellTracker {
  private readonly dwellMs: number;
  private readonly graceMs: number;
  private state: GestureDwellState = 'locked';
  /** Thời điểm bắt đầu giữ tay liên tục (ms); null khi tay ngoài vùng. */
  private holdStartMs: number | null = null;
  /** Thời điểm tay rời vùng lần cuối khi đang mở khóa (ms); null khi tay trong vùng. */
  private leftAtMs: number | null = null;

  constructor(config: GestureDwellConfig = {}) {
    this.dwellMs = config.dwellMs ?? DWELL_MS;
    this.graceMs = config.graceMs ?? DWELL_GRACE_MS;
  }

  getState(): GestureDwellState {
    return this.state;
  }

  isUnlocked(): boolean {
    return this.state === 'unlocked';
  }

  snapshot(nowMs: number): GestureDwellSnapshot {
    return {
      state: this.state,
      progress: this.progressAt(nowMs),
      remainingSec: this.remainingSecAt(nowMs),
    };
  }

  /**
   * Cập nhật theo từng frame. Trả về true đúng frame chuyển trạng thái
   * (locked → unlocked hoặc unlocked → locked) để tầng trên báo rõ.
   */
  update(handInsideZone: boolean, nowMs: number): boolean {
    if (handInsideZone) {
      this.leftAtMs = null;
      if (this.state === 'unlocked') return false;
      if (this.holdStartMs === null) this.holdStartMs = nowMs;
      if (nowMs - this.holdStartMs >= this.dwellMs) {
        this.state = 'unlocked';
        this.holdStartMs = null;
        return true;
      }
      this.state = 'arming';
      return false;
    }
    // Tay ngoài vùng.
    this.holdStartMs = null;
    if (this.state === 'unlocked') {
      if (this.leftAtMs === null) this.leftAtMs = nowMs;
      if (nowMs - this.leftAtMs > this.graceMs) {
        this.state = 'locked';
        this.leftAtMs = null;
        return true;
      }
      return false;
    }
    if (this.state !== 'locked') {
      this.state = 'locked';
      return true;
    }
    return false;
  }

  reset(): void {
    this.state = 'locked';
    this.holdStartMs = null;
    this.leftAtMs = null;
  }

  /**
   * Tiến độ tại một thời điểm cho trước (dùng cho test + vẽ vòng tiến độ).
   */
  progressAt(nowMs: number): number {
    if (this.state === 'unlocked') return 1;
    if (this.state !== 'arming' || this.holdStartMs === null) return 0;
    return Math.min(1, (nowMs - this.holdStartMs) / this.dwellMs);
  }

  remainingSecAt(nowMs: number): number {
    if (this.state !== 'arming' || this.holdStartMs === null) return 0;
    return Math.max(0, (this.dwellMs - (nowMs - this.holdStartMs)) / 1000);
  }
}
