/**
 * Model Library (module 3/18) — registry 4 nhóm mô hình + tra cứu linh kiện.
 * Dữ liệu THẬT (không mock): spec từng linh kiện định nghĩa trong models/*.ts,
 * builder dựng mesh đúng theo spec. Registry chỉ tra cứu, không tự sinh dữ liệu giả.
 */
import type { ComponentSpec, ModelDefinition, ModelId } from '../core/types';
import { BRIDGE_SPECS, buildBridge } from './bridge';
import { PC_SPECS, buildPc } from './pc';
import { ROBOT_SPECS, buildRobot } from './robot';
import { TRAIN_SPECS, buildTrain } from './train';

export const MODEL_DEFINITIONS: ModelDefinition[] = [
  {
    id: 'train',
    displayName: 'Tàu cao tốc',
    groupLabel: 'Phương tiện',
    difficulty: 'Khó',
    description:
      'Đoàn tàu cao tốc hologram: mũi tàu, 3 toa, 6 giá chuyển hướng, cần lấy điện, đường ray bản. Port từ docs/Hologram_tau_cao_toc.html.',
    specs: TRAIN_SPECS,
    build: buildTrain,
  },
  {
    id: 'bridge',
    displayName: 'Cầu Rồng',
    groupLabel: 'Cầu đường',
    difficulty: 'Trung bình',
    description:
      'Cầu Rồng Đà Nẵng cách điệu: trụ chữ V, 2 mặt cầu có làn xe, lan can và đèn đường, thân rồng phủ vảy uốn thành vòm, dây treo, đầu và đuôi rồng.',
    specs: BRIDGE_SPECS,
    build: buildBridge,
  },
  {
    id: 'robot',
    displayName: 'Robot',
    groupLabel: 'Robot',
    difficulty: 'Trung bình',
    description:
      'Robot hình người: đầu, thân, khung chậu, hai tay với bàn tay năm ngón, hai chân và khối nguồn sau lưng, đứng trên bệ. Biết vẫy tay chào khi trình diễn.',
    specs: ROBOT_SPECS,
    build: buildRobot,
  },
  {
    id: 'pc',
    displayName: 'PC',
    groupLabel: 'Máy tính',
    difficulty: 'Dễ',
    description:
      'Máy tính để bàn bố cục ATX trong case hông kính: mainboard, CPU, RAM, card đồ họa 3 quạt, SSD M.2, nguồn kèm dây, tản nhiệt tháp và cụm 3 quạt trước.',
    specs: PC_SPECS,
    build: buildPc,
  },
];

export class ModelLibrary {
  listModels(): ModelDefinition[] {
    return [...MODEL_DEFINITIONS];
  }

  getDefinition(modelId: ModelId): ModelDefinition {
    const def = MODEL_DEFINITIONS.find((d) => d.id === modelId);
    if (!def) throw new Error(`[ModelLibrary] Không có mô hình: ${modelId}`);
    return def;
  }

  getAllComponentSpecs(): ComponentSpec[] {
    return MODEL_DEFINITIONS.flatMap((d) => d.specs);
  }

  getComponentSpec(componentId: string): ComponentSpec {
    const spec = this.getAllComponentSpecs().find((s) => s.id === componentId);
    if (!spec) throw new Error(`[ModelLibrary] Không có linh kiện: ${componentId}`);
    return spec;
  }

  /** Tìm linh kiện theo tên hiển thị hoặc alias tiếng Việt (phục vụ giọng nói — Phase 4). */
  findByName(query: string): ComponentSpec[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return this.getAllComponentSpecs().filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.aliases.some((a) => a.toLowerCase().includes(q)),
    );
  }
}
