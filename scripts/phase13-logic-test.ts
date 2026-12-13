/**
 * Unit test logic Phase 13 — Mic luôn mở + chấm đỏ:
 * 1. Máy trạng thái mic liên tục: off → starting → listening → hearing → listening;
 *    onend khi còn bật → tự mở phiên mới (Chrome tự dừng sau khoảng lặng);
 *    tắt → dừng phiên, không khởi động lại, hủy ngay thử lại đang chờ.
 * 2. Lỗi: bị từ chối quyền → error, KHÔNG vòng lặp khởi động lại, nút về TẮT;
 *    trình duyệt không hỗ trợ → error 'unsupported'; no-speech/network → thử
 *    lại tối đa 3 lần (backoff) rồi mới error; audio-capture → error ngay.
 * 3. Chấm đỏ: mapping trạng thái → màu/nhịp/chữ (đỏ chậm = đang nghe, đỏ nhanh
 *    = đang nhận giọng, xám = tắt, hổ phách = đang mở/lỗi) + class CSS chấm.
 * 4. Dispatch lệnh: mỗi câu cuối qua mic liên tục đều tới đúng
 *    VoiceAssistant.handleText thật (Intent Parser + Executor + Conversation
 *    Engine thật, dữ liệu registry thật) — liệt kê linh kiện, xoay 360 chậm,
 *    chọn linh kiện, dừng chuyển động.
 * Chạy bằng Node, không cần trình duyệt/micro thật (phiên recognition giả).
 * Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 13 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import {
  ContinuousVoice,
  micDotClassSuffix,
  micIndicatorForState,
  type ContinuousMicState,
  type ContinuousMicStateDetail,
  type ContinuousRecognitionResultEvent,
  type ContinuousRecognitionSession,
} from '../src/modules/continuousVoice';
import { AiConversationEngine, type ConversationContext } from '../src/modules/aiConversation';
import { validateAssemblyState, type AssemblyValidationReport, type ComponentLiveState } from '../src/modules/assemblyValidation';
import { VoiceCommandExecutor, type ToolExecutionContext } from '../src/modules/voiceCommandExecutor';
import { VoiceAssistant } from '../src/modules/voiceAssistant';
import { WebSpeechRecognition } from '../src/modules/voiceRecognition';
import { TextToSpeech } from '../src/modules/textToSpeech';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function specsOf(modelId: ModelId): ComponentSpec[] {
  return MODEL_DEFINITIONS.find((d) => d.id === modelId)!.specs;
}

/** Phiên recognition giả: ghi lại start/stop, bắn sự kiện theo lệnh test. */
class FakeRecognition implements ContinuousRecognitionSession {
  started = 0;
  stopped = 0;
  onresult: ((event: ContinuousRecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;

  start(): void {
    this.started++;
  }

  stop(): void {
    this.stopped++;
  }

  abort(): void {
    this.stopped++;
  }

  emitStart(): void {
    this.onstart?.();
  }

  emitResult(isFinal: boolean, transcript: string): void {
    this.onresult?.({
      results: {
        length: 1,
        0: { isFinal, length: 1, 0: { transcript } },
      },
    });
  }

  emitError(code: string): void {
    this.onerror?.({ error: code });
  }

  emitEnd(): void {
    this.onend?.();
  }
}

interface MicTrace {
  states: ContinuousMicState[];
  details: ContinuousMicStateDetail[];
  finals: string[];
  interims: string[];
  errors: string[];
}

function makeVoice(
  factory: () => ContinuousRecognitionSession | null,
  options?: { maxRetries?: number; retryBaseDelayMs?: number; hearingQuietMs?: number },
): { voice: ContinuousVoice; trace: MicTrace } {
  const trace: MicTrace = { states: [], details: [], finals: [], interims: [], errors: [] };
  const voice = new ContinuousVoice(factory, {
    onFinal: (text) => {
      trace.finals.push(text);
    },
    onInterim: (text) => {
      trace.interims.push(text);
    },
    onState: (state, detail) => {
      trace.states.push(state);
      trace.details.push(detail);
    },
    onErrorMessage: (message) => {
      trace.errors.push(message);
    },
  }, options);
  return { voice, trace };
}

async function main(): Promise<void> {
  // ---------- 1. Máy trạng thái cơ bản: off → starting → listening → off ----------
  {
    const sessions: FakeRecognition[] = [];
    const { voice, trace } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    check('mic: trạng thái ban đầu off, chưa bật', voice.getState() === 'off' && voice.isEnabled() === false);
    voice.enable();
    check('mic: bật → starting, mở 1 phiên, start 1 lần', voice.getState() === 'starting' && sessions.length === 1 && sessions[0]!.started === 1);
    check('mic: onState đã bắn starting', trace.states.includes('starting'));
    voice.enable();
    check('mic: bật lại khi đang bật → không mở phiên mới', sessions.length === 1);
    sessions[0]!.emitStart();
    check('mic: phiên bắt đầu → listening', voice.getState() === 'listening');
    voice.disable();
    check('mic: tắt → off + dừng phiên', voice.getState() === 'off' && voice.isEnabled() === false && sessions[0]!.stopped === 1);
    sessions[0]!.emitEnd();
    check('mic: onend sau khi tắt → KHÔNG khởi động lại', sessions.length === 1);
    voice.disable();
    check('mic: tắt lại khi đã tắt → vẫn off, không lỗi', voice.getState() === 'off');
  }

  // ---------- 2. Tự khởi động lại sau onend khi còn bật ----------
  {
    const sessions: FakeRecognition[] = [];
    const { voice } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitEnd();
    check('mic: onend khi còn bật → tự mở phiên mới', sessions.length === 2 && sessions[1]!.started === 1);
    check('mic: phiên mới đang starting (chờ onstart)', voice.getState() === 'starting');
    sessions[1]!.emitStart();
    check('mic: phiên mới bắt đầu → listening lại', voice.getState() === 'listening');
    sessions[1]!.emitEnd();
    check('mic: onend liên tiếp → mở phiên thứ 3', sessions.length === 3);
    sessions[1]!.emitEnd();
    check('mic: onend của phiên cũ (đã thay) → KHÔNG mở thêm (phiên cũ bị bỏ qua)', sessions.length === 3);
    sessions[2]!.emitEnd();
    check('mic: onend phiên hiện tại → mở phiên thứ 4 (không kẹt)', sessions.length === 4);
    voice.disable();
  }

  // ---------- 3. Interim → hearing, lặng → listening; final → onFinal ----------
  {
    const sessions: FakeRecognition[] = [];
    const { voice, trace } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitResult(false, 'xoay');
    check('mic: interim → onInterim nhận đúng text', trace.interims[0] === 'xoay');
    check('mic: interim → trạng thái hearing', voice.getState() === 'hearing');
    await sleep(60);
    check('mic: lặng sau interim → quay về listening', voice.getState() === 'listening');
    sessions[0]!.emitResult(false, 'xoay 360');
    sessions[0]!.emitResult(true, 'xoay 360 chậm');
    check('mic: final → onFinal nhận đúng câu', trace.finals[0] === 'xoay 360 chậm');
    check('mic: final → trạng thái listening (không kẹt hearing)', voice.getState() === 'listening');
    await sleep(60);
    check('mic: sau final vẫn listening (timer hearing đã hủy)', voice.getState() === 'listening');
    sessions[0]!.emitResult(true, 'dừng lại');
    sessions[0]!.emitEnd();
    sessions[1]!.emitStart();
    sessions[1]!.emitResult(true, 'chọn mũi tàu');
    check(
      'mic: mỗi câu cuối đều tới onFinal theo thứ tự (kể cả sau khi tự khởi động lại)',
      trace.finals.join('|') === 'xoay 360 chậm|dừng lại|chọn mũi tàu',
      trace.finals.join('|'),
    );
    voice.disable();
  }

  // ---------- 4. Bị từ chối quyền → error, KHÔNG khởi động lại ----------
  for (const code of ['not-allowed', 'service-not-allowed']) {
    const sessions: FakeRecognition[] = [];
    const { voice, trace } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitError(code);
    check(`mic: lỗi ${code} → trạng thái error`, voice.getState() === 'error');
    check(`mic: lỗi ${code} → mic TẮT (enabled=false, nút về tắt)`, voice.isEnabled() === false);
    check(
      `mic: lỗi ${code} → kind denied`,
      trace.details[trace.details.length - 1]?.kind === 'denied',
      String(trace.details[trace.details.length - 1]?.kind),
    );
    check(
      `mic: lỗi ${code} → hướng dẫn mở quyền ở thanh địa chỉ`,
      trace.errors.length === 1 && trace.errors[0]!.includes('thanh địa chỉ') && trace.errors[0]!.includes('Cho phép micro'),
      trace.errors[0] ?? '',
    );
    await sleep(80);
    check(`mic: lỗi ${code} → KHÔNG tự khởi động lại (không vòng lặp xin quyền)`, sessions.length === 1);
    voice.enable();
    check(`mic: bấm lại sau khi bị từ chối → mở phiên mới được`, sessions.length === 2);
    voice.disable();
  }

  // ---------- 5. Trình duyệt không hỗ trợ → error unsupported, không mở phiên ----------
  {
    const { voice, trace } = makeVoice(() => null, { retryBaseDelayMs: 15, hearingQuietMs: 25 });
    voice.enable();
    check('mic: không hỗ trợ → trạng thái error', voice.getState() === 'error');
    check('mic: không hỗ trợ → kind unsupported', trace.details[trace.details.length - 1]?.kind === 'unsupported');
    check(
      'mic: không hỗ trợ → báo dùng Chrome/Edge',
      trace.errors.length === 1 && trace.errors[0]!.includes('Chrome') && trace.errors[0]!.includes('Edge'),
      trace.errors[0] ?? '',
    );
    check('mic: không hỗ trợ → mic TẮT', voice.isEnabled() === false);
  }

  // ---------- 6. no-speech/network → thử lại tối đa 3 lần rồi mới error ----------
  for (const code of ['no-speech', 'network']) {
    const sessions: FakeRecognition[] = [];
    const { voice, trace } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { maxRetries: 3, retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitError(code);
    check(`mic: lỗi ${code} lần 1 → đang thử lại (starting, retryCount=1)`, voice.getState() === 'starting' && voice.getRetryCount() === 1);
    check(`mic: lỗi ${code} lần 1 → vẫn bật (chưa error)`, voice.isEnabled() === true);
    await sleep(60);
    check(`mic: lỗi ${code} → hết backoff mở phiên mới`, sessions.length === 2);
    sessions[1]!.emitStart();
    sessions[1]!.emitError(code);
    await sleep(80);
    check(`mic: lỗi ${code} lần 2 → mở phiên thứ 3`, sessions.length === 3 && voice.getRetryCount() === 2);
    sessions[2]!.emitStart();
    sessions[2]!.emitError(code);
    await sleep(100);
    check(`mic: lỗi ${code} lần 3 → mở phiên thứ 4 (hết lượt thử lại)`, sessions.length === 4 && voice.getRetryCount() === 3);
    sessions[3]!.emitStart();
    sessions[3]!.emitError(code);
    check(`mic: lỗi ${code} quá 3 lần → trạng thái error`, voice.getState() === 'error');
    check(
      `mic: lỗi ${code} quá 3 lần → kind retryable + hướng dẫn bấm lại nút Mic`,
      trace.details[trace.details.length - 1]?.kind === 'retryable' && trace.errors[0]!.includes('bấm nút Mic'),
      trace.errors[0] ?? '',
    );
    check(`mic: lỗi ${code} quá 3 lần → mic TẮT`, voice.isEnabled() === false);
    await sleep(80);
    check(`mic: lỗi ${code} hết lượt → KHÔNG mở thêm phiên`, sessions.length === 4);
  }

  // ---------- 7. Tắt giữa lúc chờ thử lại → hủy ngay, không mở phiên mới ----------
  {
    const sessions: FakeRecognition[] = [];
    const { voice } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { maxRetries: 3, retryBaseDelayMs: 50, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitError('no-speech');
    check('mic: đang chờ thử lại thì retryCount=1', voice.getRetryCount() === 1);
    voice.disable();
    await sleep(200);
    check('mic: tắt giữa backoff → KHÔNG mở phiên mới sau đó', sessions.length === 1);
    check('mic: tắt giữa backoff → trạng thái off', voice.getState() === 'off');
  }

  // ---------- 8. audio-capture → error ngay (không thử lại vô ích) ----------
  {
    const sessions: FakeRecognition[] = [];
    const { voice, trace } = makeVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      { maxRetries: 3, retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitError('audio-capture');
    check('mic: audio-capture → error ngay', voice.getState() === 'error');
    check('mic: audio-capture → kind device', trace.details[trace.details.length - 1]?.kind === 'device');
    await sleep(80);
    check('mic: audio-capture → KHÔNG thử lại', sessions.length === 1);
  }

  // ---------- 9. Chấm đỏ: mapping trạng thái → màu/nhịp/chữ + class CSS ----------
  {
    const expected: Array<{ state: ContinuousMicState; dot: string; pulse: string; label: string; suffix: string }> = [
      { state: 'off', dot: 'grey', pulse: 'none', label: 'Mic tắt', suffix: '' },
      { state: 'listening', dot: 'red', pulse: 'slow', label: 'Đang nghe', suffix: ' mic-dot-live' },
      { state: 'hearing', dot: 'red', pulse: 'fast', label: 'Đang nghe', suffix: ' mic-dot-hearing' },
      { state: 'starting', dot: 'amber', pulse: 'slow', label: 'Đang mở mic…', suffix: ' mic-dot-starting' },
      { state: 'error', dot: 'amber', pulse: 'none', label: 'Mic lỗi', suffix: ' mic-dot-error' },
    ];
    for (const e of expected) {
      const ind = micIndicatorForState(e.state);
      check(`chấm đỏ: ${e.state} → chấm ${e.dot}`, ind.dot === e.dot, JSON.stringify(ind));
      check(`chấm đỏ: ${e.state} → nhịp ${e.pulse}`, ind.pulse === e.pulse, JSON.stringify(ind));
      check(`chấm đỏ: ${e.state} → chữ “${e.label}” đọc được trực tiếp`, ind.label === e.label, JSON.stringify(ind));
      check(`chấm đỏ: ${e.state} → class “${e.suffix.trim() || '(không hậu tố)'}”`, micDotClassSuffix(e.state) === e.suffix);
    }
    const hearing = micIndicatorForState('hearing');
    const listening = micIndicatorForState('listening');
    check(
      'chấm đỏ: đang nhận giọng nháy NHANH hơn đang nghe (fast > slow)',
      hearing.pulse === 'fast' && listening.pulse === 'slow',
    );
  }

  // ---------- 10. Dispatch lệnh qua mic liên tục → VoiceAssistant thật ----------
  {
    const allSpecs = MODEL_DEFINITIONS.flatMap((d) => d.specs);
    const trainSpecs = specsOf('train');
    const assembledTrain = new Set(trainSpecs.map((s) => s.id));
    const trainStates = new Map<string, ComponentLiveState>();
    for (const spec of trainSpecs) {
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
        assembled: trainSpecs.length,
        total: trainSpecs.length,
        percent: 100,
        missingNames: [],
        nextName: null,
        nextId: null,
      }),
      getValidationReport: (): AssemblyValidationReport =>
        validateAssemblyState('train', 'Tàu cao tốc', trainSpecs, trainStates),
      listComponents: () =>
        trainSpecs.map((spec) => ({ spec, assembled: true, visible: true })),
      getRecentActions: () => [],
    };
    const actions: string[] = [];
    let execRunning = true;
    const execCtx: ToolExecutionContext = {
      currentModelId: 'train',
      currentModelName: 'Tàu cao tốc',
      selectedId: 'train-nose',
      componentExists: (id) => allSpecs.some((s) => s.id === id),
      componentModelId: (id) => allSpecs.find((s) => s.id === id)?.modelId ?? null,
      componentDisplayName: (id) => allSpecs.find((s) => s.id === id)?.displayName ?? null,
      isAssembled: (id) => assembledTrain.has(id),
      isVisible: () => true,
      isRunning: () => execRunning,
      isAnimating: () => false,
      assembledCount: () => assembledTrain.size,
      totalCount: () => trainSpecs.length,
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
      },
      removeComponent: async (id) => {
        actions.push(`remove:${id}`);
      },
      validateAssembly: () => null,
      completeAssembly: async () => ({ ok: true, message: 'Đã hoàn thiện mô hình.' }),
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
      explainComponent: (id) => trainSpecs.find((s) => s.id === id)?.description ?? '',
      describeAssemblyStatus: () => `Đã lắp ${assembledTrain.size}/${trainSpecs.length}.`,
    };
    const assistantTexts: string[] = [];
    const assistant = new VoiceAssistant(
      {
        recognition: new WebSpeechRecognition(),
        tts: new TextToSpeech(),
        conversation: new AiConversationEngine(convCtx),
        executor: new VoiceCommandExecutor(execCtx),
      },
      {
        onUserText: () => {},
        onAssistantText: (text) => {
          assistantTexts.push(text);
        },
        onStatus: () => {},
        onCommandLog: () => {},
        onMicState: () => {},
        onInterimTranscript: () => {},
        // Phase 14 — callback mới (không dùng ở test Phase 13, chỉ để đủ hợp đồng).
        onHeardFinal: () => {},
        onHeardLog: () => {},
        onSuggestion: () => {},
        getParserContext: () => ({ currentModelId: 'train', selectedId: null }),
        isSpeakEnabled: () => false,
      },
    );

    const sessions: FakeRecognition[] = [];
    // Nối mic liên tục vào đúng đường handleText (như AppShell nối thật).
    const continuous = new ContinuousVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      {
        onFinal: (text) => {
          void assistant.handleText(text, 'voice');
        },
        onInterim: () => {},
        onState: () => {},
        onErrorMessage: () => {},
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    continuous.enable();
    sessions[0]!.emitStart();

    sessions[0]!.emitResult(true, 'xoay 360 chậm');
    await sleep(80);
    check('dispatch: “xoay 360 chậm” qua mic liên tục → rotateModel chạy', actions.includes('rotateModel'), actions.join(','));
    check(
      'dispatch: “xoay 360 chậm” → lịch sử lệnh ghi done',
      assistant.getCommandHistory().some((e) => e.text === 'xoay 360 chậm' && e.status === 'done'),
      JSON.stringify(assistant.getCommandHistory().map((e) => e.text)),
    );

    sessions[0]!.emitResult(true, 'chọn mũi tàu');
    await sleep(80);
    check('dispatch: “chọn mũi tàu” qua mic liên tục → select train-nose', actions.includes('select:train-nose'), actions.join(','));

    sessions[0]!.emitResult(true, 'liệt kê linh kiện');
    await sleep(80);
    check(
      'dispatch: “liệt kê linh kiện” qua mic liên tục → hỏi đáp get_assembly_status done',
      assistant.getCommandHistory().some((e) => e.text === 'liệt kê linh kiện' && e.tool === 'get_assembly_status' && e.status === 'done'),
      JSON.stringify(assistant.getCommandHistory().map((e) => `${e.text}:${e.tool}:${e.status}`)),
    );
    check(
      'dispatch: “liệt kê linh kiện” → trả lời có tên linh kiện thật',
      assistantTexts.some((t) => t.includes('Mũi tàu')),
      assistantTexts.join(' | ').slice(0, 200),
    );

    sessions[0]!.emitResult(true, 'dừng lại');
    await sleep(80);
    check('dispatch: “dừng lại” qua mic liên tục → stopAnimation chạy', actions.includes('stopAnimation'), actions.join(','));

    check(
      'dispatch: 4 câu cuối qua mic liên tục → 4 lệnh trong lịch sử',
      assistant.getCommandHistory().length === 4,
      String(assistant.getCommandHistory().length),
    );
    continuous.disable();
  }

  console.log(`ALL PHASE 13 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
