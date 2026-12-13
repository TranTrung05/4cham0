/**
 * Nhóm D — PC để bàn, dựng thủ tục bằng PartBuilder theo bố cục ATX thật:
 * 1 đơn vị ≈ 180 mm. Hông kính hướng +Z; mặt trước case ở +X (3 quạt hút), mặt sau có
 * cổng I/O ở -X. Mainboard đứng áp khay sau, linh kiện nhô về phía hông kính; GPU nằm
 * ngang quạt úp xuống; nguồn nằm dưới đáy, dưới tấm che.
 */
import * as THREE from 'three';
import { box, chamferBox, cyl, PartBuilder, plate, taperedTube, type PartLook } from '../core/partBuilder';
import type { BuiltComponent, BuiltModel, ComponentSpec, Vec3 } from '../core/types';

function connector(id: string, type: string, position: Vec3, compatibleWith: string[], description: string) {
  return { id, type, position, compatibleWith, description };
}

export const PC_SPECS: ComponentSpec[] = [
  {
    id: 'pc-case', modelId: 'pc', name: 'case', displayName: 'Vỏ case (hông kính)',
    aliases: ['vỏ case', 'case', 'thùng máy', 'vỏ máy'],
    description: 'Vỏ case cỡ ATX hông kính: khay bắt mainboard, tấm che nguồn, khe PCIe và quạt thổi ra phía sau. Là khung đỡ toàn bộ linh kiện.',
    position: [0, 1.36, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 1.36, 0], scatteredRotationY: 0,
    connectors: [
      connector('case-board', 'standoff', [-0.5, 0.36, -0.5], ['pc-mainboard'], 'Trụ bắt mainboard'),
      connector('case-psu', 'psu-bay', [-0.72, -0.98, -0.05], ['pc-psu'], 'Khoang nguồn'),
      connector('case-fan', 'fan-mount', [1.18, 0.06, 0], ['pc-fan'], 'Gá lắp cụm quạt trước'),
    ],
    required: true, assemblyOrder: 0, compatibleWith: ['pc-mainboard', 'pc-psu', 'pc-fan'], tags: ['khung'],
  },
  {
    id: 'pc-mainboard', modelId: 'pc', name: 'mainboard', displayName: 'Mainboard',
    aliases: ['mainboard', 'bo mạch chủ', 'main'],
    description: 'Bo mạch chủ ATX: socket CPU, 4 khe RAM, khe PCIe cho GPU, khe M.2 cho SSD, tản nhiệt VRM và chipset. Mọi linh kiện giao tiếp qua mainboard.',
    position: [-0.5, 1.72, -0.46], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-0.9, 1.9, 1.25], scatteredRotationY: 0.25,
    connectors: [
      connector('board-case', 'standoff', [0, 0, 0], ['pc-case'], 'Lỗ bắt vào trụ case'),
      connector('board-cpu', 'socket', [-0.12, 0.4, 0.04], ['pc-cpu'], 'Socket CPU'),
      connector('board-ram', 'dimm-slot', [0.44, 0.38, 0.05], ['pc-ram'], 'Khe RAM'),
      connector('board-gpu', 'pcie', [-0.2, -0.2, 0.04], ['pc-gpu'], 'Khe PCIe x16'),
      connector('board-ssd', 'm2-slot', [-0.05, 0.02, 0.03], ['pc-ssd'], 'Khe M.2'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case', 'pc-cpu', 'pc-ram', 'pc-gpu', 'pc-ssd'], tags: ['nền tảng'],
  },
  {
    id: 'pc-cpu', modelId: 'pc', name: 'cpu', displayName: 'CPU',
    aliases: ['cpu', 'bộ xử lý', 'chip'],
    description: 'Bộ xử lý trung tâm, gắn vào socket mainboard, dưới tản nhiệt. Não của máy tính.',
    position: [-0.62, 2.12, -0.41], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.75, 2.45, 1.5], scatteredRotationY: 0.3,
    connectors: [
      connector('cpu-socket', 'socket', [0, 0, -0.02], ['pc-mainboard'], 'Chân tiếp xúc socket'),
      connector('cpu-cooler', 'cpu-mount', [0, 0, 0.03], ['pc-cooler'], 'Mặt tiếp xúc tản nhiệt'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard', 'pc-cooler'], tags: ['xử lý'],
  },
  {
    id: 'pc-ram', modelId: 'pc', name: 'ram', displayName: 'RAM (2 thanh)',
    aliases: ['ram', 'bộ nhớ'],
    description: 'Hai thanh RAM có tản nhiệt và dải đèn, cắm khe DIMM số 2 và 4 để chạy kênh đôi. Bộ nhớ tạm cho ứng dụng đang chạy.',
    position: [-0.06, 2.1, -0.3], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0.35, 2.3, 1.6], scatteredRotationY: -0.3,
    connectors: [connector('ram-slot', 'dimm-slot', [0, 0, -0.1], ['pc-mainboard'], 'Chân cắm khe DIMM')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['bộ nhớ'],
  },
  {
    id: 'pc-gpu', modelId: 'pc', name: 'gpu', displayName: 'Card đồ họa (GPU)',
    aliases: ['gpu', 'card đồ họa', 'card màn hình', 'vga'],
    description: 'Card đồ họa 3 quạt cắm khe PCIe x16, xử lý đồ họa 3D và tăng tốc render. Mặt quạt úp xuống, tấm lưng kim loại ở trên.',
    position: [-0.33, 1.5, -0.07], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0.5, 1.15, 1.75], scatteredRotationY: 0.2,
    connectors: [connector('gpu-pcie', 'pcie', [-0.37, 0.02, -0.35], ['pc-mainboard'], 'Chân cắm khe PCIe x16')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['đồ họa'],
  },
  {
    id: 'pc-ssd', modelId: 'pc', name: 'ssd', displayName: 'SSD M.2',
    aliases: ['ssd', 'ổ cứng'],
    description: 'Ổ SSD M.2 2280 gắn phẳng trên mainboard, giữa CPU và card đồ họa. Lưu hệ điều hành và dữ liệu, tốc độ cao.',
    position: [-0.55, 1.74, -0.425], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.8, 1.55, 1.5], scatteredRotationY: 0.4,
    connectors: [connector('ssd-m2', 'm2-slot', [-0.22, 0, 0], ['pc-mainboard'], 'Chân cắm khe M.2')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['lưu trữ'],
  },
  {
    id: 'pc-psu', modelId: 'pc', name: 'psu', displayName: 'Nguồn (PSU)',
    aliases: ['nguồn', 'psu', 'bộ nguồn'],
    description: 'Bộ nguồn ATX đặt dưới đáy case, cấp điện cho mainboard và GPU qua hai bó dây bọc lưới.',
    position: [-0.74, 0.38, -0.05], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.5, 0.38, 1.6], scatteredRotationY: 0.3,
    connectors: [connector('psu-bay', 'psu-bay', [0, -0.2, 0], ['pc-case'], 'Khoang nguồn trong case')],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case'], tags: ['nguồn'],
  },
  {
    id: 'pc-cooler', modelId: 'pc', name: 'cooler', displayName: 'Tản nhiệt CPU',
    aliases: ['tản nhiệt', 'cooler', 'quạt cpu'],
    description: 'Tản nhiệt khí dạng tháp: đế đồng áp lên CPU, 4 ống dẫn nhiệt, chồng lá nhôm và quạt 120 mm thổi về phía sau case.',
    // Trục Y của tản nhiệt (đế → đỉnh) xoay thành +Z, tức vuông góc với mainboard.
    position: [-0.62, 2.12, -0.375], rotation: [Math.PI / 2, 0, 0], scale: 1,
    scatteredPosition: [-1.05, 2.75, 1.0], scatteredRotationY: 0.2,
    connectors: [connector('cooler-cpu', 'cpu-mount', [0, 0, 0], ['pc-cpu'], 'Đế tản nhiệt áp lên CPU')],
    required: true, assemblyOrder: 3, compatibleWith: ['pc-cpu'], tags: ['làm mát'],
  },
  {
    id: 'pc-fan', modelId: 'pc', name: 'fan', displayName: 'Cụm quạt case (3 quạt)',
    aliases: ['quạt case', 'quạt', 'fan', 'quạt trước'],
    description: 'Ba quạt 120 mm viền LED ở mặt trước, hút khí mát vào và tạo luồng gió qua GPU, CPU rồi thoát ra sau.',
    position: [1.1, 1.42, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [2.05, 1.42, 0.4], scatteredRotationY: -0.3,
    connectors: [connector('fan-case', 'fan-mount', [0.08, 0, 0], ['pc-case'], 'Gá lắp mặt trước case')],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case'], tags: ['làm mát'],
  },
];

/* ---------- Hình học ---------- */

const BLACK: PartLook = { color: 0x3b434f, metalness: 0.2, roughness: 0.45 };
const PANEL: PartLook = { color: 0x8d98a8, metalness: 0.1, roughness: 0.55 };
const PCB: PartLook = { color: 0x1c6b47, metalness: 0.1, roughness: 0.6 };
const PLASTIC: PartLook = { color: 0x1b212b, metalness: 0.05, roughness: 0.7 };
const SILVER: PartLook = { color: 0xd5dbe3, metalness: 0.3, roughness: 0.3 };
const COPPER: PartLook = { color: 0xc77b43, metalness: 0.45, roughness: 0.3 };
const GOLD: PartLook = { color: 0xe3b341, metalness: 0.4, roughness: 0.35 };
const WHITE: PartLook = { color: 0xe8ecf1, metalness: 0.05, roughness: 0.6 };
const GLASS: PartLook = { color: 0x9cc8e8, metalness: 0, roughness: 0.05, opacity: 0.04 };
const LED: PartLook = { color: 0x22d3ee, emissive: 0x22d3ee, roughness: 0.4 };
const LED_PINK: PartLook = { color: 0xd946ef, emissive: 0xc026d3, roughness: 0.4 };
const BLADE: PartLook = { color: 0xb9d7ea, metalness: 0, roughness: 0.4 };

const AXIS_Z: Vec3 = [Math.PI / 2, 0, 0];
const FACE_X: Vec3 = [0, Math.PI / 2, 0];

/**
 * Quạt vuông size × size, trục Z. Cánh nằm trong nhóm con `userData.rotor` để Viewer
 * quay riêng cánh, khung đứng yên.
 */
function buildFan(size: number, depth: number, ring: PartLook, frame = true): THREE.Group {
  const r = size * 0.46;
  const b = new PartBuilder();
  if (frame) {
    const a = size / 2;
    const c = size * 0.08;
    const outline: Array<[number, number]> = [
      [-a + c, -a], [a - c, -a], [a, -a + c], [a, a - c], [a - c, a], [-a + c, a], [-a, a - c], [-a, -a + c],
    ];
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes.push(new THREE.Path().absarc(0, 0, r, 0, Math.PI * 2, true));
    const body = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
    body.translate(0, 0, -depth / 2);
    b.add(body, BLACK);
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        b.add(cyl(size * 0.025, size * 0.025, depth * 1.04, 8), SILVER, {
          p: [x * (a - size * 0.075), y * (a - size * 0.075), 0], r: AXIS_Z, dim: true,
        });
      }
    }
  }
  b.add(new THREE.TorusGeometry(r * 0.97, size * 0.014, 6, 36), ring, { p: [0, 0, depth * 0.42], edge: false });
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3 + 0.5;
    b.add(box(r, size * 0.022, depth * 0.12), BLACK, {
      p: [(Math.cos(angle) * r) / 2, (Math.sin(angle) * r) / 2, -depth * 0.42], r: [0, 0, angle], dim: true,
    });
  }
  const group = new THREE.Group();
  group.add(b.build());

  const rotor = new PartBuilder(b.materials);
  rotor.add(cyl(r * 0.32, r * 0.32, depth * 0.7, 20), BLACK, { r: AXIS_Z });
  for (let i = 0; i < 9; i++) {
    // Cánh cong hình lưỡi liềm, nghiêng để đẩy gió.
    const q = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(0, 0, (i * Math.PI * 2) / 9))
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0)));
    rotor.add(
      plate([[r * 0.28, -r * 0.1], [r * 0.6, -r * 0.2], [r * 0.9, -r * 0.1], [r * 0.93, r * 0.14], [r * 0.6, r * 0.06], [r * 0.28, r * 0.1]], size * 0.01),
      BLADE, { q, dim: true },
    );
  }
  const spinning = rotor.build();
  spinning.userData.rotor = true;
  group.add(spinning);
  return group;
}

