/**
 * Assembly Validation — kiểm tra lắp ráp đầy đủ (Phase 3, master prompt §16).
 * Logic THUẦN (không phụ thuộc Three.js / DOM) nên unit-test được bằng Node.
 * ValidationEngine (validationEngine.ts) chỉ là lớp bọc: đọc trạng thái thật từ
 * BuiltModel rồi gọi `validateAssemblyState` ở đây.
 *
 * Kiểm tra cho từng linh kiện (theo dữ liệu registry — connector type +
 * compatibleWith + assemblyOrder, không hard-code theo tên):
 * - Thiếu (MISSING): linh kiện bắt buộc chưa lắp.
 * - Sai vị trí (WRONG_POSITION): đã lắp nhưng cách đích > POSITION_TOLERANCE (0,05).
 * - Sai góc xoay (WRONG_ROTATION): đã lắp nhưng lệch góc đích > ROTATION_TOLERANCE (0,1 rad ≈ 5,7°).
 * - Sai thứ tự (WRONG_ORDER): đã lắp nhưng đối tác nối qua connector có
 *   assemblyOrder nhỏ hơn chưa lắp (vd: lắp CPU khi mainboard chưa lắp).
 * - Kết nối không hợp lệ (INVALID_CONNECTION): đã lắp đúng vị trí nhưng đối tác
 *   đã lắp lại sai vị trí/góc — khớp nối giữa hai linh kiện không khít.
 *
 * Trạng thái từng linh kiện: Đúng (correct) / Sai (wrong) / Thiếu (missing) /
 * Chưa kiểm tra (unchecked — linh kiện không bắt buộc chưa lắp; hiện mọi linh kiện
 * đều required=true nên trạng thái này chỉ xuất hiện khi registry có linh kiện tùy chọn).
 * Tỷ lệ hoàn thành % = số linh kiện Đúng / tổng số linh kiện.
 */
import type { ComponentSpec, ModelId, Vec3 } from '../core/types';
import { distance3, findConnectorPartners, getPrerequisites, rotationError } from './smartSnap';

/** Sai lệch vị trí tối đa vẫn tính là đúng (0,05 đơn vị tọa độ cục bộ). */
export const POSITION_TOLERANCE = 0.05;

/** Sai lệch góc xoay tối đa vẫn tính là đúng (0,1 rad ≈ 5,7°). */
export const ROTATION_TOLERANCE = 0.1;

export type ComponentCheckStatus = 'correct' | 'wrong' | 'missing' | 'unchecked';

export type IssueCode =
  | 'MISSING'
  | 'WRONG_POSITION'
  | 'WRONG_ROTATION'
  | 'WRONG_ORDER'
  | 'INVALID_CONNECTION';

export interface ComponentCheckIssue {
  code: IssueCode;
  /** Mô tả lỗi cụ thể. */
  message: string;
  /** Hướng dẫn sửa: vị trí cần sửa + cách sửa. */
  fix: string;
}

export interface ComponentCheckResult {
  componentId: string;
  displayName: string;
  status: ComponentCheckStatus;
  issues: ComponentCheckIssue[];
}

export interface AssemblyValidationReport {
  modelId: ModelId;
  modelName: string;
  /** Tỷ lệ hoàn thành % (làm tròn, 0–100). */
  percent: number;
  total: number;
  correctCount: number;
  wrongCount: number;
  missingCount: number;
  /** true khi mọi linh kiện bắt buộc đều Đúng (đủ điều kiện Hoàn thiện mô hình). */
  valid: boolean;
  items: ComponentCheckResult[];
}

/** Trạng thái hiện tại của một linh kiện (đọc từ group Three.js). */
export interface ComponentLiveState {
  assembled: boolean;
  position: Vec3;
  rotation: Vec3;
}

function fmtVec(v: Vec3): string {
  return `(${v[0].toFixed(2)}, ${v[1].toFixed(2)}, ${v[2].toFixed(2)})`;
}

function fmtDeg(rad: number): string {
  return `${Math.round((rad * 180) / Math.PI)}°`;
}

