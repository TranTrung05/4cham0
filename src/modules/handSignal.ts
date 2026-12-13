/**
 * Hand Signal — chỉ báo tín hiệu tay trực tiếp (Phase 15).
 *
 * Vấn đề (owner test thật v1.5.0, 08/12): "nhận diện tay quá yếu" — nhưng
 * trên màn hình không có gì cho biết camera có thấy tay hay không, nên
 * không phân biệt được tay chưa vào khung / ánh sáng yếu / tay quá xa.
 * Module này ánh xạ điểm tin cậy MediaPipe của từng frame thành 3 trạng
 * thái hiển thị, để người demo tự chẩn đoán ngay tại chỗ:
 * - 'none'  — không thấy tay nào (camera chưa phát hiện được bàn tay).
 * - 'weak'  — thấy tay nhưng mờ: điểm handedness < 0,7 hoặc tay chưa đủ
 *   trong khung (< 90% khớp trong khung hình) — cần lại gần / đủ sáng /
 *   giữ cả bàn tay trong khung.
 * - 'clear' — tay rõ: điểm >= 0,7 và đủ trong khung.
 *
 * Logic thuần, không DOM — unit test được bằng Node. Điểm số dùng ở đây là
 * điểm handedness MediaPipe trả về cho tay tốt nhất (0..1); 0,7 là ngưỡng
 * "rõ" (tay thật trước camera đủ sáng thường đạt 0,9+; tay ở mép khung /
 * ánh sáng yếu dao động 0,5–0,7). Trạng thái này CHỈ để hiển thị — không
 * chặn cử chỉ (cử chỉ vẫn do ngưỡng MediaPipe + classifier + dwell quyết
 * định), nên chỉ báo không bao giờ làm yếu thêm nhận diện.
 */
export type HandSignalState = 'none' | 'weak' | 'clear';

export interface HandSignalInput {
  /** Điểm handedness của tay (0..1) — MediaPipe trả về mỗi frame. */
  score: number;
  /** Tỉ lệ khớp tay nằm trong khung hình (0..1). */
  inFrameRatio: number;
}

export interface HandSignal {
  state: HandSignalState;
  /** Điểm tin cậy tay tốt nhất (0..1); 0 khi không thấy tay. */
  confidence: number;
  /** Số vạch tín hiệu 0..3 (0 = không thấy, 1–2 = mờ, 3 = rõ). */
  bars: 0 | 1 | 2 | 3;
  /** Nhãn ngắn hiển thị (vd: "Tay rõ"). */
  label: string;
  /** Gợi ý khắc phục ngắn hiển thị cạnh chỉ báo. */
  hint: string;
}

/** Tay coi là "rõ" khi điểm handedness >= 0,7. */
export const HAND_SIGNAL_CLEAR_MIN_SCORE = 0.7;
/** Tay coi là "đủ trong khung" khi >= 90% khớp còn trong khung hình. */
export const HAND_SIGNAL_MIN_IN_FRAME_RATIO = 0.9;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Tín hiệu khi không thấy tay (dùng cho cả lúc camera tắt/demo chưa chạy). */
export const HAND_SIGNAL_NONE: HandSignal = {
  state: 'none',
  confidence: 0,
  bars: 0,
  label: 'Không thấy tay',
  hint: 'Đưa tay vào trước camera — tay cách camera 30–60 cm, đủ sáng, nền trơn.',
};

export function classifyHandSignal(hand: HandSignalInput | null): HandSignal {
  if (!hand) return HAND_SIGNAL_NONE;
  const confidence = clamp01(hand.score);
  if (hand.inFrameRatio < HAND_SIGNAL_MIN_IN_FRAME_RATIO) {
    return {
      state: 'weak',
      confidence,
      bars: confidence >= 0.5 ? 2 : 1,
      label: 'Tay mờ — giữ cả bàn tay trong khung hình',
      hint: 'Đưa tay vào giữa khung, giữ cả bàn tay (kể cả cổ tay) trong khung hình.',
    };
  }
  if (confidence < HAND_SIGNAL_CLEAR_MIN_SCORE) {
    return {
      state: 'weak',
      confidence,
      bars: confidence >= 0.5 ? 2 : 1,
      label: 'Tay mờ — lại gần hơn / đủ sáng hơn',
      hint: 'Lại gần camera hơn (30–60 cm), bật thêm đèn, nền trơn, giữ cả bàn tay trong khung hình.',
    };
  }
  return {
    state: 'clear',
    confidence,
    bars: 3,
    label: 'Tay rõ',
    hint: 'Tín hiệu tốt — giữ tay trong khung nét đứt 2 giây để kích hoạt cử chỉ.',
  };
}
