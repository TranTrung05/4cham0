/**
 * Model Movement Controller (module 13/18 mở rộng, Phase 6 — master prompt §24).
 * Logic THUẦN (không Three.js / DOM / mạng) nên unit-test được bằng Node.
 *
 * Phân biệt RÕ 3 loại chuyển động — controller này chỉ loại "mô hình / linh kiện
 * thực sự di chuyển trong không gian", KHÔNG phải camera di chuyển quanh mô hình:
 * - 'camera': camera di chuyển quanh mô hình (OrbitControls / CameraController /
 *   zoom / preset view) — mô hình đứng yên, chỉ góc nhìn đổi.
 * - 'model': TOÀN BỘ mô hình (root) dời vị trí trong không gian (nút giao diện,
 *   kéo mô hình ở chế độ di chuyển, giọng nói move_model, WASD, kịch bản).
 * - 'component': MỘT linh kiện dời vị trí riêng (kéo/thả Phase 3, gizmo, giọng
 *   nói move_component) — mô hình và camera đứng yên.
 * Mọi thao tác đều ghi lại "loại đang di chuyển" để UI phản hồi đúng loại
 * (describeLastMovement) — không nhầm camera với mô hình.
 *
 * Giới hạn vị trí hợp lý (khung làm việc quanh bàn lab, đơn vị tọa độ cục bộ):
 * mô hình kẹp trong x/z ±4, y −1..3; linh kiện kẹp trong x/z ±6, y −1..4.
 * Vượt giới hạn → kẹp lại + báo `clamped: true` (không dời ra khỏi tầm nhìn).
 * Bước di chuyển mặc định 0,5 đơn vị (khớp lệnh giọng nói Phase 4).
 * Di chuyển liên tục (giữ nút): tick() một bước mỗi lần gọi; startContinuous
 * chạy tick theo interval, stop() dừng ngay (nút Dừng / lệnh "Dừng lại").
 */
import type { Vec3 } from '../core/types';

export type MoveDirection = 'forward' | 'back' | 'left' | 'right' | 'up' | 'down';

export type MovementKind = 'camera' | 'model' | 'component';

/** Bước di chuyển mặc định cho một lần bấm / một lệnh (đơn vị tọa độ). */
export const MOVE_STEP = 0.5;

/** Giới hạn vị trí mô hình (root) trong không gian làm việc. */
export const MODEL_MOVE_BOUNDS = { minX: -4, maxX: 4, minY: -1, maxY: 3, minZ: -4, maxZ: 4 };

/** Giới hạn vị trí một linh kiện khi di chuyển riêng. */
export const COMPONENT_MOVE_BOUNDS = { minX: -6, maxX: 6, minY: -1, maxY: 4, minZ: -6, maxZ: 6 };

export interface MoveBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const DIRECTION_LABELS_VI: Record<MoveDirection, string> = {
  forward: 'về phía trước',
  back: 'về phía sau',
  left: 'sang trái',
  right: 'sang phải',
  up: 'lên trên',
  down: 'xuống dưới',
};

/** Vector dịch chuyển cho một hướng (trước = −Z, sau = +Z, trái/phải = ∓/±X, lên/xuống = ±Y). */
export function directionDelta(direction: MoveDirection, step = MOVE_STEP): Vec3 {
  switch (direction) {
    case 'forward':
      return [0, 0, -step];
    case 'back':
      return [0, 0, step];
    case 'left':
      return [-step, 0, 0];
    case 'right':
      return [step, 0, 0];
    case 'up':
      return [0, step, 0];
    case 'down':
      return [0, -step, 0];
    default:
      return [0, 0, 0];
  }
}

/** Cộng delta vào vị trí rồi kẹp trong giới hạn; trả vị trí mới + cờ đã kẹp. */
export function clampToBounds(
  position: Vec3,
  bounds: MoveBounds,
): { position: Vec3; clamped: boolean } {
  const x = Math.min(bounds.maxX, Math.max(bounds.minX, position[0]));
  const y = Math.min(bounds.maxY, Math.max(bounds.minY, position[1]));
  const z = Math.min(bounds.maxZ, Math.max(bounds.minZ, position[2]));
  return {
    position: [x, y, z],
    clamped: x !== position[0] || y !== position[1] || z !== position[2],
  };
}

/** Interface cấu trúc tối thiểu mà controller cần — Viewer thật hoặc fake trong test. */
export interface MovementPort {
  getModelPosition(): Vec3;
  setModelPosition(position: Vec3): void;
  getComponentPosition(componentId: string): Vec3 | null;
  setComponentPosition(componentId: string, position: Vec3): boolean;
  /** Đưa mô hình + mọi linh kiện về vị trí lắp ráp gốc (reset). */
  resetModelTransform(): void;
}

export interface MovementRecord {
  kind: MovementKind;
  /** id linh kiện khi kind = 'component'; null khi là mô hình/camera. */
  targetId: string | null;
  direction: MoveDirection;
  position: Vec3;
  clamped: boolean;
  at: number;
}

