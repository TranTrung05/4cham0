/**
 * Smart Snap (Phase 3 — master prompt §14).
 * Logic THUẦN (không phụ thuộc Three.js / DOM) nên unit-test được bằng Node:
 * nhận diện connector khi linh kiện được kéo tới gần vị trí đích, theo 5 tiêu chí:
 * Position (khoảng cách tới vị trí đích) + Rotation (sai lệch góc xoay so với đích) +
 * Normal/Direction (hướng connector — suy ra từ vector offset của connector so với
 * tâm linh kiện, chỉ xét khi offset đủ dài để có hướng rõ ràng) + Connector Type
 * (cặp connector cùng type) + Compatibility (compatibleWith 2 chiều, theo
 * Connection Engine).
 *
 * NGƯỠNG HÚT — kế thừa scene-dragon.js `_tryMagneticSnap`: `dist < 0.58` (đơn vị
 * tọa độ cục bộ của root model, cùng hệ với spec.position). Giữ nguyên 0,58.
 *
 * Vấn đề dữ liệu: bố cục PC/robot rất dày — CPU cách SSD 0,39, bàn tay cách cẳng tay
 * 0,42 (đều < 0,58) — nên các "vùng hút" chồng nhau. Vì vậy snap KHÔNG chỉ kiểm tra
 * "gần đích của mình", mà chọn ĐÍCH GẦN NHẤT trong tất cả linh kiện cùng mô hình:
 * nếu đích gần nhất là của linh kiện khác → trạng thái `wrong-target` (cảnh báo
 * sai loại/không tương thích, KHÔNG tự gắn). Linh kiện chỉ được tính là "đã lắp"
 * khi snap đúng connector tương thích của chính nó.
 *
 * Các trạng thái trả về:
 * - `snap`: đủ điều kiện — Viewer chạy animation hút vào + highlight xanh lá.
 * - `wrong-orientation`: gần đúng vị trí nhưng xoay lệch quá ngưỡng
 *   ORIENTATION_TOLERANCE_RAD (0,7 rad ≈ 40°) hoặc hướng connector ngược rõ rệt —
 *   cảnh báo vàng, KHÔNG snap; người dùng xoay lại (gizmo Xoay / nhập số) rồi thử lại.
 *   Ngưỡng 0,7 đủ rộng để mọi tư thế tách lớp (scatteredRotationY tối đa 0,6) đều
 *   snap được ngay khi kéo về, nhưng xoay sai 90° thì bị chặn.
 * - `wrong-order`: đúng vị trí + đúng hướng nhưng đối tác lắp trước (connector có
 *   assemblyOrder nhỏ hơn) chưa lắp — cảnh báo vàng, ghi rõ linh kiện còn thiếu.
 * - `wrong-target`: đích gần nhất thuộc về linh kiện khác (sai vị trí/sai loại) —
 *   cảnh báo đỏ/cam, KHÔNG gắn.
 * - `none`: chưa gần đích nào.
 */
import type { ComponentSpec, Vec3 } from '../core/types';

/** Ngưỡng hút (kế thừa scene-dragon.js: `dist < 0.58`). */
/** Phase 19: nới ngưỡng hút 0,58 → 0,9 để lắp dễ (gần đích là tính lắp). */
export const SNAP_DISTANCE = 0.9;

/** Đích khác phải gần hơn 60% khoảng cách tới đích của mình mới tính là kéo nhầm chỗ. */
export const WRONG_TARGET_RATIO = 0.6;
/** Trong khoảng này thì luôn tính là đang ở đúng đích của mình. */
export const OWN_TARGET_RADIUS = 0.2;

/**
 * Vùng hút chỉ phủ tối đa 60% quãng đường từ vị trí tách lớp về đích. Thiếu giới hạn
 * này, linh kiện tách ra gần đích đã nằm sẵn trong vùng hút và chỉ nhích nhẹ là tự lắp.
 */
export const SCATTER_REACH_RATIO = 0.6;
export const MIN_REACH = 0.35;

/** Bán kính hút/lắp lớn nhất cho phép của một linh kiện, không vượt quá `limit`. */
export function reachOf(spec: ComponentSpec, limit: number): number {
  const travel = distance3(spec.scatteredPosition, spec.position);
  // Linh kiện nền không rời chỗ khi tách lớp nên không cần giới hạn.
  if (travel < 0.01) return limit;
  return Math.min(limit, Math.max(MIN_REACH, travel * SCATTER_REACH_RATIO));
}

