/**
 * Magnetic Snap (Phase 12 — Item 1).
 * Logic THUẦN (không phụ thuộc Three.js / DOM) nên unit-test được bằng Node.
 * Xây trên Smart Snap (smartSnap.ts): trong lúc kéo, ngoài đánh giá snap
 * (snap / wrong-orientation / wrong-order / wrong-target / none) còn tính:
 * - sockets: TẤT CẢ socket tương thích của linh kiện đang kéo (đối tác nối
 *   theo findConnectorPartners — cùng type connector + compatibleWith 2 chiều),
 *   để Viewer vẽ marker sáng lên từng socket.
 * - pull: trong bán kính hút (PULL_RADIUS, lớn hơn SNAP_DISTANCE) linh kiện
 *   bị kéo mượt về đích (lerp theo PULL_STRENGTH mỗi bước kéo, không nhảy tức
 *   thời). Ngoài bán kính hoặc gần socket không tương thích → không hút.
 * - guide line: từ vị trí đang kéo tới socket tương thích gần nhất; màu lục
 *   khi snap được, đỏ khi gần socket sai (wrong-target), cyan khi đang hút.
 * - pulse: sau khi thả vào đúng vị trí, một xung xác nhận ngắn (scale phồng
 *   lên rồi về 1 trong SNAP_PULSE_DURATION_MS).
 *
 * Bán kính hút 1,0 (đơn vị tọa độ cục bộ) — đủ rộng để demo thấy rõ lực hút
 * nhưng nhỏ hơn khoảng cách giữa các cụm linh kiện xa nhau; bố cục PC/robot
 * dày (CPU–GPU 0,40) nên pull CHỈ áp dụng khi đích gần nhất là đích của chính
 * linh kiện (không bao giờ hút về đích của linh kiện khác).
 */
import type { ComponentSpec, Vec3 } from '../core/types';
import { distance3, evaluateSnap, findConnectorPartners, getPrerequisites, reachOf, type SnapEvaluation } from './smartSnap';

/** Bán kính hút từ từ: trong khoảng này linh kiện bị kéo mượt về đích. */
/**
 * Phase 19: nới bán kính hút 1,0 → 1,6; thả tay trong vùng này là tự lắp. Đây là mức
 * tối đa, linh kiện tách ra gần đích có bán kính nhỏ hơn (xem reachOf).
 */
export const PULL_RADIUS = 1.6;

/** Hệ số lerp mỗi bước kéo (0,35 = kéo về 35% quãng đường còn lại mỗi bước). */
export const PULL_STRENGTH = 0.35;

/** Lực hút ở rìa vùng hút (xa đích) và khi đã rất gần đích. */
export const PULL_STRENGTH_FAR = 0.2;
export const PULL_STRENGTH_NEAR = 0.65;

/**
 * Hệ số lerp theo khoảng cách: càng gần đích hút càng mạnh (0,2 ở rìa
 * vùng hút → 0,65 tại đích) để linh kiện tự trượt nốt vào vị trí.
 */
export function pullStrengthForDistance(distance: number, radius = PULL_RADIUS): number {
  if (!(distance >= 0) || distance >= radius) return 0;
  const t = 1 - distance / radius;
  return PULL_STRENGTH_FAR + (PULL_STRENGTH_NEAR - PULL_STRENGTH_FAR) * t;
}

/** Thời lượng xung xác nhận sau khi snap thành công (ms). */
export const SNAP_PULSE_DURATION_MS = 450;

/** Độ phồng tối đa của xung xác nhận (scale 1 → 1,18 → 1). */
export const SNAP_PULSE_MAX_SCALE = 1.18;

export interface CompatibleSocket {
  partnerId: string;
  partnerName: string;
  /** Vị trí đích của đối tác (spec.position) — marker đặt tại đây. */
  socketPosition: Vec3;
  connectorType: string;
  /** Khoảng cách từ vị trí đang kéo tới socket này. */
  distance: number;
}

export interface MagneticDragEvaluation {
  evaluation: SnapEvaluation;
  /** Mọi socket tương thích (để highlight tất cả, không chỉ socket gần nhất). */
  sockets: CompatibleSocket[];
  /** Socket tương thích gần nhất (null khi không có đối tác). */
  nearestSocket: CompatibleSocket | null;
  /** Có đang trong vùng hút về đích của chính linh kiện không. */
  shouldPull: boolean;
  /** Hệ số lerp áp dụng cho bước kéo này (0 khi không hút). */
  pullFactor: number;
  /** Vị trí đích để hút về (null khi không hút). */
  pullTarget: Vec3 | null;
  /** Có đang gần socket không tương thích / sai vị trí không (phản hồi đỏ). */
  incompatibleNear: boolean;
  /** Màu guide line: 'green' | 'red' | 'cyan' | null (null = không vẽ line). */
  guideLineColor: 'green' | 'red' | 'cyan' | null;
}

/**
 * Liệt kê mọi socket tương thích của linh kiện đang kéo, kèm khoảng cách
 * từ vị trí đang kéo (sắp xếp gần → xa). Socket = vị trí đích của đối tác
 * nối (cùng type connector + compatibleWith 2 chiều).
 */
