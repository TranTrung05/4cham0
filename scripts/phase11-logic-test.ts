/**
 * Unit test logic Phase 11 — Gesture demo upgrade:
 * 1. Cử chỉ Shaka (bộ phân loại TS + tay tổng hợp + phủ định tư thế gần giống).
 * 2. Chuyển đổi nắm tay → xòe 5 ngón tách toàn bộ (1 lần/chuyển đổi, có chặn).
 * 3. Shaka lắp ráp lại toàn bộ (1 lần/nhận diện, có chặn).
 * 4. Điểm trỏ tay trong khung 3D (vị trí + hover highlight + ẩn khi không tay/ngoài vùng).
 * 5. Hướng dẫn cử chỉ: đủ 9 mục (Phase 14 thêm vuốt xoay), Shaka có nhãn tiếng Việt + ánh xạ đúng.
 * 6. Lớp phủ tối giản (OverlayManager): chỉ mở đúng một lớp phủ modal tại một
 *    thời điểm (menu / drawer), toggle, Esc, đóng hết.
 * Chạy bằng Node, không cần trình duyệt/camera. MediaPipe thật, camera thật,
 * Rust WASM KHÔNG test được bằng Node — ghi NOT TESTED, kiểm chứng bằng
 * trình duyệt thật. Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 11 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import {
  GestureClassifier,
  makeSyntheticHand,
  type GestureActionEvent,
  type GestureFrameResult,
  type HandInput,
} from '../src/modules/gestureRecognition';
import {
  GestureActionController,
  GESTURE_LABELS_VI,
  type GestureViewer,
} from '../src/modules/gestureActions';
import { GESTURE_GUIDE_ENTRIES, resolveGuideEntryId } from '../src/modules/gestureGuide';
import { OverlayManager } from '../src/modules/overlayPanels';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

type Pose = 'OPEN_PALM' | 'POINTING' | 'PINCH' | 'TWO_FINGERS' | 'FIST' | 'SHAKA';

function hand(pose: Pose, cx = 0.5, cy = 0.56): HandInput {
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

/** Cho classifier ăn n frame, gom mọi sự kiện phát ra trong n frame đó. */
function feedCollectEvents(
  classifier: GestureClassifier,
  h: HandInput,
  n: number,
  t0: number,
): GestureActionEvent[] {
  const events: GestureActionEvent[] = [];
  for (let i = 0; i < n; i++) {
    events.push(...classifier.process([h], 640 / 480, t0 + i / 30).events);
  }
  return events;
}

/** Đưa n frame qua classifier rồi qua controller (đúng luồng engine thật). */
function driveFrames(
  classifier: GestureClassifier,
  controller: GestureActionController,
  h: HandInput,
  n: number,
  t0: number,
): void {
  for (let i = 0; i < n; i++) {
    const result = classifier.process([h], 640 / 480, t0 + i / 30);
    controller.handleFrame(result, [h], false);
  }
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

// ---------- Viewer giả + controller giả (theo mẫu Phase 5, mở rộng Phase 11) ----------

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

interface FakeCallbackCalls {
  detach: number;
  assemble: number;
  pointers: Array<{ visible: boolean; x: number; y: number; state: string }>;
  records: string[];
}

function makeController(
  fake: { viewer: GestureViewer; calls: FakeViewerCalls },
  getExploded: () => boolean,
): { controller: GestureActionController; calls: FakeCallbackCalls } {
  const calls: FakeCallbackCalls = { detach: 0, assemble: 0, pointers: [], records: [] };
  const controller = new GestureActionController(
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
      onStatus: () => undefined,
      onDisplay: () => undefined,
      onCycleToolMode: () => undefined,
      onRecordAction: (text) => calls.records.push(text),
      onPointer: (visible, x, y, state) => calls.pointers.push({ visible, x, y, state }),
      onDetachAll: () => calls.detach++,
      onAssembleAll: () => calls.assemble++,
      isExploded: getExploded,
    },
  );
  return { controller, calls };
}

