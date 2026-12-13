/**
 * Mode Status (Phase 12 — Item 2).
 * Logic THUẦN (không phụ thuộc DOM) nên unit-test được bằng Node: pill chế độ
 * luôn hiển thị ở topbar, tiến độ lắp ráp, gợi ý theo chế độ, hiển thị tốc độ.
 *
 * Thứ tự ưu tiên khi xác định chế độ (chế độ nào cũng chỉ có một pill):
 * Trình chiếu > Cử chỉ tay > Đã tách lớp > Lắp ráp > Xem mô hình.
 * - Trình chiếu: đang chạy Presentation Mode (kịch bản 8 bước).
 * - Cử chỉ tay: camera cử chỉ / tay giả lập đang chạy (kể cả khi đang trình
 *   chiếu? không — trình chiếu thắng vì nó che toàn màn hình).
 * - Đã tách lớp: mô hình đang tách (assembled < total).
 * - Lắp ráp: người dùng đang ở ý định lắp ráp (mở ở chế độ assemble / bấm
 *   công cụ Di chuyển / bắt đầu kéo) mà mô hình đã lắp đủ.
 * - Xem mô hình: mặc định (mở xem trước, đã lắp đủ, không cử chỉ/trình chiếu).
 */
export type AppMode = 'view' | 'assemble' | 'exploded' | 'presenting' | 'gesture';

export interface ModeMeta {
  label: string;
  /** Màu pill (nền + viền) — mỗi chế độ một màu riêng, nhận ra ngay. */
  color: string;
  /** Gợi ý chỉ liên quan chế độ hiện tại (hiện ở hint bar dưới khung 3D). */
  hints: string[];
}

export const MODE_META: Record<AppMode, ModeMeta> = {
  view: {
    label: 'Xem mô hình',
    color: '#5fe3ff',
    hints: ['Kéo để xoay 360°', 'Cuộn để zoom', 'Chuột phải để pan', 'Nhấn vào linh kiện để chọn'],
  },
  assemble: {
    label: 'Lắp ráp',
    color: '#ffb347',
    hints: ['Kéo linh kiện về gần đích', 'Socket tương thích sáng xanh lá', 'Thả vào vùng hút để lắp khớp', 'Sai vị trí hiện đỏ — không lắp được'],
  },
  exploded: {
    label: 'Đã tách lớp',
    color: '#c084fc',
    hints: ['Kéo linh kiện về gần đích', 'Socket tương thích sáng xanh lá', 'Bấm “Lắp ráp” để lắp lại toàn bộ', 'Nhấn đúp vào linh kiện để xem chi tiết'],
  },
  presenting: {
    label: 'Trình chiếu',
    color: '#34d399',
    hints: ['← / → chuyển bước', 'Space tạm dừng / tiếp tục', 'Esc thoát trình chiếu'],
  },
  gesture: {
    label: 'Cử chỉ tay',
    color: '#f472b6',
    hints: ['Chỉ 1 ngón để trỏ / chọn', 'Nắm tay rồi xòe 5 ngón để tách lớp', 'Giơ Shaka (cái + út) để lắp ráp lại', 'Tay phải nằm trong khung nét đứt'],
  },
};

export interface ModeInputs {
  presenting: boolean;
  gestureActive: boolean;
  exploded: boolean;
  assemblyIntent: boolean;
}

export function resolveAppMode(inputs: ModeInputs): AppMode {
  if (inputs.presenting) return 'presenting';
  if (inputs.gestureActive) return 'gesture';
  if (inputs.exploded) return 'exploded';
  if (inputs.assemblyIntent) return 'assemble';
  return 'view';
}

export function getModeMeta(mode: AppMode): ModeMeta {
  return MODE_META[mode];
}

/** Chuỗi tiến độ lắp ráp hiển thị cạnh pill chế độ, vd: "Đã lắp 8/13". */
export function formatAssemblyProgress(assembled: number, total: number): string {
  return `Đã lắp ${assembled}/${total}`;
}

/**
 * Chỉ hiện tốc độ khi tàu đang chạy thật (speed > 0). Các mô hình khác hoặc
 * khi đứng yên thì ẩn pill tốc độ (tránh chip "Tốc độ: 0 km/h" gây nhiễu).
 */
export function shouldShowSpeed(runMode: 'train' | 'showcase' | string, speedKmh: number, running: boolean): boolean {
  return runMode === 'train' && running && speedKmh > 0;
}