export function listCompatibleSockets(
  dragged: ComponentSpec,
  draggedPosition: Vec3,
  allSpecs: ComponentSpec[],
): CompatibleSocket[] {
  const partners = findConnectorPartners(dragged, allSpecs);
  const sockets: CompatibleSocket[] = [];
  for (const partner of partners) {
    const type =
      dragged.connectors.find((ca) =>
        partner.connectors.some((cb) => cb.type === ca.type),
      )?.type ?? '';
    sockets.push({
      partnerId: partner.id,
      partnerName: partner.displayName,
      socketPosition: partner.position,
      connectorType: type,
      distance: distance3(draggedPosition, partner.position),
    });
  }
  sockets.sort((a, b) => a.distance - b.distance);
  return sockets;
}

/** Socket tương thích gần nhất (null khi không có đối tác nào). */
export function nearestCompatibleSocket(
  dragged: ComponentSpec,
  draggedPosition: Vec3,
  allSpecs: ComponentSpec[],
): CompatibleSocket | null {
  const sockets = listCompatibleSockets(dragged, draggedPosition, allSpecs);
  return sockets[0] ?? null;
}

/**
 * Lerp một bước về phía đích: trả về vị trí mới sau khi áp lực hút.
 * strength=0 → không đổi; strength=1 → nhảy thẳng tới đích (không dùng).
 */
export function magneticPull(current: Vec3, target: Vec3, strength: number): Vec3 {
  const s = Math.min(1, Math.max(0, strength));
  return [
    current[0] + (target[0] - current[0]) * s,
    current[1] + (target[1] - current[1]) * s,
    current[2] + (target[2] - current[2]) * s,
  ];
}

/** Hệ số scale của xung xác nhận tại thời điểm elapsedMs (0 → 1,18 → 1). */
export function snapPulseScale(elapsedMs: number): number {
  const t = Math.min(1, Math.max(0, elapsedMs / SNAP_PULSE_DURATION_MS));
  return 1 + (SNAP_PULSE_MAX_SCALE - 1) * Math.sin(Math.PI * t);
}

/**
 * Đánh giá đầy đủ một bước kéo: Smart Snap + sockets + lực hút + guide line.
 * Chỉ hút khi: đích gần nhất là đích của chính linh kiện (evaluation không
 * phải wrong-target) VÀ khoảng cách tới đích nhỏ hơn bán kính hút của nó. Gần socket sai
 * (wrong-target) → incompatibleNear=true, không hút, guide line đỏ.
 */
export function evaluateMagneticDrag(
  dragged: ComponentSpec,
  draggedPosition: Vec3,
  draggedRotation: Vec3,
  allSpecs: ComponentSpec[],
  assembledIds: Set<string>,
): MagneticDragEvaluation {
  const evaluation = evaluateSnap(dragged, draggedPosition, draggedRotation, allSpecs, assembledIds);
  const sockets = listCompatibleSockets(dragged, draggedPosition, allSpecs);
  const nearestSocket = sockets[0] ?? null;
  const incompatibleNear = evaluation.status === 'wrong-target';
  const pullRadius = reachOf(dragged, PULL_RADIUS);
  const shouldPull =
    !incompatibleNear && evaluation.distance < pullRadius && evaluation.distance > 0;
  const pullFactor = shouldPull ? pullStrengthForDistance(evaluation.distance, pullRadius) : 0;
  const pullTarget = shouldPull ? evaluation.targetPosition : null;
  let guideLineColor: MagneticDragEvaluation['guideLineColor'] = null;
  if (nearestSocket) {
    if (evaluation.status === 'snap') guideLineColor = 'green';
    else if (incompatibleNear) guideLineColor = 'red';
    else if (shouldPull) guideLineColor = 'cyan';
  }
  return { evaluation, sockets, nearestSocket, shouldPull, pullFactor, pullTarget, incompatibleNear, guideLineColor };
}

/**
 * Phase 19 — thả tay trong vùng hút là tự lắp: chưa 'snap' nhưng đang
 * trong vùng hút của đích của chính linh kiện (không sai đích, đủ đối
 * tác lắp trước) thì nâng thành 'snap' để attachToTarget tự hút nốt vị
 * trí + căn hướng về đích. Sai thứ tự/đích của linh kiện khác thì giữ
 * nguyên đánh giá gốc.
 */
export function releaseSnapEvaluation(
  dragged: ComponentSpec,
  draggedPosition: Vec3,
  draggedRotation: Vec3,
  allSpecs: ComponentSpec[],
  assembledIds: Set<string>,
): SnapEvaluation {
  const mag = evaluateMagneticDrag(dragged, draggedPosition, draggedRotation, allSpecs, assembledIds);
  const evaluation = mag.evaluation;
  if (evaluation.status === 'snap') return evaluation;
  if (!mag.shouldPull || evaluation.status === 'wrong-target') return evaluation;
  const missing = getPrerequisites(dragged, allSpecs).filter((p) => !assembledIds.has(p.id));
  if (missing.length > 0) return evaluation;
  return {
    ...evaluation,
    status: 'snap',
    missingPrerequisites: [],
    reason: `Lắp đúng: “${dragged.displayName}” tự hút vào vị trí đích.`,
  };
}