function place(group: THREE.Group, p: Vec3, r: Vec3 = [0, 0, 0]): THREE.Group {
  group.position.set(...p);
  group.rotation.set(...r);
  return group;
}

function buildCase(): THREE.Group {
  const b = new PartBuilder();
  const [hx, hy, hz] = [1.25, 1.25, 0.58];
  const t = 0.035;
  // Khung 12 thanh.
  for (const y of [-hy, hy]) {
    for (const z of [-hz, hz]) b.add(chamferBox(hx * 2, t * 1.6, t * 1.6, 0.01), BLACK, { p: [0, y, z] });
    for (const x of [-hx, hx]) b.add(chamferBox(t * 1.6, t * 1.6, hz * 2, 0.01), BLACK, { p: [x, y, 0] });
  }
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) b.add(chamferBox(t * 1.6, hy * 2, t * 1.6, 0.01), BLACK, { p: [x, 0, z] });
  }
  // Đáy, hông sau, khay mainboard có lỗ luồn dây.
  b.add(box(hx * 2, 0.02, hz * 2), PANEL, { p: [0, -hy, 0], dim: true })
    .add(box(hx * 2, hy * 2, 0.015), PANEL, { p: [0, 0, -hz], dim: true });
  for (const y of [0.85, 0.35, -0.15]) b.add(chamferBox(0.09, 0.34, 0.02, 0.009), PLASTIC, { p: [0.36, y, -hz + 0.015] });
  // Nóc lưới lọc bụi.
  for (let i = 0; i < 15; i++) b.add(box(hx * 1.75, 0.01, 0.014), PANEL, { p: [0, hy, -0.46 + i * 0.066], dim: true });
  // Mặt trước dạng lưới, nhìn thấy quạt bên trong.
  for (let i = 0; i < 9; i++) b.add(box(0.012, hy * 1.94, 0.014), PANEL, { p: [hx, 0, -0.44 + i * 0.11], dim: true });
  // Tấm che nguồn, hở phía trước cho dây và quạt.
  b.add(box(1.38, 0.02, hz * 1.96), PANEL, { p: [-0.55, -0.715, 0] });
  for (let i = 0; i < 6; i++) b.add(box(0.3, 0.004, 0.03), PLASTIC, { p: [-0.75, -0.703, -0.2 + i * 0.07], dim: true });

  // Mặt sau: tấm lưng, cổng I/O, 7 khe PCIe, ổ điện nguồn.
  const back = -hx;
  b.add(box(0.015, 0.42, 1.1), PANEL, { p: [back, -1.02, 0], dim: true })
    .add(box(0.015, 0.86, 0.3), PANEL, { p: [back, -0.36, 0.4], dim: true })
    .add(box(0.015, 0.98, 0.16), PANEL, { p: [back, 0.72, 0.46], dim: true });
  for (let i = 0; i < 7; i++) b.add(box(0.015, 0.085, 0.66), SILVER, { p: [back, -0.72 + i * 0.113, -0.12], dim: true });

  // Chân đế, nút nguồn, cổng USB.
  for (const x of [-1.0, 1.0]) {
    for (const z of [-0.42, 0.42]) b.add(chamferBox(0.3, 0.07, 0.12, 0.02), PLASTIC, { p: [x, -hy - 0.06, z] });
  }
  b.add(cyl(0.035, 0.035, 0.02, 20), LED, { p: [1.08, hy + 0.035, 0.42] });
  for (let i = 0; i < 3; i++) b.add(box(0.075, 0.012, 0.03), PLASTIC, { p: [0.92 - i * 0.12, hy + 0.033, 0.42] });

  // Kính cường lực: trong suốt, không che khuất và không chặn chọn linh kiện bên trong.
  b.add(box(hx * 2 - 0.06, hy * 2 - 0.06, 0.012), GLASS, { p: [0, 0, hz + 0.02], dim: true });
  const group = b.build();
  group.add(place(buildFan(0.64, 0.13, LED), [back + 0.09, 0.78, 0.02], FACE_X));
  return group;
}

