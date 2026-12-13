/**
 * Holographic Rendering — vật liệu + highlight theo concept hologram (master prompt §§1, 8).
 * - Mặc định: thân đen / đen bán trong suốt, viền cyan phát sáng (#5fe3ff).
 * - Được chọn: thân xanh dương phát sáng, viền cam nhấn (#ffb347) — đúng file tham khảo tàu.
 * Không dùng ảnh 2D; mọi linh kiện đều là mesh hình học thủ tục + EdgesGeometry.
 */
import * as THREE from 'three';

export const HOLO_CYAN = 0x5fe3ff;
export const HOLO_BLUE = 0x2f7bff;
export const HOLO_HOT = 0xffb347;
export const HOLO_DARK = 0x0a2550;

export interface HologramMaterials {
  fill: THREE.MeshBasicMaterial;
  edge: THREE.LineBasicMaterial;
}

/** Tạo cặp vật liệu hologram cho một linh kiện. Mỗi linh kiện có vật liệu riêng để highlight độc lập. */
export function makeHologramMaterials(): HologramMaterials {
  const fill = new THREE.MeshBasicMaterial({
    color: HOLO_CYAN,
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const edge = new THREE.LineBasicMaterial({
    color: HOLO_CYAN,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return { fill, edge };
}

export interface SolidHologramMaterials extends HologramMaterials {
  /** Viền mờ cho chi tiết phụ. */
  edgeDim: THREE.LineBasicMaterial;
  /** Chỉ ghi độ sâu: che nét phía sau, không tô màu. */
  occluder: THREE.MeshBasicMaterial;
}

/**
 * Vật liệu hologram "khối đặc" cho PartBuilder: fill sáng dần ở rìa khối (Fresnel, tính
 * từ đạo hàm vị trí nên không cần đèn), cộng lớp che khuất để nét phía sau không lộ ra.
 */
export function makeSolidHologramMaterials(): SolidHologramMaterials {
  const { fill, edge } = makeHologramMaterials();
  fill.side = THREE.FrontSide;
  fill.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHoloView;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHoloView = -mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHoloView;')
      .replace(
        '#include <opaque_fragment>',
        `vec3 holoN = normalize(cross(dFdx(vHoloView), dFdy(vHoloView)));
        float holoRim = 1.0 - abs(dot(holoN, normalize(vHoloView)));
        diffuseColor.a *= 0.7 + 2.2 * holoRim * holoRim;
        #include <opaque_fragment>`,
      );
  };
  fill.customProgramCacheKey = () => 'holo-solid';
  const edgeDim = edge.clone();
  edgeDim.userData.opacityScale = 0.32;
  edgeDim.opacity = edge.opacity * 0.32;
  const occluder = new THREE.MeshBasicMaterial({
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  return { fill, edge, edgeDim, occluder };
}

/** Hệ số mờ riêng của vật liệu viền phụ (1 với vật liệu thường). */
export function edgeOpacityScale(material: THREE.Material): number {
  return (material.userData.opacityScale as number | undefined) ?? 1;
}

/** Bọc một geometry thành mesh hologram (fill + viền EdgesGeometry). */
export function holoMesh(
  geometry: THREE.BufferGeometry,
  materials: HologramMaterials,
  edgeThreshold = 20,
): THREE.Group {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, materials.fill);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, edgeThreshold),
    materials.edge,
  );
  group.add(mesh, edges);
  return group;
}

/** Vẽ viền cho một mesh có sẵn (dùng khi geometry đã được build sẵn). */
export function addEdges(
  mesh: THREE.Mesh,
  materials: HologramMaterials,
  edgeThreshold = 20,
): void {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, edgeThreshold), materials.edge);
  mesh.add(edges);
}

/**
 * Đổi trạng thái highlight của một linh kiện.
 * - selected: fill xanh dương đậm hơn + viền cam (theo file tham khảo tàu).
 * - held: đang cầm kéo (Phase 3) — viền cam đậm hơn.
 * - mặc định: fill mờ + viền cyan.
 */
export function applyHologramHighlight(
  group: THREE.Group,
  state: 'default' | 'selected' | 'held',
): void {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material && (mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = state === 'selected' ? 0.28 : state === 'held' ? 0.18 : 0.07;
      mat.color.setHex(state === 'default' ? HOLO_CYAN : HOLO_BLUE);
    }
    const line = child as THREE.LineSegments;
    if (line.isLineSegments && line.material && (line.material as THREE.LineBasicMaterial).isLineBasicMaterial) {
      const mat = line.material as THREE.LineBasicMaterial;
      mat.color.setHex(state === 'default' ? HOLO_CYAN : HOLO_HOT);
      mat.opacity = (state === 'default' ? 0.85 : 1) * edgeOpacityScale(mat);
    }
  });
}

/**
 * Highlight Smart Snap của linh kiện đang kéo (Phase 3):
 * - ok: khớp đúng — xanh lá (đạt ngưỡng hút, đúng loại, đúng hướng, đúng thứ tự).
 * - warn: gần đúng nhưng chưa gắn được (sai hướng / sai thứ tự) — vàng/cam.
 * - bad: sai đích / sai loại — đỏ.
 * - none: không gần đích nào — giữ nguyên (Viewer tự khôi phục trạng thái chọn/mặc định).
 */
export function applySnapHighlight(group: THREE.Group, state: 'ok' | 'warn' | 'bad' | 'none'): void {
  if (state === 'none') return;
  const fillColor = state === 'ok' ? 0x22c55e : state === 'warn' ? 0xf59e0b : 0xfb7185;
  const edgeColor = fillColor;
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.material && (mesh.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.3;
      mat.color.setHex(fillColor);
    }
    const line = child as THREE.LineSegments;
    if (line.isLineSegments && line.material && (line.material as THREE.LineBasicMaterial).isLineBasicMaterial) {
      const mat = line.material as THREE.LineBasicMaterial;
      mat.color.setHex(edgeColor);
      mat.opacity = edgeOpacityScale(mat);
    }
  });
}

/**
 * Khung ghost wireframe mờ tại vị trí đích — gợi ý vị trí lắp ghép (kế thừa scene-dragon.js).
 * Phase 3 (Assembly Engine) dùng để hiển thị khi linh kiện chưa lắp; Phase 1 chỉ cung cấp hàm.
 */
export function makeGhostFrame(size: [number, number, number], position: [number, number, number]): THREE.Mesh {
  const ghost = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    new THREE.MeshBasicMaterial({
      color: HOLO_CYAN,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    }),
  );
  ghost.position.set(position[0], position[1], position[2]);
  return ghost;
}
