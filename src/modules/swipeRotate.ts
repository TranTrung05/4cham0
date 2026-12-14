/**
 * Swipe Rotate — vuốt tay ngang để xoay mô hình (Phase 14, Item 3).
 *
 * Bàn tay mở vuốt ngang (trong vùng đã mở khóa bằng dwell 2 s): mô hình xoay
 * quanh trục Y theo hướng vuốt, tốc độ xoay tỉ lệ với tốc độ vuốt (vuốt nhanh
 * = xoay nhanh). Vuốt xong, mô hình không dừng đột ngột mà trớn dần rồi mới
 * dừng hẳn (momentum).
 *
 * Không xung đột với các cử chỉ có sẵn:
 * - Pinch/fist đang kéo linh kiện → không vuốt (đang giữ vật).
 * - Vuốt cần tay di chuyển ngang NHANH; xoay cổ tay yêu cầu tay gần như đứng
 *   yên nên hai hành vi không chồng nhau.
 * - Di chuyển tay mở CHẬM vẫn là xoay camera như cũ (Phase 5) — chỉ khi tốc
 *   độ ngang vượt ngưỡng mới chuyển sang vuốt xoay mô hình.
 *
 * Logic thuần, không DOM — unit test được bằng Node. Thời gian truyền vào
 * (giây) để test kiểm soát được đồng hồ.
 */

/** Tốc độ ngang tối thiểu để tính là vuốt (NDC/giây — 0,35 ≈ 1/3 màn hình/giây). */
export const SWIPE_MIN_VELOCITY = 0.35;
/** Cửa sổ đo vận tốc (giây) — đủ dài để làm mượt rung tay, đủ ngắn để phản hồi nhanh. */
export const SWIPE_WINDOW_SEC = 0.12;
/**
 * Góc xoay (radian) cho mỗi đơn vị tay dịch ngang (1 = hết chiều rộng khung hình). Dùng chung
 * cho đưa chậm, vuốt nhanh và trớn để chuyển qua lại không đổi tốc độ. 3,5: bề mặt mô hình
 * đi gần bằng quãng tay trên màn hình.
 */
export const SWIPE_GAIN = 3.5;
/** Hằng số thời gian trớn (giây): vận tốc trớn giảm còn ~37% sau 0,45 s. */
export const SWIPE_MOMENTUM_TAU_SEC = 0.45;
/** Dưới tốc độ trớn này (NDC/giây) thì coi như đã dừng hẳn. */
export const SWIPE_MOMENTUM_STOP = 0.03;

export interface SwipeUpdate {
  /** Đang vuốt thật (tay mở, ngang, đủ nhanh) — tầng trên xoay mô hình ngay. */
  swiping: boolean;
  /** Hướng vuốt (theo chiều tay di chuyển trên màn hình). */
  direction: 'left' | 'right' | null;
  /** Vận tốc ngang đã làm mượt (NDC/giây, có dấu: + = sang phải). */
  velocity: number;
  /** Góc xoay mô hình cho frame này (radian, + = cùng chiều vuốt sang phải). */
  angleDelta: number;
  /** Vận tốc trớn còn lại (NDC/giây) — dùng hiển thị gợi ý tốc độ. */
  momentumVelocity: number;
}

export class SwipeRotateTracker {
  private samples: Array<{ x: number; y: number; t: number }> = [];
  private velocity = 0;
  private momentumVelocity = 0;
  /** Mốc thời gian frame tay gần nhất (update). */
  private lastT: number | null = null;
  /**
   * Mốc thời gian trớn gần nhất. Tách riêng khỏi lastT: khi tay mở đứng yên,
   * controller gọi update() rồi tick() trong CÙNG frame — dùng chung một mốc thì
   * dt của tick() luôn bằng 0 và trớn bị kẹt.
   */
  private lastMomentumT: number | null = null;

  reset(): void {
    this.samples = [];
    this.velocity = 0;
    this.momentumVelocity = 0;
    this.lastT = null;
    this.lastMomentumT = null;
  }

  getVelocity(): number {
    return this.velocity;
  }

  getMomentumVelocity(): number {
    return this.momentumVelocity;
  }

