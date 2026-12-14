/**
 * Điều khiển chiều sâu khi kéo linh kiện (Phase 19).
 * Logic THUẦN (không Three.js / DOM) nên unit-test được bằng Node.
 *
 * Quy ước dấu của depthOffset:
 * - dương: linh kiện ra GẦN người xem (về phía camera),
 * - âm: linh kiện đẩy VÀO SÂU trong màn hình (xa camera),
 * - 0: giữ nguyên mặt phẳng kéo lúc cầm.
 *
 * Lý do tồn tại: mặt phẳng kéo vuông góc camera qua điểm cầm chỉ cho phép
 * di chuyển trong mặt phẳng đó; đích lắp thường lệch chiều sâu so với vị
 * trí tách lớp nên kéo chuột/tay thuần túy không bao giờ vào đúng đích
 * (snap/hút xét khoảng cách 3D thật). Module này quy đổi mọi đường nhập
 * (lăn chuột, Shift+kéo dọc, phím Q/E, tay đưa gần/xa camera) về cùng một
 * depthOffset để Viewer áp dọc trục camera.
 */
import type { Vec3 } from '../core/types';

/** Giới hạn độ lệch chiều sâu so với mặt phẳng cầm (đơn vị tọa độ cục bộ). */
export const DEPTH_OFFSET_MIN = -4;
export const DEPTH_OFFSET_MAX = 4;

/** Một nấc lăn chuột (~100 px) đổi chiều sâu khoảng 0,22 đơn vị. */
export const WHEEL_DEPTH_PER_PIXEL = 0.0022;
/** Kẹp một sự kiện wheel tối đa ±0,5 để trackpad vuốt mạnh không nhảy vọt. */
export const WHEEL_DEPTH_MAX_PER_EVENT = 0.5;
/** Mỗi lần nhấn Q/E đổi chiều sâu 0,18 đơn vị (giữ phím để đi xa). */
export const KEY_DEPTH_STEP = 0.18;
/** Shift + kéo dọc: 100 px đổi chiều sâu 1 đơn vị. */
export const SHIFT_DRAG_DEPTH_PER_PIXEL = 0.01;
/** Tay gần/xa camera: tỉ lệ kích thước bàn tay đổi 100% → 3,2 đơn vị sâu. */
export const HAND_DEPTH_GAIN = 3.2;
/** Vùng chết tỉ lệ kích thước tay (rung nhẹ không làm linh kiện trôi sâu). */
export const HAND_DEPTH_DEADBAND = 0.03;

export function clampDepthOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(DEPTH_OFFSET_MAX, Math.max(DEPTH_OFFSET_MIN, value));
}

/**
 * Lăn chuột → độ đổi chiều sâu. Lăn LÊN (deltaY âm) kéo linh kiện ra gần
 * người xem (+), lăn XUỐNG đẩy vào sâu (−) — cùng cảm giác zoom vào/ra.
 * deltaMode: 0 = pixel, 1 = dòng (~33 px/dòng), 2 = trang (~400 px).
 */
export function wheelDepthDelta(deltaY: number, deltaMode = 0): number {
  if (!Number.isFinite(deltaY) || deltaY === 0) return 0;
  const px = deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 400 : deltaY;
  const delta = -px * WHEEL_DEPTH_PER_PIXEL;
  return Math.min(WHEEL_DEPTH_MAX_PER_EVENT, Math.max(-WHEEL_DEPTH_MAX_PER_EVENT, delta));
}

/**
 * Phím chiều sâu: Q / PageDown đẩy VÀO SÂU (−), E / PageUp kéo RA GẦN (+).
 * Trả về 0 cho phím khác. Nhận cả event.code lẫn event.key.
 */
export function keyDepthDelta(codeOrKey: string): number {
  switch (codeOrKey) {
    case 'KeyQ':
    case 'q':
    case 'Q':
    case 'PageDown':
      return -KEY_DEPTH_STEP;
    case 'KeyE':
    case 'e':
    case 'E':
    case 'PageUp':
      return KEY_DEPTH_STEP;
    default:
      return 0;
  }
}

/**
 * Shift + kéo dọc chuột: kéo XUỐNG đẩy vào sâu (−), kéo LÊN kéo ra gần (+).
 */
export function shiftDragDepthDelta(dyPx: number): number {
  if (!Number.isFinite(dyPx)) return 0;
  return -dyPx * SHIFT_DRAG_DEPTH_PER_PIXEL;
}

/**
 * Chiều sâu từ kích thước bàn tay: tay đưa GẦN camera hơn lúc cầm thì bàn
 * tay trông to hơn (spread tăng) → linh kiện ra gần (+); đẩy tay XA camera
 * thì spread nhỏ lại → linh kiện vào sâu (−). startSpread là kích thước
 * tay tại thời điểm bắt đầu cầm; currentSpread là hiện tại (cùng đơn vị,
 * vd khoảng cách cổ tay→khớp MCP trung bình, chuẩn hóa 0..1).
 */
export function handDepthOffset(startSpread: number, currentSpread: number): number {
  if (!(startSpread > 0) || !(currentSpread > 0)) return 0;
  const ratio = currentSpread / startSpread - 1;
  if (Math.abs(ratio) < HAND_DEPTH_DEADBAND) return 0;
  const effective = ratio - Math.sign(ratio) * HAND_DEPTH_DEADBAND;
  return clampDepthOffset(effective * HAND_DEPTH_GAIN);
}

/**
 * Áp depthOffset vào một vị trí: dịch dọc trục camera. cameraForward là
 * vector đơn vị hướng TỪ camera VÀO cảnh (hướng nhìn); offset dương dịch
 * ngược hướng đó (về phía camera).
 */
export function applyDepthOffset(base: Vec3, cameraForward: Vec3, depthOffset: number): Vec3 {
  const d = clampDepthOffset(depthOffset);
  return [
    base[0] - cameraForward[0] * d,
    base[1] - cameraForward[1] * d,
    base[2] - cameraForward[2] * d,
  ];
}
