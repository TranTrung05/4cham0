/**
 * Settings & Configuration — cấu hình người dùng, lưu localStorage (module 17/18).
 * Phase 1: cài đặt thật, dùng ngay — mô hình mặc định, tự xoay, độ nhạy zoom, màu nhấn.
 * Không chứa secret/key.
 */
export interface AppSettings {
  defaultModel: 'train' | 'bridge' | 'robot' | 'pc';
  autoRotate: boolean;
  autoRotateSpeed: number;
  accentColor: string;
  showGrid: boolean;
  /** Đọc to câu trả lời của AI bằng giọng vi-VN (Text-to-Speech, Phase 4). */
  speakResponses: boolean;
  /**
   * Nhà cung cấp AI đang dùng (Phase 4: chỉ 'local' — Gemini/Groq chưa cấu hình,
   * không có key trong frontend). Giữ trường này để sau này đổi provider mà
   * không đổi cấu trúc settings.
   */
  aiProvider: 'local';
  /**
   * Điều khiển bằng cử chỉ tay (Phase 5, MediaPipe local). Tắt mặc định —
   * camera chỉ mở khi người dùng bấm “Bật camera” (không tự mở, không ghi hình).
   */
  gestureEnabled: boolean;
  /** Ngưỡng tin cậy tối thiểu để chốt một cử chỉ (0,5–0,9; mặc định 0,60 — Phase 15 hạ từ 0,65 về đúng giá trị gốc: chống nhận nhầm dồn về vùng dwell 2 giây). */
  gestureConfidence: number;
  /** Làm mượt vị trí tay qua các frame 0–0,9 (càng cao càng mượt, càng trễ). */
  gestureSmoothing: number;
  /** Số frame liên tiếp cùng nhãn mới chốt đổi cử chỉ (2–10). */
  gestureStableFrames: number;
  /** Lề vùng hiệu chỉnh 0–0,3 (tay chỉ có hiệu lực khi nằm trong khung trong). */
  gestureCalibrationInset: number;
  /**
   * Đảo chiều xoay ngang bằng tay. Mô hình hologram trong suốt nên mắt thường bám theo phần
   * phía sau: xoay "đúng" hình học (mặt gần theo tay) lại trông như ngược tay.
   */
  gestureReverseTurn?: boolean;
  /**
   * URL backend HTTP (Phase 7). Trống = chế độ demo local (không gọi mạng,
   * dữ liệu lưu trong trình duyệt qua DataStore). Có URL thì app đồng bộ tiến
   * độ/báo cáo lên backend đó (`/api/health`, `/api/progress`, `/api/reports`).
   * KHÔNG có URL mặc định trỏ tới server nào.
   */
  backendUrl: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultModel: 'train',
  autoRotate: false,
  autoRotateSpeed: 0.8,
  accentColor: '#5fe3ff',
  showGrid: true,
  speakResponses: true,
  aiProvider: 'local',
  gestureEnabled: false,
  gestureConfidence: 0.6,
  gestureSmoothing: 0.72,
  gestureStableFrames: 3, // Phase 16: detect ~60 fps nên 3 frame đã đủ ổn định, chốt cử chỉ nhanh hơn.
  gestureCalibrationInset: 0.1,
  gestureReverseTurn: true,
  backendUrl: '',
};

const STORAGE_KEY = 'spacemotion.settings.v1';

export class SettingsManager {
  private settings: AppSettings;

  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        this.settings = { ...DEFAULT_SETTINGS, ...parsed };
      }
    } catch {
      // localStorage không khả dụng (vd: file://) — dùng mặc định, không crash app.
      console.warn('[Settings] Không đọc được localStorage, dùng cấu hình mặc định.');
    }
  }

  get(): AppSettings {
    return { ...this.settings };
  }

  update(patch: Partial<AppSettings>): AppSettings {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      console.warn('[Settings] Không lưu được localStorage.');
    }
    return this.get();
  }

  reset(): AppSettings {
    return this.update({ ...DEFAULT_SETTINGS });
  }
}
