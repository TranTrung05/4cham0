/**
 * Unit test logic Phase 22 — ghép cách đọc ngón và nhận chụm của javis vào bộ nhận diện:
 * 1. Đo trên tay giả lập có khớp (nghiêng 0–50°, xa gần, rung): nhận đúng nhiều hơn, nhận nhầm
 *    ít hơn hẳn bộ cũ (bản sao bộ cũ giữ nguyên trong file này để so).
 * 2. Ngón duỗi chĩa về camera vẫn là duỗi; ngón gập móc câu không bị tính là duỗi.
 * 3. Chụm đo trên mặt ảnh: trục sâu z rung không làm chụm nhấp nháy.
 * 4. Nắm tay (ngón cái đè lên ngón trỏ) không bị nhận thành chụm.
 * 5. Demo chính dùng bộ phân loại TS đã cải tiến (Rust WASM biên dịch sẵn không sửa được).
 */
declare const process: { exit(code: number): never };
import {
  classifyHandPose,
  fingerStraightness,
  GestureClassifier,
  makeSyntheticHand,
  USE_RUST_WASM_CLASSIFIER,
  type HandLandmark,
} from '../src/modules/gestureRecognition';
import { DEFAULT_SIM, jointedHand, makeRng, SIM_POSES, simulateHand, type SimPose } from './handPoseSim';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}${detail ? ` (${detail})` : ''}`);
}

const c01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Bộ cũ (trước Phase 22), chép nguyên để so trên cùng bộ tư thế. */
function legacyClassify(lm: readonly HandLandmark[], aspect: number): { label: string; conf: number } {
  const p = lm.map((q) => [q.x * aspect, q.y, q.z * aspect]);
  const d = (a: number, b: number): number => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]);
  const handSize = Math.max((d(0, 5) + d(0, 9) + d(0, 13)) / 3, 1e-6);
  const mcps = [5, 9, 13, 17];
  const ext = [8, 12, 16, 20].map((t, i) => c01((d(t, 0) / Math.max(d(mcps[i], 0), 1e-6) - 1.25) / 0.45));
  const thumbExt = c01((d(4, 0) / Math.max(d(2, 0), 1e-6) - 1.25) / 0.45);
  const pinchRatio = d(4, 8) / handSize;
  const center = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + p[i][0] / 5, a[1] + p[i][1] / 5, a[2] + p[i][2] / 5], [0, 0, 0]);
  const mid = [(p[4][0] + p[8][0]) / 2, (p[4][1] + p[8][1]) / 2, (p[4][2] + p[8][2]) / 2];
  const reach = Math.hypot(mid[0] - center[0], mid[1] - center[1], mid[2] - center[2]) / handSize;
  const shape = 0.5 * c01((d(8, 5) / handSize - 0.45) / 0.22) + 0.5 * c01((reach - 0.68) / 0.18);
  const up = ext.map((e) => e > 0.5);
  const margin = (w: boolean[]): number => Math.min(...ext.map((e, i) => (w[i] ? e : 1 - e)));
  if (pinchRatio < 0.36 && shape >= 0.5) return { label: 'PINCH', conf: Math.min(1, 0.65 + 0.2 * c01(1 - pinchRatio / 0.36) + 0.15 * shape) };
  if (up.every(Boolean)) return { label: 'OPEN_PALM', conf: margin([true, true, true, true]) };
  if (up.every((u) => !u)) return { label: 'FIST', conf: margin([false, false, false, false]) };
  if (up[0] && !up[1] && !up[2] && !up[3]) return { label: 'POINTING', conf: margin([true, false, false, false]) };
  if (up[0] && up[1] && !up[2] && !up[3]) return { label: 'TWO_FINGERS', conf: margin([true, true, false, false]) };
  if (thumbExt > 0.5 && !up[0] && !up[1] && !up[2] && up[3]) return { label: 'SHAKA', conf: Math.min(margin([false, false, false, true]), thumbExt) };
  return { label: 'UNKNOWN', conf: 0 };
}

interface Score { ok: number; wrong: number; total: number; perPose: Record<string, { ok: number; wrong: number }>; fistAsPinch: number }

function measure(classify: (lm: readonly HandLandmark[], aspect: number) => { label: string; conf: number }): Score {
  const aspect = 16 / 9;
  const N = 600;
  const s: Score = { ok: 0, wrong: 0, total: 0, perPose: {}, fistAsPinch: 0 };
  for (const tilt of [0, 25, 50]) {
    const rng = makeRng(2026 + tilt);
    for (const pose of SIM_POSES) {
      const row = (s.perPose[pose] ??= { ok: 0, wrong: 0 });
      for (let i = 0; i < N; i++) {
        const r = classify(simulateHand(pose, rng, aspect, { ...DEFAULT_SIM, tilt }), aspect);
        const label = r.conf < 0.6 ? 'UNKNOWN' : r.label;
        s.total++;
        if (label === pose) { s.ok++; row.ok++; }
        else if (label !== 'UNKNOWN') { s.wrong++; row.wrong++; if (pose === 'FIST' && label === 'PINCH') s.fistAsPinch++; }
      }
    }
  }
  return s;
}

function testAccuracy(): void {
  const before = measure(legacyClassify);
  const after = measure((lm, aspect) => classifyHandPose(lm, aspect, false));
  const pct = (n: number, d: number): string => `${((100 * n) / d).toFixed(1)}%`;
  for (const pose of SIM_POSES) {
    const b = before.perPose[pose];
    const a = after.perPose[pose];
    console.log(`  ${pose.padEnd(12)} đúng ${pct(b.ok, 1800)} → ${pct(a.ok, 1800)}   nhầm ${pct(b.wrong, 1800)} → ${pct(a.wrong, 1800)}`);
  }
  check('tay giả lập: nhận đúng nhiều hơn bộ cũ ≥ 2 điểm %', after.ok - before.ok >= 0.02 * after.total, `${pct(before.ok, before.total)} → ${pct(after.ok, after.total)}`);
  check('tay giả lập: nhận nhầm còn dưới một nửa bộ cũ', after.wrong * 2 < before.wrong, `${pct(before.wrong, before.total)} → ${pct(after.wrong, after.total)}`);
  check('tay giả lập: nắm tay không còn bị nhận thành chụm', after.fistAsPinch === 0 && before.fistAsPinch > 0, `${before.fistAsPinch} → ${after.fistAsPinch}`);
  const notWorse = (pose: SimPose): boolean => after.perPose[pose].ok >= before.perPose[pose].ok - 0.01 * 1800;
  check('không cử chỉ nào nhận đúng ít hơn trước', SIM_POSES.every(notWorse), SIM_POSES.filter((p) => !notWorse(p)).join(','));
}

function testFingers(): void {
  const aspect = 640 / 480;
  const pts = (lm: HandLandmark[]): Array<[number, number, number]> => lm.map((q) => [q.x * aspect, q.y, q.z * aspect]);
  const open: [number, number, number] = [5, 5, 3];
  const fold: [number, number, number] = [80, 100, 50];
  check('ngón duỗi thẳng → duỗi', fingerStraightness(pts(jointedHand([open, fold, fold, fold])), 5, 8) > 0.9);
  check('ngón gập hẳn → không duỗi', fingerStraightness(pts(jointedHand([fold, fold, fold, fold])), 5, 8) < 0.5);
  // Nhìn nghiêng (cạnh bàn tay hướng camera): đầu ngón vẫn xa cổ tay hơn khớp giữa, chỉ có
  // điều kiện "đốt ngón thẳng hàng" của javis nhận ra ngón đang gập.
  const sideView = (lm: HandLandmark[]): HandLandmark[] => lm.map((q) => ({ x: lm[0].x - (q.z - lm[0].z), y: q.y, z: q.x - lm[0].x }));
  check('nhìn nghiêng, ngón gập 80° ở khớp giữa → không duỗi', fingerStraightness(pts(sideView(jointedHand([[0, 80, 10], fold, fold, fold]))), 5, 8) < 0.5);
  check('nhìn nghiêng, ngón duỗi → vẫn duỗi', fingerStraightness(pts(sideView(jointedHand([open, fold, fold, fold]))), 5, 8) > 0.9);
  check('ngón móc câu (gốc thẳng, đầu gập) → không duỗi', fingerStraightness(pts(jointedHand([[10, 100, 70], fold, fold, fold])), 5, 8) < 0.5);
  // Bàn tay chĩa về camera: ngón trông ngắn lại trên ảnh. Bộ cũ hay báo "không rõ".
  const toCamera = jointedHand([open, fold, fold, fold]).map((q, i, all) => {
    const w = all[0];
    return { x: q.x, y: w.y + (q.y - w.y) * 0.45, z: q.z };
  });
  const r = classifyHandPose(toCamera, aspect, false);
  check('ngón trỏ chĩa về phía camera vẫn nhận là trỏ', r.label === 'POINTING' && r.conf >= 0.6, JSON.stringify(r));
}

function testPinch(): void {
  const aspect = 640 / 480;
  const rng = makeRng(5);
  const c = new GestureClassifier();
  let pinchFrames = 0;
  for (let i = 0; i < 60; i++) {
    const lm = makeSyntheticHand(0.5, 0.56, 'PINCH').map((q) => ({ ...q, z: q.z + (rng() - 0.5) * 0.12 }));
    const r = c.process([{ landmarks: lm, handedness: 'right', score: 0.98 }], aspect, i / 30);
    if (i >= 5 && r.gesture === 'pinch') pinchFrames++;
  }
  check('chụm giữ nguyên khi trục sâu z rung mạnh', pinchFrames === 55, `${pinchFrames}/55 frame`);

  // Nắm tay, ngón cái đè lên đốt ngón trỏ: hai đầu ngón sát nhau nhưng không phải chụm.
  const fold: [number, number, number] = [80, 100, 50];
  const fist = jointedHand([fold, fold, fold, fold]);
  fist[4] = { ...fist[8], x: fist[8].x + 0.005 };
  check('nắm tay ngón cái đè ngón trỏ → nắm tay, không phải chụm', classifyHandPose(fist, aspect, false).label === 'FIST');
  check('đang chụm thì gập ngón lại vẫn giữ chụm (không tự thả linh kiện)', classifyHandPose(makeSyntheticHand(0.5, 0.56, 'PINCH'), aspect, true).label === 'PINCH');
}

try {
  testAccuracy();
  testFingers();
  testPinch();
  check('demo chính dùng bộ phân loại TS đã cải tiến', (USE_RUST_WASM_CLASSIFIER as boolean) === false);
  console.log(`ALL PHASE 22 LOGIC TESTS PASSED (${passed} checks)`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
