/**
 * Unit test logic Phase 4 — Voice & AI: Intent Parser + Tool Validation +
 * Conversation Engine + Voice Command Executor (chạy bằng Node, không cần
 * trình duyệt, không cần test runner, không gọi API).
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npx tsc scripts/phase4-logic-test.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --strict --skipLibCheck --outDir .tmp-p4test
 *   node .tmp-p4test/scripts/phase4-logic-test.js
 *   rmdir /s /q .tmp-p4test
 *
 * Test dùng DỮ LIỆU REGISTRY THẬT (MODEL_DEFINITIONS) + trạng thái giả lập
 * (assembled/visible/running), không mock logic parser/validation/conversation.
 * STT/TTS/microphone KHÔNG test được bằng Node — ghi NOT TESTED, kiểm chứng bằng
 * trình duyệt thật. Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 4 LOGIC TESTS PASSED".
 *
 * Lưu ý: biên dịch với --strict (khớp tsconfig của project) để narrowing của
 * discriminated union (EntityResolution / ToolValidationResult) hoạt động.
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import {
  normalizeVietnamese,
  parseVoiceCommand,
  type ParseResult,
  type ParserContext,
  type StructuredToolCall,
} from '../src/modules/intentParser';
import { validateToolCall, type ToolValidationContext } from '../src/modules/toolCalling';
import { AiConversationEngine, type ConversationContext } from '../src/modules/aiConversation';
import { validateAssemblyState, type AssemblyValidationReport, type ComponentLiveState } from '../src/modules/assemblyValidation';
import { VoiceCommandExecutor, type ToolExecutionContext } from '../src/modules/voiceCommandExecutor';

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

const ctxPc: ParserContext = { currentModelId: 'pc', selectedId: null };
const ctxPcGpu: ParserContext = { currentModelId: 'pc', selectedId: 'pc-gpu' };
const ctxTrain: ParserContext = { currentModelId: 'train', selectedId: null };
const ctxRobotElbow: ParserContext = { currentModelId: 'robot', selectedId: 'robot-elbow' };
const ctxBridge: ParserContext = { currentModelId: 'bridge', selectedId: null };

function specsOf(modelId: ModelId): ComponentSpec[] {
  return MODEL_DEFINITIONS.find((d) => d.id === modelId)!.specs;
}

function main(): void {
  // ---------- 1. Chuẩn hóa tiếng Việt ----------
  check('normalize: bỏ dấu + thường hoá', normalizeVietnamese('Phóng to CPU') === 'phong to cpu');
  check('normalize: đ→d', normalizeVietnamese('Đường ray') === 'duong ray');
  check('normalize: gọn khoảng trắng', normalizeVietnamese('  Xoay   mô hình  ') === 'xoay mo hinh');

  // ---------- 2. Lệnh điều khiển tổng thể (master prompt §19, nhóm 1) ----------
  check(
    'phóng to mô hình',
    asTool(parseVoiceCommand('Phóng to mô hình', ctxPc)).tool === 'zoom_model' &&
      asTool(parseVoiceCommand('Phóng to mô hình', ctxPc)).direction === 'in',
  );
  check(
    'thu nhỏ',
    asTool(parseVoiceCommand('Thu nhỏ', ctxPc)).tool === 'zoom_model' &&
      asTool(parseVoiceCommand('Thu nhỏ', ctxPc)).direction === 'out',
  );
  const rot360 = asTool(parseVoiceCommand('Xoay mô hình 360 độ', ctxPc));
  check(
    'xoay mô hình 360 độ = 2π',
    rot360.tool === 'rotate_model' && Math.abs((rot360.angleRad ?? 0) - Math.PI * 2) < 1e-9,
    `nhận ${rot360.angleRad}`,
  );
  const rotLeft = asTool(parseVoiceCommand('Xoay sang trái', ctxPc));
  check(
    'xoay sang trái = -45°',
    rotLeft.tool === 'rotate_model' && Math.abs((rotLeft.angleRad ?? 0) + Math.PI / 4) < 1e-9,
  );
  const rotRight = asTool(parseVoiceCommand('Xoay sang phải', ctxPc));
  check(
    'xoay sang phải = +45°',
    rotRight.tool === 'rotate_model' && Math.abs((rotRight.angleRad ?? 0) - Math.PI / 4) < 1e-9,
  );
  check('về vị trí ban đầu', asTool(parseVoiceCommand('Về vị trí ban đầu', ctxPc)).tool === 'reset_model');
  const moveFwd = asTool(parseVoiceCommand('Di chuyển về phía trước', ctxPc));
  check(
    'di chuyển về phía trước',
    moveFwd.tool === 'move_model' && moveFwd.direction === 'forward',
  );
  const moveUp = asTool(parseVoiceCommand('Tiến lên', ctxPc));
  check(
    'tiến lên = forward (không phải up)',
    moveUp.tool === 'move_model' && moveUp.direction === 'forward',
    `nhận ${moveUp.direction}`,
  );
  check('dừng lại', asTool(parseVoiceCommand('Dừng lại', ctxPc)).tool === 'stop_animation');

  // ---------- 3. Lệnh linh kiện (nhóm 2) ----------
  const selCpu = parseVoiceCommand('Chọn CPU', ctxPc);
  check(
    'chọn CPU → pc-cpu',
    asTool(selCpu).tool === 'select_component' && asTool(selCpu).componentId === 'pc-cpu',
  );
  const zoomThis = parseVoiceCommand('Phóng to bộ phận này', ctxPcGpu);
  check(
    'phóng to bộ phận này (đang chọn GPU)',
    asTool(zoomThis).tool === 'zoom_component' && asTool(zoomThis).componentId === 'pc-gpu',
  );
  const rotComp = parseVoiceCommand('Xoay linh kiện sang phải', ctxRobotElbow);
  check(
    'xoay linh kiện sang phải (đang chọn cẳng tay robot)',
    asTool(rotComp).tool === 'rotate_component' &&
      asTool(rotComp).componentId === 'robot-elbow' &&
      Math.abs((asTool(rotComp).angleRad ?? 0) - Math.PI / 4) < 1e-9,
  );
  check(
    'tháo linh kiện đang chọn',
    asTool(parseVoiceCommand('Tháo linh kiện đang chọn', ctxPcGpu)).tool === 'remove_component' &&
      asTool(parseVoiceCommand('Tháo linh kiện đang chọn', ctxPcGpu)).componentId === 'pc-gpu',
  );
  check(
    'REGRESSION (bug "đang chọn"): "tháo ... đang chọn" không bị nhận thành lệnh chọn',
    asTool(parseVoiceCommand('Tháo linh kiện đang chọn', ctxPcGpu)).tool !== 'select_component',
  );
  check(
    'tháo CPU → remove_component',
    asTool(parseVoiceCommand('Tháo CPU', ctxPc)).tool === 'remove_component' &&
      asTool(parseVoiceCommand('Tháo CPU', ctxPc)).componentId === 'pc-cpu',
  );
  check(
    'ẩn CPU → hide_component',
    asTool(parseVoiceCommand('Ẩn CPU', ctxPc)).tool === 'hide_component',
  );
  const moveSel = parseVoiceCommand('Di chuyển linh kiện đang chọn sang trái', ctxPcGpu);
  check(
    'di chuyển linh kiện đang chọn sang trái → move_component GPU, hướng left',
    asTool(moveSel).tool === 'move_component' &&
      asTool(moveSel).componentId === 'pc-gpu' &&
      asTool(moveSel).direction === 'left',
  );
  check(
    'lắp linh kiện vào vị trí',
    asTool(parseVoiceCommand('Lắp linh kiện vào vị trí', ctxPcGpu)).tool === 'snap_component' &&
      asTool(parseVoiceCommand('Lắp linh kiện vào vị trí', ctxPcGpu)).componentId === 'pc-gpu',
  );
  check(
    'ẩn bộ phận này',
    asTool(parseVoiceCommand('Ẩn bộ phận này', ctxPcGpu)).tool === 'hide_component' &&
      asTool(parseVoiceCommand('Ẩn bộ phận này', ctxPcGpu)).componentId === 'pc-gpu',
  );
  check(
    'hiện bộ phận này',
    asTool(parseVoiceCommand('Hiện bộ phận này', ctxPcGpu)).tool === 'show_component',
  );

  // ---------- 4. Lệnh lắp ráp (nhóm 3) ----------
  check(
    'hướng dẫn lắp linh kiện tiếp theo',
    asTool(parseVoiceCommand('Hướng dẫn tôi lắp linh kiện tiếp theo', ctxTrain)).tool === 'get_assembly_status' &&
      asTool(parseVoiceCommand('Hướng dẫn tôi lắp linh kiện tiếp theo', ctxTrain)).detail === 'next',
  );
  check('kiểm tra lắp ráp', asTool(parseVoiceCommand('Kiểm tra lắp ráp', ctxTrain)).tool === 'validate_assembly');
  const missing = asTool(parseVoiceCommand('Còn thiếu linh kiện nào', ctxTrain));
  check(
    'còn thiếu linh kiện nào',
    missing.tool === 'get_assembly_status' && missing.detail === 'missing',
  );
  check(
    '"tôi đã lắp đúng chưa" là validate, KHÔNG phải stop',
    asTool(parseVoiceCommand('Tôi đã lắp đúng chưa', ctxTrain)).tool === 'validate_assembly',
  );
  check('hoàn thiện mô hình', asTool(parseVoiceCommand('Hoàn thiện mô hình', ctxTrain)).tool === 'complete_assembly');

  // ---------- 5. Hỏi đáp (nhóm 4) ----------
  const explainThis = parseVoiceCommand('Bộ phận này có chức năng gì', ctxPcGpu);
  check(
    'bộ phận này có chức năng gì',
    asTool(explainThis).tool === 'explain_component' && asTool(explainThis).componentId === 'pc-gpu',
  );
  check(
    'linh kiện này kết nối với bộ phận nào',
    asTool(parseVoiceCommand('Linh kiện này kết nối với bộ phận nào', ctxPcGpu)).tool === 'explain_component',
  );
  const structure = asTool(parseVoiceCommand('Giải thích cấu tạo mô hình', ctxTrain));
  check(
    'giải thích cấu tạo mô hình',
    structure.tool === 'get_assembly_status' && structure.detail === 'structure',
  );
  const guide = asTool(parseVoiceCommand('Hướng dẫn lắp ráp từ đầu', ctxTrain));
  check(
    'hướng dẫn lắp ráp từ đầu',
    guide.tool === 'get_assembly_status' && guide.detail === 'guide',
  );
  check(
    'CPU là gì → explain',
    asTool(parseVoiceCommand('CPU là gì', ctxPc)).tool === 'explain_component',
  );

  // ---------- 6. Thực thể theo alias tiếng Việt ----------
  check(
    'alias "bộ xử lý" → pc-cpu',
    asTool(parseVoiceCommand('Chọn bộ xử lý', ctxPc)).componentId === 'pc-cpu',
  );
  check(
    'alias "tay gắp" → robot-gripper',
    asTool(parseVoiceCommand('Chọn tay gắp', { currentModelId: 'robot', selectedId: null })).componentId ===
      'robot-gripper',
  );
  check(
    'alias "đầu rồng" → bridge-dragon-head',
    asTool(parseVoiceCommand('Chọn đầu rồng', ctxBridge)).componentId === 'bridge-dragon-head',
  );
  check(
    'alias "mũi tàu" → train-nose',
    asTool(parseVoiceCommand('Chọn mũi tàu', ctxTrain)).componentId === 'train-nose',
  );
  check(
    '"mũi toa đuôi" phân biệt với "mũi tàu"',
    asTool(parseVoiceCommand('Chọn mũi toa đuôi', ctxTrain)).componentId === 'train-nose-tail',
  );

  // ---------- 7. Tàu chạy / tách lớp / lắp ráp ----------
  check(
    '"cho tàu di chuyển về phía trước" = chạy tàu (start_animation)',
    asTool(parseVoiceCommand('Cho tàu di chuyển về phía trước', ctxTrain)).tool === 'start_animation',
  );
  check('chạy tàu', asTool(parseVoiceCommand('Chạy tàu', ctxTrain)).tool === 'start_animation');
  const scatter = asTool(parseVoiceCommand('Tách lớp', ctxTrain));
  check('tách lớp → scatter', scatter.tool === 'start_assembly' && scatter.mode === 'scatter');
  const assemble = asTool(parseVoiceCommand('Bắt đầu lắp ráp', ctxTrain));
  check('bắt đầu lắp ráp → assemble', assemble.tool === 'start_assembly' && assemble.mode === 'assemble');

  // ---------- 8. Câu không hiểu / thiếu ngữ cảnh ----------
  check(
    'câu không hiểu → unknown',
    asUnknown(parseVoiceCommand('Hôm nay trời đẹp quá', ctxPc)).includes('chưa hiểu'),
  );
  check(
    'chọn linh kiện không tồn tại → unknown',
    asUnknown(parseVoiceCommand('Chọn linh kiện xyzabc', ctxPc)).includes('chưa xác định được'),
  );
  check(
    '"phóng to bộ phận này" khi chưa chọn gì → unknown (cần chọn trước)',
    asUnknown(parseVoiceCommand('Phóng to bộ phận này', ctxPc)).includes('chưa chọn'),
  );
  const crossModel = parseVoiceCommand('Chọn mũi tàu', ctxPc);
  check(
    'thực thể khác mô hình: vẫn parse nhưng đánh dấu otherModel',
    asTool(crossModel).componentId === 'train-nose' && crossModel.kind === 'tool' && (crossModel as { otherModel?: boolean }).otherModel === true,
  );

  // ---------- 9. Tool validation ----------
  const pcSpecs = specsOf('pc');
  // Tra cứu toàn cục như ComponentRegistry thật (mọi mô hình) — trạng thái lắp/ẩn thì theo mô hình PC.
  const allSpecs = MODEL_DEFINITIONS.flatMap((d) => d.specs);
  const validationCtx: ToolValidationContext = {
    currentModelId: 'pc',
    currentModelName: 'PC',
    selectedId: 'pc-gpu',
    componentExists: (id) => allSpecs.some((s) => s.id === id),
    componentModelId: (id) => allSpecs.find((s) => s.id === id)?.modelId ?? null,
    componentDisplayName: (id) => allSpecs.find((s) => s.id === id)?.displayName ?? null,
    // Đã lắp tất cả trừ GPU; quạt case đang ẩn.
    isAssembled: (id) => id !== 'pc-gpu',
    isVisible: (id) => id !== 'pc-fan',
    isRunning: () => false,
    isAnimating: () => false,
    assembledCount: () => pcSpecs.length - 1,
    totalCount: () => pcSpecs.length,
  };
  check(
    'validate: select id không tồn tại → từ chối',
    validateToolCall({ tool: 'select_component', componentId: 'pc-xyz' }, validationCtx).ok === false,
  );
  const crossReject = validateToolCall({ tool: 'select_component', componentId: 'train-nose' }, validationCtx);
  const crossReason = crossReject.ok ? '' : crossReject.reason;
  check(
    'validate: linh kiện mô hình khác → từ chối, nêu tên mô hình đúng',
    crossReject.ok === false && crossReason.includes('Tàu cao tốc'),
    crossReason,
  );
  check(
    'validate: snap linh kiện đã lắp → từ chối',
    validateToolCall({ tool: 'snap_component', componentId: 'pc-cpu' }, validationCtx).ok === false,
  );
  check(
    'validate: snap linh kiện chưa lắp → OK',
    validateToolCall({ tool: 'snap_component', componentId: 'pc-gpu' }, validationCtx).ok === true,
  );
  check(
    'validate: tháo linh kiện chưa lắp → từ chối',
    validateToolCall({ tool: 'remove_component', componentId: 'pc-gpu' }, validationCtx).ok === false,
  );
  check(
    'validate: tháo linh kiện đã lắp → OK',
    validateToolCall({ tool: 'remove_component', componentId: 'pc-cpu' }, validationCtx).ok === true,
  );
  check(
    'validate: ẩn linh kiện đang ẩn → từ chối',
    validateToolCall({ tool: 'hide_component', componentId: 'pc-fan' }, validationCtx).ok === false,
  );
  check(
    'validate: hiện linh kiện đang ẩn → OK',
    validateToolCall({ tool: 'show_component', componentId: 'pc-fan' }, validationCtx).ok === true,
  );
  check(
    'validate: zoom linh kiện đang ẩn → từ chối',
    validateToolCall({ tool: 'zoom_component', componentId: 'pc-fan' }, validationCtx).ok === false,
  );
  check(
    'validate: dừng khi không có gì chạy → từ chối',
    validateToolCall({ tool: 'stop_animation' }, validationCtx).ok === false,
  );
  check(
    'validate: chạy khi chưa chạy → OK',
    validateToolCall({ tool: 'start_animation' }, validationCtx).ok === true,
  );
  check(
    'validate: chạy khi đang chạy → từ chối',
    validateToolCall({ tool: 'start_animation' }, { ...validationCtx, isRunning: () => true }).ok === false,
  );
  check(
    'validate: xoay 800° (>720°) → từ chối',
    validateToolCall({ tool: 'rotate_model', angleRad: (800 * Math.PI) / 180 }, validationCtx).ok === false,
  );
  check(
    'validate: zoom_model thiếu hướng → từ chối',
    validateToolCall({ tool: 'zoom_model' }, validationCtx).ok === false,
  );
  check(
    'validate: lệnh không cần component mà thiếu model → từ chối',
    validateToolCall({ tool: 'validate_assembly' }, { ...validationCtx, currentModelId: null }).ok === false,
  );

  // ---------- 10. Conversation Engine (dữ liệu thật, mô hình tàu thiếu panto) ----------
  const trainSpecs = specsOf('train');
  const assembledTrain = new Set(trainSpecs.map((s) => s.id));
  assembledTrain.delete('train-panto');
  const trainStates = new Map<string, ComponentLiveState>();
  for (const spec of trainSpecs) {
    if (!assembledTrain.has(spec.id)) continue;
    trainStates.set(spec.id, {
      assembled: true,
      position: [...spec.position] as Vec3,
      rotation: [...spec.rotation] as Vec3,
    });
  }
  const convCtx: ConversationContext = {
    getCurrentModelId: () => 'train',
    getCurrentModelName: () => 'Tàu cao tốc',
    getSelectedId: () => 'train-nose',
    getSelectedSpec: () => trainSpecs.find((s) => s.id === 'train-nose') ?? null,
    isSelectedAssembled: () => true,
    getAssemblySummary: () => ({
      assembled: trainSpecs.length - 1,
      total: trainSpecs.length,
      percent: Math.round(((trainSpecs.length - 1) / trainSpecs.length) * 100),
      missingNames: ['Cần lấy điện'],
      nextName: 'Cần lấy điện',
      nextId: 'train-panto',
    }),
    getValidationReport: (): AssemblyValidationReport =>
      validateAssemblyState('train', 'Tàu cao tốc', trainSpecs, trainStates),
    listComponents: () =>
      trainSpecs.map((spec) => ({
        spec,
        assembled: assembledTrain.has(spec.id),
        visible: true,
      })),
    getRecentActions: () => ['Chọn “Mũi tàu”'],
  };
  const engine = new AiConversationEngine(convCtx);

  void (async () => {
    const explain = await engine.answerQuestion('Mũi tàu có chức năng gì?');
    check(
      'conversation: giải thích mũi tàu có tên + thứ tự lắp + kết nối',
      !!explain && explain.includes('Mũi tàu') && explain.includes('Thứ tự lắp') && explain.includes('Kết nối với'),
      explain ?? 'null',
    );
    const missingAns = await engine.answerQuestion('Còn thiếu linh kiện nào?');
    check(
      'conversation: thiếu linh kiện → nêu "Cần lấy điện"',
      !!missingAns && missingAns.includes('Cần lấy điện'),
      missingAns ?? 'null',
    );
    const nextAns = await engine.answerQuestion('Hướng dẫn tôi lắp linh kiện tiếp theo');
    check(
      'conversation: linh kiện tiếp theo → "Cần lấy điện"',
      !!nextAns && nextAns.includes('Cần lấy điện'),
      nextAns ?? 'null',
    );
    const guideAns = await engine.answerQuestion('Hướng dẫn lắp ráp từ đầu');
    check(
      'conversation: hướng dẫn từ đầu liệt kê theo thứ tự (ray trước mũi tàu)',
      !!guideAns &&
        guideAns.indexOf('Đường ray bản') >= 0 &&
        guideAns.indexOf('Đường ray bản') < guideAns.indexOf('Mũi tàu'),
      (guideAns ?? 'null').slice(0, 120),
    );
    const validAns = await engine.answerQuestion('Tôi đã lắp đúng chưa');
    check(
      'conversation: validation thật → nêu thiếu + tên linh kiện',
      !!validAns && validAns.includes('thiếu') && validAns.includes('Cần lấy điện'),
      (validAns ?? 'null').slice(0, 160),
    );
    const unknownAns = await engine.answerQuestion('Hôm nay trời đẹp quá');
    check(
      'conversation: câu không hiểu → nói rõ + gợi ý mẫu',
      !!unknownAns && unknownAns.includes('chưa hiểu') && unknownAns.includes('Phóng to CPU'),
      (unknownAns ?? 'null').slice(0, 120),
    );
    const greetAns = await engine.answerQuestion('Xin chào');
    check('conversation: chào hỏi → trả lời chào', !!greetAns && greetAns.includes('Xin chào'));

    // ---------- 11. VoiceCommandExecutor với context giả (ghi lại hành động) ----------
    const actions: string[] = [];
    const execAssembled = new Set(pcSpecs.map((s) => s.id));
    execAssembled.delete('pc-gpu');
    let execRunning = false;
    const execCtx: ToolExecutionContext = {
      currentModelId: 'pc',
      currentModelName: 'PC',
      selectedId: 'pc-gpu',
      componentExists: (id) => allSpecs.some((s) => s.id === id),
      componentModelId: (id) => allSpecs.find((s) => s.id === id)?.modelId ?? null,
      componentDisplayName: (id) => allSpecs.find((s) => s.id === id)?.displayName ?? null,
      isAssembled: (id) => execAssembled.has(id),
      isVisible: () => true,
      isRunning: () => execRunning,
      isAnimating: () => false,
      assembledCount: () => execAssembled.size,
      totalCount: () => pcSpecs.length,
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
      rotateModel: async () => {
        actions.push('rotateModel');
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
        execAssembled.add(id);
      },
      removeComponent: async (id) => {
        actions.push(`remove:${id}`);
        execAssembled.delete(id);
      },
      validateAssembly: () => null,
      completeAssembly: async () =>
        execAssembled.size === pcSpecs.length
          ? { ok: true, message: 'Đã hoàn thiện mô hình PC — 100% linh kiện đúng vị trí.' }
          : { ok: false, message: 'Chưa hoàn thiện được: còn thiếu linh kiện.' },
      startAnimation: () => {
        if (execRunning) return false;
        execRunning = true;
        actions.push('startAnimation');
        return true;
      },
      stopAnimation: () => {
        execRunning = false;
        actions.push('stopAnimation');
      },
      explainComponent: (id) => pcSpecs.find((s) => s.id === id)?.description ?? '',
      describeAssemblyStatus: () => `Đã lắp ${execAssembled.size}/${pcSpecs.length}.`,
    };
    const executor = new VoiceCommandExecutor(execCtx);

    const selRes = await executor.execute({ tool: 'select_component', componentId: 'pc-cpu' });
    check(
      'executor: chọn CPU → ok + đã thực thi',
      selRes.ok && selRes.message.includes('CPU') && actions.includes('select:pc-cpu'),
      selRes.message,
    );
    const zoomRes = await executor.execute({ tool: 'zoom_component', componentId: 'pc-gpu' });
    check('executor: phóng to GPU → ok', zoomRes.ok && zoomRes.message.includes('phóng to'), zoomRes.message);
    const beforeInvalid = actions.length;
    const invalidRes = await executor.execute({ tool: 'select_component', componentId: 'train-nose' });
    check(
      'executor: lệnh mô hình khác → từ chối, KHÔNG thực thi',
      !invalidRes.ok && actions.length === beforeInvalid,
      invalidRes.message,
    );
    const snapInvalid = await executor.execute({ tool: 'snap_component', componentId: 'pc-cpu' });
    check(
      'executor: snap linh kiện đã lắp → từ chối, KHÔNG thực thi',
      !snapInvalid.ok && !actions.includes('snap:pc-cpu'),
      snapInvalid.message,
    );
    const snapRes = await executor.execute({ tool: 'snap_component', componentId: 'pc-gpu' });
    check(
      'executor: snap GPU chưa lắp → ok + GPU thành đã lắp',
      snapRes.ok && execAssembled.has('pc-gpu'),
      snapRes.message,
    );
    const stopRes = await executor.execute({ tool: 'stop_animation' });
    check('executor: dừng khi không chạy → từ chối', !stopRes.ok, stopRes.message);
    const startRes = await executor.execute({ tool: 'start_animation' });
    check('executor: chạy → ok + đang chạy', startRes.ok && execRunning, startRes.message);
    const startAgain = await executor.execute({ tool: 'start_animation' });
    check('executor: chạy lần 2 → từ chối', !startAgain.ok);
    const explainRes = await executor.execute({ tool: 'explain_component', componentId: 'pc-cpu' });
    check(
      'executor: giải thích CPU → trả mô tả thật từ registry',
      explainRes.ok && explainRes.message.includes('Bộ xử lý trung tâm'),
      explainRes.message.slice(0, 80),
    );
    const statusRes = await executor.execute({ tool: 'get_assembly_status', detail: 'missing' });
    check('executor: hỏi trạng thái → ok', statusRes.ok && statusRes.message.length > 0);
    const completeRes = await executor.execute({ tool: 'complete_assembly' });
    check(
      'executor: hoàn thiện khi đã đủ → ok',
      completeRes.ok && completeRes.message.includes('Đã hoàn thiện'),
      completeRes.message,
    );

    console.log(`\nALL PHASE 4 LOGIC TESTS PASSED (${passed} checks).`);
  })().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}

main();
