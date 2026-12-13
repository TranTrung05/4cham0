/**
 * Nhóm B — Robot (master prompt §8, quyết định D1).
 * Dựng thủ tục MỚI (không có mẫu robot trong tài nguyên gốc): robot cánh tay 1 bậc tự do
 * gồm đế xoay, thân, khớp vai, khớp khuỷu, cổ tay, bàn kẹp 2 càng, động cơ gắn thân.
 * Toàn bộ bằng hình học thủ tục Three.js (Cylinder/Sphere/Box), vật liệu hologram.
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

export const ROBOT_SPECS: ComponentSpec[] = [
  {
    id: 'robot-base', modelId: 'robot', name: 'base', displayName: 'Đế robot',
    aliases: ['đế', 'chân đế', 'đế xoay'],
    description: 'Đế tròn xoay, cố định robot xuống bàn làm việc. Khớp xoay cho phép thân quay 360° quanh trục đứng.',
    position: [0, 0.12, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.6, 0.12, 1.2], scatteredRotationY: 0.4,
    connectors: [connector('base-torso', 'rotary-base', [0, 0.24, 0], ['robot-torso'], 'Trục xoay nối thân robot')],
    required: true, assemblyOrder: 0, compatibleWith: ['robot-torso'], tags: ['khung'],
  },
  {
    id: 'robot-torso', modelId: 'robot', name: 'torso', displayName: 'Thân robot',
    aliases: ['thân', 'thân robot'],
    description: 'Thân robot chứa bo mạch điều khiển, nối đế xoay với khớp vai và động cơ truyền động.',
    position: [0, 0.85, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 0.85, 1.6], scatteredRotationY: -0.3,
    connectors: [
      connector('torso-base', 'rotary-base', [0, -0.45, 0], ['robot-base'], 'Trục xoay xuống đế'),
      connector('torso-shoulder', 'shoulder-joint', [0.45, 0.4, 0], ['robot-shoulder'], 'Khớp vai'),
      connector('torso-motor', 'motor-mount', [0, 0, -0.32], ['robot-motor'], 'Gá lắp động cơ'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: ['robot-base', 'robot-shoulder', 'robot-motor'], tags: ['khung'],
  },
  {
    id: 'robot-shoulder', modelId: 'robot', name: 'shoulder', displayName: 'Khớp vai',
    aliases: ['khớp vai', 'vai', 'cánh tay', 'cánh tay robot'],
    description: 'Khớp vai hình cầu nối thân với cánh tay trên, cho phép cánh tay nâng lên/hạ xuống.',
    position: [0.45, 1.25, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [1.6, 1.25, 0.8], scatteredRotationY: 0.5,
    connectors: [
      connector('shoulder-torso', 'shoulder-joint', [-0.45, 0, 0], ['robot-torso'], 'Khớp nối thân robot'),
      connector('shoulder-elbow', 'elbow-link', [0.55, 0, 0], ['robot-elbow'], 'Cánh tay trên nối khớp khuỷu'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['robot-torso', 'robot-elbow'], tags: ['khớp'],
  },
  {
    id: 'robot-elbow', modelId: 'robot', name: 'elbow', displayName: 'Khớp khuỷu',
    aliases: ['khớp khuỷu', 'khuỷu tay', 'cẳng tay'],
    description: 'Khớp khuỷu nối cánh tay trên với cẳng tay, gập/mở để đưa bàn kẹp tới vị trí làm việc.',
    position: [1.0, 1.25, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [2.0, 1.25, -0.6], scatteredRotationY: -0.4,
    connectors: [
      connector('elbow-shoulder', 'elbow-link', [-0.55, 0, 0], ['robot-shoulder'], 'Cánh tay trên nối khớp vai'),
      connector('elbow-wrist', 'wrist-joint', [0.45, 0, 0], ['robot-wrist'], 'Cẳng tay nối cổ tay'),
    ],
    required: true, assemblyOrder: 3, compatibleWith: ['robot-shoulder', 'robot-wrist'], tags: ['khớp'],
  },
  {
    id: 'robot-wrist', modelId: 'robot', name: 'wrist', displayName: 'Cổ tay',
    aliases: ['cổ tay', 'khớp cổ tay'],
    description: 'Cổ tay xoay nối cẳng tay với bàn kẹp, điều chỉnh góc kẹp của càng gắp.',
    position: [1.45, 1.25, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [1.2, 1.25, -1.4], scatteredRotationY: 0.3,
    connectors: [
      connector('wrist-elbow', 'wrist-joint', [-0.45, 0, 0], ['robot-elbow'], 'Khớp nối cẳng tay'),
      connector('wrist-gripper', 'gripper-mount', [0.2, 0, 0], ['robot-gripper'], 'Gá lắp bàn kẹp'),
    ],
    required: true, assemblyOrder: 4, compatibleWith: ['robot-elbow', 'robot-gripper'], tags: ['khớp'],
  },
  {
    id: 'robot-gripper', modelId: 'robot', name: 'gripper', displayName: 'Bàn kẹp (gripper)',
    aliases: ['bàn kẹp', 'gripper', 'càng gắp', 'tay gắp'],
    description: 'Bàn kẹp hai càng, mở ra/kẹp vào để gắp linh kiện. Đầu tác động cuối của robot.',
    position: [1.65, 1.25, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0.4, 1.25, -1.6], scatteredRotationY: -0.5,
    connectors: [connector('gripper-wrist', 'gripper-mount', [-0.2, 0, 0], ['robot-wrist'], 'Gá lắp cổ tay')],
    required: true, assemblyOrder: 5, compatibleWith: ['robot-wrist'], tags: ['tác động'],
  },
  {
    id: 'robot-motor', modelId: 'robot', name: 'motor', displayName: 'Động cơ',
    aliases: ['động cơ', 'motor'],
    description: 'Động cơ truyền động gắn sau thân robot, cấp lực cho các khớp tay qua bộ truyền động.',
    position: [0, 0.85, -0.32], rotation: [Math.PI / 2, 0, 0], scale: 1,
    scatteredPosition: [-1.6, 0.85, -1.0], scatteredRotationY: 0.6,
    connectors: [connector('motor-torso', 'motor-mount', [0, 0, 0.32], ['robot-torso'], 'Gá lắp thân robot')],
    required: true, assemblyOrder: 2, compatibleWith: ['robot-torso'], tags: ['truyền động'],
  },
];

function buildPart(spec: ComponentSpec, materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  switch (spec.name) {
    case 'base': {
      const disc = holoMesh(new THREE.CylinderGeometry(0.55, 0.6, 0.18, 24), materials);
      disc.position.y = 0;
      const neck = holoMesh(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 24), materials);
      neck.position.y = 0.14;
      group.add(disc, neck);
      break;
    }
    case 'torso': {
      const body = holoMesh(new THREE.BoxGeometry(0.7, 0.9, 0.45), materials);
      const chest = holoMesh(new THREE.BoxGeometry(0.5, 0.3, 0.06), materials);
      chest.position.set(0, 0.15, 0.24);
      const eye = holoMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16), materials);
      eye.rotation.x = Math.PI / 2;
      eye.position.set(0, 0.32, 0.24);
      group.add(body, chest, eye);
      break;
    }
    case 'shoulder': {
      const joint = holoMesh(new THREE.SphereGeometry(0.22, 20, 14), materials);
      const arm = holoMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 16), materials);
      arm.rotation.z = Math.PI / 2;
      arm.position.x = 0.27;
      group.add(joint, arm);
      break;
    }
    case 'elbow': {
      const joint = holoMesh(new THREE.SphereGeometry(0.18, 20, 14), materials);
      const forearm = holoMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 16), materials);
      forearm.rotation.z = Math.PI / 2;
      forearm.position.x = 0.22;
      group.add(joint, forearm);
      break;
    }
    case 'wrist': {
      const joint = holoMesh(new THREE.SphereGeometry(0.11, 18, 12), materials);
      const axle = holoMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 14), materials);
      axle.rotation.z = Math.PI / 2;
      axle.position.x = 0.1;
      group.add(joint, axle);
      break;
    }
    case 'gripper': {
      const palm = holoMesh(new THREE.BoxGeometry(0.16, 0.2, 0.14), materials);
      const clawTop = holoMesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), materials);
      clawTop.position.set(0.2, 0.08, 0);
      const clawBottom = holoMesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), materials);
      clawBottom.position.set(0.2, -0.08, 0);
      const tipTop = holoMesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), materials);
      tipTop.position.set(0.32, 0.04, 0);
      const tipBottom = holoMesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), materials);
      tipBottom.position.set(0.32, -0.04, 0);
      group.add(palm, clawTop, clawBottom, tipTop, tipBottom);
      break;
    }
    case 'motor': {
      const housing = holoMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 20), materials);
      const shaft = holoMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), materials);
      shaft.position.y = 0.2;
      group.add(housing, shaft);
      break;
    }
    default:
      break;
  }
  return group;
}

export function buildRobot(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = ROBOT_SPECS.map((spec) => {
    const materials = makeHologramMaterials();
    const group = buildPart(spec, materials);
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);
    group.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'robot', root, components };
}
