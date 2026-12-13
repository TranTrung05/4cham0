/**
 * Nhóm A — Tàu cao tốc (master prompt §8, quyết định D1).
 * Port từ file tham khảo docs/Hologram_tau_cao_toc.html (Three.js r128, single-file)
 * sang module TypeScript + three qua npm. Giữ nguyên kích thước, vị trí, mô tả gốc;
 * chỉ thay vật liệu r128 bằng vật liệu hologram dùng chung (core/hologram.ts).
 *
 * Thành phần: mũi tàu, toa đầu, toa giữa, toa đuôi, 6 giá chuyển hướng (bogie),
 * cần lấy điện (pantograph), đường ray. Mỗi thành phần là một Group riêng, chọn được.
 */
import * as THREE from 'three';
import { holoMesh, makeHologramMaterials, type HologramMaterials } from '../core/hologram';
import type { BuiltComponent, BuiltModel, ComponentSpec } from '../core/types';

function connector(
  id: string,
  type: string,
  position: [number, number, number],
  compatibleWith: string[],
  description: string,
) {
  return { id, type, position, compatibleWith, description };
}

export const TRAIN_SPECS: ComponentSpec[] = [
  {
    id: 'train-nose', modelId: 'train', name: 'nose', displayName: 'Mũi tàu',
    aliases: ['mũi tàu', 'đầu tàu', 'mũi'],
    description:
      'Mũi dài và thuôn giúp giảm lực cản không khí và giảm sóng áp suất khi tàu lao vào hầm ở tốc độ cao, vốn gây ra tiếng nổ ở cửa hầm.',
    position: [6.35, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [7.95, 0.6, 0], scatteredRotationY: 0,
    connectors: [connector('nose-coupling', 'car-coupling', [-1.5, 0.8, 0], ['train-head'], 'Khớp nối mũi tàu với toa đầu')],
    required: true, assemblyOrder: 3, compatibleWith: ['train-head'], tags: ['khí động học'],
  },
  {
    id: 'train-nose-tail', modelId: 'train', name: 'nose', displayName: 'Mũi toa đuôi',
    aliases: ['mũi toa đuôi', 'mũi sau'],
    description:
      'Mũi toa đuôi đối xứng với mũi tàu để đoàn tàu chạy được cả hai chiều mà không cần quay đầu ở ga cuối.',
    position: [-6.35, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-7.95, 0.6, 0], scatteredRotationY: 0,
    connectors: [connector('nose-tail-coupling', 'car-coupling', [1.5, 0.8, 0], ['train-tail'], 'Khớp nối mũi toa đuôi với toa đuôi')],
    required: true, assemblyOrder: 3, compatibleWith: ['train-tail'], tags: ['khí động học'],
  },
  {
    id: 'train-head', modelId: 'train', name: 'head', displayName: 'Toa đầu & buồng lái',
    aliases: ['toa đầu', 'buồng lái', 'toa lái'],
    description:
      'Chứa buồng lái và thiết bị tín hiệu trên tàu. Thiết bị này liên tục nhận giới hạn tốc độ từ hệ thống điều khiển chạy tàu và tự phanh khi lái tàu vượt ngưỡng.',
    position: [4.35, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [6.15, 0, 0], scatteredRotationY: 0,
    connectors: [
      connector('head-coupling-front', 'car-coupling', [2, 0.8, 0], ['train-nose'], 'Khớp nối toa đầu với mũi tàu'),
      connector('head-coupling-rear', 'car-coupling', [-2, 0.8, 0], ['train-mid'], 'Khớp nối toa đầu với toa giữa'),
      connector('head-bogie-front', 'bogie-mount', [1.3, 0.1, 0], ['train-bogie-head-front'], 'Gá lắp giá chuyển hướng trước'),
      connector('head-bogie-rear', 'bogie-mount', [-1.3, 0.1, 0], ['train-bogie-head-rear'], 'Gá lắp giá chuyển hướng sau'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['train-nose', 'train-mid', 'train-bogie-head-front', 'train-bogie-head-rear'], tags: ['điều khiển'],
  },
  {
    id: 'train-mid', modelId: 'train', name: 'mid', displayName: 'Toa giữa',
    aliases: ['toa giữa', 'toa hành khách'],
    description:
      'Tàu cao tốc thường là đoàn tàu động lực phân tán (EMU): động cơ kéo đặt dưới sàn nhiều toa thay vì dồn vào một đầu máy, nên tăng tốc nhanh và bám ray tốt hơn.',
    position: [0, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 1.5, 0], scatteredRotationY: 0,
    connectors: [
      connector('mid-coupling-front', 'car-coupling', [2.2, 0.8, 0], ['train-head'], 'Khớp nối toa giữa với toa đầu'),
      connector('mid-coupling-rear', 'car-coupling', [-2.2, 0.8, 0], ['train-tail'], 'Khớp nối toa giữa với toa đuôi'),
      connector('mid-bogie-front', 'bogie-mount', [1.5, 0.1, 0], ['train-bogie-mid-front'], 'Gá lắp giá chuyển hướng trước'),
      connector('mid-bogie-rear', 'bogie-mount', [-1.5, 0.1, 0], ['train-bogie-mid-rear'], 'Gá lắp giá chuyển hướng sau'),
      connector('mid-roof', 'roof-mount', [0.6, 1.35, 0], ['train-panto'], 'Gá lắp cần lấy điện trên nóc toa'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['train-head', 'train-tail', 'train-bogie-mid-front', 'train-bogie-mid-rear', 'train-panto'], tags: ['hành khách'],
  },
  {
    id: 'train-tail', modelId: 'train', name: 'tail', displayName: 'Toa đuôi',
    aliases: ['toa đuôi', 'toa cuối'],
    description: 'Đối xứng với toa đầu để đoàn tàu chạy được cả hai chiều mà không cần quay đầu ở ga cuối.',
    position: [-4.35, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-6.15, 0, 0], scatteredRotationY: 0,
    connectors: [
      connector('tail-coupling-front', 'car-coupling', [2, 0.8, 0], ['train-mid'], 'Khớp nối toa đuôi với toa giữa'),
      connector('tail-coupling-rear', 'car-coupling', [-2, 0.8, 0], ['train-nose-tail'], 'Khớp nối toa đuôi với mũi toa đuôi'),
      connector('tail-bogie-front', 'bogie-mount', [1.3, 0.1, 0], ['train-bogie-tail-front'], 'Gá lắp giá chuyển hướng trước'),
      connector('tail-bogie-rear', 'bogie-mount', [-1.3, 0.1, 0], ['train-bogie-tail-rear'], 'Gá lắp giá chuyển hướng sau'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['train-mid', 'train-nose-tail', 'train-bogie-tail-front', 'train-bogie-tail-rear'], tags: ['điều khiển'],
  },
  {
    id: 'train-panto', modelId: 'train', name: 'panto', displayName: 'Cần lấy điện',
    aliases: ['cần lấy điện', 'pantograph', 'cần điện'],
    description: 'Tì lên dây tiếp xúc phía trên để nhận điện xoay chiều 25 kV. Lực tì phải ổn định để không phát hồ quang khi tàu chạy nhanh.',
    position: [0.6, 1.35, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0.6, 2.55, 0], scatteredRotationY: 0,
    connectors: [connector('panto-base', 'roof-mount', [0, 0, 0], ['train-mid'], 'Chân đế cần lấy điện gắn nóc toa giữa')],
    required: true, assemblyOrder: 3, compatibleWith: ['train-mid'], tags: ['cấp điện'],
  },
  {
    id: 'train-track', modelId: 'train', name: 'track', displayName: 'Đường ray bản',
    aliases: ['đường ray', 'ray', 'đường sắt'],
    description: 'Ray hàn liền đặt trên tấm bê tông thay cho đá ba-lát, giữ hình học tuyến chính xác khi tàu chạy trên 300 km/h.',
    position: [0, 0, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 0, 0], scatteredRotationY: 0,
    connectors: [connector('rail-wheel', 'rail-wheel', [0, 0.02, 0.165], ['train-bogie-head-front', 'train-bogie-head-rear', 'train-bogie-mid-front', 'train-bogie-mid-rear', 'train-bogie-tail-front', 'train-bogie-tail-rear'], 'Ray tiếp xúc bánh xe giá chuyển hướng')],
    required: true, assemblyOrder: 0, compatibleWith: ['train-bogie-head-front', 'train-bogie-head-rear', 'train-bogie-mid-front', 'train-bogie-mid-rear', 'train-bogie-tail-front', 'train-bogie-tail-rear'], tags: ['hạ tầng'],
  },
];

const BOGIE_DEFS: Array<{ id: string; displayName: string; position: [number, number, number]; carId: string }> = [
  { id: 'train-bogie-head-front', displayName: 'Giá chuyển hướng — toa đầu (trước)', position: [5.65, 0, 0], carId: 'train-head' },
  { id: 'train-bogie-head-rear', displayName: 'Giá chuyển hướng — toa đầu (sau)', position: [3.05, 0, 0], carId: 'train-head' },
  { id: 'train-bogie-mid-front', displayName: 'Giá chuyển hướng — toa giữa (trước)', position: [1.5, 0, 0], carId: 'train-mid' },
  { id: 'train-bogie-mid-rear', displayName: 'Giá chuyển hướng — toa giữa (sau)', position: [-1.5, 0, 0], carId: 'train-mid' },
  { id: 'train-bogie-tail-front', displayName: 'Giá chuyển hướng — toa đuôi (trước)', position: [-3.05, 0, 0], carId: 'train-tail' },
  { id: 'train-bogie-tail-rear', displayName: 'Giá chuyển hướng — toa đuôi (sau)', position: [-5.65, 0, 0], carId: 'train-tail' },
];

for (const bogie of BOGIE_DEFS) {
  TRAIN_SPECS.push({
    id: bogie.id, modelId: 'train', name: 'bogie', displayName: bogie.displayName,
    aliases: ['giá chuyển hướng', 'bogie', 'bánh xe'],
    description: 'Cụm bánh xe, lò xo và giảm chấn đỡ thân toa. Ở tốc độ cao, nó phải chống dao động lắc ngang và mang theo phanh đĩa.',
    position: bogie.position, rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [bogie.position[0], -1.1, 0], scatteredRotationY: 0,
    connectors: [
      connector('bogie-car-mount', 'bogie-mount', [0, 0.27, 0], [bogie.carId], 'Gá lắp lên thân toa'),
      connector('bogie-rail', 'rail-wheel', [0, 0.02, 0.165], ['train-track'], 'Bánh xe tiếp xúc ray'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: [bogie.carId, 'train-track'], tags: ['cơ khí'],
  });
}

/* ---------- Hình học (port từ file tham khảo) ---------- */

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const a = w / 2;
  s.moveTo(-a + r, 0);
  s.lineTo(a - r, 0);
  s.quadraticCurveTo(a, 0, a, r);
  s.lineTo(a, h - r);
  s.quadraticCurveTo(a, h, a - r, h);
  s.lineTo(-a + r, h);
  s.quadraticCurveTo(-a, h, -a, h - r);
  s.lineTo(-a, r);
  s.quadraticCurveTo(-a, 0, -a + r, 0);
  return s;
}

function lineSegments(points: number[], materials: HologramMaterials): THREE.LineSegments {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geometry, materials.edge);
}

/** Thân toa: tiết diện bo tròn extrude theo chiều dài + vòng gân + cửa sổ (đúng file tham khảo). */
function buildCarBody(length: number, materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  const shape = roundedRectShape(1, 1.1, 0.32);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 6 });
  geo.rotateY(Math.PI / 2);
  geo.translate(-length / 2, 0.25, 0);
  group.add(holoMesh(geo, materials, 20));

  const ring = shape.getPoints(6).map((p) => new THREE.Vector3(0, p.y + 0.25, -p.x));
  for (let x = -length / 2 + 1; x < length / 2; x += 1) {
    const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring), materials.edge);
    loop.position.x = x;
    group.add(loop);
  }

  const w: number[] = [];
  for (const z of [-0.505, 0.505]) {
    for (let x = -length / 2 + 0.35; x < length / 2 - 0.4; x += 0.55) {
      const a = x, b = x + 0.34, y0 = 0.95, y1 = 1.15;
      w.push(a, y0, z, b, y0, z, b, y0, z, b, y1, z, b, y1, z, a, y1, z, a, y1, z, a, y0, z);
    }
    w.push(-length / 2, 0.72, z, length / 2, 0.72, z);
  }
  group.add(lineSegments(w, materials));
  return group;
}

function buildNose(materials: HologramMaterials): THREE.Group {
  const geo = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  geo.rotateZ(-Math.PI / 2);
  geo.scale(3, 0.55, 0.5);
  geo.translate(0, 0.8, 0);
  const group = holoMesh(geo, materials, 9);
  const ws: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = -0.9 + (1.8 * i) / 16;
    ws.push(new THREE.Vector3(0.9 + 0.25 * Math.cos(t * 1.6), 1.12 + 0.12 * Math.cos(t * 1.7), 0.34 * Math.sin(t)));
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ws), materials.edge));
  return group;
}

function buildBogie(materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  const frame = holoMesh(new THREE.BoxGeometry(1, 0.14, 0.62), materials, 30);
  frame.position.y = 0.2;
  group.add(frame);
  for (const dx of [-0.32, 0.32]) {
    for (const dz of [-0.3, 0.3]) {
      const wheel = holoMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 18), materials, 30);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(dx, 0.14, dz);
      group.add(wheel);
    }
  }
  return group;
}

