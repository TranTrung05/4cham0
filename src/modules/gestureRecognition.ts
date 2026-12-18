/**
 * Gesture Recognition (module 12/18) — ENGINE THẬT, Phase 5 (Gesture Control).
 *
 * MediaPipe Hands chạy 100% local, không gửi video/frame đi đâu:
 * - HandLandmarker nạp lười (lazy) từ bundle vendor `public/vendor/mediapipe/vision_bundle.mjs`
 *   (COPY từ kineverse-ai/web, không CDN) + wasm `public/vendor/mediapipe/wasm/` +
 *   model `public/vendor/mediapipe/hand_landmarker.task` (7.819.105 B).
 * - Kiểu TypeScript lấy từ package `@mediapipe/tasks-vision` (chỉ type/binding —
 *   runtime dùng bundle vendor, không dùng bundle của npm).
 * - Bộ phân loại cử chỉ: bản port TypeScript 1:1 của `JsFallbackPipeline` trong
 *   kineverse-ai/web/js/gesture-core.js (bản dự phòng JS của Rust WASM — cùng ngưỡng,
 *   cùng công thức, cùng độ trễ ổn định), mở rộng thêm 2 tay (zoom) + xoay cổ tay
 *   qua `TwoHandWristTracker` + cử chỉ Shaka (Phase 11: cái + út duỗi, 3 ngón giữa
 *   gập — dùng thêm đặc trưng độ duỗi ngón cái). Khi nạp được Rust WASM
 *   `public/vendor/kineverse-core/kineverse_core.js` (COPY từ kineverse-ai/web/pkg)
 *   thì WASM thay cho bộ phân loại TS ở bước phân loại 1 tay (cùng hợp đồng JSON);
 *   nạp lỗi → dùng TS, không crash. WASM không biết Shaka nên engine hỏi thêm bộ
 *   phân loại TS khi WASM trả UNKNOWN và chỉ nhận đúng Shaka. Backend đang chạy
 *   hiển thị rõ trong panel.
 * - Phase 22: ghép cách đọc ngón và nhận chụm của javis vào bộ phân loại TS (ngón duỗi theo
 *   độ thẳng đốt ngón trên mặt ảnh, chụm đo 2D, nắm tay không thành chụm). WASM biên dịch sẵn
 *   không thêm được nên tạm tắt (`USE_RUST_WASM_CLASSIFIER`), demo chính chạy bộ TS.
 * - Nạp model lười: chỉ khi người dùng bật cử chỉ (Bật camera / Tay giả lập).
 *   Camera tắt được bất cứ lúc nào; tay rời khung hình → dừng lệnh ngay.
 * - Chế độ tay giả lập (demo): tay tổng hợp theo chu kỳ 11 s (port `makeSyntheticHand`
 *   từ kineverse-ai/web/js/camera-hand.js), chạy qua đúng pipeline phân loại +
 *   ánh xạ hành động thật — dùng để kiểm chứng khi không có webcam; ghi rõ là demo.
 */
import type {
  FilesetResolver,
  HandLandmarker,
  HandLandmarkerResult,
} from '@mediapipe/tasks-vision';
import { classifyHandSignal, HAND_SIGNAL_NONE, type HandSignal } from './handSignal';
import { PointerOneEuroFilter } from './oneEuro';

/** Một điểm khớp tay, tọa độ chuẩn hóa 0..1 trên khung hình camera (đã lật gương). */
export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HandInput {
  /** Đủ 21 điểm khớp MediaPipe (thiếu → coi như không có tay). */
  landmarks: readonly HandLandmark[];
  handedness: 'left' | 'right';
  /** Điểm tin cậy hiện diện tay của MediaPipe (0..1). */
  score: number;
}

export type GestureName =
  | 'open-palm'
  | 'point'
  | 'pinch'
  | 'fist'
  | 'two-fingers'
  | 'shaka'
  | 'cupped'
  | 'none';

/** Nhãn nội bộ của bộ phân loại (khớp tên trong gesture-core.js gốc). */
export type InternalLabel =
  | 'OPEN_PALM'
  | 'PINCH'
  | 'FIST'
  | 'POINTING'
  | 'TWO_FINGERS'
  | 'SHAKA'
  | 'CUPPED'
  | 'UNKNOWN'
  | 'NO_HAND';

export type GestureAction =
  | 'ACTIVATE'
  | 'GRAB'
  | 'RELEASE'
  | 'SELECT'
  | 'SWITCH_MODE'
  | 'HOLD'
  | 'MOVE'
  | 'TWO_HANDS'
  | 'WRIST_ROTATE'
  | 'REASSEMBLE';

export interface GestureActionEvent {
  action: GestureAction;
  /** Tên cử chỉ gây ra sự kiện (vd: 'PINCH', 'PINCH_DRAG', 'TRACKING_LOST', 'TWO_HANDS'). */
  gesture: string;
  confidence: number;
  hand: 'left' | 'right' | 'both';
  /** Vị trí gây ra sự kiện, tọa độ chuẩn hóa 0..1 trên khung hình camera. */
  position?: { x: number; y: number; z: number };
  /** MOVE (kéo bằng pinch): độ dịch chuyển tính bằng pixel trên khung 640×480 (như gốc). */
  dx?: number;
  dy?: number;
  /** TWO_HANDS: tỉ lệ khoảng cách 2 tay mới / cũ (>1: mở rộng, <1: thu hẹp). */
  ratio?: number;
  /** WRIST_ROTATE: độ xoay cổ tay (radian, >0: xoay cùng chiều kim đồng hồ trên hình). */
  angleDelta?: number;
}

export interface GestureFrameResult {
  /** Cử chỉ ổn định hiện tại ('none' = chưa chắc chắn / không có tay). */
  gesture: GestureName;
  /** Nhãn thô của frame này (trước khi chốt ổn định). */
  raw: string;
  confidence: number;
  state: 'NO_HAND' | 'IDLE' | 'ACTIVE' | 'GRABBING';
  /** Vị trí con trỏ tay đã làm mượt (chuẩn hóa 0..1), null khi không có tay. */
  pointer: [number, number, number] | null;
  /**
   * Tâm bàn tay chính (0..1, đã lọc nhẹ) — dùng để xoay theo hướng tay đi. Đầu ngón trỏ
   * không dùng được: nghiêng cổ tay là nó chạy xa dù bàn tay đứng yên. Engine điền.
   */
  palm?: [number, number] | null;
  /** Phase 15 — tín hiệu tay trực tiếp của frame này (engine điền trong processHands/handLost; classifier thuần không biết điểm MediaPipe thô). */
  signal?: HandSignal;
  handCount: number;
  events: GestureActionEvent[];
}

/**
 * Phase 15 — ngưỡng MediaPipe (HandLandmarker) sau khi cân bằng lại.
 * Phase 14 tăng detection/presence 0,5 → 0,7 và tracking 0,5 → 0,6 để bớt
 * nhận nhầm, nhưng tay thật trước camera trong ánh sáng phòng bình thường
 * thường chỉ đạt ~0,5–0,7 nên 0,7 "đói" detection: tay không qua nổi cửa
 * phát hiện thì classifier/dwell không bao giờ thấy tay. Quay về đúng mặc
 * định của MediaPipe (0,5/0,5/0,5): detection hào phóng, chống nhận nhầm
 * dồn về vùng dwell 2 giây (đã chứng minh ở Phase 14).
 * Delegate: GPU trước (WebGL — chung GPU với Three.js; vòng detect đã
 * thắt 16 ms/frame nên không tranh GPU quá mức), lỗi thì fallback CPU (đã có sẵn
 * trong initInner). HandLandmarker (.task) KHÔNG có tùy chọn model
 * complexity như giải pháp Hands cũ — model trong bundle là cố định.
 * numHands giữ 2 (không phải 1): cử chỉ zoom 2 tay + xoay cổ tay cần tay
 * thứ hai; khi chỉ có 1 tay thì chi phí y như numHands=1 (model landmark
 * chỉ chạy cho mỗi tay phát hiện được). Tay thứ hai KHÔNG cướp tay chính:
 * selectUsableHands(..., preferHandedness) giữ tay chính ổn định theo
 * handedness của frame trước.
 */
export const MEDIAPIPE_DETECTION_CONFIDENCE = 0.5;
export const MEDIAPIPE_PRESENCE_CONFIDENCE = 0.5;
export const MEDIAPIPE_TRACKING_CONFIDENCE = 0.5;
export const MEDIAPIPE_NUM_HANDS = 2;

export interface GestureClassifierConfig {
  /** Ngưỡng tin cậy tối thiểu để chốt một cử chỉ (mặc định 0,60 — Phase 15 hạ từ 0,65: 0,65 chặn cả cử chỉ thật khi tay hơi mờ; chống nhận nhầm dồn về vùng dwell 2 giây, không dồn về ngưỡng. Tay nửa mở nửa nắm vẫn bị chặn vì classifier trả UNKNOWN, conf 0.) */
  confidenceThreshold: number;
  /** Số frame liên tiếp cùng nhãn mới chốt đổi cử chỉ (mặc định 3 — Phase 16 hạ từ 4 vì detect tăng ~30→~60 fps: 3 frame ở 60 fps ≈ 50 ms, nhanh hơn 4 frame ở 30 fps ≈ 133 ms mà vẫn đủ chống nhấp nháy; chống nhận nhầm chính vẫn là dwell 2 giây + ngưỡng tin cậy 0,6). */
  stableFrames: number;
  /** Trọng số của vị trí cũ khi làm mượt con trỏ 0..0,9 (mặc định 0,72 — như gốc). */
  smoothing: number;
}