  isMomentumActive(): boolean {
    return Math.abs(this.momentumVelocity) >= SWIPE_MOMENTUM_STOP;
  }

  /**
   * Cập nhật một frame tay mở (chỉ gọi khi cử chỉ đang là bàn tay mở, không
   * kéo vật, đã mở khóa dwell). Trả về góc xoay cho frame này.
   */
  update(x: number, y: number, tSec: number): SwipeUpdate {
    const dt = this.lastT === null ? 0 : Math.max(0, tSec - this.lastT);
    this.lastT = tSec;
    this.samples.push({ x, y, t: tSec });
    while (this.samples.length > 1 && tSec - this.samples[0].t > SWIPE_WINDOW_SEC) {
      this.samples.shift();
    }
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    const windowDt = last.t - first.t;
    let vx = 0;
    let horizontal = false;
    // Cửa sổ đo quá ngắn (< 20 ms — vd: test đẩy 2 frame liên tiếp, hoặc frame
    // trùng timestamp) thì vận tốc tính ra là nhiễu, không dùng để kết luận
    // vuốt: giữ vận tốc cũ decay về 0 thay vì vuốt nhầm. Frame thật cách nhau
    // ~33 ms nên cửa sổ 120 ms luôn đủ dài để đo.
    if (windowDt >= 0.02) {
      const dx = last.x - first.x;
      const dy = last.y - first.y;
      vx = dx / windowDt;
      // Chỉ tính vuốt khi chuyển động chủ yếu là ngang (không lẫn nghiêng dọc).
      horizontal = Math.abs(dx) >= 2 * Math.abs(dy);
    }
    // Làm mượt vận tốc (EMA) để tay rung không làm mô hình giật.
    this.velocity = this.samples.length <= 1 ? 0 : 0.5 * this.velocity + 0.5 * vx;
    const swiping = horizontal && Math.abs(this.velocity) >= SWIPE_MIN_VELOCITY;
    if (swiping) {
      // Đang vuốt: xoay ngay theo vận tốc; trớn "nạp" bằng vận tốc hiện tại
      // để khi tay dừng, mô hình trớn tiếp đúng hướng/tốc độ đó.
      this.momentumVelocity = this.velocity;
      this.lastMomentumT = tSec;
      return {
        swiping: true,
        direction: this.velocity > 0 ? 'right' : 'left',
        velocity: this.velocity,
        angleDelta: this.velocity * dt * SWIPE_GAIN,
        momentumVelocity: this.momentumVelocity,
      };
    }
    // Tay mở nhưng không vuốt (đứng yên / di chuyển chậm): trớn cũ (nếu có)
    // vẫn tiếp tục decay — xem tick().
    return {
      swiping: false,
      direction: null,
      velocity: this.velocity,
      angleDelta: 0,
      momentumVelocity: this.momentumVelocity,
    };
  }

  /**
   * Trớn sau khi vuốt kết thúc (tay dừng / rời khung / đổi cử chỉ): gọi mỗi
   * frame với thời gian hiện tại; trả về góc xoay trớn cho frame này (0 khi
   * đã dừng hẳn). Không cần tay — trớn là quán tính của mô hình.
   */
  tick(tSec: number): { angleDelta: number; active: boolean } {
    if (!this.isMomentumActive()) {
      this.momentumVelocity = 0;
      this.lastMomentumT = tSec;
      return { angleDelta: 0, active: false };
    }
    const dt = this.lastMomentumT === null ? 0 : Math.max(0, tSec - this.lastMomentumT);
    this.lastMomentumT = tSec;
    this.momentumVelocity *= Math.exp(-dt / SWIPE_MOMENTUM_TAU_SEC);
    if (Math.abs(this.momentumVelocity) < SWIPE_MOMENTUM_STOP) {
      this.momentumVelocity = 0;
      return { angleDelta: 0, active: false };
    }
    return { angleDelta: this.momentumVelocity * dt * SWIPE_GAIN, active: true };
  }

  /** Tay rời khung / đổi cử chỉ: dừng ghi mẫu mới, giữ trớn để tick() decay. */
  endSwipe(): void {
    this.samples = [];
    this.velocity = 0;
  }
}
