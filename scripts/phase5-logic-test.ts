/**
 * Unit test logic Phase 5 — Gesture Control: bộ phân loại cử chỉ (port TS của
 * JsFallbackPipeline), TwoHandWristTracker (2 tay + xoay cổ tay), vùng hiệu
 * chỉnh, và GestureActionController (ánh xạ cử chỉ → Viewer) với Viewer giả.
 * Chạy bằng Node, không cần trình duyệt, không cần camera, không cần test runner.
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npx tsc scripts/phase5-logic-test.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --strict --skipLibCheck --outDir .tmp-p5test
 *   '{"type":"commonjs"}' | Out-File -FilePath .tmp-p5test\package.json -Encoding ascii
 *   node .tmp-p5test/scripts/phase5-logic-test.js
 *   rmdir /s /q .tmp-p5test
 *
 * Test dùng tay tổng hợp (makeSyntheticHand — cùng hàm demo dùng) + Viewer giả
 * ghi lại lời gọi, không mock logic phân loại/ánh xạ. MediaPipe thật, camera
 * thật, Rust WASM KHÔNG test được bằng Node — ghi NOT TESTED, kiểm chứng bằng
 * trình duyệt thật. Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 5 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import {
  GestureClassifier,
  TwoHandWristTracker,
  makeSyntheticHand,
  HAND_CONNECTIONS,
  type GestureFrameResult,
  type HandInput,
  type HandLandmark,
} from '../src/modules/gestureRecognition';
import {
  GestureActionController,
  isInCalibrationZone,
  GESTURE_LABELS_VI,
  type GestureViewer,
} from '../src/modules/gestureActions';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function hand(
  pose: 'OPEN_PALM' | 'POINTING' | 'PINCH' | 'TWO_FINGERS' | 'FIST',
  cx = 0.5,
  cy = 0.56,
): HandInput {
  return { landmarks: makeSyntheticHand(cx, cy, pose), handedness: 'right', score: 0.98 };
}

/** Cho classifier ăn n frame cùng tư thế, mỗi frame cách 1/30 s; trả kết quả cuối. */
function feed(
  classifier: GestureClassifier,
  h: HandInput,
  n: number,
  t0: number,
): GestureFrameResult {
  let result: GestureFrameResult | undefined;
  for (let i = 0; i < n; i++) {
    result = classifier.process([h], 640 / 480, t0 + i / 30);
  }
  return result as GestureFrameResult;
}

function frameResult(over: Partial<GestureFrameResult>): GestureFrameResult {
  return {
    gesture: 'none',
    raw: 'UNKNOWN',
    confidence: 0,
    state: 'IDLE',
    pointer: [0.5, 0.5, 0],
    handCount: 1,
    events: [],
    ...over,
  };
}

