/**
 * Voice Command Executor — thực thi lệnh có cấu trúc (Phase 4, master prompt §20).
 * Đã implement thật từ Phase 4: nhận StructuredToolCall → validate qua
 * toolCalling.validateToolCall → thực thi qua ToolExecutionContext (do AppShell
 * cung cấp, nối vào Viewer/AssemblyEngine/ValidationEngine thật).
 *
 * - Chỉ thực thi sau khi validation OK; lệnh không hợp lệ → từ chối + giải thích.
 * - KHÔNG báo thành công trước khi hành động thực sự hoàn tất: các lệnh animation
 *   (snap/remove/start_assembly/complete) await tới khi animation kết thúc
 *   (onDone) rồi mới trả kết quả.
 * - Lệnh chỉ đọc (explain/validate/status) trả về text từ dữ liệu thật.
 */
import type { StructuredToolCall } from './intentParser';
import { describeAction, validateToolCall, type ToolValidationContext } from './toolCalling';
import type { AssemblyValidationReport } from './assemblyValidation';

export interface ToolExecutionResult {
  ok: boolean;
  /** Câu phản hồi cuối cho người dùng (chỉ có sau khi hành động hoàn tất / bị từ chối). */
  message: string;
}

/**
 * Các hành động thật mà AppShell cung cấp cho executor. Mọi phương thức trả
 * Promise đều resolve khi hành động HOÀN TẤT (animation kết thúc), không phải khi
 * vừa bắt đầu.
 */
export interface ToolExecutionContext extends ToolValidationContext {
  selectComponent(componentId: string): boolean;
  zoomModel(direction: 'in' | 'out'): void;
  zoomComponent(componentId: string): boolean;
  /** Xoay mô hình mượt; slow=true = xoay chậm (một vòng ~6 giây, Phase 10). */
  rotateModel(angleRad: number, slow?: boolean): Promise<void>;
  rotateComponent(componentId: string, angleRad: number): boolean;
  moveModel(direction: 'forward' | 'back' | 'left' | 'right' | 'up' | 'down'): void;
  moveComponent(componentId: string, direction: 'forward' | 'back' | 'left' | 'right' | 'up' | 'down'): boolean;
  resetModel(): void;
  showComponent(componentId: string, visible: boolean): boolean;
  startAssembly(mode: 'assemble' | 'scatter'): Promise<void>;
  snapComponent(componentId: string): Promise<void>;
  removeComponent(componentId: string): Promise<void>;
  validateAssembly(): AssemblyValidationReport | null;
  /** Hoàn thiện: validation đạt mới hoàn thiện; trả ok=false kèm lỗi khi chưa đạt. */
  completeAssembly(): Promise<{ ok: boolean; message: string }>;
  startAnimation(): boolean;
  stopAnimation(): void;
  explainComponent(componentId: string): string;
  describeAssemblyStatus(detail: 'missing' | 'next' | 'guide' | 'structure' | 'summary'): string;
}

export class VoiceCommandExecutor {
  constructor(private context: ToolExecutionContext) {}

