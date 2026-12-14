/**
 * Giải phóng bộ nhớ GPU của một nhánh Three.js đã gỡ khỏi scene.
 * Gỡ khỏi scene không tự xóa buffer/vật liệu: thiếu bước này thì mỗi vật thể sinh ra
 * rồi bỏ đi đều để lại rác trên GPU.
 */
import type * as THREE from 'three';

/** Đánh dấu geometry dùng chung (cache): disposeObject sẽ bỏ qua. */
export function markShared<T extends THREE.BufferGeometry>(geometry: T): T {
  geometry.userData.shared = true;
  return geometry;
}

/** Xóa geometry riêng và vật liệu của cả nhánh. Texture được giữ (các nơi gọi dùng texture cache). */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    const { geometry, material } = child as Partial<THREE.Mesh>;
    if (geometry && !geometry.userData.shared) geometry.dispose();
    for (const m of Array.isArray(material) ? material : [material]) m?.dispose();
  });
}