function buildMainboard(): THREE.Group {
  const b = new PartBuilder();
  b.add(box(1.36, 1.66, 0.025), PCB);
  const z = 0.0125;
  // Nắp cổng I/O + tản nhiệt VRM.
  b.add(chamferBox(0.2, 0.62, 0.2, 0.03), BLACK, { p: [-0.57, 0.46, z + 0.1] })
    .add(box(0.012, 0.4, 0.02), LED, { p: [-0.49, 0.46, z + 0.205], dim: true });
  for (let i = 0; i < 5; i++) b.add(box(0.1, 0.085, 0.1), SILVER, { p: [-0.405, 0.22 + i * 0.1, z + 0.05], dim: true });
  for (let i = 0; i < 6; i++) b.add(box(0.085, 0.1, 0.1), SILVER, { p: [-0.31 + i * 0.1, 0.735, z + 0.05], dim: true });
  // Socket CPU + khung giữ.
  b.add(chamferBox(0.36, 0.36, 0.02, 0.009), SILVER, { p: [-0.12, 0.4, z + 0.01] })
    .add(box(0.28, 0.28, 0.008), PLASTIC, { p: [-0.12, 0.4, z + 0.022], dim: true });
  // 4 khe RAM.
  for (let i = 0; i < 4; i++) {
    b.add(box(0.032, 0.78, 0.05), i % 2 ? SILVER : PLASTIC, { p: [0.3 + i * 0.07, 0.38, z + 0.025] });
  }
  // Đầu cấp nguồn 24 chân + 8 chân.
  b.add(box(0.06, 0.3, 0.07), PLASTIC, { p: [0.635, 0.2, z + 0.035] })
    .add(box(0.14, 0.05, 0.06), PLASTIC, { p: [-0.4, 0.8, z + 0.03], dim: true });
  // Khe PCIe.
  b.add(box(0.75, 0.045, 0.06), SILVER, { p: [-0.2, -0.2, z + 0.03] })
    .add(box(0.2, 0.04, 0.05), PLASTIC, { p: [-0.47, -0.4, z + 0.025] })
    .add(box(0.75, 0.045, 0.06), PLASTIC, { p: [-0.2, -0.6, z + 0.03] });
  // Tản nhiệt chipset, pin CMOS, khe M.2, cổng SATA, tụ và chip âm thanh.
  b.add(chamferBox(0.36, 0.34, 0.06, 0.02), BLACK, { p: [0.42, -0.42, z + 0.03] })
    .add(box(0.2, 0.014, 0.01), LED, { p: [0.42, -0.36, z + 0.062], r: [0, 0, 0.5], dim: true })
    .add(cyl(0.055, 0.055, 0.02, 20), SILVER, { p: [0.12, -0.4, z + 0.01], r: AXIS_Z })
    .add(box(0.04, 0.13, 0.035), PLASTIC, { p: [-0.3, 0.02, z + 0.018], dim: true });
  for (let i = 0; i < 3; i++) b.add(box(0.06, 0.09, 0.06), PLASTIC, { p: [0.645, -0.12 - i * 0.1, z + 0.03], dim: true });
  for (let i = 0; i < 5; i++) b.add(cyl(0.018, 0.018, 0.05, 10), GOLD, { p: [-0.6, -0.74 + i * 0.06, z + 0.025], r: AXIS_Z, dim: true });
  for (let i = 0; i < 7; i++) b.add(box(0.07, 0.03, 0.03), PLASTIC, { p: [-0.42 + i * 0.13, -0.79, z + 0.015], dim: true });
  for (const x of [-0.64, 0.2, 0.64]) {
    for (const y of [-0.79, 0.0, 0.79]) b.add(cyl(0.018, 0.018, 0.012, 10), SILVER, { p: [x, y, z + 0.004], r: AXIS_Z, edge: false });
  }
  return b.build();
}

