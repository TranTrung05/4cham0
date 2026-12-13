/**
 * Tool Calling — định nghĩa + kiểm tra (validate) lệnh có cấu trúc (Phase 4, master prompt §20).
 * Logic THUẦN (không Three.js / DOM) nên unit-test được bằng Node.
 *
 * Nguyên tắc: AI/engine chỉ trả về lệnh có cấu trúc; Engine mới là nơi thực thi.
 * Mọi lệnh phải qua `validateToolCall` trước khi thực thi — kiểm tra: tên công cụ
 * có trong danh sách cho phép, tham số hợp lệ, target ID tồn tại, linh kiện thuộc
 * mô hình đang mở, trạng thái mô hình cho phép hành động. Lệnh không hợp lệ thì
 * từ chối + giải thích, KHÔNG thực thi, KHÔNG báo thành công giả.
 */
import type { ModelId } from '../core/types';
import type { StructuredToolCall, ToolName } from './intentParser';

/** Đúng 19 công cụ cho phép — mọi lệnh ngoài danh sách này đều bị từ chối. */
export const TOOL_DEFINITIONS: Record<ToolName, { description: string; needsComponent: boolean }> = {
  select_component: { description: 'Chọn một linh kiện (highlight xanh dương)', needsComponent: true },
  zoom_model: { description: 'Phóng to / thu nhỏ toàn mô hình', needsComponent: false },
  zoom_component: { description: 'Phóng to một linh kiện (tập trung camera vào linh kiện)', needsComponent: true },
  rotate_model: { description: 'Xoay toàn mô hình quanh trục Y', needsComponent: false },
  rotate_component: { description: 'Xoay một linh kiện quanh trục Y', needsComponent: true },
  move_model: { description: 'Di chuyển toàn mô hình theo hướng', needsComponent: false },
  move_component: { description: 'Di chuyển một linh kiện theo hướng', needsComponent: true },
  reset_model: { description: 'Đưa mô hình + camera về vị trí ban đầu', needsComponent: false },
  show_component: { description: 'Hiện lại một linh kiện đang ẩn', needsComponent: true },
  hide_component: { description: 'Ẩn một linh kiện', needsComponent: true },
  start_assembly: { description: 'Lắp ráp toàn bộ / tách lớp toàn bộ mô hình', needsComponent: false },
  snap_component: { description: 'Lắp một linh kiện vào đúng vị trí đích (animation hút vào)', needsComponent: true },
  remove_component: { description: 'Tháo một linh kiện về vị trí chờ lắp', needsComponent: true },
  validate_assembly: { description: 'Chạy Validation Engine kiểm tra lắp ráp', needsComponent: false },
  complete_assembly: { description: 'Hoàn thiện mô hình (chỉ khi validation đạt)', needsComponent: false },
  start_animation: { description: 'Cho mô hình chạy / trình diễn', needsComponent: false },
  stop_animation: { description: 'Dừng chuyển động đang chạy', needsComponent: false },
  explain_component: { description: 'Giải thích chức năng + kết nối của một linh kiện', needsComponent: true },
  get_assembly_status: { description: 'Hỏi trạng thái lắp ráp (thiếu / tiếp theo / hướng dẫn / cấu tạo)', needsComponent: false },
};

/** Trạng thái thật của mô hình mà validator cần (do AppShell cung cấp). */
export interface ToolValidationContext {
  currentModelId: ModelId | null;
  currentModelName: string | null;
  selectedId: string | null;
  componentExists(componentId: string): boolean;
  componentModelId(componentId: string): ModelId | null;
  componentDisplayName(componentId: string): string | null;
  isAssembled(componentId: string): boolean;
  isVisible(componentId: string): boolean;
  isRunning(): boolean;
  isAnimating(): boolean;
  assembledCount(): number;
  totalCount(): number;
}

export type ToolValidationResult = { ok: true } | { ok: false; reason: string };

function reject(reason: string): ToolValidationResult {
  return { ok: false, reason };
}

