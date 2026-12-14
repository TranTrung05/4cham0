/**
 * Unit test logic Phase 21 — chuyển động mượt theo khung hình vẽ:
 * 1. SmoothDelta: không giật theo nhịp camera 30 ảnh/giây, không trôi góc, không phụ thuộc FPS.
 * 2. Trớn vuốt chạy theo khung hình vẽ, tổng góc không đổi, không cộng đôi khi đang vuốt.
 * 4. Mở khóa khi tay đã xòe sẵn thì đưa tay phải xoay được; cổ tay nghiêng theo không chen vào.
 * 5. Đảo chiều xoay ngang theo cài đặt; tay qua bộ lọc mới bám nhanh.
 * 3. Cử động tay nhỏ và zoom hai tay được cộng dồn thay vì bỏ đi.
 */
declare const process: { exit(code: number): never };
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { GestureActionController, type GestureViewer } from '../src/modules/gestureActions';
import { makeHandFilter, type GestureActionEvent, type GestureFrameResult, type HandInput } from '../src/modules/gestureRecognition';
import { SWIPE_GAIN } from '../src/modules/swipeRotate';
import { followFactor, MOUSE_FOLLOW_RATE, SmoothDelta } from '../src/viewer/smoothMotion';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);

/** Tay xoay đều 1 rad/giây, camera 30 ảnh/giây, màn hình `fps` khung/giây. */
function simulateSteadyTurn(fps: number): { steady: number[]; total: number; fed: number } {
  const delta = new SmoothDelta();
  const steps: number[] = [];
  let fed = 0;
  let nextCamera = 0;
  for (let i = 0; i < fps * 2; i++) {
    const t = i / fps;
    if (t < 1 && t >= nextCamera - 1e-9) {
      delta.add(1 / 30);
      fed += 1 / 30;
      nextCamera += 1 / 30;
    }
    steps.push(delta.step(1 / fps));
  }
  return { steady: steps.slice(fps * 0.4, fps * 0.9), total: sum(steps), fed };
}

function testSmoothDelta(): void {
  for (const fps of [60, 144]) {
    const { steady, total, fed } = simulateSteadyTurn(fps);
    const average = sum(steady) / steady.length;
    const min = Math.min(...steady) / average;
    const max = Math.max(...steady) / average;
    // Cộng thẳng: khung không có ảnh camera đứng yên (0), khung có ảnh nhảy gấp fps/30 lần.
    check(`${fps} FPS: không khung nào đứng yên hoặc nhảy vọt`, min > 0.75 && max < 1.25, `min=${min.toFixed(2)} max=${max.toFixed(2)}`);
    check(`${fps} FPS: tổng góc đúng bằng góc tay đã xoay`, Math.abs(total - fed) < 1e-9, `${total} / ${fed}`);
  }

  const reached = (fps: number): number => {
    const delta = new SmoothDelta();
    delta.add(1);
    let out = 0;
    for (let i = 0; i < fps / 10; i++) out += delta.step(1 / fps);
    return out;
  };
  check('tốc độ bám không phụ thuộc FPS', Math.abs(reached(60) - reached(240)) < 0.1, `${reached(60)} / ${reached(240)}`);
  check('không vượt quá đích', reached(60) < 1 && reached(60) > 0.8);

  const cancelled = new SmoothDelta();
  cancelled.add(1);
  cancelled.step(0.016);
  cancelled.cancel();
  check('hủy → dừng ngay', cancelled.step(0.016) === 0);
  check('chuột bám sát: sau 0,1 giây còn lệch dưới 1%', 1 - followFactor(MOUSE_FOLLOW_RATE, 0.1) < 0.01);
}

interface Recorder {
  controller: GestureActionController;
  model: number[];
  orbit: number[];
  zoom: number[];
  frame(x: number, tMs: number, options?: { events?: GestureActionEvent[]; handCount?: number; gesture?: string }): void;
}

