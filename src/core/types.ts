/**
 * Kiểu dữ liệu dùng chung toàn app (master prompt §5: 18 module giao tiếp qua các kiểu này).
 * Mọi mô hình đều là hình học thủ tục Three.js — KHÔNG có model 3D import từ file ngoài.
 */
import type * as THREE from 'three';

export type ModelId = 'train' | 'bridge' | 'robot' | 'pc';

export type Vec3 = [number, number, number];

export type AssemblyState = 'assembled' | 'scattered' | 'in-transit';

/** Một điểm nối vật lý/logic giữa hai linh kiện. */
export interface ConnectorSpec {
  /** id duy nhất trong phạm vi linh kiện, vd: "coupling-front". */
  id: string;
  /** Loại khớp nối, vd: "car-coupling", "pcie", "dimm-slot". Hai connector nối được nhau khi cùng type. */
  type: string;
  /** Vị trí connector theo hệ tọa độ cục bộ của linh kiện. */
  position: Vec3;
  /** id các linh kiện được phép nối qua connector này. */
  compatibleWith: string[];
  description: string;
}

/** Định nghĩa dữ liệu (không chứa mesh) của một linh kiện. */
export interface ComponentSpec {
  id: string;
  modelId: ModelId;
  /** Tên kỹ thuật (không dấu, dùng làm key), vd: "nose". */
  name: string;
  /** Tên hiển thị tiếng Việt. */
  displayName: string;
  /** Alias tiếng Việt để tra cứu bằng giọng nói / tìm kiếm (Phase 4). */
  aliases: string[];
  description: string;
  /** Vị trí khi lắp ráp xong (trạng thái đích). */
  position: Vec3;
  /** Góc xoay (radian) khi lắp ráp xong. */
  rotation: Vec3;
  /** Tỉ lệ khi lắp ráp xong. */
  scale: number | Vec3;
  /** Vị trí khi tách lớp (trạng thái chờ lắp, theo mẫu scene-dragon.js / file tham khảo tàu). */
  scatteredPosition: Vec3;
  /** Góc xoay Y khi tách lớp. */
  scatteredRotationY: number;
  connectors: ConnectorSpec[];
  /** Linh kiện bắt buộc: thiếu nó thì mô hình chưa hoàn thiện (Validation Engine kiểm tra). */
  required: boolean;
  /**
   * Thứ tự lắp ráp trong mô hình (Phase 3 — Assembly Rules, master prompt §15).
   * 0 = nền/khung lắp đầu tiên (ray/trụ/đế/case); số càng lớn lắp càng sau.
   * Quy tắc thứ tự được suy ra từ dữ liệu này + connector (linh kiện chỉ được tính
   * là lắp đúng khi các đối tác nối qua connector có assemblyOrder nhỏ hơn đã lắp),
   * không hard-code rời rạc trong UI.
   */
  assemblyOrder: number;
  /** id các linh kiện tương thích trực tiếp (quy tắc tương thích của Connection Engine). */
  compatibleWith: string[];
  tags: string[];
}

/** Một linh kiện đã build thành mesh Three.js. */
export interface BuiltComponent {
  spec: ComponentSpec;
  group: THREE.Group;
  assembled: boolean;
}

/** Một mô hình đã build xong: root group + từng linh kiện riêng biệt, chọn được bằng raycast. */
export interface BuiltModel {
  id: ModelId;
  root: THREE.Group;
  components: BuiltComponent[];
}

export type ModelBuilder = () => BuiltModel;

/** Định nghĩa một mô hình trong Model Library. */
export interface ModelDefinition {
  id: ModelId;
  displayName: string;
  description: string;
  /** Nhóm chủ đề hiển thị trong Thư viện (vd: "Phương tiện", "Cầu đường"). */
  groupLabel: string;
  /** Độ khó lắp ráp hiển thị trong Thư viện/Dashboard (Phase 2). */
  difficulty: 'Dễ' | 'Trung bình' | 'Khó';
  /** Spec dữ liệu (registry) — nguồn duy nhất, builder phải build đúng theo spec này. */
  specs: ComponentSpec[];
  build: ModelBuilder;
}

/** Vị trí / góc xoay / tỉ lệ hiện tại của một linh kiện (đọc từ group Three.js). */
export interface ComponentTransform {
  position: Vec3;
  rotation: Vec3;
  scale: number | Vec3;
}

/** Góc nhìn camera đặt sẵn trong Viewer (Phase 2). */
export type ViewPreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';

/** Lệnh điều khiển theo hợp đồng kineverse-interaction/1.0 (giữ nguyên từ KineverseBridge.cs). */
export type InteractionCommand =
  | 'SELECT'
  | 'GRAB'
  | 'RELEASE'
  | 'MOVE'
  | 'SCALE'
  | 'SWITCH_MODE'
  | 'CANCEL'
  | 'RESET'
  | 'MOVE_LEFT'
  | 'MOVE_RIGHT';

export interface InteractionMessage {
  type: 'interaction';
  message_id: string;
  source: 'mouse' | 'camera' | 'glove' | 'voice' | 'ui';
  command: InteractionCommand;
  timestamp: number;
  payload: {
    dx: number;
    dy: number;
    delta: number;
    hand: 'left' | 'right';
    gesture: string;
    position: { x: number; y: number; z: number };
    /** id linh kiện mục tiêu (mở rộng cho UI/giọng nói; Unity gốc không có trường này). */
    componentId?: string;
  };
}

/** Chế độ công cụ lắp ghép (theo scene-dragon.js: MOVE / ROTATE / SCALE). */
export type ToolMode = 'MOVE' | 'ROTATE' | 'SCALE';

/** Tiến độ lắp ráp của một mô hình. */
export interface AssemblyProgress {
  modelId: ModelId;
  assembled: number;
  total: number;
  loaded: number;
  selectedId: string | null;
  toolMode: ToolMode;
}
