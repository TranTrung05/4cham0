/**
 * Unit test logic Phase 16 — Gesture Smoothness:
 * 1. One-Euro filter: tay đứng yên (nhiễu ±0,003) thì đầu ra rung ít hơn
 *    EMA 0,72 cũ; bước nhảy lớn thì bám đích nhanh hơn EMA 0,72; hội tụ
 *    về giá trị thật; reset → mẫu đầu đi qua nguyên vẹn; khoảng trống
 *    > 0,5 s → không bị kéo từ vị trí cũ.
 * 2. Hằng số mới: stableFrames mặc định 3 (settings + classifier), ngưỡng
 *    tin cậy giữ 0,60, MediaPipe giữ 0,5/0,5/0,5, dwell giữ 2000 ms —
 *    cổng chống nhận nhầm của owner không đổi.
 * 3. Thoát pinch nhanh hơn: RELEASE sau 4 frame xòe tay (trước 5), sau
 *    6 frame nắm tay (trước 8) — đo bằng tay tổng hợp qua classifier thật.
 * Chạy bằng Node, không cần trình duyệt/camera thật.
 */
declare const process: { exit(code: number): never };
import { DEFAULT_SETTINGS } from '../src/core/settings';
import {
  GestureClassifier,
  DEFAULT_GESTURE_CLASSIFIER_CONFIG,
  MEDIAPIPE_DETECTION_CONFIDENCE,
  MEDIAPIPE_PRESENCE_CONFIDENCE,
  MEDIAPIPE_TRACKING_CONFIDENCE,
  makeSyntheticHand,
  type HandInput,
} from '../src/modules/gestureRecognition';
import {
  OneEuroFilter1D,
  PointerOneEuroFilter,
  ONE_EURO_MIN_CUTOFF_HZ,
  ONE_EURO_BETA,
} from '../src/modules/oneEuro';
import { DWELL_MS } from '../src/modules/gestureDwell';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

const DT = 1 / 60;

/** EMA cố định hệ số cũ 0,72 để so sánh công bằng cùng nhịp 60 fps. */
function emaSeries(xs: number[], s = 0.72): number[] {
  const out: number[] = [];
  let prev: number | null = null;
  for (const x of xs) {
    prev = prev === null ? x : (1 - s) * x + s * prev;
    out.push(prev);
  }
  return out;
}

function stdDev(xs: number[]): number {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
}