export const DEFAULT_GESTURE_CLASSIFIER_CONFIG: GestureClassifierConfig = {
  confidenceThreshold: 0.6,
  stableFrames: 3,
  smoothing: 0.72,
};

/** 21 đoạn nối khung xương bàn tay (MediaPipe Hands), dùng để vẽ lên preview. */
export const HAND_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const STATIC_TO_ACTION: Partial<Record<InternalLabel, GestureAction>> = {
  OPEN_PALM: 'ACTIVATE',
  PINCH: 'GRAB',
  // Gốc: FIST → CANCEL (hủy kích hoạt). Master prompt §23: nắm tay = giữ/kéo vật
  // đang chọn — Phase 5 ánh xạ FIST → HOLD, không hủy chế độ điều khiển.
  FIST: 'HOLD',
  POINTING: 'SELECT',
  TWO_FINGERS: 'SWITCH_MODE',
  // Phase 11 — Shaka: lắp ráp lại toàn bộ (chỉ có tác dụng khi đang tách lớp).
  SHAKA: 'REASSEMBLE',
};

export function toGestureName(label: string): GestureName {
  switch (label) {
    case 'OPEN_PALM':
      return 'open-palm';
    case 'POINTING':
      return 'point';
    case 'PINCH':
      return 'pinch';
    case 'FIST':
      return 'fist';
    case 'TWO_FINGERS':
      return 'two-fingers';
    case 'SHAKA':
      return 'shaka';
    case 'CUPPED':
      return 'cupped';
    default:
      return 'none';
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

// ---------- Phase 14 — chọn tay chắc chắn nhất, bỏ tay ngoài khung ----------

/** Tỉ lệ điểm khớp nằm trong khung hình (0..1). */
export function handInFrameRatio(hand: HandInput): number {
  if (hand.landmarks.length === 0) return 0;
  let inside = 0;
  for (const lm of hand.landmarks) {
    if (lm.x >= 0 && lm.x <= 1 && lm.y >= 0 && lm.y <= 1) inside++;
  }
  return inside / hand.landmarks.length;
}

/** Tay chỉ tính khi ≥ 70% điểm khớp còn trong khung hình (tay lướt mép khung hay nhận nhầm mép ảnh thì bỏ). */
export const MIN_HAND_IN_FRAME_RATIO = 0.7;

/** Độ lớn bàn tay: khoảng cách trung bình từ cổ tay tới các khớp MCP (tay gần camera hơn thì lớn hơn). */
export function handSpread(hand: HandInput): number {
  const wrist = hand.landmarks[0];
  if (!wrist) return 0;
  let sum = 0;
  let n = 0;
  for (const idx of [5, 9, 13, 17]) {
    const lm = hand.landmarks[idx];
    if (!lm) continue;
    sum += Math.hypot(lm.x - wrist.x, lm.y - wrist.y);
    n++;
  }
  return n === 0 ? 0 : sum / n;
}

/**
 * Tay dùng được cho cử chỉ 1 tay: bỏ tay thiếu điểm / chủ yếu ngoài khung,
 * rồi xếp theo điểm tin cậy (cao trước) — tay lớn hơn thắng khi hòa điểm
 * (tay gần camera hơn là tay người dùng đang điều khiển).
 */
export function selectUsableHands(
  hands: readonly HandInput[],
  preferHandedness: 'left' | 'right' | null = null,
  minInFrameRatio: number = MIN_HAND_IN_FRAME_RATIO,
): HandInput[] {
  return hands
    .filter((h) => h.landmarks.length >= 21 && handInFrameRatio(h) >= minInFrameRatio)
    .sort((a, b) => {
      // Phase 15 — tay chính dính (sticky primary): tay đã là tay chính ở
      // frame trước (theo handedness) luôn đứng trước, dù tay kia điểm cao
      // hơn — tay thứ hai không cướp tay chính giữa chừng (vd: đang kéo
      // pinch). Không prefer thì xếp theo điểm như cũ.
      if (preferHandedness !== null) {
        const ap = a.handedness === preferHandedness ? 0 : 1;
        const bp = b.handedness === preferHandedness ? 0 : 1;
        if (ap !== bp) return ap - bp;
      }
      return b.score - a.score || handSpread(b) - handSpread(a);
    });
}

/**
 * Tay tổng hợp cho chế độ demo (port `makeSyntheticHand` từ
 * kineverse-ai/web/js/camera-hand.js — giữ nguyên tọa độ). Dùng cho demo khi
 * không có webcam và cho unit test (không cần camera thật).
 */
export function makeSyntheticHand(
  cx: number,
  cy: number,
  pose: 'OPEN_PALM' | 'POINTING' | 'PINCH' | 'TWO_FINGERS' | 'FIST' | 'SHAKA',
): HandLandmark[] {
  const lm: HandLandmark[] = Array.from({ length: 21 }, () => ({ x: cx, y: cy, z: 0 }));
  lm[0] = { x: cx, y: cy + 0.22, z: 0 };
  lm[5] = { x: cx - 0.08, y: cy - 0.04, z: 0 };
  lm[9] = { x: cx, y: cy - 0.06, z: 0 };
  lm[13] = { x: cx + 0.07, y: cy - 0.03, z: 0 };
  lm[17] = { x: cx + 0.13, y: cy + 0.02, z: 0 };

  const ext: [number, number, number, number] =
    pose === 'OPEN_PALM'
      ? [1, 1, 1, 1]
      : pose === 'POINTING'
        ? [1, 0, 0, 0]
        : pose === 'TWO_FINGERS'
          ? [1, 1, 0, 0]
          : pose === 'FIST'
            ? [0, 0, 0, 0]
            : pose === 'SHAKA'
              ? [0, 0, 0, 1] // Shaka: chỉ ngón út duỗi, 3 ngón kia gập.
              : [0.6, 1, 1, 1]; // PINCH

  const tips = [8, 12, 16, 20];
  const mcps = [5, 9, 13, 17];
  tips.forEach((tip, idx) => {
    const mx = lm[mcps[idx]].x;
    const my = lm[mcps[idx]].y;
    const len = ext[idx] ? 0.24 : 0.03;
    lm[tip] = { x: mx, y: my - len, z: 0 };
    lm[tip - 1] = { x: mx, y: my - len * 0.65, z: 0 };
    lm[tip - 2] = { x: mx, y: my - len * 0.35, z: 0 };
  });

  if (pose === 'PINCH') {
    // Chụm cái–trỏ: hai đầu ngón chạm nhau VÀ vươn xa khỏi lòng bàn tay —
    // bộ phân loại yêu cầu "hình dạng" shape ≥ 0,5 (ngón trỏ duỗi + điểm chụm
    // xa tâm tay). Bản gốc đặt điểm chụm ở cy-0,18 (shape ≈ 0,47, không qua
    // cửa) nên Phase 5 dời lên cy-0,21/cy-0,205 (shape ≈ 0,92).
    lm[4] = { x: cx - 0.04, y: cy - 0.21, z: 0 };
    lm[8] = { x: cx - 0.035, y: cy - 0.205, z: 0 };
  } else if (pose === 'FIST') {
    lm[4] = { x: cx - 0.03, y: cy - 0.03, z: 0 };
  } else if (pose === 'SHAKA') {
    // Shaka: ngón cái duỗi hẳn sang bên (xa lòng bàn tay) để bộ phân loại
    // đo được thumbExt cao (~0,87), phân biệt với nắm tay (~0) và bàn tay mở (~0,19).
    lm[4] = { x: cx - 0.26, y: cy - 0.03, z: 0 };
  } else {
    lm[4] = { x: cx - 0.17, y: cy - 0.02, z: 0 };
  }
  return lm;
}

/**
 * Độ duỗi một ngón theo cách của javis (0..1, trên 0,5 là duỗi), đo trên mặt ảnh: đầu ngón
 * phải xa cổ tay hơn khớp giữa (PIP) và khớp cuối (DIP), và đốt ngón phải gần thẳng hàng.
 * `p` là 21 điểm đã nhân tỉ lệ khung hình; `mcp`/`tip` là chỉ số khớp gốc/đầu ngón.
 */
export function fingerStraightness(p: ReadonlyArray<readonly [number, number, number]>, mcp: number, tip: number): number {
  const pip = mcp + 1;
  const dip = mcp + 2;
  const flat = (a: number, b: number): number => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
  const beyondPip = flat(tip, 0) / Math.max(flat(pip, 0), 1e-6);
  const beyondDip = flat(tip, 0) / Math.max(flat(dip, 0), 1e-6);
  const ax = p[pip][0] - p[mcp][0];
  const ay = p[pip][1] - p[mcp][1];
  const bx = p[tip][0] - p[pip][0];
  const by = p[tip][1] - p[pip][1];
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  const aligned = la < 1e-6 || lb < 1e-6 ? 0 : (ax * bx + ay * by) / (la * lb);
  // Ngưỡng của javis: xa hơn PIP 8%, không ngắn hơn DIP 4%, cosin góc gập > 0,32.
  return Math.min(
    clamp01((beyondPip - 1.0) / 0.16),
    clamp01((beyondDip - 0.92) / 0.08),
    clamp01((aligned + 0.08) / 0.8),
  );
}

/**
 * Phase 24 — ngưỡng tách tay khum khỏi tay mở (độ, xem `palmBend`). Đo trên ảnh tay thật:
 * tay mở thả lỏng gập tới 28°, tay khum rõ từ 36° trở lên.
 */
export const CUPPED_BEND_DEG = 35;
/** Đang mở thì phải khum thêm chừng này mới đổi, để không nhấp nháy khi đang xoay mô hình. */
export const CUPPED_HYSTERESIS_DEG = 10;

/**
 * Độ gập chung của bốn ngón (độ): góc giữa hướng đốt gốc (MCP→PIP) và hướng phần còn lại
 * (PIP→đầu ngón). Cộng vectơ của cả bốn ngón rồi mới đo góc, nên rung của từng khớp tự triệt
 * bớt. `dims` = 2 đo trên mặt ảnh, 3 tính cả trục sâu.
 */
export function palmBend(p: ReadonlyArray<readonly [number, number, number]>, dims: 2 | 3): number {
  let dot = 0;
  let baseSq = 0;
  let restSq = 0;
  for (let k = 0; k < dims; k++) {
    let base = 0;
    let rest = 0;
    for (const mcp of [5, 9, 13, 17]) {
      base += p[mcp + 1][k] - p[mcp][k];
      rest += p[mcp + 3][k] - p[mcp + 1][k];
    }
    dot += base * rest;
    baseSq += base * base;
    restSq += rest * rest;
  }
  const len = Math.sqrt(baseSq * restSq);
  return len < 1e-9 ? 0 : (Math.acos(Math.max(-1, Math.min(1, dot / len))) * 180) / Math.PI;
}

/** Nhãn cử chỉ tĩnh của một tay trong một frame (chưa qua chốt ổn định). Logic thuần. */
export function classifyHandPose(
  landmarks: readonly HandLandmark[],
  aspect: number,
  holdingPinch: boolean,
  holdingOpen = false,
): { label: InternalLabel; conf: number } {
  // p: tọa độ đã hiệu chỉnh tỉ lệ khung hình (x, z nhân aspect) — chỉ dùng cho
  // tính đặc trưng; con trỏ trả về vẫn dùng tọa độ thô 0..1.
  const p: Array<[number, number, number]> = [];
  for (let i = 0; i < 21; i++) {
    p.push([landmarks[i].x * aspect, landmarks[i].y, landmarks[i].z * aspect]);
  }
  const dist = (a: number, b: number): number =>
    Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]);
  const handSize = Math.max((dist(0, 5) + dist(0, 9) + dist(0, 13)) / 3, 1e-6);

  const tips = [8, 12, 16, 20];
  const mcps = [5, 9, 13, 17];
  // Ngón duỗi nếu cách cũ (đầu ngón xa cổ tay so với khớp gốc) HOẶC cách của javis nhận ra.
  // Cách của javis đo trên mặt ảnh, không dùng trục sâu z vốn rung mạnh, nên vẫn nhận đúng
  // khi bàn tay nghiêng hay chĩa về phía camera — lúc đó cách cũ hay báo "không rõ".
  const ext = tips.map((tip, i) => {
    const r = dist(tip, 0) / Math.max(dist(mcps[i], 0), 1e-6);
    const straight = fingerStraightness(p, mcps[i], tip);
    // Chỉ dùng cách của javis khi nó chắc ngón đang duỗi; ngón gập vẫn do cách cũ quyết định.
    return Math.max(clamp01((r - 1.25) / 0.45), straight > 0.5 ? straight : 0);
  });
  // Độ duỗi ngón cái (dùng cho Shaka — Phase 11): tỉ lệ đầu ngón cái–cổ tay
  // so với khớp ngón cái–cổ tay, cùng công thức/chuẩn như 4 ngón kia.
  // Tay tổng hợp: nắm tay ≈ 0, bàn tay mở ≈ 0,19, Shaka ≈ 0,87.
  const thumbExt = clamp01((dist(4, 0) / Math.max(dist(2, 0), 1e-6) - 1.25) / 0.45);

  // Chụm đo trên mặt ảnh như javis: z của MediaPipe rung mạnh làm khoảng cách 3 chiều
  // giữa hai đầu ngón nhảy qua lại ngưỡng, chụm nhấp nháy.
  const flat = (a: number, b: number): number => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
  const flatHandSize = Math.max((flat(0, 5) + flat(0, 9) + flat(0, 13)) / 3, 1e-6);
  const pinchRatio = flat(4, 8) / flatHandSize;
  const center: [number, number, number] = [0, 5, 9, 13, 17].reduce(
    (acc, idx) => [acc[0] + p[idx][0] / 5, acc[1] + p[idx][1] / 5, acc[2] + p[idx][2] / 5],
    [0, 0, 0] as [number, number, number],
  );
  const mid: [number, number, number] = [
    (p[4][0] + p[8][0]) / 2,
    (p[4][1] + p[8][1]) / 2,
    (p[4][2] + p[8][2]) / 2,
  ];
  const reach = Math.hypot(mid[0] - center[0], mid[1] - center[1], mid[2] - center[2]) / handSize;
  const idxOut = dist(8, 5) / handSize;
  const shape =
    0.5 * clamp01((idxOut - 0.45) / 0.22) + 0.5 * clamp01((reach - 0.68) / 0.18);

  // Ngưỡng chụm nới ra khi đang giữ pinch (chống nhấp nháy khi tay rung).
  const thr = holdingPinch ? 0.5 : 0.36;
  const shapeMin = holdingPinch ? 0.25 : 0.5;
  let label: InternalLabel = 'UNKNOWN';
  let conf = 0;

  // Như javis: bốn ngón đều gập và đầu ngón trỏ nằm sát lòng bàn tay là nắm tay, không phải
  // chụm — trước đây nắm tay hay bị nhận nhầm thành chụm (cầm nhầm linh kiện).
  const palmX = (p[0][0] + p[5][0] + p[9][0] + p[13][0] + p[17][0]) / 5;
  const palmY = (p[0][1] + p[5][1] + p[9][1] + p[13][1] + p[17][1]) / 5;
  const looksLikeFist =
    !holdingPinch &&
    ext.every((e) => e <= 0.5) &&
    Math.hypot(p[8][0] - palmX, p[8][1] - palmY) / flatHandSize < 0.78;

  if (pinchRatio < thr && shape >= shapeMin && !looksLikeFist) {
    label = 'PINCH';
    conf = Math.min(1, 0.65 + 0.2 * clamp01(1 - pinchRatio / 0.36) + 0.15 * shape);
  } else {
    const up = ext.map((e) => e > 0.5);
    const margin = (want: [boolean, boolean, boolean, boolean]): number =>
      Math.min(...ext.map((e, i) => (want[i] ? e : 1 - e)));
    if (up.every(Boolean)) {
      label = 'OPEN_PALM';
      conf = margin([true, true, true, true]);
      // Phase 24 — tay khum: cả bốn ngón còn vươn ra nhưng cùng cong lại. Nhìn nghiêng thì độ
      // cong thấy được ngay trên mặt ảnh; nhìn thẳng thì chỉ thấy ở trục sâu (vốn rung mạnh),
      // nên chỉ tin trục sâu khi các ngón cũng trông ngắn lại.
      const bendLimit = CUPPED_BEND_DEG + (holdingOpen ? CUPPED_HYSTERESIS_DEG : 0);
      if (palmBend(p, 3) > bendLimit && (palmBend(p, 2) > bendLimit || conf < 0.9)) {
        label = 'CUPPED';
        conf = 1;
      }
    } else if (up.every((u) => !u)) {
      label = 'FIST';
      conf = margin([false, false, false, false]);
    } else if (up[0] && !up[1] && !up[2] && !up[3]) {
      label = 'POINTING';
      conf = margin([true, false, false, false]);
    } else if (up[0] && up[1] && !up[2] && !up[3]) {
      label = 'TWO_FINGERS';
      conf = margin([true, true, false, false]);
    } else if (thumbExt > 0.5 && !up[0] && !up[1] && !up[2] && up[3]) {
      // Phase 11 — Shaka: chỉ ngón cái + ngón út duỗi, 3 ngón giữa gập.
      // Đặt sau các mẫu 4 ngón (không trùng mẫu nào) và sau kiểm tra chụm.
      label = 'SHAKA';
      conf = Math.min(margin([false, false, false, true]), thumbExt);
    }
  }
  return { label, conf };
}

