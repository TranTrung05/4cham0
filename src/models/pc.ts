/**
 * Nhóm D — PC (master prompt §8, quyết định D1).
 * Dựng thủ tục MỚI (không có mẫu PC trong tài nguyên gốc): case tháp mở, mainboard,
 * CPU, RAM (2 thanh), GPU, SSD, PSU, tản nhiệt CPU, quạt case.
 * Toàn bộ bằng hình học thủ tục Three.js (Box/Cylinder), vật liệu hologram.
 * Bố cục: case đứng (rộng 0.55, cao 1.15, sâu 0.9), mainboard dựng dọc bên trong,
 * linh kiện gắn trên mainboard hướng +X để nhìn thấy khi xoay.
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

export const PC_SPECS: ComponentSpec[] = [
  {
    id: 'pc-case', modelId: 'pc', name: 'case', displayName: 'Vỏ case (tháp mở)',
    aliases: ['vỏ case', 'case', 'thùng máy'],
    description: 'Vỏ case tháp mở, khung đỡ toàn bộ linh kiện. Mặt hông tháo rời để nhìn thấy mainboard và linh kiện bên trong.',
    position: [0, 0.575, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [0, 0.575, 0], scatteredRotationY: 0,
    connectors: [
      connector('case-board', 'standoff', [-0.2, 0.6, 0], ['pc-mainboard'], 'Trụ bắt mainboard'),
      connector('case-psu', 'psu-bay', [0.02, -0.45, 0.2], ['pc-psu'], 'Khoang nguồn'),
      connector('case-fan', 'fan-mount', [0.1, 0.37, -0.3], ['pc-fan'], 'Gá lắp quạt case'),
    ],
    required: true, assemblyOrder: 0, compatibleWith: ['pc-mainboard', 'pc-psu', 'pc-fan'], tags: ['khung'],
  },
  {
    id: 'pc-mainboard', modelId: 'pc', name: 'mainboard', displayName: 'Mainboard',
    aliases: ['mainboard', 'bo mạch chủ', 'main'],
    description: 'Bo mạch chủ: đế gắn CPU, khe RAM, khe PCIe cho GPU, khe M.2 cho SSD. Mọi linh kiện giao tiếp qua mainboard.',
    position: [-0.16, 0.6, 0], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.4, 0.6, 0.6], scatteredRotationY: 0.5,
    connectors: [
      connector('board-case', 'standoff', [0, 0, 0], ['pc-case'], 'Trụ bắt vỏ case'),
      connector('board-cpu', 'socket', [0.04, 0.15, 0.05], ['pc-cpu'], 'Socket CPU'),
      connector('board-ram', 'dimm-slot', [0.04, 0.12, -0.25], ['pc-ram'], 'Khe RAM'),
      connector('board-gpu', 'pcie', [0.04, -0.25, 0.05], ['pc-gpu'], 'Khe PCIe x16'),
      connector('board-ssd', 'm2-slot', [0.04, -0.25, -0.28], ['pc-ssd'], 'Khe M.2'),
    ],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case', 'pc-cpu', 'pc-ram', 'pc-gpu', 'pc-ssd'], tags: ['nền tảng'],
  },
  {
    id: 'pc-cpu', modelId: 'pc', name: 'cpu', displayName: 'CPU',
    aliases: ['cpu', 'bộ xử lý', 'chip'],
    description: 'Bộ xử lý trung tâm, gắn vào socket mainboard, dưới tản nhiệt. Não của máy tính.',
    position: [-0.11, 0.75, 0.05], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.4, 1.2, 1.2], scatteredRotationY: -0.4,
    connectors: [
      connector('cpu-socket', 'socket', [-0.05, 0, 0], ['pc-mainboard'], 'Chân cắm socket mainboard'),
      connector('cpu-cooler', 'cpu-mount', [0.05, 0, 0], ['pc-cooler'], 'Gá lắp tản nhiệt'),
    ],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard', 'pc-cooler'], tags: ['xử lý'],
  },
  {
    id: 'pc-ram', modelId: 'pc', name: 'ram', displayName: 'RAM (2 thanh)',
    aliases: ['ram', 'bộ nhớ'],
    description: 'Hai thanh RAM cắm khe DIMM, bộ nhớ tạm cho hệ điều hành và ứng dụng đang chạy.',
    position: [-0.11, 0.72, -0.25], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.4, 0.4, 1.4], scatteredRotationY: 0.3,
    connectors: [connector('ram-slot', 'dimm-slot', [-0.05, -0.14, 0], ['pc-mainboard'], 'Chân cắm khe DIMM')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['bộ nhớ'],
  },
  {
    id: 'pc-gpu', modelId: 'pc', name: 'gpu', displayName: 'Card đồ họa (GPU)',
    aliases: ['gpu', 'card đồ họa', 'card màn hình', 'vga'],
    description: 'Card đồ họa cắm khe PCIe x16, xử lý đồ họa 3D và tăng tốc render. Có 2 quạt làm mát riêng.',
    position: [-0.05, 0.35, 0.05], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.4, 0.35, -1.2], scatteredRotationY: -0.5,
    connectors: [connector('gpu-pcie', 'pcie', [-0.11, 0, 0], ['pc-mainboard'], 'Chân cắm khe PCIe x16')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['đồ họa'],
  },
  {
    id: 'pc-ssd', modelId: 'pc', name: 'ssd', displayName: 'SSD M.2',
    aliases: ['ssd', 'ổ cứng'],
    description: 'Ổ SSD M.2 gắn khe M.2 trên mainboard, lưu hệ điều hành và dữ liệu, tốc độ cao.',
    position: [-0.11, 0.35, -0.28], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [-1.4, -0.1, 1.2], scatteredRotationY: 0.6,
    connectors: [connector('ssd-m2', 'm2-slot', [-0.05, 0, 0], ['pc-mainboard'], 'Chân cắm khe M.2')],
    required: true, assemblyOrder: 2, compatibleWith: ['pc-mainboard'], tags: ['lưu trữ'],
  },
  {
    id: 'pc-psu', modelId: 'pc', name: 'psu', displayName: 'Nguồn (PSU)',
    aliases: ['nguồn', 'psu', 'bộ nguồn'],
    description: 'Bộ nguồn đặt dưới đáy case, cấp điện cho mainboard, CPU, GPU và các linh kiện khác.',
    position: [0.02, 0.12, 0.2], rotation: [0, 0, 0], scale: 1,
    scatteredPosition: [1.4, 0.12, 1.2], scatteredRotationY: 0.4,
    connectors: [connector('psu-bay', 'psu-bay', [0, 0.09, 0], ['pc-case'], 'Khoang nguồn trong case')],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case'], tags: ['nguồn'],
  },
  {
    id: 'pc-cooler', modelId: 'pc', name: 'cooler', displayName: 'Tản nhiệt CPU',
    aliases: ['tản nhiệt', 'cooler', 'quạt cpu'],
    description: 'Tản nhiệt khí gắn trên CPU: đế đồng, ống dẫn nhiệt và lá tản, giữ CPU mát khi tải cao.',
    position: [-0.07, 0.75, 0.05], rotation: [0, 0, Math.PI / 2], scale: 1,
    scatteredPosition: [-1.4, 1.5, 0.2], scatteredRotationY: -0.3,
    connectors: [connector('cooler-cpu', 'cpu-mount', [-0.05, 0, 0], ['pc-cpu'], 'Đế tản nhiệt áp lên CPU')],
    required: true, assemblyOrder: 3, compatibleWith: ['pc-cpu'], tags: ['làm mát'],
  },
  {
    id: 'pc-fan', modelId: 'pc', name: 'fan', displayName: 'Quạt case',
    aliases: ['quạt case', 'quạt', 'fan'],
    description: 'Quạt case hút khí mát vào và đẩy khí nóng ra, giữ luồng gió qua mainboard và GPU.',
    position: [0.1, 0.95, -0.3], rotation: [0, 0, Math.PI / 2], scale: 1,
    scatteredPosition: [1.4, 1.0, -1.2], scatteredRotationY: 0.5,
    connectors: [connector('fan-case', 'fan-mount', [0, 0, -0.05], ['pc-case'], 'Gá lắp khung case')],
    required: true, assemblyOrder: 1, compatibleWith: ['pc-case'], tags: ['làm mát'],
  },
];

function buildPart(spec: ComponentSpec, materials: HologramMaterials): THREE.Group {
  const group = new THREE.Group();
  switch (spec.name) {
    case 'case': {
      // Khung tháp mở: đáy, nóc, mặt lưng, mặt trước (khung), không có hông +X để nhìn vào trong.
      const bottom = holoMesh(new THREE.BoxGeometry(0.55, 0.04, 0.9), materials);
      bottom.position.set(0, -0.555, 0);
      const top = holoMesh(new THREE.BoxGeometry(0.55, 0.04, 0.9), materials);
      top.position.set(0, 0.555, 0);
      const back = holoMesh(new THREE.BoxGeometry(0.55, 1.15, 0.04), materials);
      back.position.set(0, 0, -0.43);
      const front = holoMesh(new THREE.BoxGeometry(0.55, 1.15, 0.04), materials);
      front.position.set(0, 0, 0.43);
      const side = holoMesh(new THREE.BoxGeometry(0.04, 1.15, 0.9), materials);
      side.position.set(-0.255, 0, 0);
      group.add(bottom, top, back, front, side);
      break;
    }
    case 'mainboard': {
      const board = holoMesh(new THREE.BoxGeometry(0.04, 0.85, 0.7), materials);
      const ioShield = holoMesh(new THREE.BoxGeometry(0.05, 0.12, 0.2), materials);
      ioShield.position.set(0, 0.32, -0.25);
      const chipset = holoMesh(new THREE.BoxGeometry(0.03, 0.08, 0.08), materials);
      chipset.position.set(0.03, -0.1, 0.15);
      group.add(board, ioShield, chipset);
      break;
    }
    case 'cpu': {
      const chip = holoMesh(new THREE.BoxGeometry(0.03, 0.14, 0.14), materials);
      const lid = holoMesh(new THREE.BoxGeometry(0.02, 0.1, 0.1), materials);
      lid.position.x = 0.025;
      group.add(chip, lid);
      break;
    }
    case 'ram': {
      for (const z of [-0.03, 0.03]) {
        const stick = holoMesh(new THREE.BoxGeometry(0.02, 0.28, 0.04), materials);
        stick.position.set(0, 0, z);
        group.add(stick);
      }
      break;
    }
    case 'gpu': {
      const card = holoMesh(new THREE.BoxGeometry(0.14, 0.06, 0.55), materials);
      for (const z of [-0.14, 0.14]) {
        const fan = holoMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 18), materials);
        fan.rotation.z = Math.PI / 2;
        fan.position.set(0.08, 0, z);
        group.add(fan);
      }
      const bracket = holoMesh(new THREE.BoxGeometry(0.02, 0.12, 0.06), materials);
      bracket.position.set(-0.07, 0, -0.27);
      group.add(card, bracket);
      break;
    }
    case 'ssd': {
      const drive = holoMesh(new THREE.BoxGeometry(0.02, 0.08, 0.22), materials);
      const label = holoMesh(new THREE.BoxGeometry(0.01, 0.05, 0.12), materials);
      label.position.x = 0.015;
      group.add(drive, label);
      break;
    }
    case 'psu': {
      const box = holoMesh(new THREE.BoxGeometry(0.4, 0.18, 0.5), materials);
      const fanGrill = holoMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), materials);
      fanGrill.position.set(0, 0.1, 0);
      group.add(box, fanGrill);
      break;
    }
    case 'cooler': {
      const base = holoMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), materials);
      for (let i = 0; i < 4; i++) {
        const fin = holoMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 20), materials);
        fin.position.y = 0.04 + i * 0.03;
        group.add(fin);
      }
      const fan = holoMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20), materials);
      fan.position.y = 0.18;
      group.add(base, fan);
      break;
    }
    case 'fan': {
      const ring = holoMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), materials);
      for (let i = 0; i < 4; i++) {
        const blade = holoMesh(new THREE.BoxGeometry(0.16, 0.015, 0.05), materials);
        blade.rotation.y = (i * Math.PI) / 4;
        blade.position.y = 0.02;
        group.add(blade);
      }
      group.add(ring);
      break;
    }
    default:
      break;
  }
  return group;
}

export function buildPc(): BuiltModel {
  const root = new THREE.Group();
  const components: BuiltComponent[] = PC_SPECS.map((spec) => {
    const materials = makeHologramMaterials();
    const group = buildPart(spec, materials);
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);
    group.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
    group.userData.componentId = spec.id;
    root.add(group);
    return { spec, group, assembled: true };
  });
  return { id: 'pc', root, components };
}