function makeController(dwellEnabled = false, reverse = true): Recorder {
  const model: number[] = [];
  const orbit: number[] = [];
  const zoom: number[] = [];
  const viewer = {
    rotateModelBy: (a: number) => void model.push(a),
    orbitCamera: (a: number) => void orbit.push(a),
    orbitCameraVertical: () => undefined,
    zoomBy: (f: number) => void zoom.push(f),
    pickComponentAtNormalized: () => null,
    setHoverComponent: () => undefined,
  } as unknown as GestureViewer;
  const controller = new GestureActionController(
    viewer,
    () => ({ ...DEFAULT_SETTINGS, gestureReverseTurn: reverse }),
    { onStatus: () => undefined, onDisplay: () => undefined, onCycleToolMode: () => undefined },
    { dwellEnabled },
  );
  const hand = (x: number): HandInput => ({
    landmarks: Array.from({ length: 21 }, () => ({ x, y: 0.5, z: 0 })),
    handedness: 'right',
    score: 0.95,
  });
  return {
    controller,
    model,
    orbit,
    zoom,
    frame: (x, tMs, { events = [], handCount = 1, gesture = 'open-palm' } = {}) =>
      controller.handleFrame(
        {
          gesture,
          raw: 'OPEN_PALM',
          confidence: 0.95,
          state: 'ACTIVE',
          pointer: handCount === 0 ? null : [x, 0.5, 0],
          handCount,
          events,
        } as GestureFrameResult,
        Array.from({ length: handCount }, () => hand(x)),
        false,
        tMs,
      ),
  };
}