function buildCpu(): THREE.Group {
  const b = new PartBuilder();
  b.add(box(0.26, 0.26, 0.014), PCB)
    .add(chamferBox(0.225, 0.225, 0.014, 0.006), SILVER, { p: [0, 0, 0.012] })
    .add(chamferBox(0.185, 0.185, 0.016, 0.007), SILVER, { p: [0, 0, 0.022] })
    .add(box(0.1, 0.012, 0.002), PLASTIC, { p: [0, 0.03, 0.031], dim: true })
    .add(box(0.07, 0.01, 0.002), PLASTIC, { p: [0, 0, 0.031], dim: true })
    .add(plate([[0, 0], [0.025, 0], [0, 0.025]], 0.003), GOLD, { p: [-0.125, -0.125, 0.008], edge: false });
  return b.build();
}

function buildRam(): THREE.Group {
  const b = new PartBuilder();
  for (const x of [-0.07, 0.07]) {
    b.add(box(0.016, 0.74, 0.19), PCB, { p: [x, 0, 0], dim: true })
      .add(box(0.018, 0.7, 0.02), GOLD, { p: [x, 0, -0.096], edge: false })
      .add(chamferBox(0.044, 0.73, 0.15, 0.01), BLACK, { p: [x, 0, 0.012] })
      .add(chamferBox(0.036, 0.71, 0.03, 0.01), LED_PINK, { p: [x, 0, 0.1] });
    for (let i = 0; i < 5; i++) b.add(box(0.048, 0.012, 0.11), SILVER, { p: [x, -0.28 + i * 0.14, 0.012], dim: true });
  }
  return b.build();
}

