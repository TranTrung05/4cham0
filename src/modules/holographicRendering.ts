/**
 * Holographic Rendering (module 14/18) — vật liệu + highlight hologram + hậu kỳ (thật, Phase 2).
 * Re-export các hàm từ core/hologram.ts dưới tên module, cộng thêm class tiện ích nối
 * tới Viewer để điều khiển bloom / vật liệu thực / quét / chạy tàu từ UI.
 * UnrealBloomPass chạy thật qua EffectComposer trong Viewer (đã xong từ Phase 2).
 */
import * as THREE from 'three';
import {
  HOLO_BLUE,
  HOLO_CYAN,
  HOLO_DARK,
  HOLO_HOT,
  addEdges,
  applyHologramHighlight,
  holoMesh,
  makeGhostFrame,
  makeHologramMaterials,
  type HologramMaterials,
} from '../core/hologram';
import type { Viewer } from '../viewer/Viewer';

export { HOLO_BLUE, HOLO_CYAN, HOLO_DARK, HOLO_HOT, addEdges, applyHologramHighlight, holoMesh, makeGhostFrame, makeHologramMaterials };
export type { HologramMaterials };

export class HolographicRendering {
  constructor(private viewer?: Viewer) {}

  /** Tạo vật liệu hologram mới cho một linh kiện (mỗi linh kiện một cặp riêng). */
  createMaterials(): HologramMaterials {
    return makeHologramMaterials();
  }

  /** Highlight linh kiện được chọn / đang cầm / mặc định. */
  highlight(group: THREE.Group, state: 'default' | 'selected' | 'held'): void {
    applyHologramHighlight(group, state);
  }

  /** Bật/tắt hiệu ứng bloom hậu kỳ (UnrealBloomPass). */
  setBloomEnabled(enabled: boolean): void {
    this.viewer?.setBloomEnabled(enabled);
  }

  isBloomEnabled(): boolean {
    return this.viewer?.isBloomEnabled() ?? false;
  }

  /** Bật/tắt chế độ xem thực (vật liệu chuẩn thay cho hologram). */
  setRealMaterialMode(enabled: boolean): void {
    this.viewer?.setRealMaterialMode(enabled);
  }

  isRealMaterialMode(): boolean {
    return this.viewer?.isRealMaterialMode() ?? false;
  }

  /** Kích hoạt một lượt quét qua mô hình; false nếu đang quét hoặc chưa có mô hình. */
  triggerScan(): boolean {
    return this.viewer?.triggerScan() ?? false;
  }

  /** Bật/tắt chạy tàu (tàu) hoặc trình diễn xoay (mô hình khác). Trả về trạng thái mới. */
  toggleRun(): boolean {
    return this.viewer?.toggleRun() ?? false;
  }

  isRunning(): boolean {
    return this.viewer?.isRunning() ?? false;
  }
}
