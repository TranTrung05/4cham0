/**
 * Unit test logic Phase 14 — Nghe mờ + giữ tay 2 giây + vuốt xoay:
 * 1. Fuzzy intent: không dấu, từ nghe nhầm (Levenshtein), từ đệm, alias mới —
 *    khớp đúng lệnh; từ mơ hồ (2 lệnh cùng gần) thì KHÔNG đoán mò; lệnh cũ
 *    vẫn chạy y như trước.
 * 2. Độ tin cậy thấp: KHÔNG thực thi lệnh đoán mò — hỏi lại kèm gợi ý một
 *    chạm; bấm xác nhận mới chạy; không gợi ý được thì bảo nói lại; độ tin
 *    cậy cao / không có độ tin cậy thì chạy như cũ.
 * 3. Nhật ký "đã nghe": giữ đúng 5 câu gần nhất (câu cũ nhất rớt ra), ghi rõ
 *    đã thực thi / đã hỏi lại / không hiểu + độ tin cậy.
 * 4. ContinuousVoice: câu cuối kèm độ tin cậy (có/không) đẩy qua onFinal.
 * 5. Dwell 2 giây: trong vùng tích lũy đủ 2 s mới mở khóa; rời vùng trước
 *    2 s thì tính lại từ đầu; sau mở khóa rời vùng quá 1 s ân hạn thì khóa
 *    lại; rời rồi vào lại trong ân hạn thì vẫn mở.
 * 6. Đang khóa thì controller bỏ qua MỌI cử chỉ (kể cả GRAB đã chốt); mở
 *    khóa rồi cử chỉ mới có tác dụng (pinch chọn + kéo được).
 * 7. Vuốt xoay: vuốt phải xoay phải, vuốt trái xoay trái, vuốt nhanh xoay
 *    nhanh hơn vuốt chậm, trớn decay dần rồi dừng, di chuyển dọc/chậm không
 *    thành vuốt, pinch-drag không xoay mô hình.
 * 8. Siết chặt nhận diện: tay tin cậy nhất thắng, tay chủ yếu ngoài khung
 *    bị bỏ, ngưỡng classifier mặc định 0,60 (tay thật vẫn nhận, tay nửa mở
 *    vẫn chặn), guide modal có đủ 9 cử chỉ (thêm vuốt xoay).
 * Chạy bằng Node, không cần trình duyệt/micro/camera thật.
 * Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 14 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import { jointedHand } from './handPoseSim';
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import {
  parseVoiceCommand,
  levenshtein,
  fuzzyCorrectText,
  stripFillerWords,
  normalizeVietnamese,
  type ParserContext,
} from '../src/modules/intentParser';
import { VoiceAssistant, LOW_CONFIDENCE_THRESHOLD, type LowConfidenceSuggestion } from '../src/modules/voiceAssistant';
import { VoiceHeardLog, formatHeardEntry, VOICE_HEARD_LOG_MAX, type VoiceHeardEntry } from '../src/modules/voiceHeardLog';
import {
  ContinuousVoice,
  type ContinuousRecognitionResultEvent,
  type ContinuousRecognitionSession,
} from '../src/modules/continuousVoice';
import { GestureDwellTracker, DWELL_MS, DWELL_GRACE_MS } from '../src/modules/gestureDwell';
import { SwipeRotateTracker, SWIPE_MIN_VELOCITY, SWIPE_GAIN } from '../src/modules/swipeRotate';
import {
  GestureClassifier,
  DEFAULT_GESTURE_CLASSIFIER_CONFIG,
  selectUsableHands,
  makeSyntheticHand,
  type GestureFrameResult,
  type HandInput,
} from '../src/modules/gestureRecognition';
import {
  GestureActionController,
  type GestureViewer,
} from '../src/modules/gestureActions';
import { GESTURE_GUIDE_ENTRIES, resolveGuideEntryId } from '../src/modules/gestureGuide';
import { AiConversationEngine, type ConversationContext } from '../src/modules/aiConversation';
import { validateAssemblyState, type AssemblyValidationReport, type ComponentLiveState } from '../src/modules/assemblyValidation';
import { VoiceCommandExecutor, type ToolExecutionContext } from '../src/modules/voiceCommandExecutor';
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

const CTX_PC: ParserContext = { currentModelId: 'pc', selectedId: null };
const CTX_TRAIN: ParserContext = { currentModelId: 'train', selectedId: null };

async function main(): Promise<void> {
  // ---------- 1. Levenshtein ----------
  check('levenshtein: giống nhau = 0', levenshtein('xoay', 'xoay') === 0);
  check('levenshtein: kitten/sitting = 3', levenshtein('kitten', 'sitting') === 3);
  check('levenshtein: xoai/xoay = 1', levenshtein('xoai', 'xoay') === 1);
  check('levenshtein: chuỗi rỗng', levenshtein('', 'abc') === 3 && levenshtein('abc', '') === 3);

  // ---------- 2. Fuzzy intent: không dấu ----------
  {
    const r = parseVoiceCommand('phong to cpu', CTX_PC);
    check(
      'fuzzy: "phong to cpu" (không dấu) → phóng to CPU',
      r.kind === 'tool' && r.call.tool === 'zoom_component' && r.call.componentId === 'pc-cpu',
      JSON.stringify(r),
    );
    const r2 = parseVoiceCommand('chon mui tau', CTX_TRAIN);
    check(
      'fuzzy: "chon mui tau" (không dấu) → chọn mũi tàu',
      r2.kind === 'tool' && r2.call.tool === 'select_component' && r2.call.componentId === 'train-nose',
      JSON.stringify(r2),
    );
    const r3 = parseVoiceCommand('con thieu linh kien nao', CTX_TRAIN);
    check(
      'fuzzy: "con thieu linh kien nao" (không dấu) → hỏi thiếu linh kiện',
      r3.kind === 'tool' && r3.call.tool === 'get_assembly_status' && r3.call.detail === 'missing',
      JSON.stringify(r3),
    );
  }

  // ---------- 3. Fuzzy intent: từ nghe nhầm (sửa 1 ký tự) ----------
  {
    check('fuzzyCorrectText: "xoai" → "xoay"', fuzzyCorrectText('xoai mo hinh') === 'xoay mo hinh');
    check('fuzzyCorrectText: "soay 360 cham" → "xoay 360 cham"', fuzzyCorrectText('soay 360 cham') === 'xoay 360 cham');
    const r = parseVoiceCommand('xoai mo hinh 360 do', CTX_TRAIN);
    check(
      'fuzzy: "xoai mo hinh 360 do" (nghe nhầm xoay) → xoay mô hình 360°',
      r.kind === 'tool' && r.call.tool === 'rotate_model' && Math.abs((r.call.angleRad ?? 0) - Math.PI * 2) < 1e-9,
      JSON.stringify(r),
    );
    check('fuzzy: nghe nhầm nhưng sửa được thì correctedFrom ghi lại câu gốc', r.kind === 'tool' && r.correctedFrom === 'xoai mo hinh 360 do');
    const r2 = parseVoiceCommand('soay 360 cham', CTX_TRAIN);
    check(
      'fuzzy: "soay 360 cham" → xoay chậm 360°',
      r2.kind === 'tool' && r2.call.tool === 'rotate_model' && r2.call.slow === true,
      JSON.stringify(r2),
    );
    const r3 = parseVoiceCommand('phong to se pe u', CTX_PC);
    check(
      'fuzzy: "phong to se pe u" (CPU nghe thành 3 âm rời) → KHÔNG bịa linh kiện: chỉ phóng to mô hình (fallback có sẵn của parser)',
      r3.kind === 'tool' && r3.call.tool === 'zoom_model' && !('componentId' in r3.call),
      JSON.stringify(r3),
    );
  }

  // ---------- 4. Fuzzy intent: từ đệm + alias mới ----------
  {
    check('stripFillerWords: bỏ "làm ơn … giúp tôi"', stripFillerWords('lam on phong to cpu giup toi') === 'phong to cpu');
    check('stripFillerWords: bỏ "nhé" cuối câu', stripFillerWords('phong to cpu nhe') === 'phong to cpu');
    check('stripFillerWords: bỏ "hãy" đầu câu', stripFillerWords('hay xoay mo hinh') === 'xoay mo hinh');
    check('stripFillerWords: không cắt từ giữa cụm lệnh', stripFillerWords('chon mui tau') === 'chon mui tau');
    const r = parseVoiceCommand('làm ơn phóng to CPU giúp tôi', CTX_PC);
    check(
      'fuzzy: "làm ơn phóng to CPU giúp tôi" → phóng to CPU',
      r.kind === 'tool' && r.call.tool === 'zoom_component' && r.call.componentId === 'pc-cpu',
      JSON.stringify(r),
    );
    const r2 = parseVoiceCommand('phóng to CPU nhé', CTX_PC);
    check('fuzzy: "phóng to CPU nhé" → phóng to CPU', r2.kind === 'tool' && r2.call.tool === 'zoom_component');
    const r3 = parseVoiceCommand('mở to', CTX_PC);
    check(
      'fuzzy alias: "mở to" → phóng to mô hình',
      r3.kind === 'tool' && r3.call.tool === 'zoom_model' && r3.call.direction === 'in',
      JSON.stringify(r3),
    );
    const r4 = parseVoiceCommand('nhỏ lại', CTX_PC);
    check(
      'fuzzy alias: "nhỏ lại" → thu nhỏ mô hình',
      r4.kind === 'tool' && r4.call.tool === 'zoom_model' && r4.call.direction === 'out',
      JSON.stringify(r4),
    );
    const r5 = parseVoiceCommand('chạm vào CPU', CTX_PC);
    check(
      'fuzzy alias: "chạm vào CPU" → chọn CPU',
      r5.kind === 'tool' && r5.call.tool === 'select_component' && r5.call.componentId === 'pc-cpu',
      JSON.stringify(r5),
    );
    const r6 = parseVoiceCommand('quay vòng', CTX_TRAIN);
    check(
      'fuzzy alias: "quay vòng" → xoay mô hình 360°',
      r6.kind === 'tool' && r6.call.tool === 'rotate_model' && Math.abs((r6.call.angleRad ?? 0) - Math.PI * 2) < 1e-9,
      JSON.stringify(r6),
    );
  }

  // ---------- 5. Fuzzy: KHÔNG đoán mò giữa 2 lệnh + lệnh cũ vẫn chạy ----------
  {
    // "lao" cách đều "tao"/"sao"/"nao"/"lap" (cùng 1 ký tự) → không sửa, vẫn không hiểu.
    check('fuzzy: từ mơ hồ "lao cpu" → KHÔNG sửa mò, vẫn unknown', parseVoiceCommand('lao cpu', CTX_PC).kind === 'unknown');
    check('fuzzy: câu vô nghĩa vẫn unknown', parseVoiceCommand('mua tau hoa di choi', CTX_TRAIN).kind === 'unknown');
    const r = parseVoiceCommand('dừng lại', CTX_TRAIN);
    check('lệnh cũ: "dừng lại" vẫn chạy', r.kind === 'tool' && r.call.tool === 'stop_animation');
    const r2 = parseVoiceCommand('Có những linh kiện nào trong này?', CTX_TRAIN);
    check(
      'lệnh cũ: "Có những linh kiện nào trong này?" vẫn chạy',
      r2.kind === 'tool' && r2.call.tool === 'get_assembly_status' && r2.call.detail === 'structure',
      JSON.stringify(r2),
    );
    const r3 = parseVoiceCommand('hoàn thiện mô hình', CTX_TRAIN);
    check('lệnh cũ: "hoàn thiện mô hình" vẫn chạy', r3.kind === 'tool' && r3.call.tool === 'complete_assembly');
    check('normalizeVietnamese: bỏ dấu + đ→d', normalizeVietnamese('Phóng to CPU!') === 'phong to cpu');
  }

  // ---------- 6. Độ tin cậy thấp: hỏi lại thay vì thực thi ----------
  const assistantHarness = buildAssistantHarness();
  {
    const { assistant, actions, texts, suggestions } = assistantHarness;
    await assistant.handleText('xoay 360 chậm', 'voice', 0.3);
    check(
      'low-conf 0,3: KHÔNG thực thi lệnh (rotateModel chưa chạy)',
      !actions.includes('rotateModel'),
      actions.join(','),
    );
    check(
      'low-conf 0,3: có gợi ý một chạm "xoay mô hình 360° chậm"',
      suggestions.length === 1 && suggestions[0]!.suggestionLabel === 'xoay mô hình 360° chậm',
      JSON.stringify(suggestions),
    );
    check(
      'low-conf 0,3: câu trả lời nói rõ câu đã nghe + độ tin cậy + hỏi lại',
      texts.some((t) => t.includes('Mình nghe là') && t.includes('30%') && t.includes('bạn có ý nói')),
      texts.join(' | ').slice(0, 300),
    );
    check(
      'low-conf 0,3: nhật ký ghi "Đã hỏi lại"',
      assistant.getHeardLog().some((e) => e.text === 'xoay 360 chậm' && e.outcome === 'asked' && e.confidence === 0.3),
      JSON.stringify(assistant.getHeardLog()),
    );
    // Bấm xác nhận một chạm → chạy đúng lệnh đã gợi ý.
    await assistant.confirmPendingSuggestion();
    check('low-conf: bấm xác nhận → rotateModel chạy', actions.includes('rotateModel'), actions.join(','));
    check(
      'low-conf: bấm xác nhận → mục nhật ký thành "Đã thực thi" (không thêm mục mới)',
      assistant.getHeardLog().filter((e) => e.text === 'xoay 360 chậm').length === 1 &&
        assistant.getHeardLog().find((e) => e.text === 'xoay 360 chậm')?.outcome === 'executed',
      JSON.stringify(assistant.getHeardLog()),
    );
    check('low-conf: sau xác nhận gợi ý biến mất', suggestions[suggestions.length - 1] === null);
  }

  // ---------- 7. Độ tin cậy thấp nhưng không gợi ý được + cao thì chạy thẳng ----------
  {
    const { assistant, actions, texts } = buildAssistantHarness();
    await assistant.handleText('blabla khong hieu gi ca', 'voice', 0.2);
    check(
      'low-conf 0,2 không gợi ý được: KHÔNG thực thi, bảo nói lại',
      actions.length === 0 && texts.some((t) => t.includes('20%') && t.includes('nói lại')),
      texts.join(' | ').slice(0, 200),
    );
    check(
      'low-conf 0,2 không gợi ý được: nhật ký "Không hiểu"',
      assistant.getHeardLog().some((e) => e.outcome === 'not-understood'),
      JSON.stringify(assistant.getHeardLog()),
    );

    await assistant.handleText('xoay 360 chậm', 'voice', 0.9);
    check('high-conf 0,9: thực thi ngay, không hỏi lại', actions.includes('rotateModel'), actions.join(','));
    check(
      'high-conf 0,9: nhật ký "Đã thực thi" kèm 90%',
      assistant.getHeardLog().some((e) => e.text === 'xoay 360 chậm' && e.outcome === 'executed' && e.confidence === 0.9),
      JSON.stringify(assistant.getHeardLog()),
    );

    await assistant.handleText('dừng lại', 'voice', null);
    check(
      'không có độ tin cậy (null): chạy như cũ (không hỏi lại)',
      actions.includes('stopAnimation'),
      actions.join(','),
    );
    check(
      `ngưỡng thấp = ${LOW_CONFIDENCE_THRESHOLD} (0,5): 0,49 hỏi lại, 0,5 chạy thẳng`,
      LOW_CONFIDENCE_THRESHOLD === 0.5,
    );
    const { assistant: a2, actions: act2 } = buildAssistantHarness();
    await a2.handleText('dừng lại', 'voice', 0.49);
    check('conf 0,49 < ngưỡng → hỏi lại, không chạy', !act2.includes('stopAnimation'));
    await a2.handleText('dừng lại', 'voice', 0.5);
    check('conf 0,5 = ngưỡng → chạy thẳng', act2.includes('stopAnimation'));
  }

  // ---------- 8. Nhật ký "đã nghe": giữ đúng 5 câu gần nhất ----------
  {
    const { assistant } = buildAssistantHarness();
    const cmds = ['dừng lại', 'xoay 360 chậm', 'chọn mũi tàu', 'phóng to cpu', 'hoàn thiện mô hình', 'dừng lại'];
    for (const c of cmds) await assistant.handleText(c, 'voice', 0.95);
    const log = assistant.getHeardLog();
    check(`nhật ký giữ đúng ${VOICE_HEARD_LOG_MAX} câu gần nhất`, log.length === VOICE_HEARD_LOG_MAX, `nhận ${log.length}`);
    check(
      'nhật ký: câu cũ nhất ("dừng lại" đầu tiên) đã rớt ra, câu mới nhất còn',
      log[0]!.text === 'xoay 360 chậm' && log[log.length - 1]!.text === 'dừng lại',
      log.map((e) => e.text).join('|'),
    );
    const formatted = formatHeardEntry(log[0]!);
    check(
      'formatHeardEntry: có giờ + câu nghe + % + kết quả xử lý',
      formatted.includes('“xoay 360 chậm”') && formatted.includes('95%') && formatted.includes('Đã thực thi'),
      formatted,
    );
    const pure = new VoiceHeardLog();
    for (let i = 0; i < 7; i++) pure.add({ text: `câu ${i}`, confidence: 0.8, outcome: 'executed', detail: '' });
    check('VoiceHeardLog thuần: 7 câu vào → còn 5', pure.getEntries().length === 5);
  }

  // ---------- 9. ContinuousVoice: câu cuối kèm độ tin cậy ----------
  {
    const finals: Array<{ text: string; confidence: number | null }> = [];
    const sessions: FakeRecognition[] = [];
    const voice = new ContinuousVoice(
      () => {
        const s = new FakeRecognition();
        sessions.push(s);
        return s;
      },
      {
        onFinal: (text, confidence) => {
          finals.push({ text, confidence });
        },
        onInterim: () => {},
        onState: () => {},
        onErrorMessage: () => {},
      },
      { retryBaseDelayMs: 15, hearingQuietMs: 25 },
    );
    voice.enable();
    sessions[0]!.emitStart();
    sessions[0]!.emitResult(true, 'xoay 360 chậm', 0.42);
    check(
      'continuous: final kèm confidence 0,42 đẩy qua onFinal',
      finals.length === 1 && finals[0]!.text === 'xoay 360 chậm' && finals[0]!.confidence === 0.42,
      JSON.stringify(finals),
    );
    sessions[0]!.emitResult(true, 'dừng lại');
    check(
      'continuous: final không có confidence → null (không bịa số)',
      finals.length === 2 && finals[1]!.confidence === null,
      JSON.stringify(finals),
    );
    voice.disable();
  }

  // ---------- 10. Dwell 2 giây: tích lũy, reset, ân hạn ----------
  {
    check(`DWELL_MS = 2000 (đúng đề xuất của owner)`, DWELL_MS === 2000);
    check(`DWELL_GRACE_MS = 1000`, DWELL_GRACE_MS === 1000);
    const d = new GestureDwellTracker();
    check('dwell: ban đầu locked, progress 0', d.getState() === 'locked' && d.snapshot(0).progress === 0);
    d.update(true, 0);
    check('dwell: tay vào vùng → arming, progress 0', d.getState() === 'arming' && d.progressAt(0) === 0);
    d.update(true, 1000);
    check('dwell: giữ 1 s → progress 0,5, còn 1,0 s', Math.abs(d.progressAt(1000) - 0.5) < 1e-9 && Math.abs(d.remainingSecAt(1000) - 1.0) < 1e-9);
    d.update(true, 1999);
    check('dwell: giữ 1999 ms → vẫn arming (chưa đủ 2 s)', d.getState() === 'arming');
    const unlocked = d.update(true, 2000);
    check('dwell: giữ đủ 2000 ms → unlocked, báo chuyển trạng thái', unlocked && d.getState() === 'unlocked');
    check('dwell: đã mở → progress 1', d.progressAt(2000) === 1);

    // Rời vùng trước 2 s → tính lại từ đầu.
    const d2 = new GestureDwellTracker();
    d2.update(true, 0);
    d2.update(true, 1500);
    d2.update(false, 1600);
    check('dwell: rời vùng lúc 1,5 s → về locked, progress 0', d2.getState() === 'locked' && d2.progressAt(1600) === 0);
    d2.update(true, 1700);
    d2.update(true, 2700);
    check('dwell: vào lại thì tính lại từ đầu (cần đủ 2 s mới)', d2.getState() === 'arming' && d2.progressAt(2700) === 0.5);
    d2.update(true, 3700);
    check('dwell: giữ đủ 2 s lần 2 → unlocked', d2.getState() === 'unlocked');

    // Sau mở khóa: rời vùng trong ân hạn 1 s thì vẫn mở; quá 1 s thì khóa lại.
    const d3 = new GestureDwellTracker();
    d3.update(true, 0);
    d3.update(true, 2000);
    check('dwell: mở khóa xong', d3.getState() === 'unlocked');
    d3.update(false, 2500);
    check('dwell: rời vùng 500 ms (trong ân hạn) → vẫn unlocked', d3.getState() === 'unlocked');
    d3.update(true, 2900);
    check('dwell: vào lại trong ân hạn → vẫn unlocked', d3.getState() === 'unlocked');
    d3.update(false, 3000);
    d3.update(false, 3900);
    check('dwell: rời vùng 900 ms → vẫn unlocked', d3.getState() === 'unlocked');
    const relocked = d3.update(false, 4100);
    check('dwell: rời vùng 1100 ms (> ân hạn 1 s) → khóa lại, báo chuyển trạng thái', relocked && d3.getState() === 'locked');
    d3.reset();
    check('dwell: reset → locked', d3.getState() === 'locked');
  }

  // ---------- 11. Đang khóa thì controller bỏ qua MỌI cử chỉ ----------
  {
    const { controller, calls, displays } = makeDwellController();
    const openHand = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
    const pinchHand = makeSyntheticHand(0.5, 0.56, 'PINCH');
    const openFrame = (events: GestureFrameResult['events'] = [], pointer: [number, number, number] = [0.5, 0.5, 0]): GestureFrameResult => ({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.95,
      state: 'ACTIVE',
      pointer,
      handCount: 1,
      events,
    });
    const pinchFrame = (events: GestureFrameResult['events'] = []): GestureFrameResult => ({
      gesture: 'pinch',
      raw: 'PINCH',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.5, 0.5, 0],
      handCount: 1,
      events,
    });

    // Tay vào vùng lúc t=0 nhưng chưa đủ 2 s → GRAB bị bỏ qua hoàn toàn.
    controller.handleFrame(openFrame([{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }]), [{ landmarks: openHand, handedness: 'right', score: 0.98 }], false, 0);
    controller.handleFrame(
      pinchFrame([{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }]),
      [{ landmarks: pinchHand, handedness: 'right', score: 0.98 }],
      false,
      100,
    );
    check(
      'dwell khóa: GRAB khi chưa đủ 2 s → KHÔNG raycast chọn, KHÔNG bắt đầu kéo',
      calls.select.length === 0 && calls.beginDrag.length === 0,
      JSON.stringify(calls),
    );
    check(
      'dwell khóa: hiển thị nhắc giữ tay để kích hoạt (không báo cử chỉ đã nhận)',
      displays.some((d) => d.a.includes('kích hoạt')),
      displays.map((d) => d.a).join(' | '),
    );
    check('dwell khóa: điểm trỏ tay trong 3D bị ẩn (không hiện vòng trỏ)', calls.hover.length >= 1 && calls.hover.every((h) => h === null));

    // Giữ tay đủ 2 s → mở khóa; GRAB sau đó có tác dụng.
    controller.handleFrame(openFrame([{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }]), [{ landmarks: openHand, handedness: 'right', score: 0.98 }], false, 2100);
    check('dwell: giữ đủ 2 s → controller unlocked', controller.getDwellState() === 'unlocked');
    controller.handleFrame(
      pinchFrame([{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }]),
      [{ landmarks: pinchHand, handedness: 'right', score: 0.98 }],
      false,
      2200,
    );
    check(
      'dwell mở: GRAB → raycast chọn + bắt đầu kéo như cũ',
      calls.select.length === 1 && calls.beginDrag.length === 1 && calls.beginDrag[0]![0] === 'pc-cpu',
      JSON.stringify(calls),
    );

    // Tay rời khung > 1 s ân hạn → khóa lại; GRAB sau đó lại bị bỏ qua.
    controller.handleFrame({ gesture: 'none', raw: 'NO_HAND', confidence: 0, state: 'NO_HAND', pointer: null, handCount: 0, events: [] }, [], false, 2300);
    controller.handleFrame({ gesture: 'none', raw: 'NO_HAND', confidence: 0, state: 'NO_HAND', pointer: null, handCount: 0, events: [] }, [], false, 3400);
    check('dwell: tay rời > 1 s → khóa lại', controller.getDwellState() === 'locked');
    const selectBefore = calls.select.length;
    controller.handleFrame(
      pinchFrame([{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }]),
      [{ landmarks: pinchHand, handedness: 'right', score: 0.98 }],
      false,
      3500,
    );
    check('dwell khóa lại: GRAB lại bị bỏ qua', calls.select.length === selectBefore, `trước ${selectBefore}, sau ${calls.select.length}`);
    check('dwell: controller bật dwell (AppShell bật)', controller.isDwellEnabled() === true);
    const plain = new GestureActionController(
      { selectAtNormalized: () => null, pickComponentAtNormalized: () => null, setHoverComponent: () => undefined, getSelectedId: () => null, beginGestureDrag: () => false, moveGestureDrag: () => undefined, endGestureDrag: () => undefined, orbitCamera: () => undefined, orbitCameraVertical: () => undefined, zoomBy: () => undefined, rotateModelBy: () => undefined } as unknown as GestureViewer,
      () => makeTestSettings(),
      { onStatus: () => undefined, onDisplay: () => undefined, onCycleToolMode: () => undefined },
    );
    check('dwell: controller mặc định TẮT dwell (test cũ không đổi hành vi)', plain.isDwellEnabled() === false);
  }

  // ---------- 12. Vuốt xoay (tracker thuần) ----------
  {
    // Vuốt sang phải: x tăng đều 0,06 mỗi 33 ms (≈ 1,8 NDC/s).
    const right = new SwipeRotateTracker();
    let lastRight: number | null = null;
    for (let i = 0; i < 6; i++) {
      const u = right.update(0.3 + i * 0.06, 0.5, i * 0.033);
      if (i >= 2) lastRight = u.angleDelta;
    }
    check('swipe phải: đang vuốt, hướng phải, góc xoay dương', (() => {
      const u = right.update(0.66, 0.5, 0.198);
      return u.swiping && u.direction === 'right' && u.angleDelta > 0;
    })(), `lastRight=${lastRight}`);
    check('swipe phải: vận tốc ngang vượt ngưỡng vuốt', right.getVelocity() >= SWIPE_MIN_VELOCITY, `v=${right.getVelocity()}`);

    // Vuốt sang trái: x giảm đều → góc xoay âm.
    const left = new SwipeRotateTracker();
    for (let i = 0; i < 6; i++) left.update(0.7 - i * 0.06, 0.5, i * 0.033);
    const lu = left.update(0.34, 0.5, 0.198);
    check('swipe trái: hướng trái, góc xoay âm', lu.swiping && lu.direction === 'left' && lu.angleDelta < 0, JSON.stringify(lu));

    // Vuốt nhanh xoay nhanh hơn vuốt chậm (cùng khoảng thời gian).
    const fast = new SwipeRotateTracker();
    const slow = new SwipeRotateTracker();
    for (let i = 0; i < 6; i++) {
      fast.update(0.2 + i * 0.08, 0.5, i * 0.033);
      slow.update(0.2 + i * 0.015, 0.5, i * 0.033);
    }
    const fu = fast.update(0.68, 0.5, 0.198);
    const su = slow.update(0.275, 0.5, 0.198);
    check(
      'swipe: nhanh xoay nhanh hơn chậm (góc/frame lớn hơn)',
      fu.angleDelta > su.angleDelta && fu.angleDelta > 0,
      `nhanh=${fu.angleDelta} chậm=${su.angleDelta}`,
    );

    // Di chuyển dọc / chậm không thành vuốt.
    const vertical = new SwipeRotateTracker();
    for (let i = 0; i < 6; i++) vertical.update(0.5, 0.3 + i * 0.06, i * 0.033);
    check('swipe: di chuyển dọc không thành vuốt', vertical.update(0.5, 0.66, 0.198).swiping === false);
    const slowMove = new SwipeRotateTracker();
    for (let i = 0; i < 6; i++) slowMove.update(0.5 + i * 0.005, 0.5, i * 0.033);
    check('swipe: di chuyển ngang chậm (< 0,35 NDC/s) không thành vuốt', slowMove.update(0.53, 0.5, 0.198).swiping === false);

    // Trớn: sau khi vuốt xong, góc xoay decay dần rồi dừng hẳn.
    const m = new SwipeRotateTracker();
    for (let i = 0; i < 6; i++) m.update(0.3 + i * 0.06, 0.5, i * 0.033);
    m.update(0.66, 0.5, 0.198);
    // Tick cách đều nhau (dt bằng nhau) thì góc/trớn decay dần theo vận tốc.
    const tick1 = m.tick(0.25);
    const tick2 = m.tick(0.3);
    const tick3 = m.tick(0.35);
    check(
      'momentum: trớn xoay cùng chiều vuốt, góc decay dần',
      tick1.angleDelta > 0 && tick2.angleDelta > 0 && tick2.angleDelta < tick1.angleDelta,
      `t1=${tick1.angleDelta} t2=${tick2.angleDelta} t3=${tick3.angleDelta}`,
    );
    let stillActive = tick3.active;
    let t = 0.6;
    while (stillActive && t < 5) {
      stillActive = m.tick(t).active;
      t += 0.2;
    }
    check('momentum: trớn dừng hẳn sau ~1-2 giây (không xoay mãi)', stillActive === false, `t=${t}`);
    check('momentum: hết trớn thì tick trả 0', m.tick(t).angleDelta === 0);
    m.reset();
    check('swipe: reset xóa trớn', m.isMomentumActive() === false);
    check(`SWIPE_GAIN = ${SWIPE_GAIN} (1 NDC/s → 3,5 rad/s, bề mặt mô hình theo kịp tay)`, SWIPE_GAIN === 3.5);
  }

  // ---------- 13. Vuốt xoay qua controller: không xung đột pinch-drag / orbit chậm ----------
  {
    const { controller, calls } = makeDwellController();
    const openHand = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
    const pinchHand = makeSyntheticHand(0.5, 0.56, 'PINCH');
    const handInput = (pose: 'OPEN_PALM' | 'PINCH'): HandInput[] => [
      { landmarks: makeSyntheticHand(0.5, 0.56, pose), handedness: 'right', score: 0.98 },
    ];
    const openFrame = (pointer: [number, number, number], events: GestureFrameResult['events'] = []): GestureFrameResult => ({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.95,
      state: 'ACTIVE',
      pointer,
      handCount: 1,
      events,
    });
    // Mở khóa dwell trước: giữ tay mở 2 s.
    controller.handleFrame(openFrame([0.5, 0.5, 0], [{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }]), handInput('OPEN_PALM'), false, 0);
    controller.handleFrame(openFrame([0.5, 0.5, 0], [{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }]), handInput('OPEN_PALM'), false, 2100);
    check('swipe controller: đã mở khóa dwell', controller.getDwellState() === 'unlocked');

    // Vuốt phải nhanh: pointer 0,50 → 0,70 mỗi 33 ms (khớp vị trí khung mở khóa
    // để không có cú nhảy ngược khi bắt đầu vuốt).
    const rotateBefore = calls.rotateModel.length;
    const orbitBefore = calls.orbit.length;
    for (let i = 0; i < 5; i++) {
      controller.handleFrame(openFrame([0.5 + i * 0.05, 0.5, 0]), handInput('OPEN_PALM'), false, 2200 + i * 33);
    }
    check(
      'swipe controller: vuốt phải nhanh → xoay mô hình (rotateModelBy, góc dương), KHÔNG xoay camera',
      calls.rotateModel.length > rotateBefore &&
        calls.rotateModel.slice(rotateBefore).every((a) => a > 0) &&
        calls.orbit.length === orbitBefore,
      `rotate=${JSON.stringify(calls.rotateModel.slice(rotateBefore))} orbit=${calls.orbit.length - orbitBefore}`,
    );
    check(
      'swipe controller: đang vuốt thì có gợi ý vuốt (hướng + tốc độ)',
      controller.getSwipeHint() !== null && controller.getSwipeHint()!.direction === 'right',
      JSON.stringify(controller.getSwipeHint()),
    );

    // Pinch-drag: kéo linh kiện sang phải nhanh → KHÔNG xoay mô hình.
    const rotateBeforeDrag = calls.rotateModel.length;
    controller.handleFrame(
      { gesture: 'pinch', raw: 'PINCH', confidence: 0.9, state: 'GRABBING', pointer: [0.5, 0.5, 0], handCount: 1, events: [{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }] },
      [{ landmarks: pinchHand, handedness: 'right', score: 0.98 }],
      false,
      2500,
    );
    for (let i = 1; i <= 4; i++) {
      controller.handleFrame(
        { gesture: 'pinch', raw: 'PINCH', confidence: 0.9, state: 'GRABBING', pointer: [0.5 + i * 0.06, 0.5, 0], handCount: 1, events: [] },
        [{ landmarks: pinchHand, handedness: 'right', score: 0.98 }],
        false,
        2500 + i * 33,
      );
    }
    check(
      'swipe controller: pinch-drag kéo nhanh → kéo linh kiện, KHÔNG xoay mô hình',
      calls.moveDrag.length >= 4 && calls.rotateModel.length === rotateBeforeDrag,
      `moveDrag=${calls.moveDrag.length} rotateMới=${calls.rotateModel.length - rotateBeforeDrag}`,
    );
    void openHand;
  }

  // ---------- 14. Siết chặt nhận diện + guide 9 cử chỉ ----------
  {
    const best = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
    const weak = makeSyntheticHand(0.6, 0.56, 'OPEN_PALM');
    const usable = selectUsableHands([
      { landmarks: weak, handedness: 'left', score: 0.6 },
      { landmarks: best, handedness: 'right', score: 0.9 },
    ]);
    check(
      'best-hand: tay tin cậy cao nhất (0,9) được chọn làm tay chính',
      usable.length === 2 && usable[0]!.score === 0.9,
      usable.map((h) => h.score).join(','),
    );
    const outOfFrame = makeSyntheticHand(-0.4, 0.56, 'OPEN_PALM');
    check(
      'out-of-frame: tay chủ yếu ngoài khung bị bỏ',
      selectUsableHands([{ landmarks: outOfFrame, handedness: 'right', score: 0.99 }]).length === 0,
    );
    const halfOut = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM').map((lm, i) => (i < 7 ? { ...lm, x: -0.5, y: -0.5 } : lm));
    check(
      'out-of-frame: tay chỉ còn 14/21 điểm trong khung (< 70%) bị bỏ',
      selectUsableHands([{ landmarks: halfOut, handedness: 'right', score: 0.99 }]).length === 0,
    );
    check(
      'classifier mặc định: ngưỡng 0,60 (hạ từ 0,65), ổn định 3 frame (Phase 16 hạ từ 4 theo detect ~60fps)',
      DEFAULT_GESTURE_CLASSIFIER_CONFIG.confidenceThreshold === 0.6 &&
        DEFAULT_GESTURE_CLASSIFIER_CONFIG.stableFrames === 3,
      JSON.stringify(DEFAULT_GESTURE_CLASSIFIER_CONFIG),
    );
    // Tay thật (bàn tay mở tổng hợp) vẫn chốt sau 4 frame với ngưỡng 0,60.
    const c = new GestureClassifier();
    let r: GestureFrameResult | undefined;
    for (let i = 0; i < 6; i++) {
      r = c.process([{ landmarks: best, handedness: 'right', score: 0.98 }], 640 / 480, i / 30);
    }
    check('classifier 0,60: bàn tay mở thật vẫn chốt open-palm', r?.gesture === 'open-palm', `${r?.gesture} conf=${r?.confidence}`);
    // Tay nửa mở nửa nắm (mọi khớp gập dở như tay thật) vẫn bị chặn ở ngưỡng 0,60.
    const halfCurl: [number, number, number] = [36, 45, 22];
    const half = jointedHand([halfCurl, halfCurl, halfCurl, halfCurl], 0.5, 0.62, 0.14, 640 / 480);
    const cHalf = new GestureClassifier();
    let rHalf: GestureFrameResult | undefined;
    for (let i = 0; i < 6; i++) {
      rHalf = cHalf.process([{ landmarks: half, handedness: 'right', score: 0.98 }], 640 / 480, i / 30);
    }
    check('classifier 0,60: tay nửa mở nửa nắm vẫn chưa chốt (none)', rHalf?.gesture === 'none', `${rHalf?.gesture} conf=${rHalf?.confidence}`);

    check('guide: đủ 9 cử chỉ (thêm vuốt xoay)', GESTURE_GUIDE_ENTRIES.length === 9, `nhận ${GESTURE_GUIDE_ENTRIES.length}`);
    const swipeEntry = GESTURE_GUIDE_ENTRIES.find((e) => e.id === 'swipe-rotate');
    check(
      'guide: mục vuốt xoay có đủ cách làm + tác dụng + câu demo',
      !!swipeEntry && swipeEntry.how.length > 0 && swipeEntry.does.includes('trớn') && swipeEntry.demo.length > 0,
      JSON.stringify(swipeEntry),
    );
    check(
      'guide: đang vuốt thì highlight đúng mục vuốt xoay',
      resolveGuideEntryId('Bàn tay mở', 'Vuốt sang phải — đang xoay mô hình (~57°/giây)') === 'swipe-rotate',
    );
    check(
      'guide: các mục cũ vẫn phân giải đúng',
      resolveGuideEntryId('Chụm ngón', 'Đang giữ linh kiện bằng chụm ngón') === 'pinch' &&
        resolveGuideEntryId('Bàn tay mở', 'Xoay cổ tay — đang xoay mô hình (12°)') === 'wrist-rotate',
    );
  }

  console.log(`ALL PHASE 14 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

// ---------- Harness dùng chung ----------

/** Phiên recognition giả (như Phase 13) + hỗ trợ confidence. */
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

  emitResult(isFinal: boolean, transcript: string, confidence?: number): void {
    this.onresult?.({
      results: {
        length: 1,
        0: { isFinal, length: 1, 0: { transcript, confidence } },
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

function buildAssistantHarness(): {
  assistant: VoiceAssistant;
  actions: string[];
  texts: string[];
  suggestions: Array<LowConfidenceSuggestion | null>;
} {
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
  const texts: string[] = [];
  const suggestions: Array<LowConfidenceSuggestion | null> = [];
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
        texts.push(text);
      },
      onStatus: () => {},
      onCommandLog: () => {},
      onMicState: () => {},
      onInterimTranscript: () => {},
      onHeardFinal: () => {},
      onHeardLog: () => {},
      onSuggestion: (s) => {
        suggestions.push(s);
      },
      getParserContext: () => ({ currentModelId: 'train', selectedId: null }),
      isSpeakEnabled: () => false,
    },
  );
  return { assistant, actions, texts, suggestions };
}

function makeTestSettings(): {
  defaultModel: 'pc';
  autoRotate: boolean;
  autoRotateSpeed: number;
  accentColor: string;
  showGrid: boolean;
  speakResponses: boolean;
  aiProvider: 'local';
  gestureEnabled: boolean;
  gestureConfidence: number;
  gestureSmoothing: number;
  gestureStableFrames: number;
  gestureCalibrationInset: number;
  backendUrl: string;
} {
  return {
    defaultModel: 'pc',
    autoRotate: false,
    autoRotateSpeed: 0.8,
    accentColor: '#5fe3ff',
    showGrid: true,
    speakResponses: true,
    aiProvider: 'local',
    gestureEnabled: true,
    gestureConfidence: 0.6,
    gestureSmoothing: 0.72,
    gestureStableFrames: 4,
    gestureCalibrationInset: 0.1,
    backendUrl: '',
  };
}

function makeDwellController(): {
  controller: GestureActionController;
  calls: {
    select: Array<[number, number]>;
    beginDrag: Array<[string, number, number]>;
    moveDrag: Array<[number, number]>;
    endDrag: number;
    orbit: number[];
    rotateModel: number[];
    hover: Array<string | null>;
  };
  displays: Array<{ g: string; a: string; n: number }>;
} {
  const calls = {
    select: [] as Array<[number, number]>,
    beginDrag: [] as Array<[string, number, number]>,
    moveDrag: [] as Array<[number, number]>,
    endDrag: 0,
    orbit: [] as number[],
    rotateModel: [] as number[],
    hover: [] as Array<string | null>,
  };
  const displays: Array<{ g: string; a: string; n: number }> = [];
  const viewer = {
    selectAtNormalized: (x: number, y: number): string | null => {
      calls.select.push([x, y]);
      return x >= 0.4 && x <= 0.6 ? 'pc-cpu' : null;
    },
    pickComponentAtNormalized: (x: number, y: number): string | null => {
      return x >= 0.4 && x <= 0.6 ? 'pc-cpu' : null;
    },
    setHoverComponent: (id: string | null): void => {
      calls.hover.push(id);
    },
    getSelectedId: (): string | null => null,
    beginGestureDrag: (id: string, x: number, y: number): boolean => {
      calls.beginDrag.push([id, x, y]);
      return true;
    },
    moveGestureDrag: (x: number, y: number): void => {
      calls.moveDrag.push([x, y]);
    },
    endGestureDrag: (): void => {
      calls.endDrag++;
    },
    orbitCamera: (a: number): void => {
      calls.orbit.push(a);
    },
    orbitCameraVertical: (): void => undefined,
    zoomBy: (): void => undefined,
    rotateModelBy: (a: number): void => {
      calls.rotateModel.push(a);
    },
  } as unknown as GestureViewer;
  const controller = new GestureActionController(
    viewer,
    () => makeTestSettings(),
    {
      onStatus: () => undefined,
      onDisplay: (g, a, n) => displays.push({ g, a, n }),
      onCycleToolMode: () => undefined,
      onRecordAction: () => undefined,
    },
    { dwellEnabled: true },
  );
  return { controller, calls, displays };
}
