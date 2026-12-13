/**
 * Nhóm C — Cầu đường / Cầu Rồng. Dựng thủ tục theo dáng cầu Rồng thật ở Đà Nẵng: rồng
 * thép uốn sóng chạy giữa hai chiều xe, lượn lên thành vòm rồi chui xuống dưới mặt cầu,
 * đầu rồng hướng -X, đuôi xòe ở phía +X. Dáng cách điệu, không theo đúng tỉ lệ bản vẽ.
 * Cầu dài 6 đơn vị, mặt đường cao 1,03; mặt bàn ở y = 0.
 */
import * as THREE from 'three';
import { box, chamferBox, cyl, PartBuilder, plate, taper, taperedTube, type PartLook } from '../core/partBuilder';
import type { BuiltComponent, BuiltModel, ComponentSpec, Vec3 } from '../core/types';

function connector(id: string, type: string, position: Vec3, compatibleWith: string[], description: string) {
  return { id, type, position, compatibleWith, description };
}

export const BRIDGE_SPECS: ComponentSpec[] = [
  {
    id: 'bridge-pillars', modelId: 'bridge', name: 'pillars', displayName: 'Trụ cầu (4 trụ)',
    aliases: ['trụ cầu', 'trụ', 'cột cầu', 'móng cầu'],
    description: 'Bốn trụ chữ V trên bệ móng, truyền tải trọng của mặt cầu và vòm rồng xuống đất. Lắp đầu tiên.',
    position: [0, 0.38, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 0.38, 0], scatteredRotationY: 0,
    connectors: [
      connector('pillars-deck-1', 'deck-support', [-1.5, 0.45, 0], ['bridge-deck-1'], 'Đỡ mặt cầu 1'),
      connector('pillars-deck-2', 'deck-support', [1.5, 0.45, 0], ['bridge-deck-2'], 'Đỡ mặt cầu 2'),
    ],
    required: true, assemblyOrder: 0, compatibleWith: ['bridge-deck-1', 'bridge-deck-2'], tags: ['cầu'],
  },
  {
    id: 'bridge-deck-1', modelId: 'bridge', name: 'deck_1', displayName: 'Mặt cầu 1',
    aliases: ['mặt cầu 1', 'mặt cầu trái'],
    description: 'Nửa mặt cầu phía đầu rồng: dầm hộp, làn xe hai chiều, lan can và đèn đường. Nối với mặt cầu 2 ở giữa nhịp.',
    position: [-1.5, 0.95, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.85, 1.0, 1.35], scatteredRotationY: 0.12,
    connectors: [
      connector('deck-1-pillars', 'deck-support', [0, -0.12, 0], ['bridge-pillars'], 'Tựa lên trụ cầu'),
      connector('deck-1-deck-2', 'deck-joint', [1.5, 0, 0], ['bridge-deck-2'], 'Khớp nối với mặt cầu 2'),
      connector('deck-1-body', 'dragon-mount', [0, 0.1, 0], ['bridge-dragon-body'], 'Gối đỡ thân rồng'),
      connector('deck-1-cables', 'cable-anchor', [0.6, 0.1, 0], ['bridge-cables'], 'Neo dây treo'),
    ],
    required: true, assemblyOrder: 1,
    compatibleWith: ['bridge-pillars', 'bridge-deck-2', 'bridge-dragon-body', 'bridge-cables'], tags: ['cầu'],
  },
  {
    id: 'bridge-deck-2', modelId: 'bridge', name: 'deck_2', displayName: 'Mặt cầu 2',
    aliases: ['mặt cầu 2', 'mặt cầu phải'],
    description: 'Nửa mặt cầu phía đuôi rồng: dầm hộp, làn xe hai chiều, lan can và đèn đường. Nối với mặt cầu 1 ở giữa nhịp.',
    position: [1.5, 0.95, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [1.85, 1.0, 1.35], scatteredRotationY: -0.12,
    connectors: [
      connector('deck-2-pillars', 'deck-support', [0, -0.12, 0], ['bridge-pillars'], 'Tựa lên trụ cầu'),
      connector('deck-2-deck-1', 'deck-joint', [-1.5, 0, 0], ['bridge-deck-1'], 'Khớp nối với mặt cầu 1'),
      connector('deck-2-body', 'dragon-mount', [0, 0.1, 0], ['bridge-dragon-body'], 'Gối đỡ thân rồng'),
      connector('deck-2-cables', 'cable-anchor', [-0.6, 0.1, 0], ['bridge-cables'], 'Neo dây treo'),
    ],
    required: true, assemblyOrder: 1,
    compatibleWith: ['bridge-pillars', 'bridge-deck-1', 'bridge-dragon-body', 'bridge-cables'], tags: ['cầu'],
  },
  {
    id: 'bridge-dragon-body', modelId: 'bridge', name: 'dragon_body', displayName: 'Thân Rồng',
    aliases: ['thân rồng', 'thân', 'vòm rồng', 'vòm cầu'],
    description: 'Thân rồng bằng ống thép phủ vảy, uốn sóng. Đoạn vòm cao ở giữa vừa là thân rồng vừa là vòm chịu lực treo mặt cầu.',
    position: [0, 1.4, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 1.95, -0.5], scatteredRotationY: 0,
    connectors: [
      connector('body-head', 'dragon-joint', [-2.2, 0.36, 0], ['bridge-dragon-head'], 'Khớp nối đầu rồng'),
      connector('body-tail', 'dragon-joint', [2.2, 0.06, 0], ['bridge-dragon-tail'], 'Khớp nối đuôi rồng'),
      connector('body-deck', 'dragon-mount', [0, -0.29, 0], ['bridge-deck-1', 'bridge-deck-2'], 'Chân vòm tựa mặt cầu'),
      connector('body-cables', 'cable-anchor', [0, 0.65, 0], ['bridge-cables'], 'Điểm treo dây trên vòm'),
    ],
    required: true, assemblyOrder: 2,
    compatibleWith: ['bridge-dragon-head', 'bridge-dragon-tail', 'bridge-deck-1', 'bridge-deck-2', 'bridge-cables'], tags: ['rồng'],
  },
  {
    id: 'bridge-cables', modelId: 'bridge', name: 'cables', displayName: 'Dây treo',
    aliases: ['dây treo', 'cáp treo', 'dây cáp', 'dây văng'],
    description: 'Hai hàng dây treo nối vòm thân rồng xuống mặt cầu, truyền tải trọng của nhịp giữa lên vòm.',
    position: [0, 1.15, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 1.25, 1.75], scatteredRotationY: 0,
    connectors: [
      connector('cables-anchor', 'cable-anchor', [0, 0, 0], ['bridge-dragon-body', 'bridge-deck-1', 'bridge-deck-2'], 'Neo giữa vòm và mặt cầu'),
    ],
    required: true, assemblyOrder: 3, compatibleWith: ['bridge-dragon-body', 'bridge-deck-1', 'bridge-deck-2'], tags: ['cầu'],
  },
  {
    id: 'bridge-dragon-head', modelId: 'bridge', name: 'dragon_head', displayName: 'Đầu Rồng',
    aliases: ['đầu rồng', 'đầu'],
    description: 'Đầu rồng há miệng với sừng, bờm và râu. Cầu Rồng thật phun lửa và phun nước từ đây trong các buổi biểu diễn.',
    position: [-2.2, 1.76, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-2.95, 2.15, 0], scatteredRotationY: 0.3,
    connectors: [connector('head-body', 'dragon-joint', [0, 0, 0], ['bridge-dragon-body'], 'Khớp nối thân rồng')],
    required: true, assemblyOrder: 3, compatibleWith: ['bridge-dragon-body'], tags: ['rồng'],
  },
  {
    id: 'bridge-dragon-tail', modelId: 'bridge', name: 'dragon_tail', displayName: 'Đuôi Rồng',
    aliases: ['đuôi rồng', 'đuôi'],
    description: 'Đuôi rồng thuôn dần, uốn lên và xòe ra như đóa hoa ở cuối cầu.',
    position: [2.2, 1.46, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [2.85, 1.9, 0], scatteredRotationY: -0.3,
    connectors: [connector('tail-body', 'dragon-joint', [0, 0, 0], ['bridge-dragon-body'], 'Khớp nối thân rồng')],
    required: true, assemblyOrder: 3, compatibleWith: ['bridge-dragon-body'], tags: ['rồng'],
  },
];

/* ---------- Hình học ---------- */

const CONCRETE: PartLook = { color: 0xb9c0c9, metalness: 0.05, roughness: 0.8 };
const ASPHALT: PartLook = { color: 0x2b313b, metalness: 0.05, roughness: 0.9 };
const PAINT: PartLook = { color: 0xf8fafc, roughness: 0.6, metalness: 0 };
const STEEL: PartLook = { color: 0x94a3b8, metalness: 0.45, roughness: 0.35 };
const GOLD: PartLook = { color: 0xf5b82e, metalness: 0.4, roughness: 0.35 };
const AMBER: PartLook = { color: 0xd97706, metalness: 0.35, roughness: 0.4 };
const RED: PartLook = { color: 0xdc2626, metalness: 0.1, roughness: 0.5 };
const IVORY: PartLook = { color: 0xfff7e0, metalness: 0.05, roughness: 0.4 };
const LAMP: PartLook = { color: 0xfff1c2, emissive: 0xffd27a, roughness: 0.4 };

const DECK_LENGTH = 3;
const DECK_HALF_WIDTH = 0.62;
/** Mặt đường so với tâm mặt cầu (tâm ở y = 0,95). */
const ROAD_TOP = 0.08;
const ROAD_WORLD_Y = 0.95 + ROAD_TOP;

/** Đường tim thân rồng theo tọa độ mô hình: cổ → chui dưới cầu → vòm giữa → chui → gốc đuôi. */
const BODY_PATH: Vec3[] = [
  [-2.2, 1.76, 0], [-1.98, 1.42, 0], [-1.45, 0.84, 0], [-0.82, 1.62, 0], [0, 2.1, 0],
  [0.82, 1.62, 0], [1.45, 0.84, 0], [1.88, 1.26, 0], [2.2, 1.46, 0],
];
const BODY_CURVE = new THREE.CatmullRomCurve3(BODY_PATH.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const UP = new THREE.Vector3(0, 1, 0);

const tuple = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];

/** Thân rồng: to ở giữa vòm, thon dần về cổ và đuôi. */
function bodyRadius(u: number): number {
  return 0.095 + 0.05 * Math.sin(Math.PI * u);
}

/** Thanh tròn nối hai điểm. */
function rod(b: PartBuilder, from: THREE.Vector3, to: THREE.Vector3, r: number, look: PartLook): void {
  const dir = to.clone().sub(from);
  b.add(cyl(r, r, dir.length(), 6), look, {
    p: tuple(from.clone().add(to).multiplyScalar(0.5)),
    q: new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
    edge: 50,
    dim: true,
  });
}

function buildPillars(b: PartBuilder): void {
  // Trụ chính ở hai chân vòm, trụ biên nhỏ hơn ở hai đầu cầu.
  for (const [x, k] of [[-2.65, 0.8], [-1.45, 1], [1.45, 1], [2.65, 0.8]]) {
    b.add(chamferBox(0.5 * k, 0.1, 1.2, 0.03), CONCRETE, { p: [x, -0.33, 0] })
      .add(chamferBox(0.36 * k, 0.07, 1.0, 0.02), CONCRETE, { p: [x, -0.25, 0], dim: true })
      .add(taper(chamferBox(0.26 * k, 0.09, 1.02, 0.025), 0.82), CONCRETE, { p: [x, 0.41, 0] });
    for (const z of [-1, 1]) {
      b.add(taper(chamferBox(0.2 * k, 0.62, 0.19, 0.03), 0.72), CONCRETE, { p: [x, 0.08, 0.3 * z], r: [0.2 * z, 0, 0] });
    }
  }
}

function buildDeck(b: PartBuilder): void {
  const half = DECK_LENGTH / 2;
  const w = DECK_HALF_WIDTH;
  // Dầm hộp hình thang vát cánh.
  const section = new THREE.Shape();
  section.moveTo(-w, ROAD_TOP - 0.02);
  section.lineTo(-w, 0.02);
  section.lineTo(-0.36, -0.08);
  section.lineTo(0.36, -0.08);
  section.lineTo(w, 0.02);
  section.lineTo(w, ROAD_TOP - 0.02);
  section.closePath();
  const girder = new THREE.ExtrudeGeometry(section, { depth: DECK_LENGTH, bevelEnabled: false });
  girder.rotateY(Math.PI / 2);
  girder.translate(-half, 0, 0);
  b.add(girder, CONCRETE);

  for (const z of [-1, 1]) {
    b.add(box(DECK_LENGTH, 0.02, 0.4), ASPHALT, { p: [0, ROAD_TOP - 0.01, 0.36 * z], dim: true })
      .add(box(DECK_LENGTH, 0.035, 0.05), CONCRETE, { p: [0, ROAD_TOP + 0.008, (w - 0.03) * z] })
      // Tay vịn lan can.
      .add(box(DECK_LENGTH, 0.014, 0.018), STEEL, { p: [0, ROAD_TOP + 0.13, (w - 0.03) * z] })
      .add(box(DECK_LENGTH, 0.008, 0.01), STEEL, { p: [0, ROAD_TOP + 0.08, (w - 0.03) * z], dim: true });
    for (let x = -half + 0.075; x < half; x += 0.15) {
      b.add(box(0.012, 0.1, 0.012), STEEL, { p: [x, ROAD_TOP + 0.075, (w - 0.03) * z], dim: true });
    }
    for (let x = -half + 0.15; x < half; x += 0.3) {
      b.add(box(0.14, 0.004, 0.012), PAINT, { p: [x, ROAD_TOP + 0.002, 0.36 * z], dim: true });
    }
    // Đèn đường vươn ra lòng đường.
    for (const x of [-1.0, 0, 1.0]) {
      const foot = new THREE.Vector3(x, ROAD_TOP, (w - 0.03) * z);
      const top = new THREE.Vector3(x, ROAD_TOP + 0.42, (w - 0.03) * z);
      const tip = new THREE.Vector3(x, ROAD_TOP + 0.46, (w - 0.17) * z);
      rod(b, foot, top, 0.009, STEEL);
      rod(b, top, tip, 0.007, STEEL);
      b.add(box(0.035, 0.012, 0.07), LAMP, { p: [x, ROAD_TOP + 0.455, (w - 0.18) * z] });
    }
  }
  // Dải phân cách giữa — nơi thân rồng đi qua.
  b.add(box(DECK_LENGTH, 0.02, 0.24), CONCRETE, { p: [0, ROAD_TOP, 0], dim: true });
}

function buildBody(b: PartBuilder, origin: Vec3): void {
  const offset = new THREE.Vector3(...origin);
  const local = BODY_PATH.map((p) => tuple(new THREE.Vector3(...p).sub(offset)));
  b.add(taperedTube(local, (u) => bodyRadius(u) * 0.9, 96, 12), AMBER, { edge: false });

  // Vảy: các vòng loe chồng lên nhau theo chiều thân.
  const rings = 58;
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const at = BODY_CURVE.getPointAt(u);
    const tangent = BODY_CURVE.getTangentAt(u);
    const r = bodyRadius(u);
    b.add(new THREE.CylinderGeometry(r * 0.94, r * 1.16, 0.085, 12, 1), GOLD, {
      p: tuple(at.clone().sub(offset)),
      q: new THREE.Quaternion().setFromUnitVectors(UP, tangent),
      edge: 40,
      dim: i % 2 === 1,
    });
    // Vây lưng: chỉ ở đoạn nổi trên mặt cầu.
    if (i % 2 || at.y < ROAD_WORLD_Y + 0.12) continue;
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0);
    const h = 0.1 + 0.09 * Math.sin(Math.PI * u);
    b.add(plate([[-0.05, 0], [0.05, 0], [0.075, h]], 0.018), RED, {
      p: tuple(at.clone().addScaledVector(normal, r).sub(offset)),
      r: [0, 0, Math.atan2(tangent.y, tangent.x)],
    });
  }
}

