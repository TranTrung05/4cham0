/**
 * Làm mượt chuyển động theo khung hình vẽ.
 * Camera chỉ cho ~30 ảnh/giây còn màn hình vẽ 60–144 khung/giây. Cộng thẳng góc xoay theo
 * từng ảnh camera thì mô hình đứng yên vài khung rồi nhảy một bước. Ở đây mỗi lệnh chỉ ghi
 * phần còn phải đi, vòng vẽ rút dần phần đó ra.
 */

/** Tốc độ bám theo tay (1/giây, mỗi tầng): trễ tổng ~40 ms. */
export const HAND_FOLLOW_RATE = 50;
/** Tốc độ linh kiện đang cầm bám theo tay (1/giây, một tầng): trễ ~33 ms. */
export const DRAG_FOLLOW_RATE = 30;
/** Tốc độ bám theo chuột (1/giây): trễ ~20 ms — chuột phải bám sát con trỏ. */
export const MOUSE_FOLLOW_RATE = 50;

/** Phần quãng đường còn lại đi được trong dt giây, không phụ thuộc FPS. */
export function followFactor(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}

/**
 * Lượng dịch chuyển chờ phát ra. Hai tầng lọc nối tiếp: một tầng vẫn để lộ nhịp 30 ảnh/giây
 * (vận tốc giật theo từng ảnh), hai tầng thì vận tốc gần như đều. Tổng phát ra luôn đúng
 * bằng tổng đã nạp nên không trôi góc.
 */
export class SmoothDelta {
  private incoming = 0;
  private outgoing = 0;

  constructor(private readonly rate = HAND_FOLLOW_RATE) {}

  add(delta: number): void {
    this.incoming += delta;
  }

  /** Bỏ phần chưa phát (đặt lại góc nhìn, đổi mô hình, lệnh Dừng). */
  cancel(): void {
    this.incoming = 0;
    this.outgoing = 0;
  }

  /** Phần dịch chuyển cần áp trong khung hình này. */
  step(dt: number): number {
    if (this.incoming === 0 && this.outgoing === 0) return 0;
    const k = followFactor(this.rate, dt);
    const moved = this.incoming * k;
    this.incoming -= moved;
    this.outgoing += moved;
    let out = this.outgoing * k;
    this.outgoing -= out;
    if (Math.abs(this.incoming) + Math.abs(this.outgoing) < 1e-6) {
      out += this.incoming + this.outgoing;
      this.cancel();
    }
    return out;
  }
}
