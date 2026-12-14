/**
 * Nhóm B — Robot hình người (humanoid), dựng thủ tục bằng PartBuilder.
 * Robot đứng trên bệ, mặt hướng +Z, cao khoảng 2,9 đơn vị. Gốc tọa độ của mỗi chi đặt
 * đúng tại khớp (háng, vai, khuỷu, cổ tay) nên xoay linh kiện là xoay quanh khớp thật.
 * "Phải/trái" tính theo chính robot: tay phải ở phía -X.
 */
import * as THREE from 'three';
import { box, chamferBox, cyl, PartBuilder, taper, taperedTube, type PartLook } from '../core/partBuilder';
import type { BuiltComponent, BuiltModel, ComponentSpec, Vec3 } from '../core/types';

function connector(id: string, type: string, position: Vec3, compatibleWith: string[], description: string) {
  return { id, type, position, compatibleWith, description };
}

type Side = 'right' | 'left';
const SIDE_X: Record<Side, number> = { right: -1, left: 1 };
const HIP_Y = 1.32;
const SHOULDER: Vec3 = [0.47, 2.17, 0];
const ELBOW: Vec3 = [0.49, 1.7, 0];
const WRIST: Vec3 = [0.5, 1.28, 0.02];

const onSide = (side: Side, p: Vec3): Vec3 => [p[0] * SIDE_X[side], p[1], p[2]];

/** Chân, bắp tay, cẳng tay, bàn tay của một bên. Tay phải giữ id cũ (robot-shoulder…). */
function limbSpecs(side: Side): ComponentSpec[] {
  const right = side === 'right';
  const vi = right ? 'phải' : 'trái';
  const prefix = right ? 'robot-' : 'robot-left-';
  const leg = `robot-leg-${side}`;
  const shoulder = `${prefix}shoulder`;
  const elbow = `${prefix}elbow`;
  const hand = `${prefix}gripper`;
  const sx = SIDE_X[side];
  return [
    {
      id: leg, modelId: 'robot', name: `leg_${side}`, displayName: `Chân ${vi}`,
      aliases: [`chân ${vi}`, `đùi ${vi}`, `bàn chân ${vi}`],
      description: `Chân ${vi} gồm đùi, khớp gối, cẳng chân và bàn chân. Khớp gối và cổ chân phối hợp để giữ thăng bằng khi robot đứng và bước đi.`,
      position: [0.17 * sx, HIP_Y, 0], rotation: [0, 0, 0], scale: 1,
      scatteredPosition: [0.95 * sx, HIP_Y, 0.5], scatteredRotationY: 0.35 * sx,
      connectors: [
        connector(`${leg}-foot`, 'foot-mount', [0, -1.18, 0], ['robot-base'], 'Bàn chân đứng trên bệ'),
        connector(`${leg}-hip`, 'hip-joint', [0, 0, 0], ['robot-pelvis'], 'Khớp háng'),
      ],
      required: true, assemblyOrder: 1, compatibleWith: ['robot-base', 'robot-pelvis'], tags: ['di chuyển'],
    },
    {
      id: shoulder, modelId: 'robot', name: `upper_arm_${side}`, displayName: `Khớp vai & bắp tay ${vi}`,
      aliases: right
        ? ['khớp vai', 'vai', 'cánh tay', 'cánh tay robot', 'vai phải', 'cánh tay phải', 'bắp tay phải']
        : ['vai trái', 'cánh tay trái', 'bắp tay trái', 'khớp vai trái'],
      description: `Khớp vai ${vi} nối thân với bắp tay, cho phép cả cánh tay nâng lên, hạ xuống và dang ngang.`,
      position: onSide(side, SHOULDER), rotation: [0, 0, 0], scale: 1,
      scatteredPosition: [1.25 * sx, 2.3, 0], scatteredRotationY: -0.3 * sx,
      connectors: [
        connector(`${shoulder}-torso`, 'shoulder-joint', [0, 0, 0], ['robot-torso'], 'Khớp vai gắn vào thân'),
        connector(`${shoulder}-elbow`, 'elbow-link', [0, -0.47, 0], [elbow], 'Bắp tay nối khớp khuỷu'),
      ],
      required: true, assemblyOrder: 4, compatibleWith: ['robot-torso', elbow], tags: ['khớp'],
    },
    {
      id: elbow, modelId: 'robot', name: `forearm_${side}`, displayName: `Khớp khuỷu & cẳng tay ${vi}`,
      aliases: right
        ? ['khớp khuỷu', 'khuỷu tay', 'cẳng tay', 'cẳng tay phải', 'khuỷu tay phải']
        : ['cẳng tay trái', 'khuỷu tay trái', 'khớp khuỷu trái'],
      description: `Khớp khuỷu ${vi} gập và mở cẳng tay để đưa bàn tay tới vị trí làm việc.`,
      position: onSide(side, ELBOW), rotation: [0, 0, 0], scale: 1,
      scatteredPosition: [1.75 * sx, 1.65, 0.3], scatteredRotationY: 0.4 * sx,
      connectors: [
        connector(`${elbow}-upper`, 'elbow-link', [0, 0, 0], [shoulder], 'Khớp khuỷu nối bắp tay'),
        connector(`${elbow}-hand`, 'wrist-joint', [0, -0.42, 0], [hand], 'Cẳng tay nối cổ tay'),
      ],
      required: true, assemblyOrder: 5, compatibleWith: [shoulder, hand], tags: ['khớp'],
    },
    {
      id: hand, modelId: 'robot', name: `hand_${side}`, displayName: `Bàn tay ${vi}`,
      aliases: right
        ? ['bàn tay', 'tay gắp', 'cổ tay', 'khớp cổ tay', 'ngón tay', 'bàn tay phải', 'cổ tay phải']
        : ['bàn tay trái', 'cổ tay trái', 'ngón tay trái'],
      description: `Bàn tay ${vi} năm ngón gắn qua khớp cổ tay, cầm nắm được đồ vật thiết kế cho người.`,
      position: onSide(side, WRIST), rotation: [0, 0, 0], scale: 1,
      scatteredPosition: [1.95 * sx, 0.95, 0.5], scatteredRotationY: -0.4 * sx,
      connectors: [connector(`${hand}-wrist`, 'wrist-joint', [0, 0, 0], [elbow], 'Khớp cổ tay')],
      required: true, assemblyOrder: 6, compatibleWith: [elbow], tags: ['tác động'],
    },
  ];
}