function main(): void {
  // ---------- 1. Tay tổng hợp + khung xương ----------
  for (const pose of ['OPEN_PALM', 'POINTING', 'PINCH', 'TWO_FINGERS', 'FIST'] as const) {
    check(`tay giả lập ${pose} đủ 21 điểm`, makeSyntheticHand(0.5, 0.56, pose).length === 21);
  }
  check('HAND_CONNECTIONS đủ 21 đoạn', HAND_CONNECTIONS.length === 21);
  check(
    'nhãn tiếng Việt đủ 6 cử chỉ',
    ['open-palm', 'point', 'pinch', 'fist', 'two-fingers', 'none'].every(
      (g) => typeof GESTURE_LABELS_VI[g] === 'string' && GESTURE_LABELS_VI[g].length > 0,
    ),
  );

  // ---------- 2. Bàn tay mở: chưa đủ frame thì chưa chốt, đủ 3 frame thì ACTIVATE ----------
  // (Phase 16: stableFrames 4 → 3 theo detect ~60 fps.)
  const cOpen = new GestureClassifier();
  const rOpen2 = feed(cOpen, hand('OPEN_PALM'), 2, 0);
  check('bàn tay mở 2 frame → chưa chốt (none)', rOpen2.gesture === 'none', rOpen2.gesture);
  const rOpen4 = feed(cOpen, hand('OPEN_PALM'), 1, 0.1);
  check('bàn tay mở 3 frame → open-palm', rOpen4.gesture === 'open-palm', rOpen4.gesture);
  check(
    'bàn tay mở → sự kiện ACTIVATE',
    rOpen4.events.some((e) => e.action === 'ACTIVATE' && e.gesture === 'OPEN_PALM'),
    JSON.stringify(rOpen4.events),
  );
  check('bàn tay mở → state ACTIVE', rOpen4.state === 'ACTIVE', rOpen4.state);

  // ---------- 3. Chỉ 1 ngón → SELECT; chụm → GRAB; nắm → HOLD; 2 ngón → SWITCH_MODE ----------
  const cPoint = new GestureClassifier();
  const rPoint = feed(cPoint, hand('POINTING'), 3, 0); // Phase 16: chốt ở frame 3
  check('chỉ 1 ngón → point + SELECT', rPoint.gesture === 'point' && rPoint.events.some((e) => e.action === 'SELECT'));

  const cPinch = new GestureClassifier();
  const rPinch = feed(cPinch, hand('PINCH', 0.4, 0.55), 3, 0);
  check('chụm ngón → pinch + GRAB', rPinch.gesture === 'pinch' && rPinch.events.some((e) => e.action === 'GRAB'));
  check('chụm ngón → state GRABBING', rPinch.state === 'GRABBING', rPinch.state);
  check(
    'chụm ngón → con trỏ là điểm giữa cái–trỏ',
    !!rPinch.pointer && Math.abs(rPinch.pointer[0] - 0.38) < 0.05,
    `pointer=${rPinch.pointer}`,
  );

  const cFist = new GestureClassifier();
  const rFist = feed(cFist, hand('FIST'), 3, 0);
  check('nắm tay → fist + HOLD (không phải CANCEL)', rFist.gesture === 'fist' && rFist.events.some((e) => e.action === 'HOLD'));

  const cTwo = new GestureClassifier();
  const rTwo = feed(cTwo, hand('TWO_FINGERS'), 3, 0);
  check('hai ngón → two-fingers + SWITCH_MODE', rTwo.gesture === 'two-fingers' && rTwo.events.some((e) => e.action === 'SWITCH_MODE'));

  // ---------- 4. Kéo bằng pinch: MOVE khi tay dịch đủ xa ----------
  const cDrag = new GestureClassifier();
  feed(cDrag, hand('PINCH', 0.36, 0.55), 4, 0);
  let moveEvents = 0;
  let moveDx = 0;
  for (let i = 0; i < 12; i++) {
    const r = cDrag.process([hand('PINCH', 0.36 + 0.02 * (i + 1), 0.55)], 640 / 480, 0.2 + i / 30);
    for (const e of r.events) {
      if (e.action === 'MOVE') {
        moveEvents++;
        moveDx += e.dx ?? 0;
      }
    }
  }
  check('kéo bằng pinch → có sự kiện MOVE', moveEvents > 0, `moveEvents=${moveEvents}`);
  check('kéo bằng pinch sang phải → dx dương', moveDx > 0, `moveDx=${moveDx}`);

  // ---------- 5. Tay không chắc chắn (nửa mở nửa nắm) → không ra lệnh ----------
  const open = makeSyntheticHand(0.5, 0.56, 'OPEN_PALM');
  const fist = makeSyntheticHand(0.5, 0.56, 'FIST');
  const half: HandLandmark[] = open.map((lm, i) => ({
    x: (lm.x + fist[i].x) / 2,
    y: (lm.y + fist[i].y) / 2,
    z: 0,
  }));
  const cHalf = new GestureClassifier();
  const rHalf = feed(cHalf, { landmarks: half, handedness: 'right', score: 0.98 }, 6, 0);
  check('tay nửa mở nửa nắm → chưa chốt (none)', rHalf.gesture === 'none', `${rHalf.gesture} raw=${rHalf.raw} conf=${rHalf.confidence}`);
  check('tay nửa mở nửa nắm → không có sự kiện hành động', rHalf.events.length === 0);

  // ---------- 6. Ngưỡng tin cậy: tay chỉ hơi duỗi → 0,6 chặn, 0,5 cho qua ----------
  // Ngón trỏ duỗi ~67% (nội suy giữa nắm và mở) → độ tin cậy ~0,8.
  const idxChain = [6, 7, 8];
  const probe: HandLandmark[] = fist.map((lm) => ({ ...lm }));
  for (const idx of idxChain) {
    probe[idx] = {
      x: fist[idx].x + 0.67 * (open[idx].x - fist[idx].x),
      y: fist[idx].y + 0.67 * (open[idx].y - fist[idx].y),
      z: 0,
    };
  }
  const probeHand: HandInput = { landmarks: probe, handedness: 'right', score: 0.98 };
  const cProbe = new GestureClassifier();
  const rProbe1 = cProbe.process([probeHand], 640 / 480, 0);
  check(
    'ngón trỏ duỗi ~67% → độ tin cậy nằm giữa 0,6 và 0,95',
    rProbe1.confidence > 0.6 && rProbe1.confidence < 0.95,
    `conf=${rProbe1.confidence}`,
  );
  const cStrict = new GestureClassifier({ confidenceThreshold: 0.95 });
  const rStrict = feed(cStrict, probeHand, 6, 0);
  check('ngưỡng 0,95 → tay này chưa chốt (none)', rStrict.gesture === 'none', rStrict.gesture);
  const cLoose = new GestureClassifier({ confidenceThreshold: 0.5 });
  const rLoose = feed(cLoose, probeHand, 6, 0);
  check('ngưỡng 0,5 → tay này chốt thành point', rLoose.gesture === 'point', rLoose.gesture);

  // ---------- 7. Thoát pinch cần nhiều frame hơn (chống thả nhầm) ----------
  const cExit = new GestureClassifier();
  feed(cExit, hand('PINCH'), 4, 0);
  const rExit4 = feed(cExit, hand('FIST'), 4, 0.2);
  check('pinch → nắm 4 frame: vẫn pinch', rExit4.gesture === 'pinch', rExit4.gesture);
  // Phase 16: thoát pinch sang nắm tay 8 → 6 frame.
  const rExit8 = feed(cExit, hand('FIST'), 2, 0.4);
  check('pinch → nắm 6 frame: thành fist + RELEASE', rExit8.gesture === 'fist' && rExit8.events.some((e) => e.action === 'RELEASE'));

  // ---------- 8. Mất tay: giữ 8 frame rồi mới về NO_HAND + RELEASE ----------
  const cLost = new GestureClassifier();
  feed(cLost, hand('PINCH'), 4, 0);
  let lost3: GestureFrameResult | undefined;
  for (let i = 0; i < 3; i++) lost3 = cLost.onHandLost(0.2 + i / 30);
  check('mất tay 3 frame → vẫn giữ pinch', lost3?.gesture === 'pinch', lost3?.gesture);
  let lost8: GestureFrameResult | undefined;
  for (let i = 3; i < 8; i++) lost8 = cLost.onHandLost(0.2 + i / 30);
  check(
    'mất tay 8 frame → NO_HAND + RELEASE tracking_lost',
    lost8?.gesture === 'none' &&
      lost8?.events.some((e) => e.action === 'RELEASE' && e.gesture === 'TRACKING_LOST'),
    JSON.stringify(lost8?.events),
  );

  // ---------- 9. Landmark thiếu → coi như không có tay ----------
  const cShort = new GestureClassifier();
  const shortHand: HandInput = {
    landmarks: makeSyntheticHand(0.5, 0.56, 'OPEN_PALM').slice(0, 10),
    handedness: 'right',
    score: 0.98,
  };
  const rShort = cShort.process([shortHand], 640 / 480, 0);
  check('tay chỉ 10 điểm → none + NO_HAND', rShort.gesture === 'none' && rShort.raw === 'NO_HAND');
  const rEmpty = cShort.process([], 640 / 480, 0.1);
  check('không có tay → none + NO_HAND', rEmpty.gesture === 'none' && rEmpty.raw === 'NO_HAND');

  // ---------- 10. Làm mượt con trỏ (EMA 0,72): nhảy vị trí thì con trỏ đi theo dần ----------
  const cSmooth = new GestureClassifier();
  feed(cSmooth, hand('OPEN_PALM', 0.3, 0.56), 6, 0);
  const rJump = cSmooth.process([hand('OPEN_PALM', 0.9, 0.56)], 640 / 480, 0.3);
  const px = rJump.pointer?.[0] ?? -1;
  // Con trỏ theo đầu ngón trỏ (cx-0,08): 0,22 → 0,82; sau 1 frame EMA ≈ 0,39.
  check(
    'nhảy tay 0,3→0,9: con trỏ ở giữa (~0,39), không nhảy theo ngay',
    px > 0.22 && px < 0.82 && Math.abs(px - 0.39) < 0.06,
    `pointer.x=${px}`,
  );

  // ---------- 11. Hai tay: mở rộng/thu hẹp → TWO_HANDS với tỉ lệ đúng chiều ----------
  const tracker = new TwoHandWristTracker();
  const twoHands = (cx0: number, cx1: number): [HandInput, HandInput] => [
    { landmarks: makeSyntheticHand(cx0, 0.56, 'OPEN_PALM'), handedness: 'left', score: 0.98 },
    { landmarks: makeSyntheticHand(cx1, 0.56, 'OPEN_PALM'), handedness: 'right', score: 0.98 },
  ];
  const spread1 = tracker.update(twoHands(0.4, 0.6), 640 / 480, 'open-palm', 0);
  check('hai tay lần đầu → chưa có sự kiện (lấy mốc)', spread1.length === 0);
  const spread2 = tracker.update(twoHands(0.35, 0.65), 640 / 480, 'open-palm', 0.1);
  check(
    'hai tay mở rộng → TWO_HANDS ratio > 1',
    spread2.some((e) => e.action === 'TWO_HANDS' && (e.ratio ?? 0) > 1),
    JSON.stringify(spread2),
  );
  const shrink = tracker.update(twoHands(0.4, 0.6), 640 / 480, 'open-palm', 0.2);
  check(
    'hai tay thu hẹp → TWO_HANDS ratio < 1',
    shrink.some((e) => e.action === 'TWO_HANDS' && (e.ratio ?? 1) < 1),
    JSON.stringify(shrink),
  );
  const steady = tracker.update(twoHands(0.4, 0.6), 640 / 480, 'open-palm', 0.3);
  check('hai tay đứng yên → không có sự kiện zoom', steady.length === 0);
  const oneHand = tracker.update(twoHands(0.4, 0.6).slice(0, 1), 640 / 480, 'open-palm', 0.4);
  check('còn 1 tay → tracker reset, không zoom', oneHand.length === 0);

  // ---------- 12. Xoay cổ tay: tay mở đứng yên + góc đổi → WRIST_ROTATE ----------
  const tracker2 = new TwoHandWristTracker();
  const rotateAroundCenter = (h: HandInput, angleRad: number): HandInput => {
    const idxs = [0, 5, 9, 13, 17];
    const cx = idxs.reduce((s, i) => s + h.landmarks[i].x, 0) / idxs.length;
    const cy = idxs.reduce((s, i) => s + h.landmarks[i].y, 0) / idxs.length;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const landmarks = h.landmarks.map((lm) => {
      const dx = lm.x - cx;
      const dy = lm.y - cy;
      return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos, z: lm.z };
    });
    return { ...h, landmarks };
  };
  const baseHand = hand('OPEN_PALM', 0.5, 0.56);
  const wrist1 = tracker2.update([baseHand], 640 / 480, 'open-palm', 0);
  check('xoay cổ tay lần đầu → chưa có sự kiện (lấy mốc góc)', wrist1.length === 0);
  const wrist2 = tracker2.update([rotateAroundCenter(baseHand, 0.2)], 640 / 480, 'open-palm', 0.1);
  check(
    'xoay cổ tay ~0,2 rad khi tay đứng yên → WRIST_ROTATE (delta > 0,12)',
    wrist2.some((e) => e.action === 'WRIST_ROTATE' && Math.abs(e.angleDelta ?? 0) > 0.12),
    JSON.stringify(wrist2),
  );
  const wristMove = tracker2.update(
    [rotateAroundCenter(hand('OPEN_PALM', 0.6, 0.56), 0.2)],
    640 / 480,
    'open-palm',
    0.2,
  );
  check('tay vừa xoay vừa dịch chuyển → không xoay mô hình', wristMove.length === 0);
  const wristFist = tracker2.update([hand('FIST', 0.5, 0.56)], 640 / 480, 'fist', 0.3);
  check('nắm tay → không xoay cổ tay', wristFist.length === 0);

  // ---------- 13. Vùng hiệu chỉnh ----------
  check('vùng hiệu chỉnh: tâm khung trong', isInCalibrationZone(0.5, 0.5, 0.1));
  check('vùng hiệu chỉnh: sát mép trái ngoài', !isInCalibrationZone(0.05, 0.5, 0.1));
  check('vùng hiệu chỉnh: sát mép dưới ngoài', !isInCalibrationZone(0.5, 0.95, 0.1));
  check('vùng hiệu chỉnh: inset 0 = cả khung', isInCalibrationZone(0.02, 0.98, 0));

  // ---------- 14. GestureActionController với Viewer giả ----------
  interface FakeViewerCalls {
    select: Array<[number, number]>;
    pick: Array<[number, number]>;
    hover: Array<string | null>;
    beginDrag: Array<[string, number, number]>;
    moveDrag: Array<[number, number]>;
    endDrag: number;
    orbit: number[];
    orbitV: number[];
    zoom: number[];
    rotateModel: number[];
  }
  function makeFakeViewer(selectedId: string | null): { viewer: GestureViewer; calls: FakeViewerCalls } {
    const calls: FakeViewerCalls = {
      select: [],
      pick: [],
      hover: [],
      beginDrag: [],
      moveDrag: [],
      endDrag: 0,
      orbit: [],
      orbitV: [],
      zoom: [],
      rotateModel: [],
    };
    const viewer = {
      selectAtNormalized: (x: number, y: number): string | null => {
        calls.select.push([x, y]);
        return x >= 0.4 && x <= 0.6 ? 'pc-cpu' : null;
      },
      // Phase 11 — raycast trỏ (không đổi lựa chọn) + highlight trỏ.
      pickComponentAtNormalized: (x: number, y: number): string | null => {
        calls.pick.push([x, y]);
        return x >= 0.4 && x <= 0.6 ? 'pc-cpu' : null;
      },
      setHoverComponent: (id: string | null): void => {
        calls.hover.push(id);
      },
      getSelectedId: (): string | null => selectedId,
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
      orbitCameraVertical: (a: number): void => {
        calls.orbitV.push(a);
      },
      zoomBy: (f: number): void => {
        calls.zoom.push(f);
      },
      rotateModelBy: (a: number): void => {
        calls.rotateModel.push(a);
      },
    } as unknown as GestureViewer;
    return { viewer, calls };
  }
  const displays: Array<{ g: string; a: string; n: number }> = [];
  const statuses: string[] = [];
  let cycles = 0;
  function makeController(fake: { viewer: GestureViewer; calls: FakeViewerCalls }): GestureActionController {
    return new GestureActionController(
      fake.viewer,
      () => ({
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
      }),
      {
        onStatus: (t) => statuses.push(t),
        onDisplay: (g, a, n) => displays.push({ g, a, n }),
        onCycleToolMode: () => cycles++,
        onRecordAction: () => undefined,
      },
    );
  }

  // 14a. Chụm ngón: chọn + kéo, thả khi mở tay (RELEASE).
  const fakePinch = makeFakeViewer(null);
  const ctrlPinch = makeController(fakePinch);
  ctrlPinch.handleFrame(
    frameResult({
      gesture: 'pinch',
      raw: 'PINCH',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('chụm ngón → raycast chọn tại vị trí tay', fakePinch.calls.select.length === 1 && fakePinch.calls.select[0][0] === 0.5);
  check('chụm ngón trúng linh kiện → bắt đầu kéo', fakePinch.calls.beginDrag.length === 1 && fakePinch.calls.beginDrag[0][0] === 'pc-cpu');
  check('ngay frame chụm → kéo tới vị trí tay', fakePinch.calls.moveDrag.length === 1 && fakePinch.calls.moveDrag[0][0] === 0.5);
  ctrlPinch.handleFrame(
    frameResult({ gesture: 'pinch', raw: 'PINCH', confidence: 0.9, state: 'GRABBING', pointer: [0.55, 0.5, 0], events: [] }),
    [],
    false,
  );
  check(
    'giữ chụm + di chuyển tay → kéo linh kiện theo',
    fakePinch.calls.moveDrag.length === 2 && fakePinch.calls.moveDrag[1][0] === 0.55,
    `moveDrag=${JSON.stringify(fakePinch.calls.moveDrag)}`,
  );
  ctrlPinch.handleFrame(
    frameResult({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.9,
      state: 'ACTIVE',
      pointer: [0.55, 0.5, 0],
      events: [{ action: 'RELEASE', gesture: 'PINCH', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('mở tay (RELEASE) → thả linh kiện', fakePinch.calls.endDrag === 1);

  // 14b. Chụm ngón vào khoảng trống → không kéo.
  const fakeEmpty = makeFakeViewer(null);
  const ctrlEmpty = makeController(fakeEmpty);
  ctrlEmpty.handleFrame(
    frameResult({
      gesture: 'pinch',
      raw: 'PINCH',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.05, 0.05, 0],
      events: [{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('chụm ngón ngoài vùng hiệu chỉnh → không ra lệnh', fakeEmpty.calls.beginDrag.length === 0 && fakeEmpty.calls.select.length === 0);

  // 14c. Nắm tay: có linh kiện đang chọn thì kéo; chưa chọn thì không kéo.
  const fakeFist = makeFakeViewer('pc-gpu');
  const ctrlFist = makeController(fakeFist);
  ctrlFist.handleFrame(
    frameResult({
      gesture: 'fist',
      raw: 'FIST',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'HOLD', gesture: 'FIST', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('nắm tay khi đã chọn GPU → kéo đúng GPU', fakeFist.calls.beginDrag.length === 1 && fakeFist.calls.beginDrag[0][0] === 'pc-gpu');
  const fakeFistNone = makeFakeViewer(null);
  const ctrlFistNone = makeController(fakeFistNone);
  ctrlFistNone.handleFrame(
    frameResult({
      gesture: 'fist',
      raw: 'FIST',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'HOLD', gesture: 'FIST', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('nắm tay khi chưa chọn gì → không kéo', fakeFistNone.calls.beginDrag.length === 0);

  // 14d. Tay rời khung hình khi đang kéo → thả ngay.
  const fakeLost = makeFakeViewer(null);
  const ctrlLost = makeController(fakeLost);
  ctrlLost.handleFrame(
    frameResult({
      gesture: 'pinch',
      raw: 'PINCH',
      confidence: 0.9,
      state: 'GRABBING',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'GRAB', gesture: 'PINCH', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  ctrlLost.handleFrame(frameResult({ gesture: 'none', raw: 'NO_HAND', state: 'NO_HAND', pointer: null, handCount: 0 }), [], false);
  check('tay rời khung hình khi đang kéo → thả ngay', fakeLost.calls.endDrag === 1);

  // 14e. Bàn tay mở di chuyển → xoay mô hình (cùng quy ước kéo chuột).
  const fakeOrbit = makeFakeViewer(null);
  const ctrlOrbit = makeController(fakeOrbit);
  ctrlOrbit.handleFrame(
    frameResult({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.9,
      state: 'ACTIVE',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  ctrlOrbit.handleFrame(
    frameResult({ gesture: 'open-palm', raw: 'OPEN_PALM', confidence: 0.9, state: 'ACTIVE', pointer: [0.56, 0.5, 0], events: [] }),
    [],
    false,
  );
  check(
    'tay mở sang phải → xoay camera ngược dấu (như kéo chuột)',
    fakeOrbit.calls.orbit.length === 1 && fakeOrbit.calls.orbit[0] < 0,
    `orbit=${fakeOrbit.calls.orbit}`,
  );

  // 14f. Hai tay mở rộng → phóng to (factor < 1); thu hẹp → thu nhỏ (factor > 1).
  const fakeZoomIn = makeFakeViewer(null);
  const ctrlZoomIn = makeController(fakeZoomIn);
  ctrlZoomIn.handleFrame(
    frameResult({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.9,
      state: 'ACTIVE',
      handCount: 2,
      events: [{ action: 'TWO_HANDS', gesture: 'TWO_HANDS', confidence: 0.9, hand: 'both', ratio: 1.2 }],
    }),
    [],
    false,
  );
  check('hai tay mở rộng (ratio 1,2) → zoom vào (factor < 1)', fakeZoomIn.calls.zoom.length === 1 && fakeZoomIn.calls.zoom[0] < 1);
  const fakeZoomOut = makeFakeViewer(null);
  const ctrlZoomOut = makeController(fakeZoomOut);
  ctrlZoomOut.handleFrame(
    frameResult({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.9,
      state: 'ACTIVE',
      handCount: 2,
      events: [{ action: 'TWO_HANDS', gesture: 'TWO_HANDS', confidence: 0.9, hand: 'both', ratio: 0.8 }],
    }),
    [],
    false,
  );
  check('hai tay thu hẹp (ratio 0,8) → zoom ra (factor > 1)', fakeZoomOut.calls.zoom.length === 1 && fakeZoomOut.calls.zoom[0] > 1);

  // 14g. Xoay cổ tay → xoay mô hình; hai ngón → đổi chế độ; chỉ 1 ngón → chọn không kéo.
  const fakeWrist = makeFakeViewer(null);
  const ctrlWrist = makeController(fakeWrist);
  ctrlWrist.handleFrame(
    frameResult({
      gesture: 'open-palm',
      raw: 'OPEN_PALM',
      confidence: 0.9,
      state: 'ACTIVE',
      events: [{ action: 'WRIST_ROTATE', gesture: 'OPEN_PALM', confidence: 1, hand: 'right', angleDelta: 0.2 }],
    }),
    [],
    false,
  );
  check('xoay cổ tay 0,2 rad → xoay mô hình 0,2 rad', fakeWrist.calls.rotateModel.length === 1 && Math.abs(fakeWrist.calls.rotateModel[0] - 0.2) < 1e-9);
  const cyclesBefore = cycles;
  ctrlWrist.handleFrame(
    frameResult({
      gesture: 'two-fingers',
      raw: 'TWO_FINGERS',
      confidence: 0.9,
      state: 'ACTIVE',
      events: [{ action: 'SWITCH_MODE', gesture: 'TWO_FINGERS', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('hai ngón tay → đổi chế độ công cụ', cycles === cyclesBefore + 1);
  const fakePoint = makeFakeViewer(null);
  const ctrlPoint = makeController(fakePoint);
  ctrlPoint.handleFrame(
    frameResult({
      gesture: 'point',
      raw: 'POINTING',
      confidence: 0.9,
      state: 'ACTIVE',
      pointer: [0.5, 0.5, 0],
      events: [{ action: 'SELECT', gesture: 'POINTING', confidence: 0.9, hand: 'right' }],
    }),
    [],
    false,
  );
  check('chỉ 1 ngón → chọn, không kéo', fakePoint.calls.select.length === 1 && fakePoint.calls.beginDrag.length === 0);

  // 14h. Mọi frame đều có phản hồi hiển thị (tên cử chỉ + hành động + số tay).
  check('phản hồi hiển thị: có ghi lại mỗi frame', displays.length > 0 && displays.every((d) => d.g.length > 0 && d.a.length > 0));

  console.log(`\nALL PHASE 5 LOGIC TESTS PASSED (${passed} checks).`);
}

main();