function buildCables(b: PartBuilder, origin: Vec3): void {
  const offset = new THREE.Vector3(...origin);
  const samples = BODY_CURVE.getSpacedPoints(400);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.155;
    const top = samples.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best));
    for (const z of [-1, 1]) {
      const from = new THREE.Vector3(x, top.y - 0.05, 0.11 * z).sub(offset);
      const to = new THREE.Vector3(x, ROAD_WORLD_Y, 0.17 * z).sub(offset);
      rod(b, from, to, 0.008, STEEL);
      b.add(box(0.035, 0.03, 0.035), STEEL, { p: [to.x, to.y + 0.012, to.z], dim: true });
    }
  }
}

/** Đầu rồng nhìn về -X; gốc tọa độ ở khớp cổ. */
function buildHead(b: PartBuilder): void {
  b.add(taperedTube([[0.04, -0.06, 0], [-0.1, 0.1, 0], [-0.26, 0.17, 0]], (u) => 0.105 + 0.03 * u, 8, 10), GOLD, { edge: 34, dim: true })
    // Sọ, hàm trên thuôn về mũi.
    .add(chamferBox(0.3, 0.2, 0.27, 0.06), GOLD, { p: [-0.34, 0.2, 0] })
    .add(taper(chamferBox(0.17, 0.4, 0.22, 0.035), 0.72), GOLD, { p: [-0.63, 0.2, 0], r: [0, 0, -Math.PI / 2 - 0.1] })
    .add(chamferBox(0.1, 0.07, 0.17, 0.025), AMBER, { p: [-0.81, 0.265, 0], dim: true })
    // Hàm dưới há, lưỡi, râu cằm.
    .add(taper(chamferBox(0.07, 0.4, 0.18, 0.02), 0.6), AMBER, { p: [-0.57, 0.015, 0], r: [0, 0, -Math.PI / 2 + 0.32] })
    .add(taperedTube([[-0.42, 0.07, 0], [-0.62, 0.06, 0], [-0.78, 0.0, 0], [-0.88, 0.04, 0]], (u) => 0.026 * (1 - 0.8 * u), 10, 6), RED, { edge: false })
    .add(cyl(0, 0.03, 0.1, 8), RED, { p: [-0.72, -0.1, 0], r: [0, 0, 2.6] });
  for (const z of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.036, 12, 8), LAMP, { p: [-0.46, 0.275, 0.105 * z], edge: false })
      .add(chamferBox(0.16, 0.035, 0.05, 0.012), RED, { p: [-0.43, 0.325, 0.105 * z], r: [0, 0, -0.28], dim: true })
      .add(cyl(0.012, 0.018, 0.03, 8), RED, { p: [-0.85, 0.3, 0.05 * z], dim: true })
      // Sừng cong ra sau.
      .add(
        taperedTube([[-0.28, 0.28, 0.08 * z], [-0.12, 0.42, 0.13 * z], [0.08, 0.47, 0.17 * z], [0.22, 0.58, 0.16 * z]], (u) => 0.032 * (1 - 0.92 * u), 14, 7),
        IVORY, { edge: 48 },
      )
      // Râu dài uốn từ mũi.
      .add(
        taperedTube([[-0.82, 0.24, 0.08 * z], [-0.9, 0.16, 0.2 * z], [-0.72, 0.05, 0.3 * z], [-0.5, 0.09, 0.36 * z]], (u) => 0.011 * (1 - 0.7 * u), 18, 5),
        RED, { edge: 60 },
      );
    // Nanh trên.
    for (const [x, len] of [[-0.79, 0.085], [-0.7, 0.05], [-0.61, 0.05]]) {
      b.add(cyl(0.013, 0, len, 6), IVORY, { p: [x, 0.145 - len / 2, 0.065 * z] });
    }
    // Bờm: các lá nhọn xòe ra sau má.
    for (let i = 0; i < 4; i++) {
      b.add(plate([[0, -0.035], [0.3 - i * 0.035, 0.05], [0, 0.035]], 0.014), RED, {
        p: [-0.24, 0.27 - i * 0.075, 0.12 * z], r: [0, -0.5 * z, 0.5 - i * 0.33],
      });
    }
  }
  // Mào giữa đỉnh đầu.
  for (let i = 0; i < 3; i++) {
    b.add(plate([[-0.05, 0], [0.05, 0], [0.11, 0.15 - i * 0.025]], 0.016), RED, { p: [-0.36 + i * 0.12, 0.29 - i * 0.02, 0] });
  }
}