export interface MoveResult {
  position: Vec3;
  /** true khi vị trí yêu cầu vượt giới hạn và đã bị kẹp lại. */
  clamped: boolean;
}

export class ModelMovementController {
  private continuousTimer: ReturnType<typeof setInterval> | null = null;
  private continuousDirection: MoveDirection | null = null;
  private lastMovement: MovementRecord | null = null;

  constructor(private port: MovementPort) {}

  /** Di chuyển TOÀN BỘ mô hình một (hoặc nhiều) bước theo hướng; kẹp trong giới hạn. */
  moveModel(direction: MoveDirection, steps = 1): MoveResult {
    const delta = directionDelta(direction, MOVE_STEP * steps);
    const current = this.port.getModelPosition();
    const next: Vec3 = [current[0] + delta[0], current[1] + delta[1], current[2] + delta[2]];
    const clamped = clampToBounds(next, MODEL_MOVE_BOUNDS);
    this.port.setModelPosition(clamped.position);
    this.record('model', null, direction, clamped.position, clamped.clamped);
    return clamped;
  }

  /** Di chuyển MỘT linh kiện một (hoặc nhiều) bước theo hướng; kẹp trong giới hạn. */
  moveComponent(componentId: string, direction: MoveDirection, steps = 1): (MoveResult & { ok: boolean }) | null {
    const current = this.port.getComponentPosition(componentId);
    if (!current) return null;
    const delta = directionDelta(direction, MOVE_STEP * steps);
    const next: Vec3 = [current[0] + delta[0], current[1] + delta[1], current[2] + delta[2]];
    const clamped = clampToBounds(next, COMPONENT_MOVE_BOUNDS);
    const ok = this.port.setComponentPosition(componentId, clamped.position);
    if (!ok) return { ok: false, position: current, clamped: false };
    this.record('component', componentId, direction, clamped.position, clamped.clamped);
    return { ok: true, ...clamped };
  }

  /**
   * Bắt đầu di chuyển liên tục mô hình theo hướng (giữ nút giao diện):
   * một bước ngay lập tức rồi một bước mỗi `intervalMs`. False khi đã đang chạy.
   */
  startContinuous(direction: MoveDirection, intervalMs = 200): boolean {
    if (this.continuousTimer !== null) return false;
    this.continuousDirection = direction;
    this.tick();
    this.continuousTimer = setInterval(() => this.tick(), intervalMs);
    return true;
  }

  /** Một bước di chuyển liên tục (dùng bởi interval; test gọi trực tiếp). */
  tick(): void {
    if (!this.continuousDirection) return;
    this.moveModel(this.continuousDirection);
  }

  /** Dừng di chuyển liên tục ngay lập tức (nút Dừng / lệnh "Dừng lại"). */
  stop(): boolean {
    if (this.continuousTimer === null) return false;
    clearInterval(this.continuousTimer);
    this.continuousTimer = null;
    this.continuousDirection = null;
    return true;
  }

  isMoving(): boolean {
    return this.continuousTimer !== null;
  }

  /** Đưa mô hình về vị trí gốc (0,0,0) + dừng di chuyển liên tục. */
  reset(): void {
    this.stop();
    this.port.resetModelTransform();
    this.lastMovement = null;
  }

  getModelPosition(): Vec3 {
    return this.port.getModelPosition();
  }

  /** Thao tác di chuyển gần nhất (để UI phản hồi đúng loại đang di chuyển). */
  getLastMovement(): MovementRecord | null {
    return this.lastMovement;
  }

  /** Ghi nhận một thao tác di chuyển của CAMERA (do CameraController/Viewer báo về). */
  noteCameraMovement(direction: MoveDirection, label?: string): void {
    this.lastMovement = {
      kind: 'camera',
      targetId: null,
      direction,
      position: this.port.getModelPosition(),
      clamped: false,
      at: Date.now(),
    };
    void label;
  }

  /** Câu mô tả đúng loại đang di chuyển (camera / mô hình / linh kiện). */
  describeLastMovement(): string {
    const record = this.lastMovement;
    if (!record) return 'Chưa di chuyển gì — mô hình và camera đang đứng yên.';
    const dir = DIRECTION_LABELS_VI[record.direction];
    const clampNote = record.clamped ? ' (đã chạm giới hạn vị trí, không đi xa hơn được)' : '';
    if (record.kind === 'camera') {
      return `Đang di chuyển CAMERA ${dir} quanh mô hình — mô hình đứng yên, chỉ góc nhìn đổi.${clampNote}`;
    }
    if (record.kind === 'model') {
      return `Đang di chuyển MÔ HÌNH ${dir} trong không gian — camera đứng yên.${clampNote}`;
    }
    return `Đang di chuyển LINH KIỆN “${record.targetId}” ${dir} — mô hình và camera đứng yên.${clampNote}`;
  }

  private record(
    kind: MovementKind,
    targetId: string | null,
    direction: MoveDirection,
    position: Vec3,
    clamped: boolean,
  ): void {
    this.lastMovement = { kind, targetId, direction, position, clamped, at: Date.now() };
  }
}