function buildPanto(materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  group.add(
    lineSegments(
      [-0.35, 0, 0, 0, 0.42, 0, 0, 0.42, 0, 0.3, 0.05, 0, 0.3, 0.05, 0, 0.05, 0.42, 0, -0.35, 0, 0.2, 0, 0.42, 0.2, -0.35, 0, -0.2, 0, 0.42, -0.2],
      materials,
    ),
  );
  const top = holoMesh(new THREE.BoxGeometry(0.12, 0.04, 0.8), materials);
  top.position.y = 0.45;
  group.add(top);
  const base = holoMesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), materials);
  base.position.y = 0.02;
  group.add(base);
  return group;
}

function buildTrack(materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  for (const z of [-0.165, 0.165]) {
    const rail = holoMesh(new THREE.BoxGeometry(16, 0.04, 0.05), materials);
    rail.position.set(0, 0.02, z);
    group.add(rail);
  }
  const slab = holoMesh(new THREE.BoxGeometry(16, 0.05, 0.7), materials);
  slab.position.y = -0.03;
  group.add(slab);
  // Tà vẹt: hộp mỏng (raycast được) thay cho line như bản gốc.
  for (let x = -8; x <= 8; x += 0.5) {
    const sleeper = holoMesh(new THREE.BoxGeometry(0.08, 0.02, 0.6), materials);
    sleeper.position.set(x, 0, 0);
    group.add(sleeper);
  }
  return group;
}

