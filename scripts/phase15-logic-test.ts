/**
 * Unit test logic Phase 15 — Cân bằng lại nhận diện tay (patch sau Phase 14):
 * 1. Ngưỡng MediaPipe quay về mặc định 0,5/0,5/0,5 (Phase 14 tăng lên
 *    0,7/0,7/0,6 đã "đói" detection: tay thật trong ánh sáng phòng bình
 *    thường không qua nổi cửa phát hiện). Classifier mặc định 0,60 (hạ từ
 *    0,65); settings.gestureConfidence mặc định 0,60.
 * 2. Tay rõ vẫn chốt nhanh: bàn tay mở tổng hợp chốt open-palm trong 4
 *    frame ở ngưỡng mới; tay nửa mở nửa nắm vẫn bị chặn (classifier trả
 *    UNKNOWN, conf 0 — không phải do ngưỡng); tay điểm 0,55 vẫn tới được
 *    classifier (không bị lọc ở cửa chọn tay).
 * 3. Dwell 2 giây KHÔNG đổi (DWELL_MS 2000, DWELL_GRACE_MS 1000): đang khóa
 *    thì controller bỏ qua MỌI cử chỉ (kể cả pinch đã chốt); giữ tay trong
 *    vùng đủ 2 s thì mở khóa rồi cử chỉ mới có tác dụng; rời vùng quá 1 s
 *    ân hạn thì khóa lại, cử chỉ lại bị chặn.
 * 4. Chỉ báo tín hiệu tay: không tay → none ("Không thấy tay"); tay mờ
 *    (điểm < 0,7 hoặc < 90% khớp trong khung) → weak; tay rõ → clear;
 *    số vạch + % phản ánh đúng điểm MediaPipe; engine điền signal vào
 *    từng frame (có tay → clear, mất tay → none).
 * 5. Tay thứ hai không cướp tay chính: selectUsableHands ưu tiên tay đã
 *    là tay chính (theo handedness frame trước) dù tay kia điểm cao hơn;
 *    engine giữ con trỏ trên tay chính khi tay thứ hai xuất hiện; cả 2
 *    tay vẫn tới được tracker (numHands giữ 2 để zoom 2 tay còn chạy).
 * Chạy bằng Node, không cần trình duyệt/micro/camera thật.
 * Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 15 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import { jointedHand } from './handPoseSim';
import type { AppSettings } from '../src/core/settings';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import {
  GestureClassifier,
  DEFAULT_GESTURE_CLASSIFIER_CONFIG,
  MEDIAPIPE_DETECTION_CONFIDENCE,
  MEDIAPIPE_PRESENCE_CONFIDENCE,
  MEDIAPIPE_TRACKING_CONFIDENCE,
  MEDIAPIPE_NUM_HANDS,
  GestureRecognition,
  selectUsableHands,
  makeSyntheticHand,
  type GestureFrameResult,
  type HandInput,
} from '../src/modules/gestureRecognition';
import {
  classifyHandSignal,
  HAND_SIGNAL_NONE,
  HAND_SIGNAL_CLEAR_MIN_SCORE,
  HAND_SIGNAL_MIN_IN_FRAME_RATIO,
} from '../src/modules/handSignal';
import { DWELL_MS, DWELL_GRACE_MS } from '../src/modules/gestureDwell';
import {
  GestureActionController,
  type GestureViewer,
} from '../src/modules/gestureActions';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function makeTestSettings(): AppSettings {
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

/** Tay tổng hợp 1 tay, đúng định dạng HandInput cho controller/engine. */
function handInput(pose: 'OPEN_PALM' | 'PINCH', cx = 0.5, score = 0.98): HandInput[] {
  return [{ landmarks: makeSyntheticHand(cx, 0.56, pose), handedness: 'right', score }];
}

function openFrame(pointer: [number, number, number]): GestureFrameResult {
  return {
    gesture: 'open-palm',
    raw: 'OPEN_PALM',
    confidence: 0.95,
    state: 'ACTIVE',
    pointer,
    handCount: 1,
    events: [{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }],
  };
}

