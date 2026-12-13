/**
 * Nhóm C — Cầu đường / Cầu Rồng (master prompt §8, quyết định D1).
 * Chuyển thể từ D:\mergeDuAnDA\kineverse-ai\web\js\scene-dragon.js (Three.js 0.170.0, CDN)
 * sang module TypeScript + three qua npm. Giữ NGUYÊN số liệu gốc: kích thước, vị trí đích
 * (target), vị trí chờ lắp (start), góc xoay, cấu trúc hình học từng mảnh (trụ cầu 4 cột +
 * dầm, mặt cầu + lan can, thân rồng 5 đốt, đầu rồng mõm + mào, đuôi rồng hình nón).
 * Chỉ thay vật liệu MeshStandardMaterial gốc bằng vật liệu hologram dùng chung.
 *
 * 6 mảnh đúng như bản gốc: pillars, deck_1, deck_2, dragon_body, dragon_head, dragon_tail.
 * (Bản gốc ghi chú "4 nhịp mặt cầu" nhưng PIECE_SPECS chỉ có 2 mảnh mặt cầu — giữ đúng 2.)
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

export const BRIDGE_SPECS: ComponentSpec[] = [
  {
    id: 'bridge-pillars', modelId: 'bridge', name: 'pillars', displayName: 'Trụ cầu (4 trụ)',
    aliases: ['trụ cầu', 'trụ', 'cột cầu'],
    description: 'Bốn trụ cầu đỡ mặt cầu, gồm cột trụ và dầm ngang phía trên. Lắp đầu tiên, làm nền cho mặt cầu.',
    position: [0, 0.38, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-2.4, 0.38, 1.4], scatteredRotationY: 0.45,
    connectors: [
      connector('pillars-deck-1', 'deck-support', [-0.85, 0.38, 0], ['bridge-deck-1'], 'Đỡ mặt cầu 1'),
      connector('pillars-deck-2', 'deck-support', [0.85, 0.38, 0], ['bridge-deck-2'], 'Đỡ mặt cầu 2'),
    ],
    required: true, assemblyOrder: 0, compatibleWith: ['bridge-deck-1', 'bridge-deck-2'], tags: ['cầu'],
  },
  {
    id: 'bridge-deck-1', modelId: 'bridge', name: 'deck_1', displayName: 'Mặt cầu 1',
    aliases: ['mặt cầu 1', 'mặt cầu trái'],
    description: 'Nhịp mặt cầu bên trái, đặt lên trụ cầu, có lan can hai bên. Nối trụ cầu với mặt cầu 2.',
    position: [-0.85, 0.84, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-2.1, 0.1, -1.35], scatteredRotationY: -0.3,
    connectors: [
      connector('deck-1-pillars', 'deck-support', [0, -0.09, 0], ['bridge-pillars'], 'Tựa lên trụ cầu'),
      connector('deck-1-deck-2', 'deck-joint', [0.72, 0, 0], ['bridge-deck-2'], 'Khớp nối với mặt cầu 2'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: ['bridge-pillars', 'bridge-deck-2'], tags: ['cầu'],
  },
  {
    id: 'bridge-deck-2', modelId: 'bridge', name: 'deck_2', displayName: 'Mặt cầu 2',
    aliases: ['mặt cầu 2', 'mặt cầu phải'],
    description: 'Nhịp mặt cầu bên phải, đặt lên trụ cầu, có lan can hai bên. Nối mặt cầu 1 với thân rồng phía trên.',
    position: [0.85, 0.84, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [2.1, 0.1, -1.25], scatteredRotationY: 0.35,
    connectors: [
      connector('deck-2-pillars', 'deck-support', [0, -0.09, 0], ['bridge-pillars'], 'Tựa lên trụ cầu'),
      connector('deck-2-deck-1', 'deck-joint', [-0.72, 0, 0], ['bridge-deck-1'], 'Khớp nối với mặt cầu 1'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: ['bridge-pillars', 'bridge-deck-1'], tags: ['cầu'],
  },
  {
    id: 'bridge-dragon-body', modelId: 'bridge', name: 'dragon_body', displayName: 'Thân Rồng',
    aliases: ['thân rồng', 'thân'],
    description: 'Thân rồng uốn lượn gồm 5 đốt, đặt trên mặt cầu. Nối đầu rồng và đuôi rồng.',
    position: [0, 1.24, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0.1, 0.3, 1.55], scatteredRotationY: -0.4,
    connectors: [
      connector('body-head', 'dragon-joint', [-0.77, 0.14, 0], ['bridge-dragon-head'], 'Khớp nối đầu rồng'),
      connector('body-tail', 'dragon-joint', [0.77, 0.04, 0], ['bridge-dragon-tail'], 'Khớp nối đuôi rồng'),
      connector('body-deck', 'dragon-mount', [0, -0.29, 0], ['bridge-deck-1', 'bridge-deck-2'], 'Chân đế thân rồng tựa mặt cầu'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['bridge-dragon-head', 'bridge-dragon-tail', 'bridge-deck-1', 'bridge-deck-2'], tags: ['rồng'],
  },
  {
    id: 'bridge-dragon-head', modelId: 'bridge', name: 'dragon_head', displayName: 'Đầu Rồng',
    aliases: ['đầu rồng', 'đầu'],
    description: 'Đầu rồng với mõm dài và mào nhọn, nối vào thân rồng ở phía trái cầu.',
    position: [-1.15, 1.38, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-2.3, 0.35, -0.15], scatteredRotationY: 0.55,
    connectors: [connector('head-body', 'dragon-joint', [0.37, 0, 0], ['bridge-dragon-body'], 'Khớp nối thân rồng')],
    required: true, assemblyOrder: 3, compatibleWith: ['bridge-dragon-body'], tags: ['rồng'],
  },
  {
    id: 'bridge-dragon-tail', modelId: 'bridge', name: 'dragon_tail', displayName: 'Đuôi Rồng',
    aliases: ['đuôi rồng', 'đuôi'],
    description: 'Đuôi rồng hình nón thuôn nhọn, nối vào thân rồng ở phía phải cầu.',
    position: [1.15, 1.28, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [2.35, 0.28, 0.95], scatteredRotationY: -0.5,
    connectors: [connector('tail-body', 'dragon-joint', [-0.4, 0, 0], ['bridge-dragon-body'], 'Khớp nối thân rồng')],
    required: true, assemblyOrder: 3, compatibleWith: ['bridge-dragon-body'], tags: ['rồng'],
  },
];

/* ---------- Hình học (port từ _createStylizedMesh trong scene-dragon.js) ---------- */

