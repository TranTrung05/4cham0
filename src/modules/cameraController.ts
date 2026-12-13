/**
 * Camera & Movement Controller (module 13/18) — điều khiển camera (thật, Phase 2).
 * Bọc OrbitControls qua Viewer: về góc nhìn gốc, xoay trái/phải (theo lệnh MOVE_LEFT /
 * MOVE_RIGHT của scene-dragon.js), bật/tắt tự xoay, góc nhìn đặt sẵn trước/sau/trái/
 * phải/trên/dưới, tập trung vào linh kiện đang chọn, phóng to/thu nhỏ bằng nút.
 * Di chuyển WASD + chế độ Top View tự do thuộc Phase 6 (Movement & Presentation).
 */
import type { ViewPreset } from '../core/types';
import type { Viewer } from '../viewer/Viewer';

export class CameraController {
  constructor(private viewer: Viewer) {}

  resetView(): void {
    this.viewer.resetView();
  }

  setAutoRotate(enabled: boolean, speed?: number): void {
    this.viewer.setAutoRotate(enabled, speed);
  }

  /** Xoay camera quanh trục Y qua tâm nhìn (dùng cho lệnh MOVE_LEFT / MOVE_RIGHT). */
  orbitBy(angleRadians: number): void {
    this.viewer.orbitCamera(angleRadians);
  }

  /** Chuyển góc nhìn đặt sẵn (trước/sau/trái/phải/trên/dưới). */
  setViewPreset(preset: ViewPreset): void {
    this.viewer.setViewPreset(preset);
  }

  /** Tập trung camera vào linh kiện đang chọn; false nếu chưa chọn linh kiện nào. */
  focusSelected(): boolean {
    return this.viewer.focusSelected();
  }

  /** Phóng to một nấc (lại gần tâm nhìn 20%). */
  zoomIn(): void {
    this.viewer.zoomBy(0.8);
  }

  /** Thu nhỏ một nấc (ra xa tâm nhìn 25%). */
  zoomOut(): void {
    this.viewer.zoomBy(1.25);
  }
}