/**
 * Bộ phân loại cử chỉ 1 tay — port TypeScript 1:1 của `JsFallbackPipeline`
 * (kineverse-ai/web/js/gesture-core.js): cùng đặc trưng (độ duỗi ngón, tỉ lệ
 * chụm, hình dạng bàn tay), cùng ngưỡng, cùng độ trễ chốt ổn định, cùng làm
 * mượt con trỏ và sự kiện kéo. Logic thuần, không DOM — unit test được bằng Node.
 */
export class GestureClassifier {
  private config: GestureClassifierConfig;
  private state: GestureFrameResult['state'] = 'NO_HAND';
  private current: InternalLabel = 'UNKNOWN';
  private cand: InternalLabel = 'UNKNOWN';
  private candN = 0;
  private active = false;
  private lost = 0;
  private grabFired = false;
  private lastFire: Partial<Record<GestureAction, number>> = {};
  private anchor: { x: number; y: number; z: number } | null = null;
  private lastMoveT = -1e9;
  private pointerPrev: { x: number; y: number; z: number } | null = null;

  constructor(config: Partial<GestureClassifierConfig> = {}) {
    this.config = { ...DEFAULT_GESTURE_CLASSIFIER_CONFIG, ...config };
  }

  updateConfig(patch: Partial<GestureClassifierConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  getConfig(): GestureClassifierConfig {
    return { ...this.config };
  }

  reset(): void {
    this.state = 'NO_HAND';
    this.current = 'UNKNOWN';
    this.cand = 'UNKNOWN';
    this.candN = 0;
    this.active = false;
    this.lost = 0;
    this.grabFired = false;
    this.lastFire = {};
    this.anchor = null;
    this.pointerPrev = null;
  }

  /**
   * Phân loại một frame. Chỉ xét tay đầu tiên cho cử chỉ 1 tay; 2 tay trở lên
   * thì `handCount` báo đủ để tầng trên (TwoHandWristTracker) xử lý zoom.
   */
  process(hands: readonly HandInput[], aspect: number, tSec: number): GestureFrameResult {
    if (hands.length === 0 || hands[0].landmarks.length < 21) {
      return this.onHandLost(tSec);
    }
    const hand = hands[0];
    const flat = hand.landmarks;
    const pose = classifyHandPose(flat, aspect, this.current === 'PINCH', this.current === 'OPEN_PALM');
    let label = pose.label;
    const conf = pose.conf;
    if (this.state === 'NO_HAND') this.state = this.active ? 'ACTIVE' : 'IDLE';
    this.lost = 0;
    if (conf < this.config.confidenceThreshold) label = 'UNKNOWN';
    if (label === this.cand) this.candN += 1;
    else {
      this.cand = label;
      this.candN = 1;
    }

    // Thoát pinch cần nhiều frame hơn (6 nếu sang nắm tay, 4 nếu sang cử chỉ khác
    // — Phase 16 hạ từ 8/5 theo fps detect cao hơn, thời gian chờ thực tế vẫn
    // ngắn hơn trước) để không thả vật nhầm khi tay chuyển tư thế.
    const need =
      this.current === 'PINCH' && label !== 'PINCH'
        ? label === 'FIST'
          ? 6
          : 4
        : this.config.stableFrames;
    const events: GestureActionEvent[] = [];
    if (this.candN >= need && label !== this.current) {
      const prev = this.current;
      this.current = label;
      if (prev === 'PINCH' || prev === 'FIST') {
        this.grabFired = false;
        events.push({
          action: 'RELEASE',
          gesture: prev,
          confidence: conf,
          hand: hand.handedness,
          position: { x: flat[9].x, y: flat[9].y, z: flat[9].z },
        });
      }
      const act = STATIC_TO_ACTION[label];
      if (act) {
        const last = this.lastFire[act];
        const cd = act === 'GRAB' ? 0.3 : 0.6;
        if (last === undefined || tSec - last >= cd) {
          this.lastFire[act] = tSec;
          const ptIdx = act === 'SELECT' ? 8 : act === 'GRAB' ? 4 : 9;
          events.push({
            action: act,
            gesture: label,
            confidence: conf,
            hand: hand.handedness,
            position: { x: flat[ptIdx].x, y: flat[ptIdx].y, z: flat[ptIdx].z },
          });
          if (act === 'GRAB') this.grabFired = true;
          if (act === 'ACTIVATE') this.active = true;
        }
      }
      this.state =
        this.current === 'PINCH' || this.current === 'FIST'
          ? 'GRABBING'
          : this.active
            ? 'ACTIVE'
            : 'IDLE';
    }

    // Con trỏ: pinch → điểm giữa cái–trỏ; còn lại → đầu ngón trỏ; làm mượt EMA.
    const pinchRaw = {
      x: (flat[4].x + flat[8].x) / 2,
      y: (flat[4].y + flat[8].y) / 2,
      z: (flat[4].z + flat[8].z) / 2,
    };
    const rawPtr =
      this.current === 'PINCH'
        ? pinchRaw
        : { x: flat[8].x, y: flat[8].y, z: flat[8].z };
    const s = this.config.smoothing;
    const cur = this.pointerPrev
      ? {
          x: (1 - s) * rawPtr.x + s * this.pointerPrev.x,
          y: (1 - s) * rawPtr.y + s * this.pointerPrev.y,
          z: (1 - s) * rawPtr.z + s * this.pointerPrev.z,
        }
      : rawPtr;
    this.pointerPrev = cur;

    // Kéo bằng pinch: phát MOVE khi con trỏ dịch đủ xa, tối đa 20 lần/giây.
    if (this.current === 'PINCH' && this.grabFired && label === 'PINCH') {
      if (!this.anchor || events.length > 0) {
        this.anchor = { ...cur };
        this.lastMoveT = tSec;
      } else if (tSec - this.lastMoveT >= 0.05) {
        const dx = cur.x - this.anchor.x;
        const dy = cur.y - this.anchor.y;
        if (Math.hypot(dx, dy) >= 0.004) {
          this.anchor = { ...cur };
          this.lastMoveT = tSec;
          events.push({
            action: 'MOVE',
            gesture: 'PINCH_DRAG',
            confidence: 0.95,
            hand: hand.handedness,
            dx: +(dx * 640).toFixed(2),
            dy: +(dy * 480).toFixed(2),
            position: cur,
          });
        }
      }
    } else {
      this.anchor = null;
    }

    return {
      gesture: toGestureName(this.current),
      raw: label,
      confidence: conf,
      state: this.state,
      pointer: [cur.x, cur.y, cur.z],
      handCount: hands.length,
      events,
    };
  }

  /**
   * Không thấy tay: giữ cử chỉ hiện tại tối đa 8 frame (chống mất dấu thoáng qua),
   * quá thì về NO_HAND và phát RELEASE nếu đang giữ vật.
   */
  onHandLost(_tSec: number): GestureFrameResult {
    if (this.state === 'NO_HAND') {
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
    this.lost += 1;
    if (this.lost < 8) {
      const ptr = this.pointerPrev
        ? [this.pointerPrev.x, this.pointerPrev.y, this.pointerPrev.z] as [number, number, number]
        : null;
      return {
        gesture: toGestureName(this.current),
        raw: 'NO_HAND',
        confidence: 0,
        state: this.state,
        pointer: ptr,
        handCount: 0,
        events: [],
      };
    }
    const events: GestureActionEvent[] = [];
    if (this.current === 'PINCH' || this.current === 'FIST') {
      events.push({
        action: 'RELEASE',
        gesture: 'TRACKING_LOST',
        confidence: 1,
        hand: 'both',
      });
    }
    this.grabFired = false;
    this.state = 'NO_HAND';
    this.current = 'UNKNOWN';
    this.cand = 'UNKNOWN';
    this.candN = 0;
    this.anchor = null;
    this.pointerPrev = null;
    return {
      gesture: 'none',
      raw: 'NO_HAND',
      confidence: 0,
      state: 'NO_HAND',
      pointer: null,
      handCount: 0,
      events,
    };
  }
}

/**
 * Theo dõi 2 tay (zoom) + xoay cổ tay — chạy trên tầng engine sau bước phân loại
 * 1 tay, dùng chung cho cả backend WASM lẫn TS (cả hai đều chỉ phân loại 1 tay).
 * Logic thuần, không DOM.
 */
export class TwoHandWristTracker {
  private lastDistance: number | null = null;
  private wristBaseline: number | null = null;
  private lastCenter: { x: number; y: number } | null = null;

  reset(): void {
    this.lastDistance = null;
    this.wristBaseline = null;
    this.lastCenter = null;
  }

  /**
   * @param hands tay đã lật gương (tọa độ thô 0..1); aspect = rộng/cao khung hình.
   * @param gesture cử chỉ ổn định của tay chính (zoom và xoay cổ tay đều cần 'open-palm').
   */
  update(
    hands: readonly HandInput[],
    aspect: number,
    gesture: GestureName,
    _tSec: number,
  ): GestureActionEvent[] {
    void _tSec;
    const events: GestureActionEvent[] = [];
    const centerOf = (h: HandInput): { x: number; y: number } => {
      let x = 0;
      let y = 0;
      for (const idx of [0, 5, 9, 13, 17]) {
        x += h.landmarks[idx].x * aspect;
        y += h.landmarks[idx].y;
      }
      return { x: x / 5, y: y / 5 };
    };

    // Hai tay: khoảng cách 2 tâm tay đổi đủ lớn → sự kiện zoom (tỉ lệ mới/cũ). Phase 24 — chỉ
    // khi CẢ HAI tay cùng mở: đang chụm kéo linh kiện mà tay kia lọt vào khung thì không zoom.
    const bothOpen =
      gesture === 'open-palm' &&
      hands.length >= 2 &&
      hands[0].landmarks.length >= 21 &&
      hands[1].landmarks.length >= 21 &&
      classifyHandPose(hands[1].landmarks, aspect, false, this.lastDistance !== null).label === 'OPEN_PALM';
    if (bothOpen) {
      const c0 = centerOf(hands[0]);
      const c1 = centerOf(hands[1]);
      const d = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      if (this.lastDistance === null) {
        this.lastDistance = d;
      } else if (Math.abs(d - this.lastDistance) >= 0.008) {
        events.push({
          action: 'TWO_HANDS',
          gesture: 'TWO_HANDS',
          confidence: Math.min(hands[0].score, hands[1].score),
          hand: 'both',
          ratio: d / this.lastDistance,
          position: {
            x: (hands[0].landmarks[9].x + hands[1].landmarks[9].x) / 2,
            y: (hands[0].landmarks[9].y + hands[1].landmarks[9].y) / 2,
            z: 0,
          },
        });
        this.lastDistance = d;
      }
    } else {
      this.lastDistance = null;
    }

    // Xoay cổ tay: chỉ khi tay mở ổn định VÀ tâm tay gần như đứng yên (không phải
    // đang di chuyển để xoay mô hình) — góc cổ tay đổi > ~7° thì phát sự kiện.
    if (hands.length >= 1 && hands[0].landmarks.length >= 21 && gesture === 'open-palm') {
      const h = hands[0];
      const angle = Math.atan2(
        h.landmarks[9].y - h.landmarks[0].y,
        (h.landmarks[9].x - h.landmarks[0].x) * aspect,
      );
      const center = centerOf(h);
      const moved = this.lastCenter
        ? Math.hypot(center.x - this.lastCenter.x, center.y - this.lastCenter.y)
        : 0;
      this.lastCenter = center;
      if (this.wristBaseline === null) {
        this.wristBaseline = angle;
      } else {
        let diff = angle - this.wristBaseline;
        diff = ((diff + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        if (moved < 0.006 && Math.abs(diff) >= 0.12) {
          events.push({
            action: 'WRIST_ROTATE',
            gesture: 'OPEN_PALM',
            confidence: 1,
            hand: h.handedness,
            angleDelta: diff,
          });
          this.wristBaseline = angle;
        } else if (moved >= 0.006) {
          this.wristBaseline = angle;
        }
      }
    } else {
      this.wristBaseline = null;
      this.lastCenter = null;
    }
    return events;
  }
}

// ---------- Engine: MediaPipe HandLandmarker + camera + demo ----------

export type GestureEngineStatus =
  | 'idle'
  | 'loading-model'
  | 'camera-starting'
  | 'running'
  | 'demo'
  | 'no-camera'
  | 'denied'
  | 'error';

export interface GestureEngineCallbacks {
  /** Mỗi frame đã phân loại (kèm tay thô để panel vẽ skeleton). */
  onFrame(result: GestureFrameResult, hands: readonly HandInput[], isDemo: boolean): void;
  onStatus(status: GestureEngineStatus, message: string): void;
}

export interface GestureInitResult {
  ok: boolean;
  reason: string;
}

interface VisionBundleModule {
  FilesetResolver: typeof FilesetResolver;
  HandLandmarker: typeof HandLandmarker;
}

interface WasmHandPipeline {
  process_landmarks(
    flat: Float32Array | number[],
    aspect: number,
    hand: string,
    hscore: number,
    tSec: number,
  ): string;
  on_hand_lost(tSec: number): string;
  reset(): void;
}

interface WasmCoreModule {
  default: (moduleOrPath?: unknown) => Promise<unknown>;
  WasmHandPipeline: new () => WasmHandPipeline;
}

/** Bật lại khi Rust WASM được build lại với cách đọc ngón/chụm như `classifyHandPose`. */
export const USE_RUST_WASM_CLASSIFIER = false;
const DETECT_INTERVAL_MS = 16; // Phase 16: ~60 FPS tối đa (detectForVideo đồng bộ nên rAF tự giới hạn theo tốc độ thật của máy; máy yếu vẫn chạy mức nó chịu được, không dồn frame). Trước đây 33 ms (~30 FPS) làm con trỏ/kéo linh kiện giật theo nhịp detect.
const CAMERA_TIMEOUT_MS = 15000;

/**
 * Phase 18.2 — cấu hình giảm trễ riêng cho game gian hàng (Trung test:
 * "chuột siêu mượt, tay siêu lag"). Nghẽn không nằm ở render mà ở pipeline
 * tay: camera 720p + numHands=2 làm suy luận nặng, pointer bị làm mượt
 * chồng 3 lớp (EMA 0,72 trong classifier/WASM -> One-Euro -> lerp vợt).
 * Game chỉ cần 1 tay, 640x480, pointer thô từ landmark + One-Euro nhanh +
 * dự đoán vị trí để bù trễ suy luận. Đóng game khôi phục cấu hình demo chính.
 */
export const GAME_NUM_HANDS = 1;
export const GAME_CONFIDENCE = 0.45;
export const GAME_CAMERA_WIDTH = 640;
export const GAME_CAMERA_HEIGHT = 480;
export const GAME_POINTER_MIN_CUTOFF_HZ = 4.0; // demo chính theo cài đặt làm mượt
export const GAME_POINTER_BETA = 14.0; // dùng chung với demo chính — bám tay nhanh, vợt to nên rung nhẹ không sao
export const GAME_POINTER_PREDICT_SEC = 0.05; // dự đoán trước 50 ms bù trễ suy luận
export const GAME_POINTER_MAX_PREDICT_OFFSET = 0.07; // kẹp dự đoán, không vọt quá tay thật

/**
 * Bộ lọc vị trí tay cho demo chính: lấy thẳng từ landmark rồi lọc MỘT lần. Trước đây qua hai
 * lớp (EMA 0,72 trong classifier/WASM rồi One-Euro chậm) nên tay trễ hơn 0,1 giây.
 * `smoothing` là mức làm mượt trong Cài đặt (0..1): cao thì tay đứng yên ít rung hơn.
 */
export function makeHandFilter(smoothing: number): PointerOneEuroFilter {
  return new PointerOneEuroFilter({
    minCutoffHz: Math.max(0.8, 9 * (1 - smoothing)),
    beta: GAME_POINTER_BETA,
    derivativeCutoffHz: 5,
  });
}

/** Dự đoán vị trí pointer theo vận tốc (ngoại suy tuyến tính, kẹp độ lệch). */
export function extrapolatePointer(
  cur: readonly [number, number, number],
  prev: readonly [number, number, number] | null,
  dtSec: number,
  predictSec: number = GAME_POINTER_PREDICT_SEC,
  maxOffset: number = GAME_POINTER_MAX_PREDICT_OFFSET,
): [number, number, number] {
  if (!prev || !(dtSec > 0) || dtSec > 0.25) return [cur[0], cur[1], cur[2]];
  const out: [number, number, number] = [cur[0], cur[1], cur[2]];
  for (let i = 0; i < 2; i++) {
    const vel = (cur[i] - prev[i]) / dtSec;
    let off = vel * predictSec;
    off = Math.max(-maxOffset, Math.min(maxOffset, off));
    out[i] = Math.max(0, Math.min(1, cur[i] + off));
  }
  return out;
}

export class GestureRecognition {
  private callbacks: GestureEngineCallbacks;
  private video: HTMLVideoElement | null = null;
  private landmarker: HandLandmarker | null = null;
  private wasmPipeline: WasmHandPipeline | null = null;
  private classifier = new GestureClassifier();
  private tracker = new TwoHandWristTracker();
  private status: GestureEngineStatus = 'idle';
  private statusMessage = 'Cử chỉ tay đang tắt.';
  private backend: 'ts-classifier' | 'rust-wasm' = 'ts-classifier';
  private delegate: 'GPU' | 'CPU' = 'GPU';
  private stream: MediaStream | null = null;
  private running = false;
  private demo = false;
  private rafId = 0;
  private lastDetectMs = 0;
  private lastVideoTime = -1;
  private requestId = 0;
  private initPromise: Promise<GestureInitResult> | null = null;
  private flatBuf = new Float32Array(63);
  /** Phase 15 — handedness của tay chính frame trước (để selectUsableHands giữ tay chính ổn định). */
  private primaryHandedness: 'left' | 'right' | null = null;
  /** Phase 18.1 — chế độ game gian hàng: ngưỡng nhận diện nhạy hơn demo chính. */
  private gameMode = false;
  /** Ngưỡng tin cậy người dùng chọn trong Cài đặt — đóng game phải trả về đúng số này. */
  private userConfidence = DEFAULT_GESTURE_CLASSIFIER_CONFIG.confidenceThreshold;
  /**
   * Phase 16 — One-Euro áp lên con trỏ CUỐI CÙNG ở tầng engine, cho cả hai
   * backend WASM lẫn TS (WASM biên dịch sẵn không đổi được hệ số EMA nội bộ
   * của nó; lọc thích ứng ở đây mới là chỗ quyết định độ mượt cảm nhận).
   */
  private pointerFilter = makeHandFilter(DEFAULT_GESTURE_CLASSIFIER_CONFIG.smoothing);
  private palmFilter = makeHandFilter(DEFAULT_GESTURE_CLASSIFIER_CONFIG.smoothing);
  /** Phase 18.2 — lọc pointer nhanh riêng game + trạng thái dự đoán vị trí. */
  private gamePointerFilter = new PointerOneEuroFilter({
    minCutoffHz: GAME_POINTER_MIN_CUTOFF_HZ,
    beta: GAME_POINTER_BETA,
    derivativeCutoffHz: 2.0,
  });
  private gamePrevPointer: [number, number, number] | null = null;
  private gamePrevPointerT = 0;
  /** Phase 18.2 — đo thời gian suy luận thật để hiện HUD debug trong game. */
  private detectMsEma = 0;
  private detectFpsEma = 0;
  private lastDetectStartMs = 0;

  constructor(callbacks: GestureEngineCallbacks) {
    this.callbacks = callbacks;
  }

  /** Phần tử <video> do panel sở hữu (engine chỉ đặt srcObject + play). */
  setVideoElement(video: HTMLVideoElement): void {
    this.video = video;
  }

  getVideoElement(): HTMLVideoElement | null {
    return this.video;
  }

  isReady(): boolean {
    return this.landmarker !== null;
  }

  isRunning(): boolean {
    return this.running;
  }

  isDemo(): boolean {
    return this.demo;
  }

  getBackend(): 'ts-classifier' | 'rust-wasm' {
    return this.backend;
  }

  getDelegate(): 'GPU' | 'CPU' {
    return this.delegate;
  }

  /** Phase 18.2 — thời gian detectForVideo trung bình + FPS detect thật. */
  getDetectStats(): { detectMs: number; fps: number; width: number; height: number } {
    const track = this.stream?.getVideoTracks()[0];
    const st = track?.getSettings();
    return {
      detectMs: Math.round(this.detectMsEma),
      fps: Math.round(this.detectFpsEma),
      width: st?.width ?? this.video?.videoWidth ?? 0,
      height: st?.height ?? this.video?.videoHeight ?? 0,
    };
  }

  getStatus(): GestureEngineStatus {
    return this.status;
  }

  getStatusMessage(): string {
    return this.statusMessage;
  }

  updateConfig(patch: Partial<GestureClassifierConfig>): void {
    if (patch.confidenceThreshold !== undefined) this.userConfidence = patch.confidenceThreshold;
    if (patch.smoothing !== undefined) {
      this.pointerFilter = makeHandFilter(patch.smoothing);
      this.palmFilter = makeHandFilter(patch.smoothing);
    }
    this.classifier.updateConfig(this.gameMode ? { ...patch, confidenceThreshold: GAME_CONFIDENCE } : patch);
  }

  /**
   * Phase 18.1 — chế độ game gian hàng (khách phổ thông, tay chập chờn):
   * hạ ngưỡng MediaPipe 0.5 -> 0.38 qua setOptions, ngưỡng tin cậy cử chỉ
   * classifier -> 0.45, lọc tay trong khung 70% -> 45%. Tắt game thì
   * khôi phục đúng ngưỡng demo lắp ghép chính. WASM pipeline có ngưỡng nội
   * bộ riêng không đổi được, nhưng pointer/lọc tay vẫn được nới ở tầng này.
   */
  setGameMode(on: boolean): void {
    if (this.gameMode === on) return;
    this.gameMode = on;
    this.classifier.updateConfig({ confidenceThreshold: on ? GAME_CONFIDENCE : this.userConfidence });
    this.gamePointerFilter.reset();
    this.gamePrevPointer = null;
    this.applyGameResolution(on);
    const lm = this.landmarker as unknown as {
      setOptions?: (o: Record<string, number>) => Promise<void> | void;
    } | null;
    if (lm?.setOptions) {
      const v = on ? 0.38 : 0.5;
      try {
        void lm.setOptions({
          minHandDetectionConfidence: v,
          minHandPresenceConfidence: v,
          minTrackingConfidence: v,
          // Phase 18.2 — game chỉ cần 1 tay: numHands 2 -> 1 giảm mạnh chi
          // phí landmark mỗi frame; đóng game khôi phục 2 tay cho zoom/xoay.
          numHands: on ? GAME_NUM_HANDS : MEDIAPIPE_NUM_HANDS,
        });
        console.info(`[GestureRecognition] gameMode=${on} MediaPipe thresholds=${v}`);
      } catch (error) {
        console.warn('[GestureRecognition] setOptions lỗi, giữ ngưỡng cũ:', error);
      }
    }
  }

  isGameMode(): boolean {
    return this.gameMode;
  }

  /**
   * Phase 18.2 — đổi độ phân giải camera đang chạy: vào game hạ 640x480
   * (suy luận nhanh hơn hẳn 720p, tay ở 40-60cm vẫn đủ rõ), đóng game
   * khôi phục 1280x720 cho demo chính. Lỗi thì giữ nguyên, không chặn game.
   */
  private applyGameResolution(on: boolean): void {
    const track = this.stream?.getVideoTracks()[0];
    if (!track) return;
    const w = on ? GAME_CAMERA_WIDTH : 1280;
    const h = on ? GAME_CAMERA_HEIGHT : 720;
    const cur = track.getSettings();
    if (cur.width === w && cur.height === h) return;
    track
      .applyConstraints({ width: { ideal: w }, height: { ideal: h } })
      .then(() => {
        const st = track.getSettings();
        console.info(`[GestureRecognition] gameMode=${on} camera ${st.width}x${st.height}`);
      })
      .catch((error) => console.warn('[GestureRecognition] applyConstraints lỗi, giữ độ phân giải cũ:', error));
  }

  private setStatus(status: GestureEngineStatus, message: string): void {
    this.status = status;
    this.statusMessage = message;
    this.callbacks.onStatus(status, message);
  }

  private vendorUrl(path: string): string {
    // Đường dẫn tương đối theo trang đang mở — đúng với base './' của Vite
    // (dev + preview đều phục vụ từ gốc), không cần import.meta.env.
    return new URL(path, window.location.href).href;
  }

  /**
   * Nạp lười model + WASM (chỉ chạy khi bật cử chỉ). Trả về {ok:false, reason}
   * rõ ràng khi thiếu file model / bundle lỗi — không throw ra ngoài.
   * Các lời gọi đồng thời dùng chung một lượt nạp; nạp lỗi thì KHÔNG giữ kết quả
   * lỗi, để lần bấm “Bật camera” sau được nạp lại mà không cần tải lại trang.
   */
  init(): Promise<GestureInitResult> {
    if (this.initPromise) return this.initPromise;
    const attempt = this.initInner().then((result) => {
      if (!result.ok && this.initPromise === attempt) this.initPromise = null;
      return result;
    });
    this.initPromise = attempt;
    return attempt;
  }

  private async initInner(): Promise<GestureInitResult> {
    if (this.landmarker) {
      return { ok: true, reason: 'Model HandLandmarker đã nạp.' };
    }
    this.setStatus('loading-model', 'Đang tải MediaPipe HandLandmarker (local)…');
    try {
      const modelUrl = this.vendorUrl('vendor/mediapipe/hand_landmarker.task');
      // Kiểm tra file model còn đủ trước khi nạp — lỗi 404 báo rõ đường dẫn.
      try {
        const head = await fetch(modelUrl, { method: 'HEAD' });
        if (!head.ok) {
          const reason =
            `Không tìm thấy file model hand_landmarker.task (HTTP ${head.status}) — ` +
            `kiểm tra public/vendor/mediapipe/ còn đủ file.`;
          this.setStatus('error', reason);
          return { ok: false, reason };
        }
      } catch (error) {
        const reason =
          `Không tải được file model hand_landmarker.task (${modelUrl}): ` +
          `${error instanceof Error ? error.message : String(error)}`;
        this.setStatus('error', reason);
        return { ok: false, reason };
      }

      const bundleUrl = this.vendorUrl('vendor/mediapipe/vision_bundle.mjs');
      const vision = (await import(
        /* @vite-ignore */ bundleUrl
      )) as unknown as VisionBundleModule;
      const wasmDir = this.vendorUrl('vendor/mediapipe/wasm');
      const fileset = await vision.FilesetResolver.forVisionTasks(wasmDir);
      const options = {
        baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' as const },
        runningMode: 'VIDEO' as const,
        numHands: MEDIAPIPE_NUM_HANDS,
                // Phase 15 — quay về đúng mặc định MediaPipe (0,5/0,5/0,5): Phase 14
        // tăng lên 0,7/0,7/0,6 để bớt nhận nhầm, nhưng tay thật trong ánh sáng
        // phòng bình thường thường chỉ đạt ~0,5–0,7 nên 0,7 'đói' detection —
        // tay không được phát hiện ngay từ đầu. Chống nhận nhầm dồn về vùng
        // dwell 2 giây (đã chứng minh ở Phase 14), không dồn về ngưỡng nữa.
        // Tracking giữ 0,5 (= detection): tay đã khóa ít rớt khi rung nhẹ.
        minHandDetectionConfidence: this.gameMode ? 0.38 : MEDIAPIPE_DETECTION_CONFIDENCE,
        minHandPresenceConfidence: this.gameMode ? 0.38 : MEDIAPIPE_PRESENCE_CONFIDENCE,
        minTrackingConfidence: this.gameMode ? 0.38 : MEDIAPIPE_TRACKING_CONFIDENCE,
      };
      try {
        this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, options);
        this.delegate = 'GPU';
      } catch (gpuError) {
        // GPU delegate lỗi (vd: máy không hỗ trợ WebGL cho MediaPipe) → thử CPU.
        console.warn('[GestureRecognition] GPU delegate lỗi, thử CPU:', gpuError);
        this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
          ...options,
          baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' as const },
        });
        this.delegate = 'CPU';
      }

      // Rust WASM là bản biên dịch sẵn, không có mã nguồn trong repo nên không thêm được cách
      // đọc ngón/chụm mới vào đó. Mặc định dùng bộ phân loại TS (cùng hợp đồng, đã cải tiến);
      // phân loại 21 điểm chỉ tốn vài micro giây nên không mất tốc độ đáng kể.
      if (!USE_RUST_WASM_CLASSIFIER) {
        this.wasmPipeline = null;
        this.backend = 'ts-classifier';
      } else try {
        const coreUrl = this.vendorUrl('vendor/kineverse-core/kineverse_core.js');
        const mod = (await import(/* @vite-ignore */ coreUrl)) as unknown as WasmCoreModule;
        await mod.default();
        this.wasmPipeline = new mod.WasmHandPipeline();
        this.backend = 'rust-wasm';
      } catch (wasmError) {
        console.warn('[GestureRecognition] Không nạp được Rust WASM, dùng bộ phân loại TypeScript:', wasmError);
        this.wasmPipeline = null;
        this.backend = 'ts-classifier';
      }

      const reason =
        `Model HandLandmarker đã nạp (backend phân loại: ${this.backend}, delegate: ${this.delegate}).`;
      this.setStatus('idle', reason);
      return { ok: true, reason };
    } catch (error) {
      const reason =
        `Không nạp được MediaPipe HandLandmarker: ${error instanceof Error ? error.message : String(error)}`;
      this.setStatus('error', reason);
      return { ok: false, reason };
    }
  }

  /** Bật camera + nhận diện tay thật. Trả về lý do rõ ràng khi không mở được. */
  async startCamera(): Promise<GestureInitResult> {
    if (this.running) return { ok: true, reason: 'Camera đang chạy.' };
    this.stop();
    if (!this.video) {
      const reason = 'Chưa gắn phần tử video cho engine (lỗi nội bộ).';
      this.setStatus('error', reason);
      return { ok: false, reason };
    }
    const inited = await this.init();
    if (!inited.ok) return inited;
    if (!navigator.mediaDevices?.getUserMedia) {
      const reason =
        'Trình duyệt này không hỗ trợ camera (cần Chrome/Edge, chạy qua localhost/HTTPS). ' +
        'Chuột, giọng nói và nút bấm vẫn hoạt động bình thường.';
      this.setStatus('no-camera', reason);
      return { ok: false, reason };
    }
    this.setStatus('camera-starting', 'Đang mở webcam — trình duyệt sẽ hỏi quyền camera…');
    const requestId = ++this.requestId;
    // Phase 18.1 — chọn đúng camera: ưu tiên camera tích hợp, tránh Orbbec
    // (RGB chập chờn) / Iriun / camera ảo nếu còn lựa chọn khác; thử 720p
    // trước, lỗi thì hạ 640x480, cuối cùng mới dùng camera mặc định.
    const attempts: MediaStreamConstraints[] = [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      console.info('[GestureRecognition] video devices:', cams.map((c) => c.label || c.deviceId));
      const bad = /orbbec|iriun|virtual|obs|snap/i;
      const good = cams.filter((c) => c.label && !bad.test(c.label));
      const preferred =
        good.find((c) => /integrated|built-?in|facetime|hd user|webcam/i.test(c.label)) ?? good[0];
      // Phase 18.2 — trong game ưu tiên 640x480 trước (ít pixel, suy luận
      // nhanh, giảm lag tay); demo chính giữ 720p trước như cũ.
      const sizes = this.gameMode
        ? [{ width: { ideal: GAME_CAMERA_WIDTH }, height: { ideal: GAME_CAMERA_HEIGHT } },
           { width: { ideal: 1280 }, height: { ideal: 720 } }]
        : [{ width: { ideal: 1280 }, height: { ideal: 720 } },
           { width: { ideal: 640 }, height: { ideal: 480 } }];
      if (preferred?.deviceId) {
        for (const sz of sizes) {
          attempts.push({ video: { deviceId: { exact: preferred.deviceId }, ...sz }, audio: false });
        }
      }
      for (const sz of sizes) {
        attempts.push({ video: { ...sz, facingMode: 'user' }, audio: false });
      }
    } catch { /* enumerate lỗi thì dùng mặc định bên dưới */ }
    if (attempts.length === 0) {
      attempts.push({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
    }
    const tryAttempts = async (): Promise<MediaStream> => {
      let lastError: unknown = null;
      for (const constraints of attempts) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (requestId !== this.requestId) {
            stream.getTracks().forEach((track) => track.stop());
            throw new Error('Đã hủy yêu cầu camera');
          }
          return stream;
        } catch (error) {
          lastError = error;
          const name = error instanceof Error ? error.name : '';
          // Từ chối quyền thì thử tiếp cũng vô ích.
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') throw error;
          console.warn('[GestureRecognition] getUserMedia attempt lỗi, thử cấu hình tiếp:', error);
        }
      }
      throw lastError instanceof Error ? lastError : new Error('Không mở được webcam');
    };
    const request = tryAttempts();
    let timeout = 0;
    try {
      this.stream = await Promise.race([
        request,
        new Promise<MediaStream>((_resolve, reject) => {
          timeout = window.setTimeout(() => {
            this.requestId++;
            reject(new Error('Webcam timeout (15s) — hãy cho phép Camera trong trình duyệt.'));
          }, CAMERA_TIMEOUT_MS);
        }),
      ]);
    } catch (error) {
      window.clearTimeout(timeout);
      const name = error instanceof Error ? error.name : '';
      const message = error instanceof Error ? error.message : String(error);
      let reason: string;
      let status: GestureEngineStatus = 'error';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        status = 'denied';
        reason =
          'Bạn đã từ chối quyền camera — bấm biểu tượng camera trên thanh địa chỉ để cấp quyền, ' +
          'rồi bấm “Bật camera” lại. Chuột, giọng nói và nút bấm vẫn hoạt động bình thường.';
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        status = 'no-camera';
        reason =
          'Không tìm thấy camera trên máy này (hoặc camera đang bị ứng dụng khác giữ). ' +
          'Chuột, giọng nói và nút bấm vẫn hoạt động bình thường.';
      } else {
        reason = `Không mở được webcam: ${message}`;
      }
      this.setStatus(status, reason);
      return { ok: false, reason };
    } finally {
      window.clearTimeout(timeout);
    }
    this.video.srcObject = this.stream;
    try {
      await this.video.play();
    } catch (error) {
      const reason = `Không phát được video webcam: ${error instanceof Error ? error.message : String(error)}`;
      this.setStatus('error', reason);
      return { ok: false, reason };
    }
    this.classifier.reset();
    this.tracker.reset();
    this.pointerFilter.reset();
    this.palmFilter.reset();
    this.running = true;
    this.demo = false;
    this.lastVideoTime = -1;
    const track = this.stream.getVideoTracks()[0];
    const trackSettings = track?.getSettings();
    this.setStatus(
      'running',
      `Webcam đang chạy: ${track?.label || 'camera mặc định'} ` +
        `${trackSettings?.width ?? '?'}x${trackSettings?.height ?? '?'} · ` +
        `backend ${this.backend} · delegate ${this.delegate} — giơ tay vào khung hình.`,
    );
    this.loopWebcam();
    return { ok: true, reason: 'Camera đang chạy.' };
  }

