/**
 * Unit test logic Phase 10 — Presentation polish & AI/gesture upgrade:
 * Intent Parser mở rộng (câu hỏi tự nhiên + xoay chậm) + Rotation Timing +
 * Tool Validation/Executor cho xoay chậm + Gesture Guide (ánh xạ cử chỉ → mục
 * hướng dẫn). Chạy bằng Node, không cần trình duyệt, không gọi API.
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npm test
 * (runner scripts/run-all-logic-tests.ps1 biên dịch + chạy file này như Phase 3–8).
 *
 * Test dùng DỮ LIỆU REGISTRY THẬT (MODEL_DEFINITIONS) + trạng thái giả lập,
 * không mock logic parser/validation/conversation. Lỗi nào cũng throw → exit
 * code khác 0; pass hết in "ALL PHASE 10 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, ModelId } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import {
  parseVoiceCommand,
  type ParseResult,
  type ParserContext,
  type StructuredToolCall,
} from '../src/modules/intentParser';
import { describeAction, validateToolCall, type ToolValidationContext } from '../src/modules/toolCalling';
import { VoiceCommandExecutor, type ToolExecutionContext } from '../src/modules/voiceCommandExecutor';
import { rotationDurationMs, SLOW_FULL_TURN_MS, SLOW_MIN_MS } from '../src/modules/rotationTiming';
import { GESTURE_GUIDE_ENTRIES, resolveGuideEntryId } from '../src/modules/gestureGuide';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function asTool(result: ParseResult): StructuredToolCall {
  if (result.kind !== 'tool') {
    throw new Error(`Kỳ vọng lệnh (tool) nhưng nhận unknown: ${(result as { reason: string }).reason}`);
  }
  return result.call;
}

function asUnknown(result: ParseResult): string {
  if (result.kind !== 'unknown') throw new Error(`Kỳ vọng unknown nhưng nhận tool: ${JSON.stringify(result)}`);
  return result.reason;
}

const allSpecs: ComponentSpec[] = MODEL_DEFINITIONS.flatMap((d) => d.specs);

const ctxPc: ParserContext = { currentModelId: 'pc', selectedId: null };
const ctxTrain: ParserContext = { currentModelId: 'train', selectedId: null };
const ctxRobot: ParserContext = { currentModelId: 'robot', selectedId: null };

function validationCtx(overrides: Partial<ToolValidationContext> = {}): ToolValidationContext {
  return {
    currentModelId: 'train',
    currentModelName: 'Tàu cao tốc',
    selectedId: null,
    componentExists: (id) => allSpecs.some((s) => s.id === id),
    componentModelId: (id) => allSpecs.find((s) => s.id === id)?.modelId ?? null,
    componentDisplayName: (id) => allSpecs.find((s) => s.id === id)?.displayName ?? null,
    isAssembled: () => true,
    isVisible: () => true,
    isRunning: () => false,
    isAnimating: () => false,
    assembledCount: () => 13,
    totalCount: () => 13,
    ...overrides,
  };
}

async function main(): Promise<void> {
  // ---------- 1. Liệt kê linh kiện — câu hỏi tự nhiên (Problem 2a) ----------
  const listPhrasings: Array<[string, ParserContext]> = [
    ['Có những linh kiện nào trong này?', ctxTrain],
    ['Trong này có gì?', ctxTrain],
    ['Trong này có những gì?', ctxPc],
    ['Liệt kê linh kiện', ctxPc],
    ['Liệt kê các linh kiện', ctxRobot],
    ['Kể tên các linh kiện', ctxTrain],
    ['Mô hình này gồm những gì?', ctxPc],
    ['Mô hình này có gì?', ctxTrain],
    ['Trong mô hình có gì?', ctxRobot],
    ['Có những bộ phận nào trong này?', ctxPc],
    ['Những linh kiện nào trong này?', ctxTrain],
    ['Trong này gồm những gì?', ctxPc],
  ];
  for (const [text, ctx] of listPhrasings) {
    const call = asTool(parseVoiceCommand(text, ctx));
    check(
      `liệt kê linh kiện: “${text}” → get_assembly_status/structure`,
      call.tool === 'get_assembly_status' && call.detail === 'structure',
      JSON.stringify(call),
    );
  }
  check(
    'liệt kê linh kiện: “có những linh kiện nào còn thiếu” vẫn là hỏi thiếu (không nhầm sang liệt kê)',
    asTool(parseVoiceCommand('Có những linh kiện nào còn thiếu?', ctxTrain)).detail === 'missing',
  );
  check(
    'liệt kê linh kiện: “còn thiếu những gì” → missing',
    asTool(parseVoiceCommand('Còn thiếu những gì?', ctxPc)).detail === 'missing',
  );

  // ---------- 2. Xoay chậm 360° (Problem 2b) ----------
  const slow360 = asTool(parseVoiceCommand('Xoay 360 chậm', ctxTrain));
  check(
    'xoay chậm: “Xoay 360 chậm” → rotate_model 2π + slow',
    slow360.tool === 'rotate_model' && slow360.angleRad === Math.PI * 2 && slow360.slow === true,
    JSON.stringify(slow360),
  );
  const slowTurn = asTool(parseVoiceCommand('Xoay chậm một vòng', ctxPc));
  check(
    'xoay chậm: “Xoay chậm một vòng” → rotate_model 2π + slow',
    slowTurn.tool === 'rotate_model' && slowTurn.angleRad === Math.PI * 2 && slowTurn.slow === true,
    JSON.stringify(slowTurn),
  );
  const slowLeft = asTool(parseVoiceCommand('Xoay chậm sang trái', ctxTrain));
  check(
    'xoay chậm: “Xoay chậm sang trái” → slow + góc -45°',
    slowLeft.tool === 'rotate_model' && slowLeft.slow === true && slowLeft.angleRad === -Math.PI / 4,
    JSON.stringify(slowLeft),
  );
  const slowBare = asTool(parseVoiceCommand('Xoay chậm', ctxTrain));
  check(
    'xoay chậm: “Xoay chậm” (không nêu góc) → một vòng chậm',
    slowBare.tool === 'rotate_model' && slowBare.slow === true && slowBare.angleRad === Math.PI * 2,
    JSON.stringify(slowBare),
  );
  const fast360 = asTool(parseVoiceCommand('Xoay mô hình 360 độ', ctxTrain));
  check(
    'xoay thường: “Xoay mô hình 360 độ” → 2π, KHÔNG slow',
    fast360.tool === 'rotate_model' && fast360.angleRad === Math.PI * 2 && fast360.slow !== true,
    JSON.stringify(fast360),
  );
  const quay360 = asTool(parseVoiceCommand('Quay mô hình 360 độ', ctxRobot));
  check(
    'xoay: “Quay mô hình 360 độ” → rotate_model 2π',
    quay360.tool === 'rotate_model' && quay360.angleRad === Math.PI * 2,
    JSON.stringify(quay360),
  );
  const quaySlow = asTool(parseVoiceCommand('Quay chậm một vòng', ctxPc));
  check(
    'xoay: “Quay chậm một vòng” → slow 2π',
    quaySlow.tool === 'rotate_model' && quaySlow.slow === true && quaySlow.angleRad === Math.PI * 2,
    JSON.stringify(quaySlow),
  );
  check(
    'dừng xoay: “Dừng xoay” → stop_animation',
    asTool(parseVoiceCommand('Dừng xoay', ctxTrain)).tool === 'stop_animation',
  );
  check(
    'dừng xoay: “Dừng quay” → stop_animation',
    asTool(parseVoiceCommand('Dừng quay', ctxTrain)).tool === 'stop_animation',
  );
  check(
    'quay lại: “Quay lại vị trí ban đầu” → reset_model (không nhầm thành xoay)',
    asTool(parseVoiceCommand('Quay lại vị trí ban đầu', ctxTrain)).tool === 'reset_model',
  );

  // ---------- 3. Cách nói tự nhiên khác của lệnh đã có (Problem 2c) ----------
  check(
    'chọn: “Bấm vào toa giữa” → select_component toa giữa',
    asTool(parseVoiceCommand('Bấm vào toa giữa', ctxTrain)).tool === 'select_component' &&
      asTool(parseVoiceCommand('Bấm vào toa giữa', ctxTrain)).componentId === 'train-mid',
  );
  check(
    'chọn: “Nhấn vào CPU” → select_component CPU',
    asTool(parseVoiceCommand('Nhấn vào CPU', ctxPc)).componentId === 'pc-cpu',
  );
  check(
    'zoom: “Zoom vào CPU” → zoom_component CPU',
    asTool(parseVoiceCommand('Zoom vào CPU', ctxPc)).tool === 'zoom_component' &&
      asTool(parseVoiceCommand('Zoom vào CPU', ctxPc)).componentId === 'pc-cpu',
  );
  check(
    'zoom: “Zoom ra” → zoom_model out',
    asTool(parseVoiceCommand('Zoom ra', ctxPc)).tool === 'zoom_model' &&
      asTool(parseVoiceCommand('Zoom ra', ctxPc)).direction === 'out',
  );
  check(
    'tách lớp: “Tách ra” → start_assembly scatter',
    asTool(parseVoiceCommand('Tách ra', ctxTrain)).tool === 'start_assembly' &&
      asTool(parseVoiceCommand('Tách ra', ctxTrain)).mode === 'scatter',
  );
  check(
    'chạy tàu: “Cho tàu chạy đi” → start_animation',
    asTool(parseVoiceCommand('Cho tàu chạy đi', ctxTrain)).tool === 'start_animation',
  );
  check(
    'hoàn thiện: “Làm xong mô hình” → complete_assembly',
    asTool(parseVoiceCommand('Làm xong mô hình', ctxPc)).tool === 'complete_assembly',
  );

  // ---------- 4. Rotation Timing — thời lượng xoay ----------
  check('timing: xoay chậm 360° = 6000 ms', rotationDurationMs(Math.PI * 2, true) === SLOW_FULL_TURN_MS);
  check('timing: xoay chậm 90° kẹp tối thiểu 3000 ms', rotationDurationMs(Math.PI / 2, true) === SLOW_MIN_MS);
  check('timing: xoay chậm 720° = 12000 ms (tỉ lệ vòng)', rotationDurationMs(Math.PI * 4, true) === 12000);
  check('timing: xoay thường 360° = 1200 ms (giữ công thức Phase 6)', rotationDurationMs(Math.PI * 2, false) === 1200);
  check('timing: xoay thường 45° = 300 ms (kẹp tối thiểu)', rotationDurationMs(Math.PI / 4, false) === 300);
  check('timing: xoay thường 720° kẹp tối đa 1500 ms', rotationDurationMs(Math.PI * 4, false) === 1500);

  // ---------- 5. Validation cho xoay chậm + dừng khi đang xoay ----------
  check(
    'validation: rotate_model chậm 360° hợp lệ',
    validateToolCall({ tool: 'rotate_model', angleRad: Math.PI * 2, slow: true }, validationCtx()).ok,
  );
  check(
    'validation: stop_animation hợp lệ khi đang có tween xoay (isAnimating=true)',
    validateToolCall({ tool: 'stop_animation' }, validationCtx({ isAnimating: () => true })).ok,
  );
  check(
    'validation: stop_animation bị từ chối khi không có chuyển động nào',
    !validateToolCall({ tool: 'stop_animation' }, validationCtx()).ok,
  );
  check(
    'validation: liệt kê linh kiện khi chưa mở mô hình → từ chối',
    !validateToolCall(
      { tool: 'get_assembly_status', detail: 'structure' },
      validationCtx({ currentModelId: null, currentModelName: null }),
    ).ok,
  );

  // ---------- 6. Executor: xoay chậm đi qua context + thông báo đúng ----------
  const actions: string[] = [];
  let rotating = false;
  const execCtx: ToolExecutionContext = {
    currentModelId: 'train',
    currentModelName: 'Tàu cao tốc',
    selectedId: null,
    componentExists: (id) => allSpecs.some((s) => s.id === id),
    componentModelId: (id) => allSpecs.find((s) => s.id === id)?.modelId ?? null,
    componentDisplayName: (id) => allSpecs.find((s) => s.id === id)?.displayName ?? null,
    isAssembled: () => true,
    isVisible: () => true,
    isRunning: () => false,
    isAnimating: () => rotating,
    assembledCount: () => 13,
    totalCount: () => 13,
    selectComponent: (id) => {
      actions.push(`select:${id}`);
      return true;
    },
    zoomModel: () => {
      actions.push('zoomModel');
    },
    zoomComponent: (id) => {
      actions.push(`zoom:${id}`);
      return true;
    },
    rotateModel: async (angleRad, slow) => {
      actions.push(`rotateModel:${angleRad}:${slow === true ? 'slow' : 'fast'}`);
    },
    rotateComponent: (id) => {
      actions.push(`rotate:${id}`);
      return true;
    },
    moveModel: () => {
      actions.push('moveModel');
    },
    moveComponent: (id) => {
      actions.push(`move:${id}`);
      return true;
    },
    resetModel: () => {
      actions.push('reset');
    },
    showComponent: (id) => {
      actions.push(`show:${id}`);
      return true;
    },
    startAssembly: async () => {
      actions.push('startAssembly');
    },
    snapComponent: async (id) => {
      actions.push(`snap:${id}`);
    },
    removeComponent: async (id) => {
      actions.push(`remove:${id}`);
    },
    validateAssembly: () => null,
    completeAssembly: async () => ({ ok: true, message: 'Đã hoàn thiện mô hình.' }),
    startAnimation: () => {
      actions.push('startAnimation');
      return true;
    },
    stopAnimation: () => {
      rotating = false;
      actions.push('stopAnimation');
    },
    explainComponent: (id) => allSpecs.find((s) => s.id === id)?.description ?? '',
    describeAssemblyStatus: (detail) =>
      detail === 'structure'
        ? `Tàu cao tốc: gồm 13 linh kiện:\n• Mũi tàu\n• Toa đầu\n• Toa giữa`
        : `Đã lắp 13/13.`,
  };
  const executor = new VoiceCommandExecutor(execCtx);

  const slowRes = await executor.execute({ tool: 'rotate_model', angleRad: Math.PI * 2, slow: true });
  check(
    'executor: xoay chậm 360° → gọi rotateModel(2π, slow) + báo “chậm”',
    slowRes.ok &&
      actions.includes(`rotateModel:${Math.PI * 2}:slow`) &&
      slowRes.message.includes('chậm') &&
      slowRes.message.includes('360'),
    slowRes.message,
  );
  const fastRes = await executor.execute({ tool: 'rotate_model', angleRad: Math.PI / 2 });
  check(
    'executor: xoay thường 90° → gọi rotateModel fast, không báo “chậm”',
    fastRes.ok && actions.includes(`rotateModel:${Math.PI / 2}:fast`) && !fastRes.message.includes('chậm'),
    fastRes.message,
  );
  rotating = true;
  const stopSlowRes = await executor.execute({ tool: 'stop_animation' });
  check(
    'executor: “Dừng lại” khi đang xoay chậm → ok + gọi stopAnimation',
    stopSlowRes.ok && actions.includes('stopAnimation') && !rotating,
    stopSlowRes.message,
  );
  const listRes = await executor.execute({ tool: 'get_assembly_status', detail: 'structure' });
  check(
    'executor: liệt kê linh kiện → trả tên thật từ registry',
    listRes.ok && listRes.message.includes('Mũi tàu') && listRes.message.includes('Toa giữa'),
    listRes.message.slice(0, 80),
  );

  // ---------- 7. describeAction cho xoay chậm ----------
  check(
    'describeAction: xoay chậm 360° mô tả có “chậm”',
    describeAction({ tool: 'rotate_model', angleRad: Math.PI * 2, slow: true }).includes('chậm'),
  );
  check(
    'describeAction: xoay thường không có “chậm”',
    !describeAction({ tool: 'rotate_model', angleRad: Math.PI / 2 }).includes('chậm'),
  );

  // ---------- 8. Gesture Guide — ánh xạ cử chỉ → mục hướng dẫn ----------
  // Phase 14: thêm cử chỉ thứ 9 (vuốt xoay) — cập nhật số lượng pin từ 8 lên 9.
  check('guide: đủ 9 mục cử chỉ (không bịa thêm, không thiếu)', GESTURE_GUIDE_ENTRIES.length === 9);
  check(
    'guide: có đủ 6 cử chỉ tĩnh + 3 hành vi động (hai tay, xoay cổ tay, vuốt xoay)',
    ['open-palm', 'point', 'pinch', 'fist', 'two-fingers', 'shaka', 'two-hands', 'wrist-rotate', 'swipe-rotate'].every((id) =>
      GESTURE_GUIDE_ENTRIES.some((e) => e.id === id),
    ),
  );
  check(
    'guide: mọi mục đều có tên + cách làm + tác dụng (tiếng Việt)',
    GESTURE_GUIDE_ENTRIES.every((e) => e.name.length > 0 && e.how.length > 0 && e.does.length > 0),
  );
  check(
    'guide: “Bàn tay mở” → open-palm',
    resolveGuideEntryId('Bàn tay mở', 'Bàn tay mở — đang xoay mô hình theo tay') === 'open-palm',
  );
  check(
    'guide: “Chụm ngón” → pinch',
    resolveGuideEntryId('Chụm ngón', 'Đang giữ linh kiện bằng chụm ngón') === 'pinch',
  );
  check(
    'guide: “Nắm tay” → fist',
    resolveGuideEntryId('Nắm tay', 'Đang giữ linh kiện bằng nắm tay') === 'fist',
  );
  check(
    'guide: “Chỉ 1 ngón” → point',
    resolveGuideEntryId('Chỉ 1 ngón', 'Đã chọn linh kiện tại đầu ngón tay') === 'point',
  );
  check(
    'guide: “Hai ngón tay” → two-fingers',
    resolveGuideEntryId('Hai ngón tay', 'Hai ngón tay — đã đổi chế độ công cụ') === 'two-fingers',
  );
  check(
    'guide: hành động “Hai tay mở rộng — đang phóng to” → two-hands',
    resolveGuideEntryId('Bàn tay mở', 'Hai tay mở rộng — đang phóng to') === 'two-hands',
  );
  check(
    'guide: hành động “Xoay cổ tay — đang xoay mô hình” → wrist-rotate',
    resolveGuideEntryId('Bàn tay mở', 'Xoay cổ tay — đang xoay mô hình (45°)') === 'wrist-rotate',
  );
  check(
    'guide: không có tay → null (không highlight mục nào)',
    resolveGuideEntryId('—', 'Không thấy tay trong khung hình') === null,
  );

  // ---------- 9. Hồi quy: lệnh Phase 4 vẫn đúng ----------
  check(
    'hồi quy: “Phóng to CPU” → zoom_component pc-cpu',
    asTool(parseVoiceCommand('Phóng to CPU', ctxPc)).tool === 'zoom_component',
  );
  check(
    'hồi quy: “Còn thiếu linh kiện nào?” → missing',
    asTool(parseVoiceCommand('Còn thiếu linh kiện nào?', ctxPc)).detail === 'missing',
  );
  check(
    'hồi quy: “Hoàn thiện mô hình” → complete_assembly',
    asTool(parseVoiceCommand('Hoàn thiện mô hình', ctxPc)).tool === 'complete_assembly',
  );
  check(
    'hồi quy: “Dừng lại” → stop_animation',
    asTool(parseVoiceCommand('Dừng lại', ctxTrain)).tool === 'stop_animation',
  );
  check(
    'hồi quy: câu không hiểu vẫn unknown',
    asUnknown(parseVoiceCommand('Hôm nay trời đẹp quá', ctxPc)).length > 0,
  );

  console.log(`\nALL PHASE 10 LOGIC TESTS PASSED (${passed} checks).`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