function buildTail(b: PartBuilder): void {
  const path: Vec3[] = [[-0.04, -0.02, 0], [0.16, 0.03, 0], [0.36, -0.06, 0], [0.54, 0.03, 0], [0.62, 0.24, 0]];
  const radius = (u: number): number => 0.095 - 0.062 * u;
  b.add(taperedTube(path, radius, 30, 10), AMBER, { edge: false });
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const r = radius(u);
    b.add(new THREE.CylinderGeometry(r * 1.02, r * 1.24, 0.07, 12, 1), GOLD, {
      p: tuple(curve.getPointAt(u)),
      q: new THREE.Quaternion().setFromUnitVectors(UP, curve.getTangentAt(u)),
      edge: 40,
      dim: i % 2 === 1,
    });
  }
  // Chùm cánh xòe như hoa ở chóp đuôi, hai lớp vuông góc nên nhìn phía nào cũng rõ.
  for (let i = -2; i <= 2; i++) {
    const len = 0.36 - Math.abs(i) * 0.05;
    const petal: Array<[number, number]> = [[-0.012, 0], [0.012, 0], [0.055, len * 0.55], [0, len], [-0.055, len * 0.55]];
    b.add(plate(petal, 0.016), i % 2 ? GOLD : RED, { p: [0.63, 0.26, 0], r: [0, 0, -0.12 - i * 0.42] });
    if (i) b.add(plate(petal, 0.016), GOLD, { p: [0.63, 0.26, 0], r: [i * 0.4, Math.PI / 2, 0], dim: true });
  }
}

function buildPiece(spec: ComponentSpec): THREE.Group {
  const b = new PartBuilder();
  switch (spec.name) {
    case 'pillars':
      buildPillars(b);
      break;
    case 'dragon_body':
      buildBody(b, spec.position);
      break;
    case 'cables':
      buildCables(b, spec.position);
      break;
    case 'dragon_head':
      buildHead(b);
      break;
    case 'dragon_tail':
      buildTail(b);
      break;
    default:
      buildDeck(b);
  }
  return b.build();
}

export function buildBridge(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = BRIDGE_SPECS.map((spec) => {
    const group = buildPiece(spec);
    group.position.set(...spec.position);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'bridge', root, components };
}