function buildGpu(): THREE.Group {
  const b = new PartBuilder();
  // Tấm lưng (trên), vỏ quạt (dưới), lá tản nhiệt lộ ở giữa.
  b.add(chamferBox(1.62, 0.02, 0.6, 0.009), SILVER, { p: [0, 0.12, 0] })
    .add(box(1.5, 0.014, 0.58), PCB, { p: [-0.04, 0.1, 0], dim: true })
    .add(chamferBox(1.62, 0.12, 0.62, 0.035), BLACK, { p: [0, -0.07, 0] })
    .add(box(1.52, 0.09, 0.5), SILVER, { p: [0, 0.045, 0], edge: false });
  for (let i = 0; i < 30; i++) b.add(box(0.008, 0.09, 0.53), SILVER, { p: [-0.74 + i * 0.051, 0.045, 0], dim: true });
  // Họa tiết tấm lưng + logo phát sáng ở cạnh nhìn từ hông kính.
  b.add(box(0.3, 0.006, 0.36), PLASTIC, { p: [0.56, 0.132, 0] })
    .add(box(0.7, 0.006, 0.02), LED, { p: [-0.15, 0.132, 0.12], r: [0, 0.25, 0], dim: true })
    .add(box(0.46, 0.03, 0.012), LED, { p: [-0.1, -0.06, 0.312] })
    .add(box(0.16, 0.06, 0.06), PLASTIC, { p: [0.52, 0.06, 0.28] })
    .add(box(0.5, 0.012, 0.07), GOLD, { p: [-0.37, 0.02, -0.33] });
  // Nẹp bắt vào khe PCIe + cổng xuất hình.
  b.add(box(0.014, 0.3, 0.66), SILVER, { p: [-0.83, 0, 0] });
  for (let i = 0; i < 4; i++) b.add(box(0.03, 0.045, 0.1), PLASTIC, { p: [-0.84, 0.05, -0.21 + i * 0.14], dim: true });
  const group = b.build();
  for (const x of [-0.53, 0, 0.53]) group.add(place(buildFan(0.52, 0.04, LED, false), [x, -0.14, 0], AXIS_Z));
  return group;
}