/** Sai lệch góc xoay tối đa vẫn cho snap (0,7 rad ≈ 40°). */
/** Phase 19: nới dung sai góc 0,7 → 1,05 rad (~60°), thả gần đích tự căn hướng. */
export const ORIENTATION_TOLERANCE_RAD = 1.05;

/** Độ dài offset connector tối thiểu để hướng connector được tính là rõ ràng. */
export const MIN_DIRECTION_LENGTH = 0.3;

/** Tích vô hướng tối đa cho phép giữa hai hướng connector đối tác (âm = đối nhau). */
export const MAX_NORMAL_DOT = 0.5;

export type SnapStatus = 'snap' | 'wrong-orientation' | 'wrong-order' | 'wrong-target' | 'none';

export interface SnapEvaluation {
  status: SnapStatus;
  /** Khoảng cách từ vị trí đang kéo tới vị trí đích của chính linh kiện. */
  distance: number;
  /** Sai lệch góc xoay lớn nhất theo một trục (radian) so với góc đích. */
  rotationErrorRad: number;
  /** Vị trí đích (spec.position) — animation hút vào dùng điểm này. */
  targetPosition: Vec3;
  /** Góc xoay đích (spec.rotation) — animation hút vào dùng góc này. */
  targetRotation: Vec3;
  /** Đối tác lắp trước còn thiếu (tên hiển thị) — chỉ có khi status = wrong-order. */
  missingPrerequisites: string[];
  /** Linh kiện đang chiếm đích gần nhất — chỉ có khi status = wrong-target. */
  wrongTargetId?: string;
  wrongTargetName?: string;
  /** Thông báo tiếng Việt để hiển thị cho người dùng. */
  reason: string;
}