function pinchFrame(): GestureFrameResult {
  return {
    gesture: 'pinch',
    raw: 'PINCH',
    confidence: 0.9,
    state: 'GRABBING',
    pointer: [0.5, 0.5, 0],
    handCount: 1,
    events: [{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }],
  };
}

function noHandFrame(): GestureFrameResult {
  return {
    gesture: 'none',
    raw: 'NO_HAND',
    confidence: 0,
    state: 'NO_HAND',
    pointer: null,
    handCount: 0,
    events: [],
  };
}

async function main(): Promise<void> {
  // ---------- 1. Ngưỡng MediaPipe + classifier + settings (Phase 15) ----------
  {
    check(
      'mediapipe: detection 0,5 (mặc định MediaPipe, hạ từ 0,7 Phase 14)',
      MEDIAPIPE_DETECTION_CONFIDENCE === 0.5,
      `nhận ${MEDIAPIPE_DETECTION_CONFIDENCE}`,
    );
    check(
      'mediapipe: presence 0,5 (hạ từ 0,7 Phase 14)',
      MEDIAPIPE_PRESENCE_CONFIDENCE === 0.5,
      `nhận ${MEDIAPIPE_PRESENCE_CONFIDENCE}`,
    );
    check(
      'mediapipe: tracking 0,5 (hạ từ 0,6 Phase 14; bằng detection để tay đã khóa ít rớt)',
      MEDIAPIPE_TRACKING_CONFIDENCE === 0.5,
      `nhận ${MEDIAPIPE_TRACKING_CONFIDENCE}`,
    );
    check(
      'mediapipe: numHands giữ 2 (cần cho zoom 2 tay; 1 tay thì chi phí y như numHands=1)',
      MEDIAPIPE_NUM_HANDS === 2,
      `nhận ${MEDIAPIPE_NUM_HANDS}`,
    );
    check(
      'classifier mặc định: ngưỡng 0,60 (hạ từ 0,65), ổn định 3 frame (Phase 16 hạ từ 4 theo detect ~60fps)',
      DEFAULT_GESTURE_CLASSIFIER_CONFIG.confidenceThreshold === 0.6 &&
        DEFAULT_GESTURE_CLASSIFIER_CONFIG.stableFrames === 3,
      JSON.stringify(DEFAULT_GESTURE_CLASSIFIER_CONFIG),
    );
    check(
      'settings mặc định: gestureConfidence 0,60 (hạ từ 0,65)',
      DEFAULT_SETTINGS.gestureConfidence === 0.6,
      `nhận ${DEFAULT_SETTINGS.gestureConfidence}`,
    );
  }

  // ---------- 2. Tay rõ chốt nhanh ở ngưỡng mới; tay mơ hồ vẫn bị chặn ----------
  {
    const best = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
    const c = new GestureClassifier();
    let r: GestureFrameResult | undefined;
    for (let i = 0; i < 4; i++) {
      r = c.process([{ landmarks: best, handedness: 'right', score: 0.98 }], 640 / 480, i / 30);
    }
    check(
      'classifier 0,60: bàn tay mở thật chốt open-palm chỉ sau 4 frame (không chậm hơn trước)',
      r?.gesture === 'open-palm',
      `${r?.gesture} conf=${r?.confidence}`,
    );
    // Tay nửa mở nửa nắm vẫn bị chặn ở ngưỡng 0,60 (classifier trả UNKNOWN, conf 0).
    // Mọi khớp gập dở như tay thật (nội suy thẳng cũ = ngón thẳng ngắn, giống ngón chĩa về camera).
    const halfCurl: [number, number, number] = [36, 45, 22];
    const half = jointedHand([halfCurl, halfCurl, halfCurl, halfCurl], 0.5, 0.62, 0.14, 640 / 480);
    const cHalf = new GestureClassifier();
    let rHalf: GestureFrameResult | undefined;
    for (let i = 0; i < 6; i++) {
      rHalf = cHalf.process([{ landmarks: half, handedness: 'right', score: 0.98 }], 640 / 480, i / 30);
    }
    check(
      'classifier 0,60: tay nửa mở nửa nắm vẫn chưa chốt (none) — chặn bằng hình dạng, không nhờ ngưỡng',
      rHalf?.gesture === 'none',
      `${rHalf?.gesture} conf=${rHalf?.confidence} raw=${rHalf?.raw}`,
    );
    // Tay điểm 0,55 (Phase 14: MediaPipe 0,7 đã loại ngay từ cửa detect) vẫn tới được classifier.
    const midScore = selectUsableHands([{ landmarks: best, handedness: 'right', score: 0.55 }]);
    check(
      'chọn tay: tay điểm 0,55 vẫn dùng được (cửa chọn tay không lọc theo điểm; cửa MediaPipe mới là 0,5)',
      midScore.length === 1 && midScore[0]!.score === 0.55,
      `nhận ${midScore.length} tay`,
    );
  }

  // ---------- 3. Dwell 2 giây KHÔNG đổi: khóa chặn mọi cử chỉ ----------
  {
    check('dwell không đổi: DWELL_MS 2000, DWELL_GRACE_MS 1000', DWELL_MS === 2000 && DWELL_GRACE_MS === 1000, `DWELL_MS=${DWELL_MS} GRACE=${DWELL_GRACE_MS}`);
    const { controller, calls } = makeDwellController();
    check('dwell: controller bật dwell (AppShell bật)', controller.isDwellEnabled() === true);
    // Đang khóa: pinch đã chốt (GRAB) vẫn bị bỏ qua hoàn toàn.
    controller.handleFrame(pinchFrame(), handInput('PINCH'), false, 0);
    check(
      'dwell khóa: pinch đã chốt vẫn bị bỏ qua (không select, không beginDrag)',
      calls.select.length === 0 && calls.beginDrag.length === 0,
      `select=${calls.select.length} beginDrag=${calls.beginDrag.length}`,
    );
    check('dwell khóa: tay trong vùng mới bắt đầu đếm 2 s (arming) — vẫn chưa mở khóa', controller.getDwellState() === 'arming');
    // Giữ tay mở trong vùng đủ 2 s → mở khóa.
    controller.handleFrame(openFrame([0.5, 0.5, 0]), handInput('OPEN_PALM'), false, 0);
    controller.handleFrame(openFrame([0.5, 0.5, 0]), handInput('OPEN_PALM'), false, 2100);
    check('dwell: giữ tay trong vùng 2,1 s → mở khóa', controller.getDwellState() === 'unlocked');
    // Sau mở khóa, pinch có tác dụng (chọn + kéo linh kiện tại vị trí tay).
    controller.handleFrame(pinchFrame(), handInput('PINCH'), false, 2200);
    check(
      'dwell mở khóa: pinch chọn + kéo được linh kiện (select + beginDrag)',
      calls.select.length === 1 && calls.beginDrag.length === 1,
      `select=${calls.select.length} beginDrag=${calls.beginDrag.length}`,
    );
    // Tay rời vùng quá 1 s ân hạn → khóa lại, cử chỉ lại bị chặn.
    controller.handleFrame(noHandFrame(), [], false, 3000);
    controller.handleFrame(noHandFrame(), [], false, 4100);
    check('dwell: tay rời vùng > 1 s ân hạn → khóa lại', controller.getDwellState() === 'locked');
    const selectBefore = calls.select.length;
    const dragBefore = calls.beginDrag.length;
    controller.handleFrame(pinchFrame(), handInput('PINCH'), false, 4200);
    check(
      'dwell khóa lại: pinch lại bị bỏ qua',
      calls.select.length === selectBefore && calls.beginDrag.length === dragBefore,
      `trước select=${selectBefore} drag=${dragBefore}, sau select=${calls.select.length} drag=${calls.beginDrag.length}`,
    );
  }

  // ---------- 4. Chỉ báo tín hiệu tay: none / weak / clear ----------
  {
    check(
      'signal: không tay → none, 0 vạch, 0%, nhãn "Không thấy tay"',
      classifyHandSignal(null) === HAND_SIGNAL_NONE &&
        HAND_SIGNAL_NONE.state === 'none' &&
        HAND_SIGNAL_NONE.bars === 0 &&
        HAND_SIGNAL_NONE.confidence === 0 &&
        HAND_SIGNAL_NONE.label === 'Không thấy tay',
      JSON.stringify(HAND_SIGNAL_NONE),
    );
    const clear = classifyHandSignal({ score: 0.98, inFrameRatio: 1 });
    check(
      'signal: tay rõ (0,98, đủ khung) → clear, 3 vạch, nhãn "Tay rõ"',
      clear.state === 'clear' && clear.bars === 3 && clear.confidence === 0.98 && clear.label === 'Tay rõ',
      JSON.stringify(clear),
    );
    const weakScore = classifyHandSignal({ score: 0.69, inFrameRatio: 1 });
    check(
      'signal: tay mờ do điểm thấp (0,69 < 0,7) → weak, 2 vạch, gợi ý lại gần/đủ sáng',
      weakScore.state === 'weak' && weakScore.bars === 2 && weakScore.label.includes('lại gần hơn'),
      JSON.stringify(weakScore),
    );
    const weakFaint = classifyHandSignal({ score: 0.4, inFrameRatio: 1 });
    check(
      'signal: tay rất mờ (0,4) → weak, 1 vạch',
      weakFaint.state === 'weak' && weakFaint.bars === 1,
      JSON.stringify(weakFaint),
    );
    const weakFrame = classifyHandSignal({ score: 0.98, inFrameRatio: 0.8 });
    check(
      'signal: tay rõ điểm nhưng < 90% khớp trong khung → weak, gợi ý giữ cả bàn tay trong khung',
      weakFrame.state === 'weak' && weakFrame.label.includes('giữ cả bàn tay trong khung hình'),
      JSON.stringify(weakFrame),
    );
    check(
      'signal: biên 0,7 → clear (điểm đúng ngưỡng là rõ)',
      classifyHandSignal({ score: HAND_SIGNAL_CLEAR_MIN_SCORE, inFrameRatio: 1 }).state === 'clear',
    );
    check(
      'signal: biên 90% khớp trong khung → không tính là thiếu khung',
      classifyHandSignal({ score: 0.98, inFrameRatio: HAND_SIGNAL_MIN_IN_FRAME_RATIO }).state === 'clear',
    );
    // Engine điền signal vào từng frame: có tay → clear, mất tay → none.
    const engine = new GestureRecognition({ onFrame: () => undefined, onStatus: () => undefined });
    const proc = (
      engine as unknown as {
        processHands(h: readonly HandInput[], a: number, t: number): GestureFrameResult;
        handLost(t: number): GestureFrameResult;
      }
    ).processHands.bind(engine);
    const lost = (
      engine as unknown as { handLost(t: number): GestureFrameResult }
    ).handLost.bind(engine);
    const withHand = proc([{ landmarks: makeSyntheticHand(0.5, 0.56, 'OPEN_PALM'), handedness: 'right', score: 0.98 }], 640 / 480, 0);
    check(
      'signal engine: frame có tay rõ → signal clear, confidence 0,98',
      withHand.signal?.state === 'clear' && withHand.signal?.confidence === 0.98,
      JSON.stringify(withHand.signal),
    );
    const noHand = lost(1 / 30);
    check(
      'signal engine: frame mất tay → signal none',
      noHand.signal?.state === 'none' && noHand.signal?.confidence === 0,
      JSON.stringify(noHand.signal),
    );
  }

  // ---------- 5. Tay thứ hai không cướp tay chính ----------
  {
    const best = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
    const weak = makeSyntheticHand(0.6, 0.56, 'OPEN_PALM');
    // Không prefer: điểm cao nhất làm tay chính (hành vi cũ giữ nguyên).
    const noPrefer = selectUsableHands([
      { landmarks: weak, handedness: 'left', score: 0.6 },
      { landmarks: best, handedness: 'right', score: 0.9 },
    ]);
    check(
      'sticky: không prefer → tay điểm cao nhất (0,9) làm tay chính',
      noPrefer.length === 2 && noPrefer[0]!.score === 0.9,
      noPrefer.map((h) => h.score).join(','),
    );
    // Có prefer: tay chính cũ (trái, điểm 0,6) vẫn đứng trước dù tay phải điểm 0,9 cao hơn.
    const preferred = selectUsableHands(
      [
        { landmarks: weak, handedness: 'left', score: 0.6 },
        { landmarks: best, handedness: 'right', score: 0.9 },
      ],
      'left',
    );
    check(
      'sticky: prefer tay trái → tay trái (0,6) vẫn làm tay chính dù tay phải điểm 0,9',
      preferred.length === 2 && preferred[0]!.handedness === 'left' && preferred[0]!.score === 0.6,
      preferred.map((h) => `${h.handedness}:${h.score}`).join(','),
    );
    // Tay được prefer đã rời đi → quay về xếp theo điểm.
    const preferGone = selectUsableHands(
      [{ landmarks: best, handedness: 'right', score: 0.9 }],
      'left',
    );
    check(
      'sticky: tay prefer đã rời đi → tay còn lại làm tay chính',
      preferGone.length === 1 && preferGone[0]!.handedness === 'right',
    );
    // Engine: con trỏ bám tay chính khi tay thứ hai (điểm cao hơn, ở xa) xuất hiện.
    // Tay phải ở cx 0,5 → đầu ngón trỏ lm[8].x = 0,42; tay trái ở cx 0,2 → lm[8].x = 0,12.
    const engine = new GestureRecognition({ onFrame: () => undefined, onStatus: () => undefined });
    const proc = (
      engine as unknown as {
        processHands(h: readonly HandInput[], a: number, t: number): GestureFrameResult;
      }
    ).processHands.bind(engine);
    const rightHand = (score: number): HandInput => ({
      landmarks: makeSyntheticHand(0.5, 0.56, 'OPEN_PALM'),
      handedness: 'right',
      score,
    });
    const leftHand = (score: number): HandInput => ({
      landmarks: makeSyntheticHand(0.2, 0.56, 'OPEN_PALM'),
      handedness: 'left',
      score,
    });
    let r = proc([rightHand(0.9)], 640 / 480, 0);
    check(
      'sticky engine: frame đầu tay phải làm tay chính, con trỏ ~0,42',
      r.pointer !== null && Math.abs(r.pointer[0] - 0.42) < 0.02,
      `pointer=${r.pointer}`,
    );
    r = proc([rightHand(0.6), leftHand(0.95)], 640 / 480, 1 / 30);
    check(
      'sticky engine: tay trái điểm 0,95 xuất hiện ở xa KHÔNG cướp tay chính — con trỏ vẫn ~0,42 (tay phải)',
      r.pointer !== null && Math.abs(r.pointer[0] - 0.42) < 0.02,
      `pointer=${r.pointer}`,
    );
    check(
      'sticky engine: cả 2 tay vẫn tới được tracker (handCount 2 — zoom 2 tay còn chạy)',
      r.handCount === 2,
      `handCount=${r.handCount}`,
    );
    r = proc([rightHand(0.9)], 640 / 480, 2 / 30);
    check(
      'sticky engine: tay trái rời đi, tay phải vẫn là tay chính, con trỏ ~0,42',
      r.pointer !== null && Math.abs(r.pointer[0] - 0.42) < 0.02,
      `pointer=${r.pointer}`,
    );
  }

  console.log(`ALL PHASE 15 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
