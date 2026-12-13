/**
 * Validation Engine (module 8/18) — kiểm tra tính toàn vẹn của registry (thật).
 * Chạy khi khởi động app; kết quả hiển thị ở panel Trạng thái. Phát hiện:
 * trùng id, tham chiếu tương thích/connector tới id không tồn tại, thiếu linh kiện
 * bắt buộc, tọa độ không hợp lệ. Không tự sửa dữ liệu — chỉ báo lỗi để sửa ở nguồn.
 */
import type { BuiltModel, ModelDefinition } from '../core/types';
import { MODEL_DEFINITIONS } from '../models/registry';
import {
  validateAssemblyState,
  type AssemblyValidationReport,
  type ComponentLiveState,
} from './assemblyValidation';

export type { AssemblyValidationReport, ComponentCheckIssue, ComponentCheckResult, ComponentCheckStatus, ComponentLiveState } from './assemblyValidation';

export interface ValidationResult {
  ok: boolean;
  issues: string[];
  checkedModels: number;
  checkedComponents: number;
}

export class ValidationEngine {
  validate(definitions: ModelDefinition[] = MODEL_DEFINITIONS): ValidationResult {
    const issues: string[] = [];
    const seenIds = new Set<string>();
    let checkedComponents = 0;

    for (const def of definitions) {
      if (def.specs.length === 0) {
        issues.push(`Mô hình ${def.id} (${def.displayName}) không có linh kiện nào.`);
      }
      for (const spec of def.specs) {
        checkedComponents++;
        if (seenIds.has(spec.id)) issues.push(`Trùng id linh kiện: ${spec.id}`);
        seenIds.add(spec.id);
        if (spec.modelId !== def.id) {
          issues.push(`Linh kiện ${spec.id} khai modelId=${spec.modelId} nhưng nằm trong mô hình ${def.id}.`);
        }
        if (!spec.displayName.trim()) issues.push(`Linh kiện ${spec.id} thiếu tên hiển thị.`);
        for (const n of [...spec.position, ...spec.rotation, ...spec.scatteredPosition]) {
          if (!Number.isFinite(n)) issues.push(`Linh kiện ${spec.id} có tọa độ không hợp lệ.`);
        }
        if (spec.scale === 0) issues.push(`Linh kiện ${spec.id} có scale = 0.`);
      }
    }

    // Kiểm tra tham chiếu chéo sau khi đã thu thập đủ id.
    for (const def of definitions) {
      for (const spec of def.specs) {
        for (const otherId of spec.compatibleWith) {
          if (!seenIds.has(otherId)) {
            issues.push(`Linh kiện ${spec.id} tương thích với id không tồn tại: ${otherId}.`);
          }
        }
        for (const conn of spec.connectors) {
          for (const otherId of conn.compatibleWith) {
            if (!seenIds.has(otherId)) {
              issues.push(`Connector ${spec.id}.${conn.id} trỏ tới id không tồn tại: ${otherId}.`);
            }
          }
        }
      }
    }

    return {
      ok: issues.length === 0,
      issues,
      checkedModels: definitions.length,
      checkedComponents,
    };
  }

  /**
   * Kiểm tra lắp ráp đầy đủ của một mô hình đang mở (Phase 3, master prompt §16):
   * thiếu / sai vị trí / sai góc / sai thứ tự / kết nối không hợp lệ, kèm tỷ lệ
   * hoàn thành % và hướng dẫn sửa từng lỗi. Trạng thái từng linh kiện: Đúng / Sai /
   * Thiếu / Chưa kiểm tra. Dùng cho trang Kiểm tra kỹ thuật + nút Hoàn thiện mô hình.
   */
  validateAssembly(model: BuiltModel): AssemblyValidationReport {
    const def = MODEL_DEFINITIONS.find((d) => d.id === model.id);
    const states = new Map<string, ComponentLiveState>();
    for (const comp of model.components) {
      const p = comp.group.position;
      const r = comp.group.rotation;
      states.set(comp.spec.id, {
        assembled: comp.assembled,
        position: [p.x, p.y, p.z],
        rotation: [r.x, r.y, r.z],
      });
    }
    return validateAssemblyState(
      model.id,
      def?.displayName ?? model.id,
      def?.specs ?? model.components.map((c) => c.spec),
      states,
    );
  }
}