export function distance3(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Sai lệch góc lớn nhất theo một trục, chuẩn hóa hiệu về [-π, π]. */
export function rotationError(a: Vec3, b: Vec3): number {
  let max = 0;
  for (let i = 0; i < 3; i++) {
    let d = a[i] - b[i];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    max = Math.max(max, Math.abs(d));
  }
  return max;
}

function rotateVec(v: Vec3, rot: Vec3): Vec3 {
  const [x, y, z] = v;
  const [rx, ry, rz] = rot;
  // Xoay quanh X, rồi Y, rồi Z (khớp THREE.Euler mặc định 'XYZ').
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x * cy + z1 * sy;
  const z2 = -x * sy + z1 * cy;
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x3 = x2 * cz - y1 * sz;
  const y3 = x2 * sz + y1 * cz;
  return [x3, y3, z2];
}

function normalize(v: Vec3): Vec3 | null {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len < MIN_DIRECTION_LENGTH) return null;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Đối tác nối của một linh kiện: cùng type connector + compatibleWith 2 chiều
 * (cùng quy tắc với ConnectionEngine.findConnection, viết lại trên dữ liệu thuần).
 */
export function findConnectorPartners(
  spec: ComponentSpec,
  allSpecs: ComponentSpec[],
): ComponentSpec[] {
  const partners: ComponentSpec[] = [];
  for (const other of allSpecs) {
    if (other.id === spec.id) continue;
    if (!spec.compatibleWith.includes(other.id) || !other.compatibleWith.includes(spec.id)) continue;
    const sharesType = spec.connectors.some((ca) =>
      other.connectors.some((cb) => cb.type === ca.type && ca.compatibleWith.includes(other.id) && cb.compatibleWith.includes(spec.id)),
    );
    if (sharesType) partners.push(other);
  }
  return partners;
}

/** Đối tác phải lắp trước: connector partner có assemblyOrder nhỏ hơn. */
export function getPrerequisites(spec: ComponentSpec, allSpecs: ComponentSpec[]): ComponentSpec[] {
  return findConnectorPartners(spec, allSpecs).filter((p) => p.assemblyOrder < spec.assemblyOrder);
}

/**
 * Hướng connector của linh kiện có "ngược rõ rệt" với đối tác không.
 * Hướng = vector offset của connector (đã xoay theo rotation hiện tại của linh kiện),
 * chuẩn hóa. Chỉ kết luận khi cả hai phía đều có hướng rõ ràng (offset ≥ 0,3);
 * nếu một phía offset quá ngắn (vd: chân CPU chỉ lệch 0,05) thì bỏ qua kiểm tra
 * hướng — góc xoay tổng thể đã kiểm tra ở trên. Trả về true khi hai hướng gần như
 * cùng chiều (dot > 0,5) thay vì đối nhau — dấu hiệu linh kiện đang úp ngược.
 */
export function hasOpposingNormal(
  spec: ComponentSpec,
  rotation: Vec3,
  partner: ComponentSpec,
  partnerRotation: Vec3,
): boolean {
  for (const ca of spec.connectors) {
    if (!ca.compatibleWith.includes(partner.id)) continue;
    for (const cb of partner.connectors) {
      if (cb.type !== ca.type || !cb.compatibleWith.includes(spec.id)) continue;
      const dirA = normalize(rotateVec(ca.position, rotation));
      const dirB = normalize(rotateVec(cb.position, partnerRotation));
      if (!dirA || !dirB) return false;
      return dot(dirA, dirB) > MAX_NORMAL_DOT;
    }
  }
  return false;
}

/**
 * Đánh giá một vị trí/góc xoay đang kéo của linh kiện.
 * `assembledIds` là tập linh kiện đang ở trạng thái đã lắp (để kiểm tra thứ tự).
 */
export function evaluateSnap(
  dragged: ComponentSpec,
  draggedPosition: Vec3,
  draggedRotation: Vec3,
  allSpecs: ComponentSpec[],
  assembledIds: Set<string>,
): SnapEvaluation {
  const base: Omit<SnapEvaluation, 'status' | 'reason'> = {
    distance: distance3(draggedPosition, dragged.position),
    rotationErrorRad: rotationError(draggedRotation, dragged.rotation),
    targetPosition: dragged.position,
    targetRotation: dragged.rotation,
    missingPrerequisites: [],
  };

  // Đích gần nhất trong tất cả linh kiện cùng mô hình (kể cả chính nó).
  let nearest: ComponentSpec = dragged;
  let nearestDist = base.distance;
  for (const other of allSpecs) {
    if (other.id === dragged.id) continue;
    const d = distance3(draggedPosition, other.position);
    if (d < nearestDist) {
      nearest = other;
      nearestDist = d;
    }
  }

  // Kéo tới gần đích của linh kiện KHÁC → sai vị trí / sai loại: cảnh báo, không gắn.
  // Hai đích sát nhau (SSD nằm ngay trên mainboard) thì không thể đòi đích của mình phải
  // gần nhất: chỉ báo sai khi đích khác gần hơn hẳn và linh kiện chưa sát đích của nó.
  const clearlyElsewhere =
    nearestDist < base.distance * WRONG_TARGET_RATIO && base.distance > OWN_TARGET_RADIUS;
  if (nearest.id !== dragged.id && nearestDist < SNAP_DISTANCE && clearlyElsewhere) {
    return {
      ...base,
      status: 'wrong-target',
      wrongTargetId: nearest.id,
      wrongTargetName: nearest.displayName,
      reason:
        `Vị trí này dành cho “${nearest.displayName}”, không phù hợp với “${dragged.displayName}”. ` +
        `Kéo “${dragged.displayName}” về vị trí đích của nó (khung ghost màu lục).`,
    };
  }

  // Chưa gần đích nào.
  if (base.distance >= reachOf(dragged, SNAP_DISTANCE)) {
    return { ...base, status: 'none', reason: '' };
  }

  // Gần đích của chính nó: kiểm tra hướng (góc xoay + normal connector).
  if (base.rotationErrorRad > ORIENTATION_TOLERANCE_RAD) {
    return {
      ...base,
      status: 'wrong-orientation',
      reason:
        `“${dragged.displayName}” đã gần đúng vị trí nhưng xoay lệch ` +
        `${Math.round((base.rotationErrorRad * 180) / Math.PI)}° so với góc đích. ` +
        `Xoay lại (chế độ Xoay / nhập góc ở panel phải) rồi kéo vào.`,
    };
  }
  const partners = findConnectorPartners(dragged, allSpecs);
  for (const partner of partners) {
    if (assembledIds.has(partner.id) && hasOpposingNormal(dragged, draggedRotation, partner, partner.rotation)) {
      return {
        ...base,
        status: 'wrong-orientation',
        reason:
          `“${dragged.displayName}” đang úp ngược so với “${partner.displayName}” ` +
          `(hướng connector không đối nhau). Xoay lại rồi kéo vào.`,
      };
    }
  }

  // Kiểm tra thứ tự: đối tác lắp trước còn thiếu.
  const missing = getPrerequisites(dragged, allSpecs).filter((p) => !assembledIds.has(p.id));
  if (missing.length > 0) {
    return {
      ...base,
      status: 'wrong-order',
      missingPrerequisites: missing.map((p) => p.displayName),
      reason:
        `Chưa lắp được “${dragged.displayName}”: phải lắp trước ` +
        `${missing.map((p) => `“${p.displayName}”`).join(', ')}.`,
    };
  }

  return {
    ...base,
    status: 'snap',
    reason: `Lắp đúng: “${dragged.displayName}” khớp với vị trí đích.`,
  };
}
