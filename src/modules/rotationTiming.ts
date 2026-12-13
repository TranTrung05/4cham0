/**
 * Rotation Timing — thời gian xoay mô hình mượt (Phase 10, logic THUẦN).
 * Logic THUẦN (không Three.js / DOM / mạng) nên unit-test được bằng Node.
 * AppShell + Viewer dùng chung các hằng số này để tính thời lượng tween xoay.
 *
 * - Xoay thường: thời gian tỉ lệ góc xoay (45° ~ 300 ms, 360° ~ 1200 ms,
 *   kẹp tối đa 1500 ms) — giữ đúng công thức Phase 6.
 * - Xoay chậm ("xoay 360 chậm", "xoay chậm một vòng"): một vòng đầy đủ mất
 *   ~6 giây để khán giả theo dõi được từng linh kiện khi xoay; tối thiểu 3 giây
 *   cho góc nhỏ. Dừng được giữa chừng bằng lệnh "Dừng lại" (stop_animation).
 */

/** Một vòng xoay chậm đầy đủ mất 6 giây. */
export const SLOW_FULL_TURN_MS = 6000;

/** Xoay chậm tối thiểu 3 giây (góc nhỏ cũng phải đủ chậm để thấy rõ). */
export const SLOW_MIN_MS = 3000;

/** Xoay thường: tối thiểu 300 ms, tối đa 1500 ms (công thức Phase 6). */
export const NORMAL_MIN_MS = 300;
export const NORMAL_MAX_MS = 1500;

/**
 * Thời gian xoay (ms) cho một góc (radian).
 * @param angleRad góc xoay (radian, lấy trị tuyệt đối).
 * @param slow true = xoay chậm (một vòng ~6 giây), false = xoay thường.
 */
export function rotationDurationMs(angleRad: number, slow = false): number {
  const turns = Math.abs(angleRad) / (Math.PI * 2);
  if (slow) {
    return Math.max(SLOW_MIN_MS, turns * SLOW_FULL_TURN_MS);
  }
  return Math.min(NORMAL_MAX_MS, Math.max(NORMAL_MIN_MS, turns * 1200));
}