  /**
   * Chế độ tay giả lập (demo, không cần webcam/model): tay tổng hợp theo chu kỳ
   * 11 s — bàn tay mở → chỉ 1 ngón → chụm kéo → 2 ngón → nắm tay → Shaka —
   * chạy qua đúng pipeline phân loại + ánh xạ hành động thật. Ghi rõ là demo trong panel.
   */
  startDemo(): void {
    this.stop();
    this.demo = true;
    this.running = true;
    this.classifier.reset();
    this.tracker.reset();
    this.pointerFilter.reset();
    this.palmFilter.reset();
    this.setStatus(
      'demo',
      'Chế độ tay giả lập (demo — không dùng camera thật): tay tổng hợp đang chạy qua đúng pipeline phân loại.',
    );
    const tStart = performance.now();
    const step = (): void => {
      if (!this.running || !this.demo) return;
      const elapsed = (performance.now() - tStart) / 1000;
      const cycle = elapsed % 11.0;
      let pose: 'OPEN_PALM' | 'POINTING' | 'PINCH' | 'TWO_FINGERS' | 'FIST' | 'SHAKA' = 'OPEN_PALM';
      let cx = 0.5;
      let cy = 0.56;
      if (cycle > 1.2 && cycle <= 2.4) {
        pose = 'POINTING';
        cx = 0.45;
        cy = 0.52;
      } else if (cycle > 2.4 && cycle <= 6.2) {
        pose = 'PINCH';
        const p = (cycle - 2.4) / 3.8;
        cx = 0.36 + 0.28 * p;
        cy = 0.55 - 0.1 * Math.sin(p * Math.PI);
      } else if (cycle > 6.2 && cycle <= 7.5) {
        pose = 'TWO_FINGERS';
      } else if (cycle > 7.5 && cycle <= 9.0) {
        pose = 'FIST';
      } else if (cycle > 9.0) {
        // Phase 11 — Shaka cuối chu kỳ: lắp ráp lại mô hình (nếu đang tách lớp).
        pose = 'SHAKA';
      }
      const landmarks = makeSyntheticHand(cx, cy, pose);
      const hands: HandInput[] = [{ landmarks, handedness: 'right', score: 0.98 }];
      const result = this.processHands(hands, 640 / 480, elapsed);
      this.callbacks.onFrame(result, hands, true);
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  /** Dừng camera/demo ngay: tắt track, hủy rAF, reset pipeline (lệnh đang giữ cũng dừng). */
  stop(): void {
    this.requestId++;
    this.running = false;
    this.demo = false;
    this.lastVideoTime = -1;
    this.primaryHandedness = null;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) this.video.srcObject = null;
    this.classifier.reset();
    this.tracker.reset();
    this.pointerFilter.reset();
    this.palmFilter.reset();
    this.setStatus('idle', 'Cử chỉ tay đang tắt — bấm “Bật camera” để dùng.');
  }

  dispose(): void {
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
    this.wasmPipeline = null;
    this.initPromise = null;
  }

  private loopWebcam(): void {
    const tick = (nowMs: number): void => {
      if (!this.running || this.demo) return;
      this.rafId = requestAnimationFrame(tick);
      const video = this.video;
      if (!video || !this.landmarker) return;
      if (video.readyState < 2) return;
      if (video.currentTime === this.lastVideoTime) return;
      // Phase 18.2 — game: detect mỗi khung video mới, không throttle 16ms.
      if (!this.gameMode && nowMs - this.lastDetectMs < DETECT_INTERVAL_MS) return;
      this.lastDetectMs = nowMs;
      this.lastVideoTime = video.currentTime;

      const tSec = nowMs / 1000;
      let detected: HandLandmarkerResult;
      const detectStart = performance.now();
      try {
        detected = this.landmarker.detectForVideo(video, Math.round(nowMs));
        // Phase 18.2 — đo trễ suy luận thật (EMA) cho HUD debug trong game.
        const dur = performance.now() - detectStart;
        this.detectMsEma = this.detectMsEma === 0 ? dur : this.detectMsEma * 0.85 + dur * 0.15;
        if (this.lastDetectStartMs > 0) {
          const fps = 1000 / Math.max(1, detectStart - this.lastDetectStartMs);
          this.detectFpsEma = this.detectFpsEma === 0 ? fps : this.detectFpsEma * 0.85 + fps * 0.15;
        }
        this.lastDetectStartMs = detectStart;
      } catch (error) {
        console.warn('[GestureRecognition] detectForVideo lỗi, bỏ qua frame:', error);
        return;
      }
      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;
      const hands: HandInput[] = [];
      if (detected.landmarks && detected.landmarks.length > 0) {
        for (let i = 0; i < detected.landmarks.length; i++) {
          const rawLm: readonly { x: number; y: number; z: number }[] = detected.landmarks[i];
          const cats = detected.handedness?.[i] ?? detected.handednesses?.[i];
          const cat = cats?.[0];
          const score = typeof cat?.score === 'number' ? cat.score : 0.95;
          const handedness = (cat?.categoryName ?? 'Right').toLowerCase() === 'left' ? 'left' : 'right';
          const landmarks: HandLandmark[] = [];
          for (let j = 0; j < 21; j++) {
            // Lật X giống gương để tay phải di chuyển sang phải màn hình tự nhiên.
            landmarks.push({ x: 1 - rawLm[j].x, y: rawLm[j].y, z: rawLm[j].z });
          }
          hands.push({ landmarks, handedness, score });
        }
      }
      const result =
        hands.length > 0
          ? this.processHands(hands, w / h, tSec)
          : this.handLost(tSec);
      this.callbacks.onFrame(result, hands, false);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  /** Phân loại 1 tay (WASM nếu có, không thì TS) + bổ sung 2 tay/xoay cổ tay. */
  private processHands(
    hands: readonly HandInput[],
    aspect: number,
    tSec: number,
  ): GestureFrameResult {
        // Phase 15 — chỉ xét tay dùng được: bỏ tay ngoài khung, lấy tay chính
    // (dính theo handedness frame trước — xem selectUsableHands) cho cử
    // chỉ 1 tay; tay thứ hai vẫn dùng cho zoom 2 tay.
    let usable = selectUsableHands(
      hands,
      this.primaryHandedness,
      this.gameMode ? 0.45 : MIN_HAND_IN_FRAME_RATIO,
    );
    // Phase 18.1 — game: tay mép khung bị lọc hết thì vẫn dùng tay thô tốt
    // nhất để vợt theo được tay (không mất tay hoàn toàn).
    if (this.gameMode && usable.length === 0 && hands.length > 0) {
      usable = [[...hands].sort((a, b) => b.score - a.score)[0]];
    }
    this.primaryHandedness = usable.length > 0 ? usable[0].handedness : null;
    let base: GestureFrameResult;
    if (this.wasmPipeline && usable.length > 0 && usable[0].landmarks.length >= 21) {
      try {
        const lm = usable[0].landmarks;
        for (let i = 0; i < 21; i++) {
          this.flatBuf[i * 3] = lm[i].x;
          this.flatBuf[i * 3 + 1] = lm[i].y;
          this.flatBuf[i * 3 + 2] = lm[i].z;
        }
        const json = this.wasmPipeline.process_landmarks(
          this.flatBuf,
          aspect,
          usable[0].handedness,
          usable[0].score,
          tSec,
        );
        base = this.normalizeWasmResult(JSON.parse(json) as unknown, usable.length);
      } catch (error) {
        console.warn('[GestureRecognition] WASM lỗi, chuyển sang bộ phân loại TypeScript:', error);
        this.wasmPipeline = null;
        this.backend = 'ts-classifier';
        base = this.classifier.process(usable, aspect, tSec);
      }
    } else {
      base = this.classifier.process(usable, aspect, tSec);
    }
    // Phase 11 — WASM biên dịch sẵn từ pipeline gốc (Phase 5) không biết cử chỉ
    // Shaka: khi WASM trả UNKNOWN mà bộ phân loại TS nhận ra Shaka thì dùng kết
    // quả TS. Chỉ nhận đúng Shaka — các kết quả TS khác bỏ qua để không đổi
    // hành vi cũ của đường WASM (vd: không để TS chen ngang SELECT/HOLD).
    if (!this.gameMode && this.wasmPipeline && base.gesture === 'none' && usable.length > 0) { // game không cần Shaka, bỏ lượt classifier phụ
      const tsResult = this.classifier.process(usable, aspect, tSec);
      if (tsResult.gesture === 'shaka') base = tsResult;
    }
    // Phase 18.2 — game 1 tay: bỏ tracker 2 tay/xoay cổ tay (không dùng).
    if (!this.gameMode) {
      const extra = this.tracker.update(usable, aspect, base.gesture, tSec);
      if (extra.length > 0) base.events = [...base.events, ...extra];
    }
    if (usable.length > 0 && usable[0].landmarks.length >= 21) {
      // Pointer THÔ thẳng từ landmark, bỏ qua EMA 0,72 nội bộ
      // của classifier/WASM (lớp làm mượt gây trễ lớn nhất), rồi One-Euro
      // nhanh (game dự đoán thêm 50ms). Chụm/nắm: điểm giữa cái-trỏ; còn lại đầu trỏ.
      const lm = usable[0].landmarks;
      const pinching = base.gesture === 'pinch' || base.gesture === 'fist' || base.raw === 'PINCH' || base.raw === 'FIST';
      const raw: [number, number, number] = pinching
        ? [(lm[4].x + lm[8].x) / 2, (lm[4].y + lm[8].y) / 2, (lm[4].z + lm[8].z) / 2]
        : [lm[8].x, lm[8].y, lm[8].z];
      if (this.gameMode) {
        const filtered = this.gamePointerFilter.filter(raw, tSec);
        const dt = this.gamePrevPointerT > 0 ? tSec - this.gamePrevPointerT : 0;
        base.pointer = extrapolatePointer(filtered, this.gamePrevPointer, dt);
        this.gamePrevPointer = filtered;
        this.gamePrevPointerT = tSec;
      } else {
        base.pointer = this.pointerFilter.filter(raw, tSec);
        const palm = [0, 5, 9, 13, 17].reduce((sum, i) => [sum[0] + lm[i].x / 5, sum[1] + lm[i].y / 5], [0, 0]);
        const [px, py] = this.palmFilter.filter([palm[0], palm[1], 0], tSec);
        base.palm = [px, py];
      }
    } else if (base.pointer) {
      // Phase 16 — làm mượt thích ứng con trỏ cuối (cả WASM lẫn TS).
      base.pointer = this.pointerFilter.filter(base.pointer, tSec);
    }
    // Phase 15 — tín hiệu tay trực tiếp: tay tốt nhất (điểm cao nhất) trong
    // các tay MediaPipe vừa phát hiện (kể cả tay chưa đủ trong khung).
    const bestRaw = hands.length > 0 ? hands.reduce((a, b) => (b.score > a.score ? b : a)) : null;
    base.signal = classifyHandSignal(
      bestRaw ? { score: bestRaw.score, inFrameRatio: handInFrameRatio(bestRaw) } : null,
    );
    return base;
  }

  private handLost(tSec: number): GestureFrameResult {
    let base: GestureFrameResult;
    if (this.wasmPipeline) {
      try {
        base = this.normalizeWasmResult(
          JSON.parse(this.wasmPipeline.on_hand_lost(tSec)) as unknown,
          0,
        );
      } catch (error) {
        console.warn('[GestureRecognition] WASM on_hand_lost lỗi, chuyển sang TS:', error);
        this.wasmPipeline = null;
        this.backend = 'ts-classifier';
        base = this.classifier.onHandLost(tSec);
      }
    } else {
      base = this.classifier.onHandLost(tSec);
    }
    // Phase 15 — mất tay thì tín hiệu về "Không thấy tay".
    base.signal = HAND_SIGNAL_NONE;
    // Phase 16 — hết tay hẳn thì reset One-Euro để lần thấy tay sau không
    // bị kéo từ vị trí cũ (nhảy điểm); còn giữ pointer cũ trong ân hạn
    // mất dấu thoáng qua thì lọc tiếp cho liền mạch.
    if (base.pointer && !this.gameMode) base.pointer = this.pointerFilter.filter(base.pointer, tSec);
    else if (!base.pointer) {
      this.pointerFilter.reset();
      this.palmFilter.reset();
      this.gamePointerFilter.reset();
      this.gamePrevPointer = null;
      this.gamePrevPointerT = 0;
    }
    return base;
  }

  /** Chuẩn hóa JSON của Rust WASM về cùng hình dạng với kết quả TS. */
  private normalizeWasmResult(parsed: unknown, handCount: number): GestureFrameResult {
    const obj = (parsed ?? {}) as Record<string, unknown>;
    const gesture = toGestureName(typeof obj.gesture === 'string' ? obj.gesture : 'UNKNOWN');
    const raw = typeof obj.raw === 'string' ? obj.raw : typeof obj.gesture === 'string' ? obj.gesture : 'UNKNOWN';
    const confidence = typeof obj.confidence === 'number' ? obj.confidence : 0;
    const stateRaw = typeof obj.state === 'string' ? obj.state : 'IDLE';
    const state: GestureFrameResult['state'] =
      stateRaw === 'NO_HAND' || stateRaw === 'IDLE' || stateRaw === 'ACTIVE' || stateRaw === 'GRABBING'
        ? stateRaw
        : 'IDLE';
    const ptr = obj.pointer as [number, number] | [number, number, number] | null | undefined;
    const events = Array.isArray(obj.events) ? (obj.events as GestureActionEvent[]) : [];
    return {
      gesture,
      raw,
      confidence,
      state,
      pointer: ptr ? [ptr[0], ptr[1], ptr[2] ?? 0] : null,
      handCount,
      events,
    };
  }
}
