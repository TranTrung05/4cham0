/**
 * Unit test logic Phase 19 — điều khiển chiều sâu khi lắp ghép:
 * 1. dragDepth thuần: wheel lên = ra gần / xuống = vào sâu, kẹp mỗi sự
 *    kiện; phím Q/PageDown đẩy vào, E/PageUp kéo ra; Shift+kéo dọc;
 *    tay gần camera (spread to) = ra gần, tay xa = vào sâu, vùng chết;
 *    kẹp giới hạn depthOffset; applyDepthOffset dịch đúng dọc trục camera.
 * 2. Snap 3D thật: linh kiện thẳng hàng XY với đích nhưng lệch sâu 1,2
 *    đơn vị thì KHÔNG snap và KHÔNG hút (đây là lỗi Trung báo); áp
 *    depthOffset đưa về đúng độ sâu đích thì vào vùng hút, magneticPull
 *    kéo cả z về đích và evaluateSnap cho 'snap'.
 * 3. handSpreadOf: tay to hơn khi landmark xa cổ tay hơn.
 * Chạy bằng Node, không cần trình duyệt/camera thật.
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, Vec3 } from '../src/core/types';
import {
  applyDepthOffset,
  clampDepthOffset,
  handDepthOffset,
  keyDepthDelta,
  shiftDragDepthDelta,
  wheelDepthDelta,
  DEPTH_OFFSET_MAX,
  DEPTH_OFFSET_MIN,
  KEY_DEPTH_STEP,
} from '../src/modules/dragDepth';
import { evaluateMagneticDrag, magneticPull, pullStrengthForDistance, releaseSnapEvaluation, PULL_RADIUS } from '../src/modules/magneticSnap';
import { evaluateSnap, SNAP_DISTANCE } from '../src/modules/smartSnap';
import { handSpreadOf } from '../src/modules/gestureActions';
import type { HandInput } from '../src/modules/gestureRecognition';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}
function near(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

function spec(id: string, position: Vec3, partner: string): ComponentSpec {
  return {
    id,
    modelId: 'train',
    name: id,
    displayName: id,
    aliases: [],
    description: '',
    position,
    rotation: [0, 0, 0],
    scale: 1,
    scatteredPosition: [position[0], position[1], position[2] + 2.7], // đủ xa để dùng trọn bán kính 1,6
    scatteredRotationY: 0,
    connectors: [
      { id: `${id}-c`, type: 'joint', position: [0, 0, 0], compatibleWith: [partner], description: '' },
    ],
    required: true,
    assemblyOrder: id === 'base' ? 0 : 1,
    compatibleWith: [partner],
    tags: [],
  } as ComponentSpec;
}

function handWithSpread(spread: number): HandInput {
  const landmarks = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  landmarks[0] = { x: 0.5, y: 0.5 + spread, z: 0 };
  for (const idx of [5, 9, 13, 17]) landmarks[idx] = { x: 0.5, y: 0.5, z: 0 };
  return { landmarks, handedness: 'right', score: 0.95 };
}

function main(): void {
  // ---- 1. Wheel / phím / Shift ----
  check('wheel lăn lên kéo ra gần (+)', wheelDepthDelta(-100) > 0);
  check('wheel lăn xuống đẩy vào sâu (−)', wheelDepthDelta(100) < 0);
  check('wheel một nấc 100px ≈ 0,22 đơn vị', near(wheelDepthDelta(-100), 0.22, 1e-9));
  check('wheel deltaMode dòng quy đổi lớn hơn pixel', wheelDepthDelta(-3, 1) > wheelDepthDelta(-3, 0));
  check('wheel vuốt mạnh bị kẹp 0,5/sự kiện', wheelDepthDelta(-100000) === 0.5);
  check('wheel deltaY=0 không đổi sâu', wheelDepthDelta(0) === 0);
  check('phím Q đẩy vào sâu', keyDepthDelta('KeyQ') === -KEY_DEPTH_STEP);
  check('phím E kéo ra gần', keyDepthDelta('KeyE') === KEY_DEPTH_STEP);
  check('PageDown đẩy vào, PageUp kéo ra', keyDepthDelta('PageDown') < 0 && keyDepthDelta('PageUp') > 0);
  check('phím khác không đổi sâu', keyDepthDelta('KeyW') === 0);
  check('Shift+kéo xuống đẩy vào sâu', shiftDragDepthDelta(100) < 0);
  check('Shift+kéo lên kéo ra gần', shiftDragDepthDelta(-100) > 0);

  // ---- 2. Tay gần/xa camera + kẹp giới hạn ----
  check('tay giữ nguyên kích thước → sâu 0', handDepthOffset(0.2, 0.2) === 0);
  check('tay rung nhẹ trong vùng chết → sâu 0', handDepthOffset(0.2, 0.204) === 0);
  check('tay đưa gần camera (to hơn 25%) → ra gần (+)', handDepthOffset(0.2, 0.25) > 0.5);
  check('tay đẩy xa camera (nhỏ hơn 25%) → vào sâu (−)', handDepthOffset(0.2, 0.15) < -0.5);
  check('tay gần cực đoan bị kẹp giới hạn trên', handDepthOffset(0.1, 0.4) === DEPTH_OFFSET_MAX);
  check('clampDepthOffset kẹp hai đầu', clampDepthOffset(99) === DEPTH_OFFSET_MAX && clampDepthOffset(-99) === DEPTH_OFFSET_MIN);
  check('clampDepthOffset NaN → 0', clampDepthOffset(Number.NaN) === 0);
  check('handSpreadOf đo đúng khoảng cách cổ tay→MCP', near(handSpreadOf(handWithSpread(0.18)), 0.18, 1e-9));
  check(
    'tay to hơn cho spread lớn hơn (tín hiệu gần camera)',
    handSpreadOf(handWithSpread(0.25)) > handSpreadOf(handWithSpread(0.15)),
  );

  // ---- 3. applyDepthOffset dọc trục camera ----
  const forward: Vec3 = [0, 0, -1]; // camera nhìn vào −z
  const nearer = applyDepthOffset([1, 2, 0], forward, 0.8);
  check('offset dương dịch về phía camera (+z khi nhìn −z)', near(nearer[2], 0.8) && near(nearer[0], 1));
  const deeper = applyDepthOffset([1, 2, 0], forward, -1.2);
  check('offset âm dịch vào sâu (−z khi nhìn −z)', near(deeper[2], -1.2));

  // ---- 4. Lỗi gốc: thẳng hàng XY nhưng lệch sâu thì không lắp được ----
  const base = spec('base', [0, 0, 0], 'part');
  const part = spec('part', [2, 1, 0], 'base');
  const specs = [base, part];
  const assembled = new Set<string>(['base']);
  // Đang kéo dở: đúng XY của đích, còn lệch sâu +1,2 (ra gần người xem).
  const scattered: Vec3 = [2, 1, 1.2];
  const evalScattered = evaluateSnap(part, scattered, [0, 0, 0], specs, assembled);
  check('lệch sâu 1,2 dù thẳng hàng XY: không snap', evalScattered.status === 'none');
  check('khoảng cách 3D tới đích đúng 1,2', near(evalScattered.distance, 1.2, 1e-9));
  const magScattered = evaluateMagneticDrag(part, scattered, [0, 0, 0], specs, assembled);
  check('lệch sâu 1,2 nằm trong bán kính hút mới 1,6: có hút', magScattered.shouldPull && 1.2 < PULL_RADIUS);
  check(
    'thả tay khi lệch sâu 1,2 trong vùng hút: tự lắp (release snap)',
    releaseSnapEvaluation(part, scattered, [0, 0, 0], specs, assembled).status === 'snap',
  );
  const farAway: Vec3 = [2, 1, 2.2];
  check(
    'lệch sâu 2,2 ngoài vùng hút: thả không tự lắp',
    releaseSnapEvaluation(part, farAway, [0, 0, 0], specs, assembled).status === 'none',
  );
  check(
    'thiếu đối tác lắp trước: thả trong vùng hút không tự lắp',
    releaseSnapEvaluation(part, scattered, [0, 0, 0], specs, new Set<string>()).status !== 'snap',
  );
  check('lực hút mạnh dần khi tới gần đích', pullStrengthForDistance(0.2) > pullStrengthForDistance(1.2));
  check('ngoài bán kính hút lực hút = 0', pullStrengthForDistance(PULL_RADIUS + 0.1) === 0);
  check('ngưỡng snap mới 0,9, bán kính hút mới 1,6', SNAP_DISTANCE === 0.9 && PULL_RADIUS === 1.6);

  // Đẩy vào sâu bằng depthOffset −1,2 (wheel xuống / Q / tay đẩy xa).
  const pushed = applyDepthOffset(scattered, forward, -1.2);
  check('đẩy sâu −1,2 đưa linh kiện về đúng độ sâu đích', near(pushed[2], 0, 1e-9));
  check(
    'về đúng độ sâu thì snap được',
    evaluateSnap(part, pushed, [0, 0, 0], specs, assembled).status === 'snap',
  );

  // Đẩy một phần (−0,5): còn lệch 0,7 — trong bán kính hút, hút cả z.
  const partial = applyDepthOffset(scattered, forward, -0.5);
  const magPartial = evaluateMagneticDrag(part, partial, [0, 0, 0], specs, assembled);
  check('lệch sâu 0,7 trong ngưỡng snap mới 0,9: snap thẳng', evaluateSnap(part, partial, [0, 0, 0], specs, assembled).status === 'snap');
  let pos: Vec3 = scattered;
  for (let i = 0; i < 30 && magScattered.pullTarget; i++) {
    const f = pullStrengthForDistance(Math.abs(pos[2]));
    pos = magneticPull(pos, magScattered.pullTarget, f);
  }
  check('magneticPull kéo cả trục z về đích', Math.abs(pos[2]) < 0.01, `z=${pos[2]}`);
  check(
    'sau khi hút về đích thì snap được',
    evaluateSnap(part, pos, [0, 0, 0], specs, assembled).status === 'snap',
  );

  console.log(`ALL PHASE 19 LOGIC TESTS PASSED (${passed} checks)`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
