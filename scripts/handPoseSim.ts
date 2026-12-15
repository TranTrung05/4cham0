/**
 * Tay giả lập có khớp: dựng 21 điểm khớp từ góc gập từng đốt ngón, rồi nghiêng/xoay bàn tay,
 * đổi khoảng cách tới camera và thêm rung như MediaPipe (trục sâu z rung mạnh hơn x/y).
 * Dùng để so độ chính xác các cách nhận cử chỉ trên cùng một bộ tư thế. Logic thuần, có seed.
 */
import type { HandLandmark } from '../src/modules/gestureRecognition';

export type SimPose = 'OPEN_PALM' | 'FIST' | 'POINTING' | 'TWO_FINGERS' | 'SHAKA' | 'PINCH';
export const SIM_POSES: SimPose[] = ['OPEN_PALM', 'FIST', 'POINTING', 'TWO_FINGERS', 'SHAKA', 'PINCH'];

type V3 = [number, number, number];

export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const deg = Math.PI / 180;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a: V3): V3 => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));

/** Gốc khớp MCP, độ lệch xòe (độ) và độ dài 3 đốt — đơn vị: cổ tay → MCP ngón giữa = 1. */
const FINGERS: Array<{ mcp: V3; splay: number; len: [number, number, number] }> = [
  { mcp: [-0.32, 0.95, 0], splay: -8, len: [0.45, 0.27, 0.2] },
  { mcp: [0, 1, 0], splay: 0, len: [0.5, 0.31, 0.22] },
  { mcp: [0.27, 0.93, 0], splay: 7, len: [0.46, 0.29, 0.21] },
  { mcp: [0.5, 0.8, 0], splay: 15, len: [0.36, 0.22, 0.19] },
];

/** Ngón: mỗi khớp gập thêm về phía lòng bàn tay (+z, lòng tay quay về camera). */
function finger(i: number, flex: [number, number, number]): V3[] {
  const f = FINGERS[i];
  const pts: V3[] = [f.mcp];
  let bend = 0;
  let p = f.mcp;
  const sp = f.splay * deg;
  for (let j = 0; j < 3; j++) {
    bend += flex[j] * deg;
    const dir: V3 = [Math.sin(sp) * Math.cos(bend), Math.cos(sp) * Math.cos(bend), Math.sin(bend)];
    p = add(p, scale(dir, f.len[j]));
    pts.push(p);
  }
  return pts;
}

function thumb(tip: V3, bulge: V3): V3[] {
  const cmc: V3 = [-0.22, 0.22, 0.04];
  const along = (t: number): V3 => add(add(scale(cmc, 1 - t), scale(tip, t)), scale(bulge, Math.sin(Math.PI * t)));
  return [cmc, along(0.42), along(0.72), tip];
}

const rand = (rng: () => number, lo: number, hi: number): number => lo + (hi - lo) * rng();
const gauss = (rng: () => number): number => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export interface SimOptions {
  /** Rung x/y theo cỡ bàn tay; z rung gấp 3. */
  noise: [number, number];
  /** Nghiêng/xoay tối đa (độ) quanh trục ngang và trục dọc. */
  tilt: number;
  /** Cỡ bàn tay trên ảnh (cổ tay → MCP giữa, phần chiều cao khung). */
  size: [number, number];
}

export const DEFAULT_SIM: SimOptions = { noise: [0.02, 0.06], tilt: 50, size: [0.07, 0.2] };

export function simulateHand(pose: SimPose, rng: () => number, aspect: number, opt: SimOptions = DEFAULT_SIM): HandLandmark[] {
  const open = (): [number, number, number] => [rand(rng, -5, 22), rand(rng, 0, 25), rand(rng, 0, 18)];
  const folded = (): [number, number, number] => [rand(rng, 55, 95), rand(rng, 80, 110), rand(rng, 30, 70)];
  const ext: boolean[] =
    pose === 'OPEN_PALM' ? [true, true, true, true]
    : pose === 'POINTING' ? [true, false, false, false]
    : pose === 'TWO_FINGERS' ? [true, true, false, false]
    : pose === 'SHAKA' ? [false, false, false, true]
    : pose === 'PINCH' ? [false, rng() < 0.7, rng() < 0.7, rng() < 0.7]
    : [false, false, false, false];
  const fingers = ext.map((e, i) => {
    if (pose === 'PINCH' && i === 0) return finger(0, [rand(rng, 25, 45), rand(rng, 30, 55), rand(rng, 10, 30)]);
    return finger(i, e ? open() : folded());
  });
  let th: V3[];
  if (pose === 'PINCH') {
    const t = fingers[0][3];
    th = thumb(add(t, [rand(rng, -0.06, 0.06), rand(rng, -0.08, 0.02), rand(rng, -0.04, 0.04)]), [-0.18, 0, 0.12]);
  } else if (pose === 'OPEN_PALM' || pose === 'SHAKA') {
    th = thumb([rand(rng, -1.0, -0.8), rand(rng, 0.45, 0.75), rand(rng, 0.0, 0.15)], [-0.08, 0.05, 0.02]);
  } else {
    // Ngón cái gập vắt ngang trước các ngón.
    th = thumb([rand(rng, -0.05, 0.15), rand(rng, 0.55, 0.75), rand(rng, 0.35, 0.5)], [-0.15, 0.05, 0.15]);
  }
  const local: V3[] = [[0, 0, 0], ...th];
  for (const f of fingers) local.push(...f);

  const roll = rand(rng, -30, 30) * deg;
  const pitch = rand(rng, -opt.tilt, opt.tilt) * deg;
  const yaw = rand(rng, -opt.tilt, opt.tilt) * deg;
  const rot = (p: V3): V3 => {
    let [x, y, z] = p;
    [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
    [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
    [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
    return [x, y, z];
  };
  const s = rand(rng, opt.size[0], opt.size[1]);
  const sigma = rand(rng, opt.noise[0], opt.noise[1]);
  const cx = rand(rng, 0.35, 0.65);
  const cy = rand(rng, 0.55, 0.7);
  return local.map((p) => {
    const [x, y, z] = rot(p);
    return {
      x: cx + (s * (x + sigma * gauss(rng))) / aspect,
      y: cy - s * (y + sigma * gauss(rng)),
      // MediaPipe: z âm là gần camera hơn, cùng thang với x.
      z: (-s * (z + 3 * sigma * gauss(rng))) / aspect,
    };
  });
}

/**
 * Bàn tay thẳng trước camera, không rung, với góc gập (độ) MCP/PIP/DIP cho từng ngón trỏ → út.
 * Ngón cái vắt trước lòng bàn tay. Dùng cho test cần một tư thế cụ thể, không ngẫu nhiên.
 */
export function jointedHand(
  flex: Array<[number, number, number]>,
  cx = 0.5,
  cy = 0.62,
  size = 0.14,
  aspect = 4 / 3,
): HandLandmark[] {
  const local: V3[] = [[0, 0, 0], ...thumb([0.05, 0.65, 0.42], [-0.15, 0.05, 0.15])];
  flex.forEach((f, i) => local.push(...finger(i, f)));
  return local.map(([x, y, z]) => ({ x: cx + (size * x) / aspect, y: cy - size * y, z: (-size * z) / aspect }));
}