function main(): void {
  // ---- 1. One-Euro: đứng yên hết rung ----
  {
    // Nhiễu xác định (không random) quanh 0,5, biên độ ±0,003.
    const xs: number[] = [];
    for (let i = 0; i < 240; i++) {
      xs.push(0.5 + 0.003 * Math.sin(i * 2.7) + 0.0015 * Math.sin(i * 7.3));
    }
    const f = new OneEuroFilter1D();
    const oe = xs.map((x, i) => f.filter(x, i * DT));
    const ema = emaSeries(xs);
    const tail = (arr: number[]) => arr.slice(120);
    check(
      'One-Euro đứng yên: rung đầu ra nhỏ hơn EMA 0,72',
      stdDev(tail(oe)) < stdDev(tail(ema)),
      `oneEuro=${stdDev(tail(oe)).toFixed(5)} ema=${stdDev(tail(ema)).toFixed(5)}`,
    );
    check(
      'One-Euro đứng yên: hội tụ quanh giá trị thật 0,5',
      Math.abs(oe[oe.length - 1] - 0.5) < 0.002,
      `last=${oe[oe.length - 1]}`,
    );
  }

  // ---- 2. One-Euro: bước nhảy bám nhanh hơn EMA ----
  {
    const xs: number[] = [];
    for (let i = 0; i < 30; i++) xs.push(0.3);
    for (let i = 0; i < 90; i++) xs.push(0.7);
    const f = new OneEuroFilter1D();
    const oe = xs.map((x, i) => f.filter(x, i * DT));
    const ema = emaSeries(xs);
    const framesTo = (arr: number[], target: number) =>
      arr.findIndex((v, i) => i >= 30 && v >= target) - 30;
    check(
      'One-Euro bước nhảy: chạm 80% quãng (0,62) nhanh hơn EMA 0,72',
      framesTo(oe, 0.62) >= 0 && framesTo(oe, 0.62) < framesTo(ema, 0.62),
      `oneEuro=${framesTo(oe, 0.62)}f ema=${framesTo(ema, 0.62)}f`,
    );
    check(
      'One-Euro bước nhảy: hội tụ về 0,7 sau 1,5 s',
      Math.abs(oe[oe.length - 1] - 0.7) < 0.005,
      `last=${oe[oe.length - 1]}`,
    );
  }

  // ---- 3. Reset + khoảng trống dài ----
  {
    const f = new OneEuroFilter1D();
    f.filter(0.2, 0);
    f.filter(0.21, DT);
    f.reset();
    check('One-Euro reset: mẫu đầu đi qua nguyên vẹn', f.filter(0.9, 10) === 0.9);
    const g = new OneEuroFilter1D();
    g.filter(0.2, 0);
    check(
      'One-Euro khoảng trống >0,5s: không kéo từ vị trí cũ',
      g.filter(0.85, 2) === 0.85,
    );
    const p = new PointerOneEuroFilter();
    const first = p.filter([0.1, 0.2, 0.3], 0);
    check(
      'PointerOneEuroFilter: mẫu đầu nguyên vẹn cả 3 trục',
      first[0] === 0.1 && first[1] === 0.2 && first[2] === 0.3,
    );
    p.reset();
    const afterReset = p.filter([0.9, 0.8, 0.7], 5);
    check(
      'PointerOneEuroFilter reset: không nhảy điểm từ vị trí cũ',
      afterReset[0] === 0.9 && afterReset[1] === 0.8 && afterReset[2] === 0.7,
    );
  }

  // ---- 4. Hằng số Phase 16 + cổng chống nhận nhầm không đổi ----
  check(
    'stableFrames mặc định 3 (classifier + settings)',
    DEFAULT_GESTURE_CLASSIFIER_CONFIG.stableFrames === 3 &&
      DEFAULT_SETTINGS.gestureStableFrames === 3,
  );
  check(
    'ngưỡng tin cậy giữ 0,60; MediaPipe giữ 0,5/0,5/0,5; dwell giữ 2000ms',
    DEFAULT_GESTURE_CLASSIFIER_CONFIG.confidenceThreshold === 0.6 &&
      MEDIAPIPE_DETECTION_CONFIDENCE === 0.5 &&
      MEDIAPIPE_PRESENCE_CONFIDENCE === 0.5 &&
      MEDIAPIPE_TRACKING_CONFIDENCE === 0.5 &&
      DWELL_MS === 2000,
  );
  check(
    'tham số One-Euro cho tọa độ 0..1 (minCutoff 1,5Hz, beta 4,0)',
    ONE_EURO_MIN_CUTOFF_HZ === 1.5 && ONE_EURO_BETA === 4.0,
  );

  // ---- 5. Thoát pinch: RELEASE sau 4 frame xòe / 6 frame nắm ----
  const hand = (pose: 'PINCH' | 'OPEN_PALM' | 'FIST'): HandInput[] => [
    { landmarks: makeSyntheticHand(0.5, 0.55, pose), handedness: 'right', score: 0.98 },
  ];
  const framesToRelease = (exitPose: 'OPEN_PALM' | 'FIST'): number => {
    const c = new GestureClassifier();
    let t = 0;
    for (let i = 0; i < 8; i++) {
      c.process(hand('PINCH'), 16 / 9, t);
      t += DT;
    }
    for (let i = 1; i <= 12; i++) {
      const r = c.process(hand(exitPose), 16 / 9, t);
      t += DT;
      if (r.events.some((e) => e.action === 'RELEASE')) return i;
    }
    return -1;
  };
  check(
    'thoát pinch sang xòe tay: RELEASE ở frame 4 (trước 5)',
    framesToRelease('OPEN_PALM') === 4,
    `frames=${framesToRelease('OPEN_PALM')}`,
  );
  check(
    'thoát pinch sang nắm tay: RELEASE ở frame 6 (trước 8)',
    framesToRelease('FIST') === 6,
    `frames=${framesToRelease('FIST')}`,
  );

  console.log(`ALL PHASE 16 LOGIC TESTS PASSED (${passed} checks)`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