function buildPiece(spec: ComponentSpec, materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  if (spec.name === 'pillars') {
    for (const px of [-1.05, -0.35, 0.35, 1.05]) {
      const col = holoMesh(new THREE.CylinderGeometry(0.14, 0.18, 0.72, 16), materials);
      col.position.set(px, 0, 0);
      group.add(col);
    }
    const beam = holoMesh(new THREE.BoxGeometry(2.6, 0.12, 0.55), materials);
    beam.position.y = 0.32;
    group.add(beam);
  } else if (spec.name === 'dragon_head') {
    const snout = holoMesh(new THREE.BoxGeometry(0.72, 0.42, 0.44), materials);
    const crest = holoMesh(new THREE.ConeGeometry(0.18, 0.45, 5), materials);
    crest.position.set(0.1, 0.3, 0);
    crest.rotation.z = -0.5;
    group.add(snout, crest);
  } else if (spec.name === 'dragon_body') {
    for (let i = -2; i <= 2; i++) {
      const seg = holoMesh(
        new THREE.BoxGeometry(0.32, 0.32 + (i % 2 === 0 ? 0.16 : 0), 0.36),
        materials,
      );
      seg.position.set(i * 0.28, Math.sin(i * 0.9) * 0.12, 0);
      group.add(seg);
    }
  } else if (spec.name === 'dragon_tail') {
    const tail = holoMesh(new THREE.ConeGeometry(0.24, 0.85, 6), materials);
    tail.rotation.z = -Math.PI / 2.3;
    group.add(tail);
  } else {
    // deck_1 / deck_2: mặt cầu + lan can hai bên (size theo PIECE_SPECS gốc).
    const size: [number, number, number] =
      spec.name === 'deck_1' ? [1.45, 0.18, 1.05] : [1.45, 0.18, 1.05];
    const deck = holoMesh(new THREE.BoxGeometry(size[0], size[1], size[2]), materials);
    const r1 = holoMesh(new THREE.BoxGeometry(size[0], 0.08, 0.05), materials);
    r1.position.set(0, 0.12, size[2] * 0.46);
    const r2 = holoMesh(new THREE.BoxGeometry(size[0], 0.08, 0.05), materials);
    r2.position.set(0, 0.12, -size[2] * 0.46);
    group.add(deck, r1, r2);
  }
  return group;
}

export function buildBridge(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = BRIDGE_SPECS.map((spec) => {
    const materials = makeHologramMaterials();
    const group = buildPiece(spec, materials);
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'bridge', root, components };
}
