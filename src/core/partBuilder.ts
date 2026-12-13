/**
 * PartBuilder — dựng một linh kiện chi tiết từ nhiều khối hình học thủ tục.
 *
 * - Gộp mọi khối cùng "look" thành một mesh, mọi viền thành một LineSegments, nên
 *   linh kiện vài chục chi tiết vẫn chỉ tốn vài draw call.
 * - Thêm lớp che khuất (chỉ ghi độ sâu) để nét phía sau không lộ qua thân: hologram
 *   đọc ra khối đặc thay vì rối dây.
 * - Mỗi look mang màu thật riêng (mesh.userData.look) cho "Chế độ xem thực".
 */
import * as THREE from 'three';
import { makeSolidHologramMaterials, type SolidHologramMaterials } from './hologram';
import type { Vec3 } from './types';

/** Màu + chất liệu của một nhóm chi tiết ở "Chế độ xem thực". */
export interface PartLook {
  color: number;
  metalness?: number;
  roughness?: number;
  /** Màu tự phát sáng (đèn LED, mắt robot…). */
  emissive?: number;
  /** < 1: vật liệu trong suốt (kính) — không che khuất và không chặn chọn linh kiện. */
  opacity?: number;
}

export interface AddOptions {
  p?: Vec3;
  r?: Vec3;
  s?: Vec3;
  q?: THREE.Quaternion;
  /** Ngưỡng góc (độ) để vẽ viền; false = không vẽ. Mặc định 25. */
  edge?: number | false;
  /** Viền mờ cho chi tiết phụ, tránh rối mắt. */
  dim?: boolean;
}

function mergePositions(list: THREE.BufferGeometry[], names: string[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  for (const name of names) {
    const arrays = list.map((g) => g.getAttribute(name).array as Float32Array);
    const out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let offset = 0;
    for (const a of arrays) {
      out.set(a, offset);
      offset += a.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  list.forEach((g) => g.dispose());
  return merged;
}

export class PartBuilder {
  private solids = new Map<PartLook, THREE.BufferGeometry[]>();
  private bright: THREE.BufferGeometry[] = [];
  private dim: THREE.BufferGeometry[] = [];

  constructor(readonly materials: SolidHologramMaterials = makeSolidHologramMaterials()) {}

  add(geometry: THREE.BufferGeometry, look: PartLook, options: AddOptions = {}): this {
    const q = options.q ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(...(options.r ?? [0, 0, 0])));
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...(options.p ?? [0, 0, 0])),
      q,
      new THREE.Vector3(...(options.s ?? [1, 1, 1])),
    );
    if (options.edge !== false) {
      const edges = new THREE.EdgesGeometry(geometry, options.edge ?? 25);
      // Khối trơn không có cạnh gấp thì EdgesGeometry rỗng — bỏ qua.
      if (edges.getAttribute('position')?.count) (options.dim ? this.dim : this.bright).push(edges.applyMatrix4(matrix));
    }
    const solid = geometry.index ? geometry.toNonIndexed() : geometry;
    if (solid !== geometry) geometry.dispose();
    solid.applyMatrix4(matrix);
    const bucket = this.solids.get(look);
    if (bucket) bucket.push(solid);
    else this.solids.set(look, [solid]);
    return this;
  }

  build(): THREE.Group {
    const group = new THREE.Group();
    for (const [look, list] of this.solids) {
      const geometry = mergePositions(list, ['position', 'normal']);
      const mesh = new THREE.Mesh(geometry, this.materials.fill);
      mesh.userData.look = look;
      group.add(mesh);
      if ((look.opacity ?? 1) < 1) {
        mesh.raycast = () => undefined;
        continue;
      }
      const occluder = new THREE.Mesh(geometry, this.materials.occluder);
      occluder.userData.occluder = true;
      occluder.raycast = () => undefined;
      occluder.renderOrder = -1;
      group.add(occluder);
    }
    if (this.bright.length) {
      group.add(new THREE.LineSegments(mergePositions(this.bright, ['position']), this.materials.edge));
    }
    if (this.dim.length) {
      group.add(new THREE.LineSegments(mergePositions(this.dim, ['position']), this.materials.edgeDim));
    }
    return group;
  }
}

/* ---------- Khối dựng sẵn ---------- */

export function box(w: number, h: number, d: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d);
}

export function cyl(rTop: number, rBottom: number, h: number, segments = 20): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(rTop, rBottom, h, segments);
}

/** Hộp vát cạnh — vỏ máy/giáp trông thật hơn hộp vuông. */
export function chamferBox(w: number, h: number, d: number, chamfer = 0.03): THREE.BufferGeometry {
  // Vát quá 1/4 cạnh sẽ làm biên dạng tự cắt, nên giới hạn theo kích thước khối.
  const c = Math.min(chamfer, w * 0.22, h * 0.22, d * 0.45);
  const a = w / 2 - c;
  const b = h / 2 - c;
  const shape = new THREE.Shape();
  shape.moveTo(-a + c, -b);
  shape.lineTo(a - c, -b);
  shape.lineTo(a, -b + c);
  shape.lineTo(a, b - c);
  shape.lineTo(a - c, b);
  shape.lineTo(-a + c, b);
  shape.lineTo(-a, b - c);
  shape.lineTo(-a, -b + c);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * c,
    bevelEnabled: true,
    bevelThickness: c,
    bevelSize: c,
    bevelSegments: 1,
    steps: 1,
  });
  geometry.translate(0, 0, -(d - 2 * c) / 2);
  return geometry;
}

/** Thu nhỏ dần đáy khối theo trục Y (bottom = tỉ lệ tại đáy so với đỉnh). */
export function taper(geometry: THREE.BufferGeometry, bottom: number): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox as THREE.Box3;
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = bottom + (1 - bottom) * ((pos.getY(i) - min.y) / (max.y - min.y));
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Ống chạy theo đường cong với bán kính thay đổi (sừng, đuôi, dây cáp). */
export function taperedTube(
  points: Vec3[],
  radius: (u: number) => number,
  segments = 24,
  radial = 8,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const geometry = new THREE.TubeGeometry(curve, segments, 1, radial, false);
  const pos = geometry.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const center = curve.getPointAt(i / segments);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(radius(i / segments)).add(center);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Tấm mỏng theo đường viền 2D (vây, bờm, cánh quạt), nằm trong mặt phẳng XY. */
export function plate(outline: Array<[number, number]>, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}