function buildComponentGroup(spec: ComponentSpec): THREE.Group {
  const materials = makeHologramMaterials();
  let inner: THREE.Group;
  switch (spec.name) {
    case 'nose':
      inner = buildNose(materials);
      break;
    case 'head':
      inner = buildCarBody(4, materials);
      break;
    case 'mid':
      inner = buildCarBody(4.4, materials);
      break;
    case 'tail':
      inner = buildCarBody(4, materials);
      break;
    case 'bogie':
      inner = buildBogie(materials);
      break;
    case 'panto':
      inner = buildPanto(materials);
      break;
    case 'track':
      inner = buildTrack(materials);
      break;
    default:
      inner = new THREE.Group();
  }
  // Mũi toa đuôi đối xứng: lật theo trục X (đúng file tham khảo: car('tail', …, flip=true)).
  if (spec.id === 'train-nose-tail') {
    inner.scale.x = -1;
  }
  const group = new THREE.Group();
  group.add(inner);
  group.position.set(spec.position[0], spec.position[1], spec.position[2]);
  group.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
  group.userData.componentId = spec.id;
  return group;
}

export function buildTrain(): BuiltModel {
  const root = new THREE.Group();
  root.scale.setScalar(0.55);
  const components: BuiltComponent[] = TRAIN_SPECS.map((spec) => {
    const group = buildComponentGroup(spec);
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'train', root, components };
}