/** Kiểm tra một lệnh có cấu trúc trước khi thực thi. */
export function validateToolCall(call: StructuredToolCall, ctx: ToolValidationContext): ToolValidationResult {
  const def = TOOL_DEFINITIONS[call.tool];
  if (!def) return reject(`Công cụ “${String(call.tool)}” không nằm trong danh sách cho phép — lệnh bị từ chối.`);
  if (!ctx.currentModelId) {
    return reject('Chưa mở mô hình nào — hãy mở một mô hình trong Thư viện trước rồi ra lệnh lại.');
  }

  if (def.needsComponent) {
    if (!call.componentId) {
      return reject(`Lệnh “${call.tool}” cần chỉ rõ linh kiện — hãy nói tên linh kiện (vd: CPU, mũi tàu) hoặc chọn linh kiện trước rồi nói “bộ phận này”.`);
    }
    if (!ctx.componentExists(call.componentId)) {
      return reject(`Không có linh kiện nào có id “${call.componentId}” — lệnh bị từ chối.`);
    }
    const ownerModel = ctx.componentModelId(call.componentId);
    if (ownerModel && ownerModel !== ctx.currentModelId) {
      const modelNames: Record<ModelId, string> = {
        train: 'Tàu cao tốc',
        bridge: 'Cầu Rồng',
        robot: 'Robot',
        pc: 'PC',
      };
      const name = ctx.componentDisplayName(call.componentId) ?? call.componentId;
      return reject(
        `“${name}” thuộc mô hình ${modelNames[ownerModel]}, còn mô hình đang mở là ${ctx.currentModelName ?? ctx.currentModelId} — hãy mở mô hình ${modelNames[ownerModel]} rồi ra lệnh lại.`,
      );
    }
  }

  if (call.angleRad !== undefined && !Number.isFinite(call.angleRad)) {
    return reject('Góc xoay không hợp lệ — lệnh bị từ chối.');
  }
  if (
    (call.tool === 'rotate_model' || call.tool === 'rotate_component') &&
    call.angleRad !== undefined &&
    Math.abs(call.angleRad) > Math.PI * 4
  ) {
    return reject('Góc xoay quá lớn (tối đa 720°) — lệnh bị từ chối.');
  }
  if (call.tool === 'zoom_model' && call.direction !== 'in' && call.direction !== 'out') {
    return reject('Lệnh phóng to/thu nhỏ mô hình cần hướng “in” (phóng to) hoặc “out” (thu nhỏ).');
  }
  if (
    (call.tool === 'move_model' || call.tool === 'move_component') &&
    !['forward', 'back', 'left', 'right', 'up', 'down'].includes(call.direction ?? '')
  ) {
    return reject('Lệnh di chuyển cần hướng: trước / sau / trái / phải / lên / xuống.');
  }
  if (call.tool === 'start_assembly' && call.mode !== 'assemble' && call.mode !== 'scatter') {
    return reject('Lệnh lắp ráp cần chế độ “assemble” (lắp ráp) hoặc “scatter” (tách lớp).');
  }

  if (call.componentId) {
    const name = ctx.componentDisplayName(call.componentId) ?? call.componentId;
    switch (call.tool) {
      case 'snap_component':
        if (ctx.isAssembled(call.componentId)) {
          return reject(`“${name}” đã lắp đúng vị trí rồi — không cần lắp lại.`);
        }
        break;
      case 'remove_component':
        if (!ctx.isAssembled(call.componentId)) {
          return reject(`“${name}” đang ở vị trí chờ lắp rồi — không cần tháo.`);
        }
        break;
      case 'hide_component':
        if (!ctx.isVisible(call.componentId)) {
          return reject(`“${name}” đang ẩn rồi.`);
        }
        break;
      case 'show_component':
        if (ctx.isVisible(call.componentId)) {
          return reject(`“${name}” đang hiện rồi — không cần hiện lại.`);
        }
        break;
      case 'zoom_component':
      case 'rotate_component':
      case 'move_component':
        if (!ctx.isVisible(call.componentId)) {
          return reject(`“${name}” đang ẩn — hãy hiện lại rồi ra lệnh tiếp.`);
        }
        break;
      default:
        break;
    }
  }

  switch (call.tool) {
    case 'start_animation':
      if (ctx.isRunning()) return reject('Mô hình đang chạy rồi — hãy nói “Dừng lại” trước nếu muốn chạy lại từ đầu.');
      break;
    case 'stop_animation':
      if (!ctx.isRunning() && !ctx.isAnimating()) {
        return reject('Không có chuyển động nào đang chạy để dừng.');
      }
      break;
    default:
      break;
  }

  return { ok: true };
}

/** Mô tả ngắn gọn một lệnh bằng tiếng Việt (dùng cho lịch sử lệnh + "Đang..."). */
export function describeAction(call: StructuredToolCall, entityName?: string): string {
  const name = entityName ? `“${entityName}”` : 'linh kiện';
  const deg = call.angleRad !== undefined ? ` ${Math.round((call.angleRad * 180) / Math.PI)}°` : '';
  const dirText: Record<string, string> = {
    forward: 'về phía trước',
    back: 'về phía sau',
    left: 'sang trái',
    right: 'sang phải',
    up: 'lên trên',
    down: 'xuống dưới',
  };
  switch (call.tool) {
    case 'select_component':
      return `chọn ${name}`;
    case 'zoom_model':
      return call.direction === 'out' ? 'thu nhỏ mô hình' : 'phóng to mô hình';
    case 'zoom_component':
      return `phóng to ${name}`;
    case 'rotate_model':
      return `xoay mô hình${deg}${call.slow === true ? ' chậm' : ''}`;
    case 'rotate_component':
      return `xoay ${name}${deg}`;
    case 'move_model':
      return `di chuyển mô hình ${dirText[call.direction ?? 'forward'] ?? ''}`;
    case 'move_component':
      return `di chuyển ${name} ${dirText[call.direction ?? 'forward'] ?? ''}`;
    case 'reset_model':
      return 'đưa mô hình về vị trí ban đầu';
    case 'show_component':
      return `hiện ${name}`;
    case 'hide_component':
      return `ẩn ${name}`;
    case 'start_assembly':
      return call.mode === 'scatter' ? 'tách lớp toàn bộ mô hình' : 'lắp ráp toàn bộ mô hình';
    case 'snap_component':
      return `lắp ${name} vào vị trí`;
    case 'remove_component':
      return `tháo ${name}`;
    case 'validate_assembly':
      return 'kiểm tra lắp ráp';
    case 'complete_assembly':
      return 'hoàn thiện mô hình';
    case 'start_animation':
      return 'cho mô hình chạy / trình diễn';
    case 'stop_animation':
      return 'dừng chuyển động';
    case 'explain_component':
      return `giải thích về ${name}`;
    case 'get_assembly_status':
      return 'kiểm tra trạng thái lắp ráp';
    default:
      return 'thực hiện lệnh';
  }
}
