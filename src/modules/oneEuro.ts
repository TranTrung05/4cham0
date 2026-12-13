/**
 * Bộ lọc One-Euro (Casiez, Roussel, Vogel — CHI 2012) cho con trỏ tay —
 * Phase 16 (Gesture Smoothness).
 *
 * Vì sao thay EMA cố định: EMA một hệ số duy nhất buộc chọn giữa "đứng yên
 * hết rung" (hệ số nặng → di chuyển nhanh bị trễ, cảm giác kéo lê) và
 * "bám tay nhanh" (hệ số nhẹ → đứng yên vẫn rung). One-Euro tự thích ứng:
 * tốc độ tay thấp thì tần số cắt thấp (lọc mạnh, hết rung), tốc độ cao thì
 * tần số cắt tăng theo (bám sát, ít trễ).
 *
 * Tham số cho tọa độ chuẩn hóa 0..1 (KHÔNG phải pixel):
 * - minCutoff 1,5 Hz: tay đứng yên, nhiễu landmark ~±0,002 bị nén mạnh;
 *   độ trễ tĩnh ~1/(2π·1,5) ≈ 0,11 s nhưng chỉ khi tay gần như không động.
 * - beta 4,0: cutoff = minCutoff + beta·|v| với v tính bằng đơn vị/giây.
 *   Tay kéo nhanh ~1 đơn vị/giây (quét nửa khung hình trong 0,5 s) →
 *   cutoff ≈ 5,5 Hz, trễ còn ~0,03 s. (Beta kiểu 0,02–0,05 trong tài liệu
 *   gốc dành cho tọa độ pixel; quy về 0..1 phải nhân ~100–200 lần.)
 * - dCutoff 1,0 Hz: lọc đạo hàm để ước lượng tốc độ không bị nhiễu giật.
 *
 * Logic thuần, không DOM — unit test được bằng Node (scripts/phase16).
 */

export const ONE_EURO_MIN_CUTOFF_HZ = 1.5;
export const ONE_EURO_BETA = 4.0;
export const ONE_EURO_DERIVATIVE_CUTOFF_HZ = 1.0;

export interface OneEuroParams {
  minCutoffHz: number;
  beta: number;
  derivativeCutoffHz: number;
}

export const DEFAULT_ONE_EURO_PARAMS: OneEuroParams = {
  minCutoffHz: ONE_EURO_MIN_CUTOFF_HZ,
  beta: ONE_EURO_BETA,
  derivativeCutoffHz: ONE_EURO_DERIVATIVE_CUTOFF_HZ,
};

/** Hệ số alpha của low-pass bậc 1 cho tần số cắt cutoffHz và bước dt giây. */
export function oneEuroAlpha(cutoffHz: number, dtSec: number): number {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
}

/** Bộ lọc One-Euro 1 chiều. Mẫu đầu tiên sau reset đi qua nguyên vẹn. */
export class OneEuroFilter1D {
  private params: OneEuroParams;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(params: Partial<OneEuroParams> = {}) {
    this.params = { ...DEFAULT_ONE_EURO_PARAMS, ...params };
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  /** Lọc một mẫu tại thời điểm tSec (giây, tăng dần). */
  filter(x: number, tSec: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = tSec;
      return x;
    }
    let dt = tSec - this.tPrev;
    // dt <= 0 (đồng hồ đứng yên/trùng timestamp) hoặc khoảng trống dài
    // (mất tay rồi thấy lại): kẹp dt để không chia 0 và không nhảy điểm —
    // khoảng trống > 0,5 s coi như bắt đầu lại từ vị trí mới.
    if (!(dt > 0)) dt = 1 / 60;
    if (dt > 0.5) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrev = tSec;
      return x;
    }
    const dxRaw = (x - this.xPrev) / dt;
    const aD = oneEuroAlpha(this.params.derivativeCutoffHz, dt);
    const dx = aD * dxRaw + (1 - aD) * this.dxPrev;
    const cutoff = this.params.minCutoffHz + this.params.beta * Math.abs(dx);
    const a = oneEuroAlpha(cutoff, dt);
    const y = a * x + (1 - a) * this.xPrev;
    this.xPrev = y;
    this.dxPrev = dx;
    this.tPrev = tSec;
    return y;
  }
}

/** Bộ lọc One-Euro cho con trỏ 3D (x, y, z độc lập, cùng tham số). */
export class PointerOneEuroFilter {
  private fx: OneEuroFilter1D;
  private fy: OneEuroFilter1D;
  private fz: OneEuroFilter1D;

  constructor(params: Partial<OneEuroParams> = {}) {
    this.fx = new OneEuroFilter1D(params);
    this.fy = new OneEuroFilter1D(params);
    this.fz = new OneEuroFilter1D(params);
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
  }

  filter(
    pointer: readonly [number, number, number],
    tSec: number,
  ): [number, number, number] {
    return [
      this.fx.filter(pointer[0], tSec),
      this.fy.filter(pointer[1], tSec),
      this.fz.filter(pointer[2], tSec),
    ];
  }
}
