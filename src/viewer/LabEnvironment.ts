/**
 * Môi trường phòng lab (theo scene-dragon.js _buildLabEnvironment + file tham khảo tàu):
 * nền xanh đêm, sương mù, lưới sàn, bàn thí nghiệm trung tâm, đèn ambient/directional/rim.
 * Hologram dùng MeshBasicMaterial nên không phụ thuộc đèn, nhưng đèn giữ lại cho các
 * module sau (Phase 2: vật liệu chuẩn cho chế độ xem thực) và cho khung ghost.
 */
import * as THREE from 'three';
import { makeGhostFrame } from '../core/hologram';
import type { ComponentSpec } from '../core/types';

export interface LabEnvironmentOptions {
  showGrid: boolean;
}

export class LabEnvironment {
  readonly group = new THREE.Group();
  private grid: THREE.GridHelper;
  private axes: THREE.AxesHelper;
  private ghostGroup = new THREE.Group();

  constructor(options: LabEnvironmentOptions) {
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.65);
    this.group.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(4.5, 8.5, 5.5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    this.group.add(dirLight);

    const rimLight = new THREE.PointLight(0x38bdf8, 1.2, 16);
    rimLight.position.set(-4, 4, -3);
    this.group.add(rimLight);

    this.grid = new THREE.GridHelper(18, 24, 0x1e3a5f, 0x111d33);
    this.grid.position.y = -0.85;
    this.grid.visible = options.showGrid;
    this.group.add(this.grid);

    // Trục tọa độ XYZ (X đỏ, Y xanh lá, Z xanh dương) — Phase 2: bật/tắt được từ UI.
    this.axes = new THREE.AxesHelper(3.2);
    // Đặt ở góc sau sàn, không phải gốc tọa độ, để trục Y không xuyên qua giữa mô hình.
    this.axes.position.set(-5.5, -0.84, -5.5);
    this.group.add(this.axes);

    // Bàn thí nghiệm trung tâm (mặt bàn y = 0) — theo scene-dragon.js.
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.16, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25 }),
    );
    tableTop.position.set(0, -0.08, 0);
    tableTop.receiveShadow = true;
    this.group.add(tableTop);

    const legGeo = new THREE.BoxGeometry(0.16, 0.75, 0.16);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
    for (const lx of [-3.1, 3.1]) {
      for (const lz of [-1.8, 1.8]) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx, -0.47, lz);
        this.group.add(leg);
      }
    }

    this.group.add(this.ghostGroup);
  }

  setShowGrid(show: boolean): void {
    this.grid.visible = show;
  }

  setShowAxes(show: boolean): void {
    this.axes.visible = show;
  }

  /**
   * Vẽ khung ghost wireframe tại vị trí đích của từng linh kiện — gợi ý vị trí lắp ghép.
   * Phase 3 (Assembly Engine) bật/tắt theo trạng thái; Phase 1 chỉ dựng sẵn, mặc định ẩn.
   */
  setGhostFrames(specs: ComponentSpec[], visible: boolean): void {
    this.ghostGroup.clear();
    if (!visible) return;
    for (const spec of specs) {
      const ghost = makeGhostFrame([1, 1, 1], spec.position);
      // Khung ghost theo kích thước xấp xỉ: dùng scale của spec nếu có, mặc định 1.
      ghost.scale.setScalar(typeof spec.scale === 'number' ? spec.scale : 1);
      this.ghostGroup.add(ghost);
    }
  }
}