function buildSsd(): THREE.Group {
  const b = new PartBuilder();
  b.add(box(0.46, 0.125, 0.01), PCB)
    .add(box(0.02, 0.11, 0.011), GOLD, { p: [-0.225, 0, 0], dim: true })
    .add(box(0.09, 0.09, 0.012), PLASTIC, { p: [-0.13, 0, 0.01] })
    .add(box(0.11, 0.1, 0.012), PLASTIC, { p: [-0.01, 0, 0.01] })
    .add(box(0.11, 0.1, 0.012), PLASTIC, { p: [0.12, 0, 0.01] })
    .add(box(0.2, 0.06, 0.002), WHITE, { p: [0.05, 0, 0.018], dim: true })
    .add(cyl(0.014, 0.014, 0.014, 10), SILVER, { p: [0.222, 0, 0.005], r: AXIS_Z, dim: true });
  return b.build();
}

function buildPsu(): THREE.Group {
  const b = new PartBuilder();
  b.add(chamferBox(0.9, 0.46, 0.84, 0.02), BLACK)
    .add(box(0.5, 0.2, 0.006), WHITE, { p: [0, 0, 0.423], dim: true })
    .add(box(0.3, 0.03, 0.006), LED, { p: [0, 0.03, 0.428], dim: true });
  for (let i = 0; i < 5; i++) {
    b.add(new THREE.TorusGeometry(0.08 + i * 0.06, 0.006, 4, 32), SILVER, { p: [0, 0.234, 0], r: AXIS_Z, edge: 80, dim: true });
  }
  // Ổ cắm điện + công tắc phía sau; dãy cổng dây rời phía trước.
  b.add(box(0.02, 0.14, 0.18), PLASTIC, { p: [-0.455, 0.02, -0.2] })
    .add(box(0.02, 0.09, 0.06), PLASTIC, { p: [-0.455, 0.02, 0.0] });
  for (let i = 0; i < 4; i++) b.add(box(0.02, 0.07, 0.13), PLASTIC, { p: [0.455, 0.1, -0.28 + i * 0.18], dim: true });
  // Dây bọc lưới: 24 chân lên mainboard, dây PCIe lên cạnh GPU.
  for (let i = 0; i < 4; i++) {
    const d = i * 0.028;
    b.add(
      taperedTube([[0.46, 0.1, -0.2 + d], [0.95, 0.12, -0.22 + d], [1.08, 0.6, -0.24 + d], [1.08, 1.25 + d, -0.22], [1.0, 1.5 + d, -0.26], [0.885, 1.46 + d * 2, -0.34]], () => 0.013, 36, 6),
      i % 2 ? WHITE : PLASTIC, { edge: 50, dim: i % 3 !== 0 },
    );
  }
  for (let i = 0; i < 3; i++) {
    const d = i * 0.028;
    b.add(
      taperedTube([[0.46, 0.1, 0.16 + d], [1.1, 0.16, 0.2 + d], [1.28, 0.75, 0.3], [1.16, 1.28, 0.3], [0.9 + d, 1.21, 0.27]], () => 0.013, 30, 6),
      i % 2 ? WHITE : PLASTIC, { edge: 50, dim: i !== 1 },
    );
  }
  return b.build();
}

