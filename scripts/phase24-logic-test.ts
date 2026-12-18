/**
 * Unit test logic Phase 24 — ba lỗi nhận diện tìm được khi chạy trên ảnh tay thật:
 * 1. Tay khum không còn bị nhận là tay mở (nên nắm rồi hé ra dáng khum không làm bung mô hình).
 * 2. Nắm tay rồi xòe chậm, giữa chừng có lúc không rõ dáng tay, vẫn tách được mô hình.
 * 3. Zoom hai tay chỉ chạy khi cả hai tay cùng mở.
 */
declare const process: { exit(code: number): never };
import { DEFAULT_SETTINGS } from '../src/core/settings';
import {
  classifyHandPose,
  GestureClassifier,
  makeSyntheticHand,
  TwoHandWristTracker,
  type GestureName,
  type HandInput,
  type HandLandmark,
} from '../src/modules/gestureRecognition';
import { FIST_MEMORY_MS, GestureActionController, type GestureViewer } from '../src/modules/gestureActions';
import { DEFAULT_SIM, jointedHand, makeRng, simulateHand } from './handPoseSim';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}${detail ? ` (${detail})` : ''}`);
}

const ASPECT = 640 / 480;
type Flex = [number, number, number];
const all = (f: Flex): HandLandmark[] => jointedHand([f, f, f, f]);
const OPEN = all([5, 5, 3]);
const RELAXED = all([10, 20, 10]);
const CUPPED = all([20, 45, 25]);
const FIST = all([80, 100, 50]);
/** Xoay bàn tay 90° quanh trục dọc: camera nhìn cạnh bàn tay. */
const side = (lm: HandLandmark[]): HandLandmark[] =>
  lm.map((q) => ({ x: lm[0].x - (q.z - lm[0].z), y: q.y, z: q.x - lm[0].x }));
const input = (landmarks: HandLandmark[], handedness: 'left' | 'right' = 'right'): HandInput => ({ landmarks, handedness, score: 0.98 });
const label = (lm: HandLandmark[], holdingOpen = false): string => classifyHandPose(lm, ASPECT, false, holdingOpen).label;

function testCupped(): void {
  check('tay mở → OPEN_PALM', label(OPEN) === 'OPEN_PALM');
  check('tay mở thả lỏng (ngón hơi cong) → vẫn OPEN_PALM', label(RELAXED) === 'OPEN_PALM');
  check('tay khum nhìn thẳng → CUPPED', label(CUPPED) === 'CUPPED', label(CUPPED));
  check('tay khum nhìn cạnh → CUPPED', label(side(CUPPED)) === 'CUPPED', label(side(CUPPED)));
  check('tay mở nhìn cạnh → OPEN_PALM', label(side(OPEN)) === 'OPEN_PALM');
  check('nắm tay → vẫn FIST', label(FIST) === 'FIST');

  // Vùng giữa hai ngưỡng: đang mở thì giữ mở, chưa mở thì tính là khum.
  const between = side(all([15, 30, 20]));
  check('khum nhẹ: chưa mở → CUPPED, đang mở → giữ OPEN_PALM', label(between) === 'CUPPED' && label(between, true) === 'OPEN_PALM',
    `${label(between)}/${label(between, true)}`);

  const rng = makeRng(24);
  const N = 3000;
  let wrong = 0;
  for (let i = 0; i < N; i++) if (label(simulateHand('OPEN_PALM', rng, ASPECT, DEFAULT_SIM)) === 'CUPPED') wrong++;
  check('tay mở rung mạnh, nghiêng tới 50°: nhầm thành khum dưới 2%', wrong < 0.02 * N, `${((100 * wrong) / N).toFixed(2)}%`);
}

interface Rig { play(lm: HandLandmark[] | null, frames: number): void; detached(): number; last(): GestureName; seen: Set<GestureName> }

/** Chạy đúng đường đi thật: điểm khớp → bộ phân loại → bộ điều khiển, 30 khung hình/giây. */
function makeRig(selectedId: string | null = null): Rig {
  let detached = 0;
  let t = 0;
  let last: GestureName = 'none';
  const seen = new Set<GestureName>();
  const viewer: GestureViewer = {
    selectAtNormalized: () => null,
    pickComponentAtNormalized: () => null,
    setHoverComponent: () => undefined,
    getSelectedId: () => selectedId,
    beginGestureDrag: () => true,
    moveGestureDrag: () => undefined,
    endGestureDrag: () => undefined,
    orbitCamera: () => undefined,
    orbitCameraVertical: () => undefined,
    zoomBy: () => undefined,
    rotateModelBy: () => undefined,
  } as unknown as GestureViewer;
  const controller = new GestureActionController(viewer, () => ({ ...DEFAULT_SETTINGS, gestureCalibrationInset: 0 }), {
    onStatus: () => undefined,
    onDisplay: () => undefined,
    onCycleToolMode: () => undefined,
    onDetachAll: () => { detached++; },
    isExploded: () => detached > 0,
  });
  const classifier = new GestureClassifier();
  return {
    play(lm, frames) {
      for (let i = 0; i < frames; i++) {
        t += 1 / 30;
        const hands = lm ? [input(lm)] : [];
        const r = classifier.process(hands, ASPECT, t);
        last = r.gesture;
        seen.add(last);
        controller.handleFrame(r, hands, false, t * 1000);
      }
    },
    detached: () => detached,
    last: () => last,
    seen,
  };
}

/** Dáng tay không khớp cử chỉ nào (ngón giữa + áp út duỗi) → classifier trả UNKNOWN. */
const UNCLEAR = jointedHand([[80, 100, 50], [5, 5, 3], [5, 5, 3], [80, 100, 50]]);

function testExplode(): void {
  let rig = makeRig();
  rig.play(FIST, 20);
  rig.play(CUPPED, 30);
  check('nắm → hé ra dáng khum: không bung mô hình', rig.detached() === 0 && rig.last() === 'cupped', rig.last());

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(OPEN, 10);
  check('nắm → xòe nhanh: tách đúng 1 lần', rig.detached() === 1);

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(UNCLEAR, 8);
  check('dáng tay giữa chừng đúng là "không rõ"', label(UNCLEAR) === 'UNKNOWN' && rig.last() === 'none');
  rig.play(OPEN, 10);
  check('nắm → không rõ 8 frame → xòe: vẫn tách', rig.detached() === 1);

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(CUPPED, 10);
  rig.play(OPEN, 10);
  check('nắm → khum → xòe hết trong 1 giây: vẫn tách', rig.detached() === 1 && rig.seen.has('cupped'));

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(UNCLEAR, Math.ceil((FIST_MEMORY_MS / 1000) * 30) + 10);
  rig.play(OPEN, 10);
  check('nắm → hơn 1 giây sau mới xòe: không tách', rig.detached() === 0);

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(jointedHand([[5, 5, 3], [80, 100, 50], [80, 100, 50], [80, 100, 50]]), 8);
  rig.play(OPEN, 10);
  check('nắm → chỉ 1 ngón → xòe: không tách', rig.detached() === 0 && rig.seen.has('point'));

  rig = makeRig();
  rig.play(FIST, 20);
  rig.play(null, 12);
  rig.play(OPEN, 10);
  check('nắm → tay rời khung → giơ tay xòe: không tách', rig.detached() === 0);

  rig = makeRig('pc-cpu');
  rig.play(FIST, 20);
  rig.play(UNCLEAR, 8);
  rig.play(OPEN, 10);
  check('nắm để kéo linh kiện rồi thả chậm: không tách', rig.detached() === 0);
}

function testZoom(): void {
  type Pose = 'OPEN_PALM' | 'PINCH' | 'FIST';
  const zooms = (a: Pose, b: Pose, gesture: GestureName): number => {
    const tracker = new TwoHandWristTracker();
    let n = 0;
    for (let i = 0; i < 10; i++) {
      const d = 0.1 + i * 0.015;
      const hands = [input(makeSyntheticHand(0.5 - d, 0.56, a), 'left'), input(makeSyntheticHand(0.5 + d, 0.56, b), 'right')];
      n += tracker.update(hands, ASPECT, gesture, i / 30).filter((e) => e.action === 'TWO_HANDS').length;
    }
    return n;
  };
  check('hai tay cùng mở → zoom', zooms('OPEN_PALM', 'OPEN_PALM', 'open-palm') === 9);
  check('đang chụm kéo, tay kia mở lọt vào khung → không zoom', zooms('PINCH', 'OPEN_PALM', 'pinch') === 0);
  check('tay chính mở, tay kia nắm → không zoom', zooms('OPEN_PALM', 'FIST', 'open-palm') === 0);

  // Tay kia nắm lại, dời chỗ rồi mở ra: lấy mốc mới, mô hình không giật.
  const tracker = new TwoHandWristTracker();
  const frame = (x: number, b: Pose): number =>
    tracker.update([input(makeSyntheticHand(0.25, 0.56, 'OPEN_PALM'), 'left'), input(makeSyntheticHand(x, 0.56, b), 'right')], ASPECT, 'open-palm', 0)
      .filter((e) => e.action === 'TWO_HANDS').length;
  frame(0.6, 'OPEN_PALM');
  frame(0.7, 'FIST');
  check('tay kia mở lại ở chỗ khác → lấy mốc mới, không zoom giật', frame(0.8, 'OPEN_PALM') === 0 && frame(0.82, 'OPEN_PALM') === 1);
}

try {
  testCupped();
  testExplode();
  testZoom();
  console.log(`ALL PHASE 24 LOGIC TESTS PASSED (${passed} checks)`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