export const ROBOT_SPECS: ComponentSpec[] = [
  {
    id: 'robot-base', modelId: 'robot', name: 'base', displayName: 'Bệ đứng',
    aliases: ['bệ đứng', 'bệ', 'đế', 'đế robot', 'chân đế'],
    description: 'Bệ tròn có vòng đèn báo, đỡ robot đứng vững khi trưng bày. Lắp đầu tiên.',
    position: [0, 0.06, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 0.06, 0], scatteredRotationY: 0,
    connectors: [connector('base-foot', 'foot-mount', [0, 0.08, 0], ['robot-leg-right', 'robot-leg-left'], 'Mặt bệ đỡ hai bàn chân')],
    required: true, assemblyOrder: 0, compatibleWith: ['robot-leg-right', 'robot-leg-left'], tags: ['khung'],
  },
  {
    id: 'robot-pelvis', modelId: 'robot', name: 'pelvis', displayName: 'Khung chậu',
    aliases: ['khung chậu', 'hông robot', 'phần hông'],
    description: 'Khung chậu nối hai khớp háng với thân trên, giúp robot chuyển trọng tâm từ chân này sang chân kia.',
    position: [0, 1.42, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 1.3, 0.85], scatteredRotationY: 0.3,
    connectors: [
      connector('pelvis-legs', 'hip-joint', [0, -0.1, 0], ['robot-leg-right', 'robot-leg-left'], 'Hai khớp háng'),
      connector('pelvis-torso', 'waist-joint', [0, 0.18, 0], ['robot-torso'], 'Khớp eo'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['robot-leg-right', 'robot-leg-left', 'robot-torso'], tags: ['khung'],
  },
  {
    id: 'robot-torso', modelId: 'robot', name: 'torso', displayName: 'Thân robot',
    aliases: ['thân', 'thân robot', 'ngực', 'lồng ngực'],
    description: 'Thân trên chứa máy tính điều khiển và cảm biến thăng bằng, là nơi gắn đầu, hai tay và khối nguồn.',
    position: [0, 1.95, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 2.05, 0.6], scatteredRotationY: 0,
    connectors: [
      connector('torso-pelvis', 'waist-joint', [0, -0.36, 0], ['robot-pelvis'], 'Khớp eo'),
      connector('torso-head', 'neck-joint', [0, 0.5, 0], ['robot-head'], 'Khớp cổ'),
      connector('torso-shoulders', 'shoulder-joint', [0, 0.22, 0], ['robot-shoulder', 'robot-left-shoulder'], 'Hai ổ khớp vai'),
      connector('torso-motor', 'motor-mount', [0, 0.07, -0.19], ['robot-motor'], 'Gá lắp khối nguồn sau lưng'),
    ],
    required: true, assemblyOrder: 3,
    compatibleWith: ['robot-pelvis', 'robot-head', 'robot-shoulder', 'robot-left-shoulder', 'robot-motor'], tags: ['khung'],
  },
  {
    id: 'robot-head', modelId: 'robot', name: 'head', displayName: 'Đầu robot',
    aliases: ['đầu robot', 'đầu', 'mặt robot', 'mắt robot'],
    description: 'Đầu chứa camera đôi sau kính che mặt và micro hai bên, giúp robot nhìn, nghe và định hướng.',
    position: [0, 2.46, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 2.95, 0], scatteredRotationY: 0.4,
    connectors: [connector('head-neck', 'neck-joint', [0, 0, 0], ['robot-torso'], 'Khớp cổ')],
    required: true, assemblyOrder: 4, compatibleWith: ['robot-torso'], tags: ['cảm biến'],
  },
  {
    id: 'robot-motor', modelId: 'robot', name: 'motor', displayName: 'Khối nguồn & động cơ',
    aliases: ['động cơ', 'motor', 'khối nguồn', 'pin robot', 'ba lô'],
    description: 'Khối sau lưng chứa pin và bộ điều khiển động cơ, cấp điện cho các khớp trên toàn thân.',
    position: [0, 2.02, -0.26], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 2.02, -1.1], scatteredRotationY: 0.3,
    connectors: [connector('motor-torso', 'motor-mount', [0, 0, 0.07], ['robot-torso'], 'Gá lắp sau lưng')],
    required: true, assemblyOrder: 4, compatibleWith: ['robot-torso'], tags: ['truyền động'],
  },
  ...limbSpecs('right'),
  ...limbSpecs('left'),
];

/* ---------- Trình diễn: vẫy chào ---------- */

export interface JointPose {
  position: Vec3;
  rotation: Vec3;
}

/**
 * Tư thế tại giây t của màn vẫy chào (t = 0: đứng yên đúng vị trí lắp). Tính động học
 * thuận vai → khuỷu → cổ tay để cẳng tay và bàn tay luôn dính liền với bắp tay.
 */
export function robotWavePose(t: number): Map<string, JointPose> {
  const k = Math.min(1, Math.max(0, t / 1.2));
  const ease = k * k * (3 - 2 * k);
  const poses = new Map<string, JointPose>();

  const chain = (side: Side, axis: 'x' | 'z', angles: [number, number, number]): void => {
    const prefix = side === 'right' ? 'robot-' : 'robot-left-';
    const joints = [SHOULDER, ELBOW, WRIST].map((p) => new THREE.Vector3(...onSide(side, p)));
    const unit = axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const at = joints[0].clone();
    ['shoulder', 'elbow', 'gripper'].forEach((name, i) => {
      if (i > 0) at.add(joints[i].clone().sub(joints[i - 1]).applyAxisAngle(unit, angles[i - 1]));
      poses.set(prefix + name, {
        position: [at.x, at.y, at.z],
        rotation: axis === 'x' ? [angles[i], 0, 0] : [0, 0, angles[i]],
      });
    });
  };

  const wave = Math.sin(t * 5);
  chain('right', 'z', [ease * (-1.95 + 0.06 * wave), ease * (-2.95 + 0.34 * wave), ease * (-3.0 + 0.5 * wave)]);
  const swing = Math.sin(t * 1.6) * ease;
  chain('left', 'x', [0.14 * swing, 0.14 * swing - 0.22 * ease, 0.14 * swing - 0.28 * ease]);
  const head = ROBOT_SPECS.find((s) => s.id === 'robot-head') as ComponentSpec;
  poses.set('robot-head', { position: [...head.position], rotation: [0, -0.22 * ease + 0.12 * swing, 0] });
  return poses;
}

/* ---------- Hình học ---------- */

const SHELL: PartLook = { color: 0xe9edf2, metalness: 0.1, roughness: 0.35 };
const DARK: PartLook = { color: 0x252c38, metalness: 0.25, roughness: 0.55 };
const JOINT: PartLook = { color: 0x7c8898, metalness: 0.45, roughness: 0.35 };
const GLOW: PartLook = { color: 0x22d3ee, emissive: 0x22d3ee, roughness: 0.4 };
const VISOR: PartLook = { color: 0x0b1220, metalness: 0.4, roughness: 0.15 };

const AXIS_X: Vec3 = [0, 0, Math.PI / 2];
const AXIS_Z: Vec3 = [Math.PI / 2, 0, 0];

function buildBase(b: PartBuilder): void {
  b.add(cyl(0.78, 0.86, 0.08, 40), DARK, { p: [0, -0.02, 0] })
    .add(cyl(0.7, 0.74, 0.04, 40), SHELL, { p: [0, 0.04, 0] })
    .add(new THREE.TorusGeometry(0.75, 0.014, 6, 48), GLOW, { p: [0, 0.03, 0], r: AXIS_Z, edge: false })
    .add(cyl(0.42, 0.42, 0.006, 40), DARK, { p: [0, 0.061, 0], dim: true });
}

function buildLeg(b: PartBuilder, sx: number): void {
  b.add(cyl(0.1, 0.1, 0.16), JOINT, { r: AXIS_X })
    .add(taper(chamferBox(0.25, 0.42, 0.27, 0.05), 0.72), SHELL, { p: [0, -0.26, 0] })
    .add(chamferBox(0.03, 0.22, 0.12, 0.012), DARK, { p: [0.117 * sx, -0.22, 0], dim: true })
    // Gối.
    .add(cyl(0.085, 0.085, 0.19), JOINT, { p: [0, -0.54, 0], r: AXIS_X })
    .add(chamferBox(0.13, 0.15, 0.06, 0.025), SHELL, { p: [0, -0.54, 0.09] })
    // Cẳng chân + bắp chân.
    .add(taper(chamferBox(0.22, 0.42, 0.24, 0.045), 0.66), SHELL, { p: [0, -0.81, 0] })
    .add(taper(chamferBox(0.13, 0.24, 0.08, 0.025), 0.6), DARK, { p: [0, -0.77, -0.1], dim: true })
    .add(box(0.03, 0.2, 0.012), GLOW, { p: [0, -0.79, 0.103], dim: true })
    // Cổ chân + bàn chân.
    .add(cyl(0.055, 0.055, 0.15), JOINT, { p: [0, -1.05, 0], r: AXIS_X })
    .add(chamferBox(0.18, 0.1, 0.3, 0.03), SHELL, { p: [0, -1.12, 0.03] })
    .add(chamferBox(0.17, 0.07, 0.13, 0.025), DARK, { p: [0, -1.137, 0.22], dim: true });
}

function buildPelvis(b: PartBuilder): void {
  b.add(taper(chamferBox(0.42, 0.2, 0.27, 0.045), 0.66), SHELL)
    .add(chamferBox(0.15, 0.13, 0.04, 0.015), DARK, { p: [0, -0.01, 0.125], dim: true })
    .add(cyl(0.14, 0.15, 0.1, 24), DARK, { p: [0, 0.14, 0] });
  for (const x of [-0.2, 0.2]) b.add(cyl(0.075, 0.075, 0.04), JOINT, { p: [x, -0.04, 0], r: AXIS_X, dim: true });
}

function buildTorso(b: PartBuilder): void {
  // Bụng: các đốt xếp chồng như cột sống mềm.
  for (let i = 0; i < 3; i++) {
    b.add(chamferBox(0.31 + i * 0.035, 0.075, 0.2 + i * 0.015, 0.02), i % 2 ? SHELL : DARK, { p: [0, -0.31 + i * 0.085, 0], dim: i !== 1 });
  }
  b.add(taper(chamferBox(0.74, 0.46, 0.36, 0.07), 0.68), SHELL, { p: [0, 0.13, 0] });
  for (const x of [-1, 1]) {
    b.add(chamferBox(0.23, 0.17, 0.05, 0.02), SHELL, { p: [0.165 * x, 0.22, 0.175], r: [0, 0.16 * x, 0] })
      .add(cyl(0.1, 0.1, 0.05), JOINT, { p: [0.36 * x, 0.22, 0], r: AXIS_X, dim: true })
      .add(box(0.015, 0.16, 0.012), GLOW, { p: [0.215 * x, 0, 0.158], r: [0, 0, 0.3 * x], dim: true });
  }
  // Lõi năng lượng giữa ngực.
  b.add(cyl(0.085, 0.085, 0.05, 28), DARK, { p: [0, 0.1, 0.18], r: AXIS_Z })
    .add(cyl(0.055, 0.055, 0.06, 24), GLOW, { p: [0, 0.1, 0.185], r: AXIS_Z })
    // Cổ.
    .add(cyl(0.13, 0.17, 0.05, 24), DARK, { p: [0, 0.375, 0] })
    .add(cyl(0.07, 0.075, 0.13, 20), JOINT, { p: [0, 0.45, 0], dim: true });
}

function buildHead(b: PartBuilder): void {
  b.add(chamferBox(0.24, 0.12, 0.25, 0.04), SHELL, { p: [0, 0.1, 0.012], dim: true })
    .add(new THREE.SphereGeometry(1, 20, 14), SHELL, { p: [0, 0.22, 0], s: [0.168, 0.19, 0.185], edge: 12, dim: true })
    // Kính che mặt cong + đôi mắt sáng.
    .add(new THREE.SphereGeometry(1, 16, 6, Math.PI * 0.2, Math.PI * 0.6, 1.2, 0.62), VISOR, {
      p: [0, 0.215, 0.006], s: [0.178, 0.2, 0.196], edge: 60,
    })
    .add(box(0.02, 0.07, 0.15), DARK, { p: [0, 0.405, -0.02], dim: true });
  for (const x of [-1, 1]) {
    b.add(cyl(0.022, 0.022, 0.014, 16), GLOW, { p: [0.062 * x, 0.222, 0.196], r: [Math.PI / 2, 0, -0.3 * x] })
      .add(cyl(0.06, 0.06, 0.045, 20), JOINT, { p: [0.175 * x, 0.2, -0.01], r: AXIS_X })
      .add(cyl(0.03, 0.03, 0.06, 16), GLOW, { p: [0.175 * x, 0.2, -0.01], r: AXIS_X, dim: true });
  }
  b.add(cyl(0.006, 0.009, 0.13, 8), JOINT, { p: [0.175, 0.31, -0.03], dim: true });
}

function buildUpperArm(b: PartBuilder, sx: number): void {
  b.add(new THREE.SphereGeometry(0.11, 16, 12), JOINT, { edge: 15, dim: true })
    // Giáp vai.
    .add(taper(chamferBox(0.22, 0.21, 0.29, 0.05), 0.86), SHELL, { p: [0.055 * sx, 0.045, 0] })
    .add(taper(chamferBox(0.18, 0.28, 0.2, 0.04), 0.8), SHELL, { p: [0.01 * sx, -0.25, 0] })
    .add(box(0.012, 0.15, 0.03), GLOW, { p: [0.092 * sx, -0.24, 0], dim: true })
    .add(cyl(0.05, 0.05, 0.1, 16), JOINT, { p: [0.015 * sx, -0.4, 0], dim: true });
}

function buildForearm(b: PartBuilder, sx: number): void {
  b.add(cyl(0.072, 0.072, 0.17), JOINT, { r: AXIS_X })
    .add(taper(chamferBox(0.185, 0.3, 0.2, 0.04), 0.62), SHELL, { p: [0, -0.21, 0.005] })
    .add(chamferBox(0.025, 0.16, 0.09, 0.01), DARK, { p: [0.08 * sx, -0.17, 0.005], dim: true })
    .add(cyl(0.045, 0.045, 0.07, 16), JOINT, { p: [0.005 * sx, -0.38, 0.01], dim: true });
}

function buildHand(b: PartBuilder, sx: number): void {
  b.add(cyl(0.05, 0.045, 0.04, 16), DARK, { p: [0, -0.015, 0] })
    .add(taper(chamferBox(0.065, 0.14, 0.15, 0.015), 0.95), SHELL, { p: [0, -0.1, 0] });
  // Bốn ngón, mỗi ngón hai đốt hơi co vào lòng bàn tay.
  [0.062, 0.07, 0.066, 0.052].forEach((len, i) => {
    const z = 0.051 - i * 0.034;
    b.add(box(0.03, len, 0.028), JOINT, { p: [0, -0.172 - len / 2, z], dim: true })
      .add(box(0.026, len * 0.85, 0.024), DARK, {
        p: [-0.012 * sx, -0.178 - len - len * 0.4, z], r: [0, 0, -0.28 * sx], edge: false,
      });
  });
  // Ngón cái.
  b.add(box(0.03, 0.075, 0.03), JOINT, { p: [-0.015 * sx, -0.1, 0.09], r: [-0.55, 0, 0], dim: true })
    .add(box(0.026, 0.055, 0.026), DARK, { p: [-0.02 * sx, -0.155, 0.112], r: [-0.15, 0, 0], edge: false });
}

function buildMotor(b: PartBuilder): void {
  b.add(chamferBox(0.42, 0.42, 0.14, 0.035), DARK);
  for (const x of [-1, 1]) {
    b.add(cyl(0.07, 0.07, 0.36, 20), JOINT, { p: [0.12 * x, 0, -0.08] })
      .add(cyl(0.045, 0.055, 0.04, 20), GLOW, { p: [0.12 * x, -0.2, -0.08], dim: true })
      .add(taperedTube([[0.18 * x, 0.18, 0], [0.23 * x, 0.25, 0.05], [0.2 * x, 0.27, 0.13]], () => 0.016, 8, 6), JOINT, { edge: false });
  }
  for (let i = 0; i < 4; i++) b.add(box(0.07, 0.012, 0.012), SHELL, { p: [0, 0.09 - i * 0.05, -0.074], dim: true });
}

function buildPart(spec: ComponentSpec): THREE.Group {
  const b = new PartBuilder();
  const sx = spec.name.endsWith('_left') ? SIDE_X.left : SIDE_X.right;
  if (spec.name === 'base') buildBase(b);
  else if (spec.name.startsWith('leg_')) buildLeg(b, sx);
  else if (spec.name === 'pelvis') buildPelvis(b);
  else if (spec.name === 'torso') buildTorso(b);
  else if (spec.name === 'head') buildHead(b);
  else if (spec.name === 'motor') buildMotor(b);
  else if (spec.name.startsWith('upper_arm_')) buildUpperArm(b, sx);
  else if (spec.name.startsWith('forearm_')) buildForearm(b, sx);
  else if (spec.name.startsWith('hand_')) buildHand(b, sx);
  return b.build();
}

export function buildRobot(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = ROBOT_SPECS.map((spec) => {
    const group = buildPart(spec);
    group.position.set(...spec.position);
    group.rotation.set(...spec.rotation);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'robot', root, components };
}