const ACTIVATE: GestureActionEvent = { action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' };

/** Vuốt sang phải 8 ảnh camera, trả về mốc thời gian ảnh cuối. */
function swipe(r: Recorder): number {
  let t = 10_000;
  r.frame(0.3, t, { events: [ACTIVATE] });
  for (let i = 1; i <= 8; i++) r.frame(0.3 + i * 0.04, (t += 33));
  return t;
}

function testMomentum(): void {
  const coast = (renderFps: number): { total: number; moves: number } => {
    const r = makeController();
    let t = swipe(r);
    const before = r.model.length;
    r.frame(0, (t += 33), { handCount: 0, gesture: 'none' });
    for (let i = 0; i < renderFps * 3; i++) r.controller.tick((t += 1000 / renderFps));
    const moves = r.model.slice(before);
    return { total: sum(moves), moves: moves.length };
  };
  const slow = coast(30);
  const fast = coast(144);
  check('trớn: vẽ 144 khung/giây thì mô hình nhúc nhích nhiều khung hơn hẳn 30', fast.moves > slow.moves * 4, `${fast.moves} / ${slow.moves}`);
  check('trớn: tổng góc gần như không đổi theo FPS', Math.abs(fast.total - slow.total) < Math.abs(slow.total) * 0.1, `${fast.total} / ${slow.total}`);

  const r = makeController();
  const t = swipe(r);
  const before = r.model.length;
  check('đang vuốt: có xoay theo tay', before > 0);
  for (let i = 1; i <= 4; i++) r.controller.tick(t + i * 7);
  check('đang vuốt: khung hình vẽ không cộng thêm trớn', r.model.length === before);
  r.frame(0, t + 33, { handCount: 0, gesture: 'none' });
  check('mất tay giữa cú vuốt: mũi tên gợi ý vuốt tắt', r.controller.getSwipeHint() === null);

  const locked = makeController(true);
  locked.controller.tick(10_000);
  check('cổng giữ tay đang khóa: không tự xoay', locked.model.length === 0);
}

function testAccumulation(): void {
  const slow = makeController();
  let t = 10_000;
  slow.frame(0.4, t, { events: [ACTIVATE] });
  for (let i = 1; i <= 60; i++) slow.frame(0.4 + i * 0.001, (t += 33)); // mỗi ảnh dịch 0,001 < ngưỡng 0,002
  const turned = Math.abs(sum(slow.orbit));
  check('tay đưa rất chậm vẫn xoay đủ góc nhìn', Math.abs(turned - 0.06 * SWIPE_GAIN) < 0.01, `góc=${turned}`);

  const still = makeController();
  t = 10_000;
  still.frame(0.4, t, { events: [ACTIVATE] });
  for (let i = 1; i <= 60; i++) still.frame(0.4 + (i % 2) * 0.001, (t += 33));
  check('tay đứng yên chỉ rung nhẹ → góc nhìn không trôi', still.orbit.length === 0);

  const zoom = makeController();
  t = 10_000;
  const spread = (ratio: number): GestureActionEvent[] => [
    { action: 'TWO_HANDS', gesture: 'TWO_HANDS', confidence: 0.95, hand: 'both', ratio },
  ];
  for (let i = 0; i < 20; i++) zoom.frame(0.5, (t += 33), { events: spread(1.01), handCount: 2, gesture: 'none' });
  const factor = zoom.zoom.reduce((a, b) => a * b, 1);
  check('zoom hai tay: mở tay chậm 20 lần 1% → phóng to đủ 20 lần', Math.abs(factor - 1.01 ** -20) < 0.01, `hệ số=${factor}`);
  zoom.frame(0.5, (t += 33), { events: spread(3), handCount: 2, gesture: 'none' });
  check('zoom hai tay: nhận nhầm tay (tỉ lệ nhảy vọt) vẫn bị kẹp 10%', zoom.zoom[zoom.zoom.length - 1] === 0.9);
}

function testUnlockThenMove(): void {
  // Tay xòe sẵn suốt 2 giây chờ mở khóa: ACTIVATE chỉ phát một lần, lúc còn khóa.
  const r = makeController(true);
  let t = 10_000;
  r.frame(0.4, t, { events: [ACTIVATE] });
  for (let i = 0; i < 75; i++) r.frame(0.4, (t += 33));
  const tilt: GestureActionEvent[] = [
    { action: 'WRIST_ROTATE', gesture: 'OPEN_PALM', confidence: 1, hand: 'right', angleDelta: -0.2 },
  ];
  for (let i = 1; i <= 20; i++) r.frame(0.4 + i * 0.005, (t += 33), { events: i === 10 ? tilt : [] });
  check('mở khóa khi tay đã xòe sẵn → đưa tay là xoay ngay', Math.abs(sum(r.orbit)) > 0.1 * SWIPE_GAIN * 0.9, `góc=${sum(r.orbit)}`);
  check('cổ tay nghiêng theo lúc tay đang đi → không chen lệnh xoay', r.model.length === 0);
  for (let i = 0; i < 15; i++) r.frame(0.5, (t += 33));
  r.frame(0.5, (t += 33), { events: tilt });
  check('tay đứng yên rồi nghiêng cổ tay → vẫn xoay', r.model.length === 1);
}

function testDirection(): void {
  const turn = (reverse: boolean, perFrame: number): { model: number; orbit: number } => {
    const r = makeController(false, reverse);
    let t = 10_000;
    r.frame(0.3, t, { events: [ACTIVATE] });
    for (let i = 1; i <= 10; i++) r.frame(0.3 + i * perFrame, (t += 33));
    return { model: sum(r.model), orbit: sum(r.orbit) };
  };
  for (const [name, speed] of [['đưa chậm', 0.005], ['vuốt nhanh', 0.04]] as const) {
    const normal = turn(false, speed);
    const reversed = turn(true, speed);
    // Camera đi sang trái trông giống mô hình xoay sang phải nên lấy model − orbit.
    const view = (a: { model: number; orbit: number }): number => a.model - a.orbit;
    check(`${name}: bật đảo chiều → xoay ngược lại đúng bằng góc cũ`, view(normal) > 0 && Math.abs(view(normal) + view(reversed)) < 1e-9);
    check(`${name}: góc xoay theo đúng quãng tay đi`, Math.abs(view(normal) - 10 * speed * SWIPE_GAIN) < 0.01, `${view(normal)}`);
  }
}

function testHandFilter(): void {
  const filter = makeHandFilter(DEFAULT_SETTINGS.gestureSmoothing);
  let lag = 0;
  for (let i = 0; i <= 30; i++) {
    const hand = 0.2 + i * 0.02; // 0,6 khung hình mỗi giây
    lag = (hand - filter.filter([hand, 0.5, 0], i / 30)[0]) / 0.6;
  }
  check('lọc tay: trễ dưới 40 ms khi tay đi đều', lag < 0.04, `trễ=${(lag * 1000).toFixed(0)} ms`);
  const still = makeHandFilter(DEFAULT_SETTINGS.gestureSmoothing);
  const out: number[] = [];
  for (let i = 0; i < 60; i++) out.push(still.filter([0.5 + (i % 2 ? 0.002 : -0.002), 0.5, 0], i / 30)[0]);
  const shake = Math.max(...out.slice(30)) - Math.min(...out.slice(30));
  check('lọc tay: tay đứng yên vẫn bớt rung', shake < 0.002, `rung=${shake}`);
}

try {
  testUnlockThenMove();
  testDirection();
  testHandFilter();
  testSmoothDelta();
  testMomentum();
  testAccumulation();
  console.log(`ALL PHASE 21 LOGIC TESTS PASSED (${passed} checks)`);
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