export function validateAssemblyState(
  modelId: ModelId,
  modelName: string,
  specs: ComponentSpec[],
  states: Map<string, ComponentLiveState>,
): AssemblyValidationReport {
  const items: ComponentCheckResult[] = [];
  let correctCount = 0;
  let wrongCount = 0;
  let missingCount = 0;

  // Lượt 1: vị trí / góc / thiếu / thứ tự (cần biết linh kiện nào sai vị trí trước).
  const positionOk = new Map<string, boolean>();
  for (const spec of specs) {
    const state = states.get(spec.id);
    const result: ComponentCheckResult = {
      componentId: spec.id,
      displayName: spec.displayName,
      status: 'unchecked',
      issues: [],
    };
    if (!state || !state.assembled) {
      if (spec.required) {
        result.status = 'missing';
        result.issues.push({
          code: 'MISSING',
          message: `Thiếu linh kiện bắt buộc “${spec.displayName}”.`,
          fix:
            `Kéo “${spec.displayName}” từ vị trí chờ lắp về đích ${fmtVec(spec.position)} ` +
            `(góc ${fmtDeg(spec.rotation[1])} quanh trục Y) rồi thả khi khung ghost chuyển xanh lá.`,
        });
        missingCount++;
      } else {
        result.status = 'unchecked';
        result.issues.push({
          code: 'MISSING',
          message: `Linh kiện tùy chọn “${spec.displayName}” chưa lắp.`,
          fix: `Không bắt buộc — có thể lắp thêm hoặc bỏ qua.`,
        });
      }
      items.push(result);
      positionOk.set(spec.id, false);
      continue;
    }

    const dist = distance3(state.position, spec.position);
    if (dist > POSITION_TOLERANCE) {
      result.issues.push({
        code: 'WRONG_POSITION',
        message:
          `“${spec.displayName}” sai vị trí (lệch ${dist.toFixed(2)} so với đích ${fmtVec(spec.position)}, hiện tại ${fmtVec(state.position)}).`,
        fix:
          `Kéo “${spec.displayName}” về đúng ${fmtVec(spec.position)} ` +
          `hoặc nhập đúng tọa độ ở panel Thuộc tính bên phải.`,
      });
    }
    const rotErr = rotationError(state.rotation, spec.rotation);
    if (rotErr > ROTATION_TOLERANCE) {
      result.issues.push({
        code: 'WRONG_ROTATION',
        message:
          `“${spec.displayName}” sai góc xoay (lệch ${fmtDeg(rotErr)} so với góc đích; ` +
          `hiện tại Y = ${fmtDeg(state.rotation[1])}, đích Y = ${fmtDeg(spec.rotation[1])}).`,
        fix:
          `Xoay “${spec.displayName}” về góc đích (Y = ${fmtDeg(spec.rotation[1])}) ` +
          `bằng chế độ Xoay hoặc nhập góc ở panel Thuộc tính.`,
      });
    }
    const missingPrereq = getPrerequisites(spec, specs).filter((p) => {
      const ps = states.get(p.id);
      return !ps || !ps.assembled;
    });
    // Đặt đúng vị trí/góc hay chưa — chỉ tính 2 lỗi vật lý, KHÔNG tính sai thứ tự
    // (sai thứ tự là lỗi quy trình, không phải khớp nối lệch; nếu tính chung thì
    // đối tác sẽ bị báo INVALID_CONNECTION oan ở lượt 2).
    positionOk.set(spec.id, dist <= POSITION_TOLERANCE && rotErr <= ROTATION_TOLERANCE);
    if (missingPrereq.length > 0) {
      result.issues.push({
        code: 'WRONG_ORDER',
        message:
          `“${spec.displayName}” lắp sai thứ tự: ` +
          `${missingPrereq.map((p) => `“${p.displayName}”`).join(', ')} phải lắp trước.`,
        fix:
          `Tháo “${spec.displayName}” ra, lắp ` +
          `${missingPrereq.map((p) => `“${p.displayName}”`).join(', ')} trước, rồi lắp lại “${spec.displayName}”.`,
      });
    }
    items.push(result);
  }

  // Lượt 2: kết nối không hợp lệ — đối tác đã lắp nhưng bản thân đối tác sai vị trí/góc.
  // (Bỏ qua linh kiện chưa lắp — trạng thái `unchecked` ở lượt 1 chỉ là giá trị
  // khởi tạo, không dùng để lọc ở đây; lọc theo live state assembled.)
  for (const result of items) {
    const liveState = states.get(result.componentId);
    if (!liveState || !liveState.assembled) continue;
    const spec = specs.find((s) => s.id === result.componentId);
    if (!spec) continue;
    for (const partner of findConnectorPartners(spec, specs)) {
      const partnerState = states.get(partner.id);
      if (!partnerState || !partnerState.assembled) continue;
      if (positionOk.get(partner.id) === false) {
        result.issues.push({
          code: 'INVALID_CONNECTION',
          message:
            `Khớp nối giữa “${spec.displayName}” và “${partner.displayName}” không khít: ` +
            `“${partner.displayName}” đang sai vị trí/góc.`,
          fix: `Sửa vị trí/góc của “${partner.displayName}” về đúng đích rồi kiểm tra lại.`,
        });
      }
    }
  }

  // Chốt trạng thái: chỉ linh kiện đang lắp mới được chấm Đúng/Sai; linh kiện
  // Thiếu / Chưa kiểm tra giữ nguyên trạng thái đã đặt ở lượt 1.
  for (const result of items) {
    const state = states.get(result.componentId);
    if (!state || !state.assembled) continue;
    if (result.issues.length === 0) {
      result.status = 'correct';
      correctCount++;
    } else {
      result.status = 'wrong';
      wrongCount++;
    }
  }

  const total = specs.length;
  const percent = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return {
    modelId,
    modelName,
    percent,
    total,
    correctCount,
    wrongCount,
    missingCount,
    valid: wrongCount === 0 && missingCount === 0 && total > 0,
    items,
  };
}