/** Tản nhiệt tháp: trục Y từ đế (áp CPU) lên đỉnh; quạt ở mặt +X. */
function buildCooler(): THREE.Group {
  const b = new PartBuilder();
  b.add(chamferBox(0.23, 0.05, 0.23, 0.012), COPPER, { p: [0, 0.028, 0] })
    .add(box(0.1, 0.025, 0.42), SILVER, { p: [0, 0.06, 0], dim: true });
  for (const z of [-0.2, -0.07, 0.07, 0.2]) {
    b.add(taperedTube([[0, 0.04, z * 0.5], [0, 0.11, z * 0.7], [0, 0.2, z], [0, 0.83, z]], () => 0.018, 14, 8), COPPER, { edge: false })
      .add(cyl(0.02, 0.02, 0.02, 12), COPPER, { p: [0, 0.84, z] });
  }
  for (let i = 0; i < 19; i++) b.add(box(0.26, 0.008, 0.62), SILVER, { p: [0, 0.2 + i * 0.033, 0], dim: i % 3 !== 0 });
  b.add(chamferBox(0.27, 0.022, 0.64, 0.01), BLACK, { p: [0, 0.82, 0] });
  const group = b.build();
  group.add(place(buildFan(0.62, 0.11, LED), [0.19, 0.51, 0], FACE_X));
  return group;
}

function buildCaseFans(): THREE.Group {
  const group = new THREE.Group();
  for (const y of [-0.69, 0, 0.69]) group.add(place(buildFan(0.67, 0.13, LED), [0, y, 0], FACE_X));
  return group;
}

const BUILDERS: Record<string, () => THREE.Group> = {
  case: buildCase,
  mainboard: buildMainboard,
  cpu: buildCpu,
  ram: buildRam,
  gpu: buildGpu,
  ssd: buildSsd,
  psu: buildPsu,
  cooler: buildCooler,
  fan: buildCaseFans,
};

export function buildPc(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = PC_SPECS.map((spec) => {
    const group = BUILDERS[spec.name]();
    group.position.set(...spec.position);
    group.rotation.set(...spec.rotation);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'pc', root, components };
}