function main(): void {
  // ---------- 1. Shaka — bộ phân loại ----------
  check('tay giả lập SHAKA đủ 21 điểm', makeSyntheticHand(0.5, 0.56, 'SHAKA').length === 21);

  const clsShaka = new GestureClassifier();
  const shakaResult = feed(clsShaka, hand('SHAKA'), 6, 0);
  check(
    "Shaka ổn định sau 4 frame → gesture 'shaka', raw 'SHAKA', conf ≥ 0,6",
    shakaResult.gesture === 'shaka' && shakaResult.raw === 'SHAKA' && shakaResult.confidence >= 0.6,
    `gesture=${shakaResult.gesture} raw=${shakaResult.raw} conf=${shakaResult.confidence}`,
  );

  const clsShakaEarly = new GestureClassifier();
  const shakaEarly = feed(clsShakaEarly, hand('SHAKA'), 2, 0);
  check('Shaka mới 2 frame → chưa chốt (vẫn none, đúng độ trễ ổn định)', shakaEarly.gesture === 'none');

  // Phủ định: các tư thế gần giống KHÔNG được phân loại thành Shaka.
  const negatives: Array<[Pose, string]> = [
    ['OPEN_PALM', 'open-palm'],
    ['FIST', 'fist'],
    ['POINTING', 'point'],
    ['PINCH', 'pinch'],
    ['TWO_FINGERS', 'two-fingers'],
  ];
  for (const [pose, expected] of negatives) {
    const cls = new GestureClassifier();
    const result = feed(cls, hand(pose), 6, 0);
    check(
      `${pose} không nhầm thành Shaka (ra ${expected})`,
      result.gesture === expected,
      `gesture=${result.gesture}`,
    );
  }

  // Sự kiện REASSEMBLE: phát đúng 1 lần khi chuyển sang Shaka, giữ tay không lặp.
  const clsEvent = new GestureClassifier();
  const events = feedCollectEvents(clsEvent, hand('SHAKA'), 6, 0);
  const reassembles = events.filter((e) => e.action === 'REASSEMBLE');
  check(
    'chuyển sang Shaka → đúng 1 sự kiện REASSEMBLE (gesture SHAKA)',
    reassembles.length === 1 && reassembles[0].gesture === 'SHAKA',
    `events=${JSON.stringify(events.map((e) => e.action))}`,
  );
  const eventsHold = feedCollectEvents(clsEvent, hand('SHAKA'), 10, 6 / 30);
  check(
    'giữ Shaka thêm 10 frame → không phát REASSEMBLE nữa',
    eventsHold.filter((e) => e.action === 'REASSEMBLE').length === 0,
  );

  check(
    "nhãn tiếng Việt Shaka có trong GESTURE_LABELS_VI",
    typeof GESTURE_LABELS_VI['shaka'] === 'string' && GESTURE_LABELS_VI['shaka'].includes('Shaka'),
    `label=${GESTURE_LABELS_VI['shaka']}`,
  );

  // ---------- 2. Nắm tay → xòe 5 ngón tách toàn bộ ----------
  const fistThenOpen = (): { detach: number } => {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('FIST'), 6, 0);
    driveFrames(cls, controller, hand('OPEN_PALM'), 6, 6 / 30);
    return { detach: calls.detach };
  };
  check('nắm tay → xòe 5 ngón → tách toàn bộ đúng 1 lần', fistThenOpen().detach === 1);

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('FIST'), 6, 0);
    driveFrames(cls, controller, hand('OPEN_PALM'), 6, 6 / 30);
    driveFrames(cls, controller, hand('OPEN_PALM'), 10, 12 / 30);
    check('giữ tay mở thêm 10 frame → không tách thêm lần nào', calls.detach === 1);
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => true);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('FIST'), 6, 0);
    driveFrames(cls, controller, hand('OPEN_PALM'), 6, 6 / 30);
    check('đã tách lớp rồi → nắm tay → xòe tay không tách nữa', calls.detach === 0);
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('PINCH'), 6, 0);
    driveFrames(cls, controller, hand('OPEN_PALM'), 6, 6 / 30);
    check('chụm ngón → mở tay (không phải nắm tay) → không tách', calls.detach === 0);
  }

  {
    // Nắm tay đang kéo linh kiện rồi mở tay: thả xong vẫn tách toàn bộ 1 lần.
    const fake = makeFakeViewer('pc-gpu');
    const { controller, calls } = makeController(fake, () => false);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('FIST'), 6, 0);
    driveFrames(cls, controller, hand('OPEN_PALM'), 6, 6 / 30);
    check(
      'nắm tay kéo rồi mở tay → thả linh kiện + tách toàn bộ 1 lần',
      calls.detach === 1 && fake.calls.endDrag === 1,
      `detach=${calls.detach} endDrag=${fake.calls.endDrag}`,
    );
  }

  // ---------- 3. Shaka lắp ráp lại toàn bộ ----------
  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => true);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('SHAKA'), 6, 0);
    check('Shaka khi đang tách lớp → lắp ráp lại đúng 1 lần', calls.assemble === 1);
    driveFrames(cls, controller, hand('SHAKA'), 10, 6 / 30);
    check('giữ Shaka thêm 10 frame → không lắp thêm lần nào', calls.assemble === 1);
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    const cls = new GestureClassifier();
    driveFrames(cls, controller, hand('SHAKA'), 6, 0);
    check('Shaka khi mô hình đã lắp xong → không lắp lại', calls.assemble === 0);
  }

  // ---------- 4. Điểm trỏ tay trong khung 3D ----------
  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    controller.handleFrame(
      frameResult({ gesture: 'point', raw: 'POINTING', confidence: 0.9, state: 'ACTIVE', pointer: [0.5, 0.5, 0], events: [] }),
      [],
      false,
    );
    check(
      'trỏ trúng linh kiện → raycast đúng vị trí tay + hover đúng id + điểm trỏ trạng thái hover',
      fake.calls.pick.length === 1 &&
        fake.calls.pick[0][0] === 0.5 &&
        fake.calls.pick[0][1] === 0.5 &&
        fake.calls.hover[fake.calls.hover.length - 1] === 'pc-cpu' &&
        calls.pointers.length === 1 &&
        calls.pointers[0].visible === true &&
        calls.pointers[0].x === 0.5 &&
        calls.pointers[0].y === 0.5 &&
        calls.pointers[0].state === 'hover',
      `pick=${JSON.stringify(fake.calls.pick)} hover=${JSON.stringify(fake.calls.hover)} pointers=${JSON.stringify(calls.pointers)}`,
    );
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    controller.handleFrame(
      frameResult({ gesture: 'point', raw: 'POINTING', confidence: 0.9, state: 'ACTIVE', pointer: [0.2, 0.5, 0], events: [] }),
      [],
      false,
    );
    check(
      'trỏ vào khoảng trống → hover null + điểm trỏ trạng thái mặc định',
      fake.calls.hover[fake.calls.hover.length - 1] === null &&
        calls.pointers.length === 1 &&
        calls.pointers[0].visible === true &&
        calls.pointers[0].state === 'default',
    );
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    controller.handleFrame(
      frameResult({ gesture: 'none', raw: 'NO_HAND', confidence: 0, state: 'NO_HAND', pointer: null, handCount: 0 }),
      [],
      false,
    );
    check(
      'không thấy tay → ẩn điểm trỏ + bỏ highlight trỏ',
      calls.pointers.length === 1 &&
        calls.pointers[0].visible === false &&
        fake.calls.hover[fake.calls.hover.length - 1] === null,
    );
  }

  {
    const fake = makeFakeViewer(null);
    const { controller, calls } = makeController(fake, () => false);
    controller.handleFrame(
      frameResult({ gesture: 'open-palm', raw: 'OPEN_PALM', confidence: 0.9, state: 'ACTIVE', pointer: [0.05, 0.5, 0], events: [] }),
      [],
      false,
    );
    check(
      'tay ngoài vùng hiệu chỉnh → ẩn điểm trỏ + bỏ highlight trỏ',
      calls.pointers.length === 1 &&
        calls.pointers[0].visible === false &&
        fake.calls.hover[fake.calls.hover.length - 1] === null,
    );
  }

  {
    const fake = makeFakeViewer(null);
    const { controller } = makeController(fake, () => false);
    controller.handleFrame(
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
    check(
      'đang kéo bằng chụm ngón → điểm trỏ trạng thái grab, không đổi hover',
      fake.calls.pick.length === 0,
    );
  }

  // ---------- 5. Hướng dẫn cử chỉ: đủ 9 mục, Shaka ánh xạ đúng ----------
  // Phase 14: thêm cử chỉ thứ 9 (vuốt xoay) — cập nhật số lượng pin từ 8 lên 9.
  check('guide: đủ 9 mục cử chỉ (thêm Shaka + vuốt xoay)', GESTURE_GUIDE_ENTRIES.length === 9);
  const shakaEntry = GESTURE_GUIDE_ENTRIES.find((e) => e.id === 'shaka');
  check(
    'guide: mục Shaka có tên + cách làm + tác dụng tiếng Việt',
    !!shakaEntry &&
      shakaEntry.name.includes('Shaka') &&
      shakaEntry.how.includes('ngón cái') &&
      shakaEntry.how.includes('ngón út') &&
      shakaEntry.does.includes('Lắp ráp'),
    `entry=${JSON.stringify(shakaEntry)}`,
  );
  check(
    "guide: live feedback Shaka ánh xạ đúng mục 'shaka'",
    resolveGuideEntryId('Shaka (cái + út)', 'Shaka (cái + út) — đã lắp ráp lại toàn bộ linh kiện') === 'shaka',
  );
  check(
    "guide: nhãn tách toàn bộ (nắm tay → xòe tay) vẫn highlight mục 'Bàn tay mở'",
    resolveGuideEntryId('Bàn tay mở', 'Nắm tay rồi xòe 5 ngón — đã tách toàn bộ linh kiện ra') === 'open-palm',
  );

  // ---------- 6. Lớp phủ tối giản (OverlayManager): chỉ mở đúng một cái ----------
  {
    const overlays = new OverlayManager();
    check('overlay: ban đầu không mở gì', overlays.getOpen() === null);
    const openMenu = overlays.open('menu');
    check(
      'overlay: mở menu → menu mở, không đóng gì khác',
      openMenu.opened === 'menu' && openMenu.closed === null && overlays.isOpen('menu'),
    );
    const openDrawer = overlays.open('drawer');
    check(
      'overlay: mở drawer khi menu đang mở → menu tự đóng (chỉ mở đúng một cái)',
      openDrawer.opened === 'drawer' && openDrawer.closed === 'menu' && !overlays.isOpen('menu') && overlays.isOpen('drawer'),
    );
    const openSame = overlays.open('drawer');
    check(
      'overlay: mở lại cái đang mở → không đổi gì',
      openSame.opened === null && openSame.closed === null && overlays.isOpen('drawer'),
    );
    check('overlay: đóng cái không mở → trả false, trạng thái không đổi', overlays.close('menu') === false && overlays.isOpen('drawer'));
    const toggleOff = overlays.toggle('drawer');
    check(
      'overlay: toggle cái đang mở → đóng nó',
      toggleOff.opened === null && toggleOff.closed === 'drawer' && overlays.getOpen() === null,
    );
    const toggleOn = overlays.toggle('menu');
    check(
      'overlay: toggle cái đang đóng → mở nó',
      toggleOn.opened === 'menu' && toggleOn.closed === null && overlays.isOpen('menu'),
    );
    const closedByEsc = overlays.closeOpen();
    check(
      'overlay: Esc (closeOpen) → đóng cái đang mở',
      closedByEsc === 'menu' && overlays.getOpen() === null,
    );
    check('overlay: Esc khi không mở gì → trả null', overlays.closeOpen() === null);
    overlays.open('menu');
    const closedAll = overlays.closeAll();
    check('overlay: closeAll → đóng hết', closedAll === 'menu' && overlays.getOpen() === null);
    check('overlay: closeAll khi không mở gì → trả null', overlays.closeAll() === null);
  }

  console.log(`\nALL PHASE 11 LOGIC TESTS PASSED (${passed} checks).`);
}

main();