  /** Thực thi một lệnh có cấu trúc. Luôn validate trước; trả kết quả sau khi xong. */
  async execute(call: StructuredToolCall): Promise<ToolExecutionResult> {
    const validation = validateToolCall(call, this.context);
    if (!validation.ok) {
      return { ok: false, message: `Không thực hiện được: ${validation.reason}` };
    }
    const entityName = call.componentId
      ? this.context.componentDisplayName(call.componentId) ?? call.componentId
      : undefined;
    const action = describeAction(call, entityName);

    switch (call.tool) {
      case 'select_component': {
        const ok = this.context.selectComponent(call.componentId!);
        return ok
          ? { ok: true, message: `Đã chọn ${entityName}.` }
          : { ok: false, message: `Không chọn được ${entityName}.` };
      }
      case 'zoom_model':
        this.context.zoomModel(call.direction === 'out' ? 'out' : 'in');
        return {
          ok: true,
          message: call.direction === 'out' ? 'Đã thu nhỏ mô hình.' : 'Đã phóng to mô hình.',
        };
      case 'zoom_component': {
        const ok = this.context.zoomComponent(call.componentId!);
        return ok
          ? { ok: true, message: `Đã phóng to ${entityName}.` }
          : { ok: false, message: `Không phóng to được ${entityName}.` };
      }
      case 'rotate_model': {
        await this.context.rotateModel(call.angleRad ?? Math.PI / 2, call.slow === true);
        if (call.slow === true) {
          const deg = Math.round(((call.angleRad ?? Math.PI * 2) * 180) / Math.PI);
          return { ok: true, message: `Đã xoay chậm mô hình ${deg}° — đủ chậm để xem từng linh kiện khi xoay.` };
        }
        return { ok: true, message: `Đã xoay mô hình${call.angleRad !== undefined ? ` ${Math.round((call.angleRad * 180) / Math.PI)}°` : ''}.` };
      }
      case 'rotate_component': {
        const ok = this.context.rotateComponent(call.componentId!, call.angleRad ?? Math.PI / 4);
        return ok
          ? { ok: true, message: `Đã xoay ${entityName}.` }
          : { ok: false, message: `Không xoay được ${entityName}.` };
      }
      case 'move_model':
        this.context.moveModel(this.toMoveDirection(call.direction));
        return { ok: true, message: `Đã di chuyển mô hình ${this.dirText(this.toMoveDirection(call.direction))}.` };
      case 'move_component': {
        const ok = this.context.moveComponent(call.componentId!, this.toMoveDirection(call.direction));
        return ok
          ? { ok: true, message: `Đã di chuyển ${entityName} ${this.dirText(this.toMoveDirection(call.direction))}.` }
          : { ok: false, message: `Không di chuyển được ${entityName}.` };
      }
      case 'reset_model':
        this.context.resetModel();
        return { ok: true, message: 'Đã đưa mô hình và camera về vị trí ban đầu.' };
      case 'show_component': {
        const ok = this.context.showComponent(call.componentId!, true);
        return ok
          ? { ok: true, message: `Đã hiện ${entityName}.` }
          : { ok: false, message: `Không hiện được ${entityName}.` };
      }
      case 'hide_component': {
        const ok = this.context.showComponent(call.componentId!, false);
        return ok
          ? { ok: true, message: `Đã ẩn ${entityName}.` }
          : { ok: false, message: `Không ẩn được ${entityName}.` };
      }
      case 'start_assembly':
        await this.context.startAssembly(call.mode === 'scatter' ? 'scatter' : 'assemble');
        return {
          ok: true,
          message: call.mode === 'scatter' ? 'Đã tách lớp toàn bộ mô hình.' : 'Đã lắp ráp toàn bộ mô hình.',
        };
      case 'snap_component':
        await this.context.snapComponent(call.componentId!);
        return { ok: true, message: `Đã lắp ${entityName} vào vị trí.` };
      case 'remove_component':
        await this.context.removeComponent(call.componentId!);
        return { ok: true, message: `Đã tháo ${entityName} về vị trí chờ lắp.` };
      case 'validate_assembly': {
        const report = this.context.validateAssembly();
        if (!report) return { ok: false, message: 'Chưa mở mô hình nào để kiểm tra.' };
        return {
          ok: report.valid,
          message: report.valid
            ? `Kiểm tra lắp ráp: ĐẠT — ${report.modelName} ${report.percent}% (${report.correctCount}/${report.total} linh kiện đúng).`
            : `Kiểm tra lắp ráp: ${report.modelName} ${report.percent}% — ${report.wrongCount} sai · ${report.missingCount} thiếu. Xem chi tiết ở trang Kiểm tra kỹ thuật.`,
        };
      }
      case 'complete_assembly': {
        const result = await this.context.completeAssembly();
        return { ok: result.ok, message: result.message };
      }
      case 'start_animation': {
        const started = this.context.startAnimation();
        return started
          ? { ok: true, message: 'Mô hình đang chạy — nói “Dừng lại” để dừng.' }
          : { ok: false, message: 'Không chạy được mô hình lúc này.' };
      }
      case 'stop_animation':
        this.context.stopAnimation();
        return { ok: true, message: 'Đã dừng chuyển động.' };
      case 'explain_component':
        return { ok: true, message: this.context.explainComponent(call.componentId!) };
      case 'get_assembly_status':
        return {
          ok: true,
          message: this.context.describeAssemblyStatus(call.detail ?? 'summary'),
        };
      default:
        return { ok: false, message: `Không thực hiện được lệnh “${action}”: công cụ chưa được hỗ trợ.` };
    }
  }

  /** Chuyển direction của lệnh thành hướng di chuyển ('in'/'out' của zoom không dùng ở đây). */
  private toMoveDirection(
    direction: StructuredToolCall['direction'],
  ): 'forward' | 'back' | 'left' | 'right' | 'up' | 'down' {
    switch (direction) {
      case 'back':
      case 'left':
      case 'right':
      case 'up':
      case 'down':
        return direction;
      default:
        return 'forward';
    }
  }

  private dirText(direction: 'forward' | 'back' | 'left' | 'right' | 'up' | 'down'): string {
    switch (direction) {
      case 'forward':
        return 'về phía trước';
      case 'back':
        return 'về phía sau';
      case 'left':
        return 'sang trái';
      case 'right':
        return 'sang phải';
      case 'up':
        return 'lên trên';
      case 'down':
        return 'xuống dưới';
      default:
        return '';
    }
  }
}
