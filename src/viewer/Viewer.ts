/**
 * 3D Viewer (module 4/18) — khung nhìn Three.js đầy đủ (Phase 2):
 * - OrbitControls: xoay 360°, zoom (wheel/pinch/nút), pan (chuột phải/kéo 2 ngón).
 * - Raycast chọn từng linh kiện (chỉ Mesh, bỏ qua linh kiện đang ẩn) + highlight hologram
 *   (chọn: xanh dương phát sáng + viền cam; còn lại: cyan mờ + viền cyan).
 * - UnrealBloomPass (EffectComposer) + bật/tắt hiệu ứng hologram; chế độ xem thực
 *   (MeshStandardMaterial, màu phân biệt theo linh kiện, viền ẩn).
 * - Hiệu ứng Quét: mặt phẳng quét chạy qua mô hình (theo file tham khảo tàu: 2,2 s/lượt).
 * - Chạy tàu: đồng hồ tốc độ mô phỏng 0–350 km/h + vệt luồng khí (chỉ mô hình tàu);
 *   mô hình khác chạy animation trình diễn xoay 360° (turntable) — không bịa chuyển động.
 * - Góc nhìn đặt sẵn trước/sau/trái/phải/trên/dưới; tập trung vào linh kiện đang chọn;
 *   ẩn/hiện từng linh kiện; reset camera; reset vị trí mô hình.
 * - Trục tọa độ (AxesHelper) + lưới không gian (GridHelper), bật/tắt được.
 *
 * Chưa có ở Phase 2 (thuộc Phase 3): animation tách lớp/lắp ráp mượt + magnetic snap +
 * kéo/thả lắp ghép — Tách lớp ở Phase 2 vẫn chuyển trạng thái tức thời như Phase 1.
 *
 * Phase 3 — Assembly Engine (master prompt §§13–17):
 * - Kéo/thả linh kiện bằng raycast + mặt phẳng kéo (mặt phẳng vuông góc camera qua
 *   điểm cầm); chế độ Di chuyển kéo vị trí, chế độ Xoay kéo ngang để xoay quanh Y,
 *   chế độ Tỷ lệ kéo dọc để co/giãn đều (0,5–2×).
 * - TransformControls (three/addons) cho chế độ Di chuyển/Xoay/Tỷ lệ trên linh kiện
 *   đang chọn; OrbitControls tự tắt trong lúc kéo gizmo hoặc kéo mesh.
 * - Smart Snap: AppShell đánh giá vị trí đang kéo (onDragMove) theo 5 tiêu chí
 *   (vị trí + góc + hướng connector + loại + tương thích); Viewer hiển thị ghost
 *   wireframe tại đích + highlight xanh lá/vàng/đỏ theo kết quả.
 * - Hoàn thiện: phát sáng xanh dương toàn mô hình (setCompletedGlow) + animation
 *   trình diễn theo mô hình khi chạy (tàu: tốc độ + vệt khí; robot: cử động tay;
 *   PC: quạt case quay; cầu: trình tự cấu kiện sáng lần lượt).
 *
 * Phase 6 — Movement & Presentation (master prompt §§24–25):
 * - Di chuyển mô hình thật (getModelPosition/setModelPosition kẹp trong giới hạn,
 *   chế độ kéo mô hình bằng chuột, tween camera + xoay mượt, khôi phục camera
 *   khi thoát trình chiếu) — phân biệt rõ camera / mô hình / linh kiện.
 * - Animation sau hoàn thiện đã có từ Phase 3 (robot cử động khớp theo sin,
 *   quạt PC quay, cầu sáng lần lượt) — Phase 6 kiểm tra + dùng lại cho bước 8
 *   của kịch bản trình diễn, không bịa chuyển động mới.
 *
 * Phase 8 — QA & Optimization (master prompt §§29–30, 32):
 * - Sửa rò GPU: `buildScanPlane` dispose con cũ của scanGroup trước khi clear
 *   (trước đây mỗi lần đổi mô hình rò BoxGeometry + EdgesGeometry + 2 material);
 *   `dispose()` thêm `composer.dispose()` (render target bloom); `disposeModel`
 *   dispose cả texture của material (phòng khi sau này thêm texture — hiện chưa
 *   có texture nào, mô hình chỉ dùng hình học thủ tục + màu).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { applyHologramHighlight, applySnapHighlight, edgeOpacityScale, HOLO_CYAN } from '../core/hologram';
import type { BuiltModel, ComponentTransform, ModelId, ToolMode, Vec3, ViewPreset } from '../core/types';
import { clampToBounds, MODEL_MOVE_BOUNDS } from '../modules/modelMovement';
import {
  clampDepthOffset,
  keyDepthDelta,
  shiftDragDepthDelta,
  wheelDepthDelta,
} from '../modules/dragDepth';
import type { SnapEvaluation } from '../modules/smartSnap';
import { findConnectorPartners } from '../modules/smartSnap';
import {
  evaluateMagneticDrag,
  magneticPull,
  releaseSnapEvaluation,
  snapPulseScale,
  SNAP_PULSE_DURATION_MS,
  type MagneticDragEvaluation,
} from '../modules/magneticSnap';
import type { PartLook } from '../core/partBuilder';
import { robotWavePose } from '../models/robot';
import { isGizmoHandleActive } from './gizmoPointer';
import { DRAG_FOLLOW_RATE, followFactor, MOUSE_FOLLOW_RATE, SmoothDelta } from './smoothMotion';
import { LabEnvironment } from './LabEnvironment';

export interface ViewerEvents {
  onSelect: (componentId: string | null) => void;
  onModelChanged: (modelId: ModelId) => void;
  /** Đồng hồ tốc độ mô phỏng (chỉ tàu mới có km/h; turntable báo 0 + running). */
  onSpeed?: (kmh: number, running: boolean) => void;
  /** Người dùng bắt đầu cầm kéo một linh kiện (AppShell tháo nó ra khỏi trạng thái lắp). */
  onDragStart?: (componentId: string) => void;
  /**
   * Đánh giá vị trí/góc đang kéo (AppShell chạy Smart Snap, trả về kết quả để Viewer
   * hiển thị ghost + highlight). Trả về null khi không có mô hình / không đánh giá.
   */
  onDragMove?: (componentId: string, position: Vec3, rotation: Vec3) => SnapEvaluation | null;
  /** Thả linh kiện (kèm đánh giá snap cuối cùng — null nếu không snap). */
  onDragEnd?: (componentId: string, evaluation: SnapEvaluation | null) => void;
  /**
   * Phase 12 — nhấn đúp vào linh kiện: yêu cầu rõ ràng để mở drawer thuộc
   * tính (chọn/kéo thường KHÔNG mở drawer — xem drawerPolicy.ts).
   */
  onDoubleClick?: (componentId: string) => void;
  /** Gizmo TransformControls thay đổi transform (AppShell cập nhật panel Thuộc tính). */
  onTransformChanged?: (componentId: string) => void;
}

export interface ViewerOptions {
  autoRotate: boolean;
  autoRotateSpeed: number;
  showGrid: boolean;
  showAxes: boolean;
  bloom: boolean;
}

/** Bảng màu vật liệu thực — mỗi linh kiện một màu phân biệt (không có "màu gốc" trong spec). */
const REAL_PALETTE = [
  0x38bdf8, 0xf59e0b, 0x34d399, 0xf472b6, 0xa78bfa, 0xfacc15,
  0x94a3b8, 0xfb7185, 0x22d3ee, 0x4ade80, 0xf97316, 0x60a5fa, 0xe879f9,
];

/** Góc mở đầu riêng cho mô hình cần nhìn chếch mới rõ (tàu giữ góc chính diện cũ). */
const MODEL_VIEWS: Partial<Record<ModelId, { direction: Vec3; fit: number }>> = {
  bridge: { direction: [-0.42, 0.34, 1], fit: 1.1 },
  robot: { direction: [0.32, 0.16, 1], fit: 1.62 },
  pc: { direction: [0.62, 0.34, 1], fit: 1.95 },
};

const HOME_POSITION = new THREE.Vector3(0, 3.6, 6.2);
const HOME_TARGET = new THREE.Vector3(0, 0.8, 0);
const SCAN_SECONDS = 2.2;
const MAX_SPEED_KMH = 350;
const STREAK_COUNT = 64;

/** Trạng thái kéo một linh kiện — dùng chung cho chuột (Phase 3) và cử chỉ (Phase 5). */
interface DragState {
  componentId: string;
  startX: number;
  startY: number;
  dragging: boolean;
  plane: THREE.Plane;
  grabOffset: THREE.Vector3;
  lastX: number;
  lastY: number;
  lastEvaluation: SnapEvaluation | null;
  /** true: kéo bằng cử chỉ — bắt đầu ngay, luôn ở chế độ Di chuyển. */
  gesture: boolean;
  /**
   * Phase 16 — điểm đích của kéo cử chỉ (đã kẹp bounds). moveGestureDrag chỉ
   * cập nhật đích theo nhịp detect; vòng render nội suy vị trí linh kiện về
   * đích mỗi khung hình (updateGestureDrag) nên linh kiện trượt mượt 60 fps
   * kể cả khi detect chậm hơn. Kéo chuột cũng dùng, nhưng bám nhanh hơn và
   * đích đã tính sẵn lực hút (xem applyDragMove).
   */
  target: THREE.Vector3 | null;
  bounds: { min: THREE.Vector3; max: THREE.Vector3 };
  /**
   * Phase 19 — độ lệch chiều sâu dọc trục camera so với mặt phẳng cầm
   * (dương: ra gần người xem, âm: vào sâu). Mặt phẳng kéo cố định không
   * đổi được chiều sâu nên đích lệch z không lắp được; wheel/Shift/phím
   * Q-E/tay gần-xa camera đều chỉnh trường này (xem dragDepth.ts).
   */
  depthOffset: number;
  /** NDC của lần di chuyển gần nhất — wheel/phím áp lại tại đúng điểm này. */
  lastNx: number;
  lastNy: number;
}

/** Tween camera (vị trí + tâm nhìn) hoặc xoay mô hình — Phase 6, chạy qua vòng lặp animate. */
interface CameraTween {
  kind: 'camera';
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
  resolve: () => void;
}

interface RotationTween {
  kind: 'rotation';
  fromY: number;
  toY: number;
  elapsed: number;
  duration: number;
  resolve: () => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class Viewer {
  private container: HTMLElement;
  private events: ViewerEvents;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private raycaster = new THREE.Raycaster();
  private clock = new THREE.Clock();
  private lab: LabEnvironment;
  private currentModel: BuiltModel | null = null;
  private selectedId: string | null = null;
  /** Linh kiện đang được điểm trỏ cử chỉ highlight (không phải lựa chọn thật). */
  private hoveredId: string | null = null;
  private resizeObserver: ResizeObserver;
  private animationId = 0;
  private disposed = false;

  private bloomEnabled: boolean;
  private realMaterialMode = false;
  private hiddenIds = new Set<string>();

  // Quét (scan plane).
  private scanGroup = new THREE.Group();
  private scanT = -1;
  private scanMinX = -7.5;
  private scanMaxX = 7.5;

  // Điểm đánh dấu connector (Connection View).
  private connectionMarkers: THREE.Group | null = null;
  private connectionMarkersVisible = false;

  // Chạy / trình diễn.
  private running = false;
  private speedKmh = 0;
  private lastReportedSpeed = -1;
  private lastReportedRunning = false;
  private streaks: THREE.LineSegments | null = null;
  private streakData: Array<{ x: number; y: number; z: number; len: number }> = [];

  // Kéo/thả + TransformControls (Phase 3).
  private gizmo: TransformControls;
  private toolMode: ToolMode | 'SELECT' = 'SELECT';
  private dragState: DragState | null = null;
  /** Xoay/zoom bằng tay và nút bấm: rút dần theo khung hình thay vì nhảy từng bước. */
  private readonly smoothModelYaw = new SmoothDelta();
  private readonly smoothOrbitYaw = new SmoothDelta();
  private readonly smoothOrbitPitch = new SmoothDelta();
  private readonly smoothZoom = new SmoothDelta();
  private pendingClick: { x: number; y: number } | null = null;
  private ghost: THREE.Mesh | null = null;
  private tickHandlers = new Set<(dt: number) => void>();
  private gizmoDragging = false;
  private gizmoDragId: string | null = null;
  private gizmoLastEvaluation: SnapEvaluation | null = null;

  // Phase 12 — Magnetic auto-snap: marker socket tương thích + guide line +
  // xung xác nhận sau khi snap.
  private socketMarkers: THREE.Mesh[] = [];
  private guideLine: THREE.Line | null = null;
  private snapPulse: { componentId: string; baseScale: THREE.Vector3; elapsedMs: number } | null = null;

  // Hoàn thiện + trình diễn sau hoàn thiện (Phase 3).
  private completedGlow = false;
  private showcaseTime = 0;
  private showcaseIndex = -1;

  // Di chuyển mô hình + tween camera/xoay mượt (Phase 6).
  private modelMoveMode = false;
  private modelDrag: {
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    movedPx: number;
    startPos: THREE.Vector3;
    moved: THREE.Vector3;
    /** Điểm mô hình đang trượt tới (đã kẹp trong giới hạn di chuyển). */
    target: Vec3 | null;
  } | null = null;
  private tweens: Array<CameraTween | RotationTween> = [];

  constructor(container: HTMLElement, options: ViewerOptions, events: ViewerEvents) {
    this.container = container;
    this.events = events;
    this.bloomEnabled = options.bloom;

    this.scene.background = new THREE.Color(0x040a17);
    this.scene.fog = new THREE.FogExp2(0x040a17, 0.045);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 520;
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 80);
    this.camera.position.copy(HOME_POSITION);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.copy(HOME_TARGET);
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 14;
    this.controls.autoRotate = options.autoRotate;
    this.controls.autoRotateSpeed = options.autoRotateSpeed;

    // Post-processing: Render → Bloom → Output (tone mapping / color space).
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.85, 0.55, 0.6);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.lab = new LabEnvironment({ showGrid: options.showGrid });
    this.lab.setShowAxes(options.showAxes);
    this.scene.add(this.lab.group);

    this.scene.add(this.scanGroup);
    this.scanGroup.visible = false;

    // TransformControls: gizmo Di chuyển / Xoay / Tỷ lệ cho linh kiện đang chọn.
    // Tạo sau khi renderer xong; gắn vào scene qua getHelper().
    this.gizmo = new TransformControls(this.camera, this.renderer.domElement);
    this.gizmo.setSize(0.9);
    this.gizmo.setSpace('world');
    this.gizmo.getHelper().visible = false;
    this.gizmo.addEventListener('dragging-changed', (event) => {
      this.gizmoDragging = Boolean((event as { value?: unknown }).value);
      this.controls.enabled = !this.gizmoDragging;
      if (this.gizmoDragging) {
        this.gizmoDragId = this.selectedId;
        this.gizmoLastEvaluation = null;
        if (this.gizmoDragId) {
          this.events.onDragStart?.(this.gizmoDragId);
          this.showSocketMarkers(this.gizmoDragId);
          this.showGhost(this.gizmoDragId);
        }
      } else if (this.gizmoDragId) {
        const id = this.gizmoDragId;
        const evaluation = this.gizmoLastEvaluation;
        this.gizmoDragId = null;
        this.gizmoLastEvaluation = null;
        this.clearGhost();
        this.clearMagneticVisuals();
        if (evaluation?.status === 'snap') this.flashSnapPulse(id);
        this.restoreHighlight(id);
        this.events.onDragEnd?.(id, evaluation);
      }
    });
    this.gizmo.addEventListener('objectChange', () => {
      if (!this.selectedId) return;
      const comp = this.getComponentGroup(this.selectedId);
      if (!comp) return;
      const evaluation = this.evaluateCurrentDrag(this.selectedId, comp);
      if (this.gizmoDragging) this.gizmoLastEvaluation = evaluation;
      this.updateMagneticVisuals(this.selectedId, evaluation);
      this.events.onTransformChanged?.(this.selectedId);
    });
    this.scene.add(this.gizmo.getHelper());

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.addEventListener('dblclick', this.handleDoubleClick);
    // Phase 19 — wheel khi đang kéo = chiều sâu (không kéo thì OrbitControls
    // zoom như thường); phím Q/E/PageUp/PageDown = chiều sâu khi kéo/chọn.
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('keydown', this.handleDepthKeyDown);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  /** Nạp model mới (dispose model cũ: geometry + material + renderer). */
  loadModel(model: BuiltModel): void {
    if (this.currentModel) {
      this.scene.remove(this.currentModel.root);
      this.disposeModel(this.currentModel);
    }
    this.stopRun();
    this.clearMagneticVisuals();
    this.snapPulse = null;
    this.gizmo.detach();
    this.gizmo.getHelper().visible = false;
    this.clearGhost();
    this.dragState = null;
    this.modelDrag = null;
    this.stopModelMotion();
    this.completedGlow = false;
    this.showcaseTime = 0;
    this.showcaseIndex = -1;
    this.scanT = -1;
    this.scanGroup.visible = false;
    this.currentModel = model;
    this.selectedId = null;
    this.hoveredId = null;
    this.hiddenIds.clear();
    this.scene.add(model.root);
    this.buildScanPlane(model);
    this.buildStreaks(model);
    this.buildConnectionMarkers(model);
    if (this.realMaterialMode) this.applyRealMaterials(model);
    this.fitCameraToModel(model);
    this.events.onModelChanged(model.id);
  }

  getCurrentModelId(): ModelId | null {
    return this.currentModel ? this.currentModel.id : null;
  }

  getSelectedId(): string | null {
    return this.selectedId;
  }

  getCurrentModel(): BuiltModel | null {
    return this.currentModel;
  }

  /** Chọn linh kiện theo id (dùng cho UI danh sách + giọng nói Phase 4). */
  selectById(componentId: string | null): void {
    if (!this.currentModel) return;
    if (this.selectedId === componentId) {
      this.syncGizmo();
      return;
    }
    this.clearHighlight();
    this.selectedId = componentId;
    if (componentId) {
      const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
      if (comp) {
        applyHologramHighlight(comp.group, 'selected');
        if (this.realMaterialMode) this.applyRealHighlight(comp.group, true);
      }
    }
    // Điểm trỏ cử chỉ có thể đã bị clearHighlight xóa highlight khi linh kiện
    // đang trỏ trùng với lựa chọn cũ — vẽ lại highlight trỏ nếu còn trỏ.
    if (this.hoveredId && this.hoveredId !== componentId) {
      const hovered = this.currentModel.components.find((c) => c.spec.id === this.hoveredId);
      if (hovered) applyHologramHighlight(hovered.group, 'selected');
    }
    this.syncGizmo();
    this.events.onSelect(this.selectedId);
  }

  /** Gắn/tháo gizmo TransformControls theo linh kiện đang chọn + chế độ công cụ. */
  private syncGizmo(): void {
    if (!this.currentModel || !this.selectedId || this.toolMode === 'SELECT') {
      this.gizmo.detach();
      this.gizmo.getHelper().visible = false;
      return;
    }
    const comp = this.currentModel.components.find((c) => c.spec.id === this.selectedId);
    if (!comp) {
      this.gizmo.detach();
      this.gizmo.getHelper().visible = false;
      return;
    }
    this.gizmo.setMode(this.toolMode === 'MOVE' ? 'translate' : this.toolMode === 'ROTATE' ? 'rotate' : 'scale');
    this.gizmo.attach(comp.group);
    this.gizmo.getHelper().visible = true;
  }

  /**
   * Đổi chế độ công cụ lắp ghép (Phase 3): SELECT ẩn gizmo; MOVE/ROTATE/SCALE
   * hiện gizmo tương ứng trên linh kiện đang chọn.
   */
  setToolMode(mode: ToolMode | 'SELECT'): void {
    this.toolMode = mode;
    this.syncGizmo();
  }

  getToolMode(): ToolMode | 'SELECT' {
    return this.toolMode;
  }

  /** Group Three.js của một linh kiện (dùng cho TransformControls / drag). */
  getComponentGroup(componentId: string): THREE.Group | null {
    if (!this.currentModel) return null;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    return comp ? comp.group : null;
  }

  /** Xoay toàn mô hình quanh trục Y, mượt theo khung hình (vuốt/trớn/xoay cổ tay). */
  rotateModelBy(angleRadians: number): void {
    if (!this.currentModel) return;
    this.smoothModelYaw.add(angleRadians);
  }

  /** Xoay một linh kiện quanh một trục (lệnh giọng nói rotate_component, Phase 4). */
  rotateComponentBy(componentId: string, axis: 'x' | 'y' | 'z', angleRadians: number): boolean {
    const group = this.getComponentGroup(componentId);
    if (!group) return false;
    group.rotation[axis] += angleRadians;
    return true;
  }

  /** Di chuyển toàn mô hình (lệnh giọng nói move_model, Phase 4). */
  moveModelBy(dx: number, dy: number, dz: number): void {
    if (!this.currentModel) return;
    this.currentModel.root.position.x += dx;
    this.currentModel.root.position.y += dy;
    this.currentModel.root.position.z += dz;
  }

  /** Di chuyển một linh kiện (lệnh giọng nói move_component, Phase 4). */
  moveComponentBy(componentId: string, dx: number, dy: number, dz: number): boolean {
    const group = this.getComponentGroup(componentId);
    if (!group) return false;
    group.position.x += dx;
    group.position.y += dy;
    group.position.z += dz;
    return true;
  }

  // ---------- Phase 6 — Model Movement: mô hình thực sự di chuyển ----------

  /** Vị trí hiện tại của toàn bộ mô hình (root); null khi chưa mở mô hình. */
  getModelPosition(): Vec3 | null {
    if (!this.currentModel) return null;
    const p = this.currentModel.root.position;
    return [p.x, p.y, p.z];
  }

  /** Đặt vị trí mô hình (kẹp trong giới hạn di chuyển — không dời ra khỏi tầm nhìn). */
  setModelPosition(position: Vec3): void {
    if (!this.currentModel) return;
    const clamped = clampToBounds(position, MODEL_MOVE_BOUNDS);
    this.currentModel.root.position.set(clamped.position[0], clamped.position[1], clamped.position[2]);
  }

  /** Góc xoay Y hiện tại của mô hình (radian). */
  getModelRotationY(): number {
    return this.currentModel ? this.currentModel.root.rotation.y : 0;
  }

  /** Bật/tắt chế độ "kéo mô hình bằng chuột": kéo vào mô hình thì dời cả root. */
  setModelMoveMode(enabled: boolean): void {
    this.modelMoveMode = enabled;
    if (!enabled) this.modelDrag = null;
  }

  isModelMoveMode(): boolean {
    return this.modelMoveMode;
  }

  /** Trạng thái camera (vị trí + tâm nhìn) — dùng để khôi phục khi thoát trình chiếu. */
  getCameraState(): { position: Vec3; target: Vec3 } | null {
    return {
      position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
    };
  }

  /** Khôi phục trạng thái camera đã lưu (thoát trình chiếu về đúng góc nhìn cũ). */
  setCameraState(state: { position: Vec3; target: Vec3 }): void {
    this.cancelSmoothCamera();
    this.camera.position.set(state.position[0], state.position[1], state.position[2]);
    this.controls.target.set(state.target[0], state.target[1], state.target[2]);
    this.controls.update();
  }

  /** Hủy mọi tween camera/xoay đang chạy (nút Dừng / lệnh "Dừng lại"). */
  stopModelMotion(): void {
    for (const tween of this.tweens) tween.resolve();
    this.tweens = [];
    this.smoothModelYaw.cancel();
    this.cancelSmoothCamera();
  }

  /** True khi đang có tween xoay mô hình chạy (dùng cho lệnh "Dừng lại" — Phase 10). */
  isRotating(): boolean {
    return this.tweens.some((tween) => tween.kind === 'rotation');
  }

  /**
   * Xoay mô hình mượt tới góc mới (nội suy easeInOutCubic) — dùng cho lệnh
   * "Xoay mô hình 360 độ" và kịch bản trình chiếu (Phase 4 xoay tức thời).
   * Resolve khi xong; hủy tween cũ cùng loại trước khi chạy tween mới.
   */
  rotateModelAnimated(angleRadians: number, durationMs = 1200): Promise<void> {
    if (!this.currentModel) return Promise.resolve();
    this.cancelTweensOfKind('rotation');
    const fromY = this.currentModel.root.rotation.y;
    return new Promise<void>((resolve) => {
      this.tweens.push({
        kind: 'rotation',
        fromY,
        toY: fromY + angleRadians,
        elapsed: 0,
        duration: Math.max(1, durationMs) / 1000,
        resolve,
      });
    });
  }

  /**
   * Di chuyển camera mượt tới vị trí + tâm nhìn mới (trình chiếu chuyển cảnh).
   * Resolve khi xong.
   */
  animateCameraTo(position: Vec3, target: Vec3, durationMs = 900): Promise<void> {
    this.cancelTweensOfKind('camera');
    return new Promise<void>((resolve) => {
      this.tweens.push({
        kind: 'camera',
        fromPos: this.camera.position.clone(),
        toPos: new THREE.Vector3(position[0], position[1], position[2]),
        fromTarget: this.controls.target.clone(),
        toTarget: new THREE.Vector3(target[0], target[1], target[2]),
        elapsed: 0,
        duration: Math.max(1, durationMs) / 1000,
        resolve,
      });
    });
  }

  /**
   * Tập trung camera vào linh kiện bằng chuyển động mượt (trình chiếu highlight).
   * False khi không có mô hình / linh kiện.
   */
  focusComponentAnimated(componentId: string, durationMs = 900): Promise<boolean> {
    if (!this.currentModel) return Promise.resolve(false);
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return Promise.resolve(false);
    const box = new THREE.Box3().setFromObject(comp.group);
    if (box.isEmpty()) return Promise.resolve(false);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const dist = Math.max(2.5, Math.max(size.x, size.y, size.z) * 2.4);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.lengthSq() === 0) dir.set(0, 0.4, 1).normalize();
    const targetPos = center.clone().add(dir.multiplyScalar(dist));
    this.selectById(componentId);
    return this.animateCameraTo(
      [targetPos.x, targetPos.y, targetPos.z],
      [center.x, center.y, center.z],
      durationMs,
    ).then(() => true);
  }

  private cancelTweensOfKind(kind: 'camera' | 'rotation'): void {
    if (kind === 'camera') this.cancelSmoothCamera();
    else this.smoothModelYaw.cancel();
    const kept: Array<CameraTween | RotationTween> = [];
    for (const tween of this.tweens) {
      if (tween.kind === kind) tween.resolve();
      else kept.push(tween);
    }
    this.tweens = kept;
  }

  /** Nội suy mọi tween đang chạy (gọi mỗi khung hình từ animate()). */
  private updateTweens(dt: number): void {
    if (this.tweens.length === 0) return;
    const done: Array<CameraTween | RotationTween> = [];
    for (const tween of this.tweens) {
      tween.elapsed += dt;
      const raw = Math.min(1, tween.elapsed / tween.duration);
      const t = easeInOutCubic(raw);
      if (tween.kind === 'camera') {
        this.camera.position.lerpVectors(tween.fromPos, tween.toPos, t);
        this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, t);
        this.controls.update();
      } else if (this.currentModel) {
        this.currentModel.root.rotation.y = tween.fromY + (tween.toY - tween.fromY) * t;
      }
      if (raw >= 1) done.push(tween);
    }
    if (done.length > 0) {
      this.tweens = this.tweens.filter((tween) => !done.includes(tween));
      for (const tween of done) tween.resolve();
    }
  }

  /** Co/giãn một linh kiện theo hệ số, kẹp 0,5–2× (giống giới hạn panel Thuộc tính). */
  scaleComponentBy(componentId: string, factor: number): boolean {
    const group = this.getComponentGroup(componentId);
    if (!group) return false;
    const next = Math.min(2, Math.max(0.5, group.scale.x * factor));
    group.scale.setScalar(next);
    return true;
  }

  /** Chọn linh kiện rồi tập trung camera vào nó (lệnh giọng nói zoom_component). */
  focusComponent(componentId: string): boolean {
    if (!this.currentModel) return false;
    if (!this.currentModel.components.some((c) => c.spec.id === componentId)) return false;
    this.selectById(componentId);
    return this.focusSelected();
  }

  /** Đặt vị trí / góc xoay / tỉ lệ của một linh kiện (panel Thuộc tính nhập số). */
  setComponentTransform(
    componentId: string,
    position: Vec3,
    rotation: Vec3,
    scale: number,
  ): boolean {
    const group = this.getComponentGroup(componentId);
    if (!group) return false;
    group.position.set(position[0], position[1], position[2]);
    group.rotation.set(rotation[0], rotation[1], rotation[2]);
    group.scale.setScalar(scale);
    return true;
  }

  /** Đăng ký hàm chạy mỗi khung hình (AssemblyEngine.update chạy qua đây). */
  onTick(handler: (dt: number) => void): () => void {
    this.tickHandlers.add(handler);
    return () => {
      this.tickHandlers.delete(handler);
    };
  }

  /** Vị trí / góc xoay / tỉ lệ hiện tại của một linh kiện (panel Thuộc tính đọc). */
  getComponentTransform(componentId: string): ComponentTransform | null {
    if (!this.currentModel) return null;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return null;
    const p = comp.group.position;
    const r = comp.group.rotation;
    const s = comp.group.scale;
    return {
      position: [p.x, p.y, p.z],
      rotation: [r.x, r.y, r.z],
      scale: s.x === s.y && s.y === s.z ? s.x : [s.x, s.y, s.z],
    };
  }

  /** Ẩn/hiện một linh kiện (raycast bỏ qua linh kiện đang ẩn). */
  setComponentVisible(componentId: string, visible: boolean): void {
    if (!this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    comp.group.visible = visible;
    if (visible) this.hiddenIds.delete(componentId);
    else {
      this.hiddenIds.add(componentId);
      if (this.selectedId === componentId) this.selectById(null);
    }
  }

  isComponentVisible(componentId: string): boolean {
    return !this.hiddenIds.has(componentId);
  }

  resetView(): void {
    this.cancelSmoothCamera();
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.camera.position.copy(HOME_POSITION);
    this.controls.target.copy(HOME_TARGET);
    this.controls.update();
  }

  /** Xoay camera quanh trục Y qua tâm nhìn (lệnh MOVE_LEFT / MOVE_RIGHT). */
  orbitCamera(angleRadians: number): void {
    this.smoothOrbitYaw.add(angleRadians);
  }

  /**
   * Nghiêng góc nhìn lên/xuống quanh trục phải của camera (cử chỉ tay, Phase 5):
   * góc dương → camera lên cao (nhìn xuống nhiều hơn). Kẹp trong giới hạn cực
   * của OrbitControls; vượt giới hạn thì không đổi gì.
   */
  orbitCameraVertical(angleRadians: number): void {
    this.smoothOrbitPitch.add(angleRadians);
  }

  private cancelSmoothCamera(): void {
    this.smoothOrbitYaw.cancel();
    this.smoothOrbitPitch.cancel();
    this.smoothZoom.cancel();
  }

  /** Áp phần xoay/zoom của khung hình này (controls.update() chạy sau đó trong animate). */
  private updateSmoothMotion(dt: number): void {
    const modelYaw = this.smoothModelYaw.step(dt);
    if (this.currentModel) this.currentModel.root.rotation.y += modelYaw;

    const yaw = this.smoothOrbitYaw.step(dt);
    const pitch = this.smoothOrbitPitch.step(dt);
    const zoom = this.smoothZoom.step(dt);
    if (yaw === 0 && pitch === 0 && zoom === 0) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    if (pitch !== 0) this.tiltOffset(offset, pitch);
    if (zoom !== 0) {
      const wanted = offset.length() * Math.exp(zoom);
      const len = THREE.MathUtils.clamp(wanted, this.controls.minDistance, this.controls.maxDistance);
      if (len !== wanted) this.smoothZoom.cancel();
      offset.setLength(len);
    }
    this.camera.position.copy(this.controls.target).add(offset);
  }

  private tiltOffset(offset: THREE.Vector3, angleRadians: number): void {
    const len = offset.length();
    if (len === 0) return;
    const right = new THREE.Vector3().crossVectors(
      offset.clone().normalize(),
      new THREE.Vector3(0, 1, 0),
    );
    if (right.lengthSq() < 1e-6) return;
    right.normalize();
    const next = offset.clone().applyAxisAngle(right, angleRadians);
    const polar = Math.acos(THREE.MathUtils.clamp(next.y / len, -1, 1));
    if (polar < 0.08 || polar > this.controls.maxPolarAngle) {
      this.smoothOrbitPitch.cancel();
      return;
    }
    offset.copy(next);
  }

  /**
   * Chọn linh kiện tại vị trí tay (tọa độ chuẩn hóa 0..1 trên khung viewport) —
   * raycast như click chuột. Trả về id trúng, null khi tay chỉ vào nền (bỏ chọn).
   */
  selectAtNormalized(x: number, y: number): string | null {
    const id = this.pickComponentAtNdc(x * 2 - 1, -(y * 2 - 1));
    this.selectById(id);
    return id;
  }

  /**
   * Raycast tại vị trí tay (tọa độ chuẩn hóa 0..1) mà KHÔNG đổi lựa chọn —
   * dùng cho điểm trỏ cử chỉ (Phase 11). Cùng phép đổi sang NDC như
   * selectAtNormalized nên điểm trỏ và tia chọn luôn khớp nhau.
   */
  pickComponentAtNormalized(x: number, y: number): string | null {
    return this.pickComponentAtNdc(x * 2 - 1, -(y * 2 - 1));
  }

  /**
   * Highlight linh kiện đang được điểm trỏ (Phase 11): dùng đúng kiểu highlight
   * 'selected', không đổi lựa chọn thật. null = bỏ highlight trỏ. Khi linh kiện
   * đang trỏ trùng với linh kiện đang chọn thì không làm gì thêm (đã highlight sẵn).
   */
  setHoverComponent(componentId: string | null): void {
    if (!this.currentModel) {
      this.hoveredId = null;
      return;
    }
    if (componentId !== this.hoveredId) {
      if (this.hoveredId) this.restoreHighlight(this.hoveredId);
      this.hoveredId = componentId;
    }
    if (componentId && componentId !== this.selectedId) {
      const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
      if (comp) applyHologramHighlight(comp.group, 'selected');
    }
  }

  /**
   * Bắt đầu kéo một linh kiện bằng cử chỉ (chụm/nắm): cùng mặt phẳng kéo +
   * Smart Snap + ghost như kéo chuột, nhưng bắt đầu ngay (không ngưỡng 5 px)
   * và luôn ở chế độ Di chuyển (bất kể toolMode hiện tại). False khi đang kéo
   * (chuột/cử chỉ) hoặc không có linh kiện.
   */
  beginGestureDrag(componentId: string, x: number, y: number): boolean {
    if (!this.currentModel || this.dragState) return false;
    const state = this.createDragState(componentId, x * 2 - 1, -(y * 2 - 1), true, 0, 0);
    if (!state) return false;
    this.dragState = state;
    this.beginDrag(state);
    return true;
  }

  /**
   * Di chuyển linh kiện đang kéo bằng cử chỉ theo vị trí tay (chuẩn hóa
   * 0..1). depthOffset (Phase 19, tùy chọn): tay đưa gần camera → dương
   * (linh kiện ra gần), đẩy tay xa → âm (vào sâu); xem handDepthOffset.
   */
  moveGestureDrag(x: number, y: number, depthOffset?: number): void {
    if (!this.dragState?.gesture || !this.dragState.dragging) return;
    if (depthOffset !== undefined) {
      this.dragState.depthOffset = clampDepthOffset(depthOffset);
    }
    this.applyDragMove(this.dragState, x * 2 - 1, -(y * 2 - 1), 0, 0);
  }

  /**
   * Phase 19 — chỉnh chiều sâu của linh kiện đang kéo (wheel/Shift/phím
   * Q-E): cộng delta vào depthOffset rồi áp lại tại điểm con trỏ gần nhất
   * để linh kiện dịch ngay dọc trục camera + đánh giá snap/magnetic lại.
   * Trả về true khi có linh kiện đang kéo nhận lệnh.
   */
  adjustDragDepth(delta: number): boolean {
    const state = this.dragState;
    if (!state?.dragging || delta === 0) return false;
    if (!state.gesture && this.toolMode !== 'MOVE') return false;
    state.depthOffset = clampDepthOffset(state.depthOffset + delta);
    this.applyDragMove(state, state.lastNx, state.lastNy, 0, 0);
    return true;
  }

  /** Độ lệch chiều sâu hiện tại của lần kéo (0 khi không kéo) — cho HUD/test. */
  getDragDepthOffset(): number {
    return this.dragState?.dragging ? this.dragState.depthOffset : 0;
  }

  /**
   * Phase 19 — phím Q/E khi KHÔNG kéo nhưng có linh kiện đang chọn ở chế
   * độ Di chuyển: đẩy/kéo linh kiện dọc trục camera từng bước, đánh giá
   * snap + hút magnetic như thả tay (đủ gần đích thì lắp luôn qua
   * onDragEnd). Trả về true khi đã xử lý.
   */
  nudgeSelectedDepth(delta: number): boolean {
    if (!this.currentModel || !this.selectedId || this.dragState?.dragging) return false;
    if (this.toolMode !== 'MOVE' || delta === 0) return false;
    const comp = this.currentModel.components.find((c) => c.spec.id === this.selectedId);
    if (!comp) return false;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    this.events.onDragStart?.(comp.spec.id);
    this.showGhost(comp.spec.id);
    this.showSocketMarkers(comp.spec.id);
    comp.group.position.addScaledVector(forward, -delta);
    let evaluation = this.evaluateCurrentDrag(comp.spec.id, comp.group);
    const mag = this.computeMagnetic(comp.spec.id);
    if (mag?.shouldPull && mag.pullTarget) {
      const pulled = magneticPull(
        [comp.group.position.x, comp.group.position.y, comp.group.position.z],
        mag.pullTarget,
        mag.pullFactor,
      );
      comp.group.position.set(pulled[0], pulled[1], pulled[2]);
      evaluation = this.evaluateCurrentDrag(comp.spec.id, comp.group);
    }
    this.updateMagneticVisuals(comp.spec.id, evaluation);
    this.events.onTransformChanged?.(comp.spec.id);
    // Phase 19 — đẩy phím vào vùng hút cũng tự lắp như thả tay.
    evaluation = this.computeReleaseEvaluation(comp.spec.id) ?? evaluation;
    if (evaluation?.status === 'snap') {
      this.clearGhost();
      this.clearMagneticVisuals();
      this.flashSnapPulse(comp.spec.id);
      this.restoreHighlight(comp.spec.id);
      this.events.onDragEnd?.(comp.spec.id, evaluation);
    }
    return true;
  }

  /** Thả linh kiện đang kéo bằng cử chỉ (đánh giá snap như thả chuột). */
  endGestureDrag(): void {
    if (!this.dragState?.gesture || !this.dragState.dragging) return;
    this.endDrag(this.dragState);
  }

  isGestureDragging(): boolean {
    return Boolean(this.dragState?.gesture && this.dragState.dragging);
  }

  /** Phóng to / thu nhỏ theo hệ số (factor < 1: lại gần; > 1: ra xa). */
  zoomBy(factor: number): void {
    if (factor > 0) this.smoothZoom.add(Math.log(factor));
  }

  /** Chuyển góc nhìn đặt sẵn trước/sau/trái/phải/trên/dưới (theo khung model hiện tại). */
  setViewPreset(preset: ViewPreset): void {
    if (!this.currentModel) return;
    this.cancelSmoothCamera();
    const box = new THREE.Box3().setFromObject(this.currentModel.root);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const d = Math.max(6, Math.max(size.x, size.y, size.z) * 1.6);
    // Góc nhìn dưới cần nhìn từ dưới mặt bàn: nới giới hạn cực của OrbitControls.
    this.controls.maxPolarAngle = preset === 'bottom' ? Math.PI * 0.98 : Math.PI * 0.48;
    const y = center.y + d * 0.3;
    switch (preset) {
      case 'front':
        this.camera.position.set(center.x, y, center.z + d);
        break;
      case 'back':
        this.camera.position.set(center.x, y, center.z - d);
        break;
      case 'left':
        this.camera.position.set(center.x - d, y, center.z);
        break;
      case 'right':
        this.camera.position.set(center.x + d, y, center.z);
        break;
      case 'top':
        this.camera.position.set(center.x, center.y + d, center.z + 0.001);
        break;
      case 'bottom':
        this.camera.position.set(center.x, center.y - d, center.z + 0.001);
        break;
    }
    this.controls.target.copy(center);
    this.controls.update();
  }

  /** Tập trung camera vào linh kiện đang chọn (không chọn gì thì không làm gì). */
  focusSelected(): boolean {
    if (!this.currentModel || !this.selectedId) return false;
    const comp = this.currentModel.components.find((c) => c.spec.id === this.selectedId);
    if (!comp) return false;
    const box = new THREE.Box3().setFromObject(comp.group);
    if (box.isEmpty()) return false;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const dist = Math.max(2.5, Math.max(size.x, size.y, size.z) * 2.4);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.lengthSq() === 0) dir.set(0, 0.4, 1).normalize();
    this.cancelSmoothCamera();
    this.controls.target.copy(center);
    this.camera.position.copy(center).add(dir.multiplyScalar(dist));
    this.controls.update();
    return true;
  }

  setAutoRotate(enabled: boolean, speed?: number): void {
    this.controls.autoRotate = enabled;
    if (speed !== undefined) this.controls.autoRotateSpeed = speed;
  }

  isAutoRotate(): boolean {
    return this.controls.autoRotate;
  }

  setShowGrid(show: boolean): void {
    this.lab.setShowGrid(show);
  }

  setShowAxes(show: boolean): void {
    this.lab.setShowAxes(show);
  }

  // ---------- Holographic Rendering (bloom / vật liệu thực / quét / chạy) ----------

  setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
  }

  isBloomEnabled(): boolean {
    return this.bloomEnabled;
  }

  /**
   * Chế độ xem thực: vật liệu chuẩn MeshStandardMaterial (màu phân biệt theo linh kiện),
   * viền hologram ẩn. Tắt → trở lại vật liệu hologram gốc. Highlight chọn vẫn hoạt động
   * (emissive xanh dương) ở cả hai chế độ.
   */
  setRealMaterialMode(enabled: boolean): void {
    if (this.realMaterialMode === enabled) return;
    this.realMaterialMode = enabled;
    if (!this.currentModel) return;
    if (enabled) this.applyRealMaterials(this.currentModel);
    else this.applyHologramMaterials(this.currentModel);
  }

  isRealMaterialMode(): boolean {
    return this.realMaterialMode;
  }

  /** Kích hoạt một lượt quét (mặt phẳng chạy qua mô hình trong 2,2 s rồi tự tắt). */
  triggerScan(): boolean {
    if (!this.currentModel || this.scanT >= 0) return false;
    this.scanT = 0;
    this.scanGroup.visible = true;
    return true;
  }

  isScanning(): boolean {
    return this.scanT >= 0;
  }

  /**
   * Bắt đầu chạy: tàu → tăng tốc 0–350 km/h + vệt luồng khí; mô hình khác → trình diễn
   * xoay 360° (turntable). Gọi lại để dừng (giảm tốc về 0 rồi tắt vệt khí).
   */
  toggleRun(): boolean {
    this.running = !this.running;
    if (!this.running) {
      // Dừng trình diễn phải về tư thế gốc, nếu không khớp dừng giữa chừng sẽ bị
      // chấm là lắp sai vị trí.
      this.restoreShowcasePose();
      this.reportSpeed(true);
    } else {
      this.showcaseTime = 0;
    }
    return this.running;
  }

  isRunning(): boolean {
    return this.running;
  }

  /** Chế độ chạy của mô hình hiện tại: 'train' (tốc độ + vệt khí) hay 'turntable' (xoay). */
  getRunMode(): 'train' | 'turntable' {
    return this.currentModel && this.currentModel.id === 'train' ? 'train' : 'turntable';
  }

  getSpeedKmh(): number {
    return Math.round(this.speedKmh);
  }

  stopRun(): void {
    if (!this.running && this.speedKmh === 0) return;
    this.running = false;
    this.speedKmh = 0;
    if (this.streaks) this.streaks.visible = false;
    this.restoreShowcasePose();
    this.reportSpeed(true);
  }

  /**
   * Khôi phục tư thế gốc sau khi dừng trình diễn sau hoàn thiện (robot tay về góc
   * đích, cầu hết nhấp nháy theo trình tự).
   */
  private restoreShowcasePose(): void {
    if (!this.currentModel || !this.completedGlow) return;
    this.showcaseIndex = -1;
    if (this.currentModel.id === 'robot') {
      // Trả các khớp đã cử động về đúng vị trí + góc đích (bỏ qua linh kiện đang tháo).
      this.applyRobotPose(0);
    }
    if (this.currentModel.id === 'bridge') {
      for (const comp of this.currentModel.components) {
        this.applyCompletedGlowToGroup(comp.group);
      }
    }
  }

  /** Bật/tắt Connection View: chấm cam tại vị trí từng connector của mô hình hiện tại. */
  setConnectionMarkersVisible(visible: boolean): void {
    this.connectionMarkersVisible = visible;
    if (this.connectionMarkers) this.connectionMarkers.visible = visible;
  }

  isConnectionMarkersVisible(): boolean {
    return this.connectionMarkersVisible;
  }

  /** Đặt lại vị trí mô hình về trạng thái lắp ráp (dùng cho nút Reset vị trí). */
  resetModelPosition(): void {
    if (!this.currentModel) return;
    this.cancelTweensOfKind('rotation');
    for (const comp of this.currentModel.components) {
      comp.group.position.set(comp.spec.position[0], comp.spec.position[1], comp.spec.position[2]);
      comp.group.rotation.set(comp.spec.rotation[0], comp.spec.rotation[1], comp.spec.rotation[2]);
      const scale = comp.spec.scale;
      if (typeof scale === 'number') comp.group.scale.setScalar(scale);
      else comp.group.scale.set(scale[0], scale[1], scale[2]);
    }
    this.currentModel.root.rotation.y = 0;
    this.currentModel.root.position.set(0, 0, 0);
  }

  /** Cập nhật kích thước render/composer theo container (gọi khi hiện lại view 3D). */
  resize(): void {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 520;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animationId);
    this.stopModelMotion();
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('dblclick', this.handleDoubleClick);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('keydown', this.handleDepthKeyDown);
    this.gizmo.dispose();
    if (this.currentModel) this.disposeModel(this.currentModel);
    this.controls.dispose();
    // Phase 8 — giải phóng render target của EffectComposer (bloom), không chỉ
    // renderer: nếu không, mỗi lần tạo/hủy Viewer rò 2 render target full-size.
    this.composer.dispose();
    this.renderer.dispose();
  }

  /**
   * Phase 19 — lăn chuột trong lúc đang kéo linh kiện (chế độ Di chuyển
   * hoặc kéo bằng cử chỉ): đổi chiều sâu thay vì zoom camera. Không kéo
   * thì không chặn — OrbitControls zoom như thường.
   */
  private handleWheel = (event: WheelEvent): void => {
    if (!this.dragState?.dragging) return;
    if (!this.dragState.gesture && this.toolMode !== 'MOVE') return;
    event.preventDefault();
    event.stopPropagation();
    this.adjustDragDepth(wheelDepthDelta(event.deltaY, event.deltaMode));
  };

  /**
   * Phase 19 — phím chiều sâu Q (đẩy vào) / E (kéo ra) / PageDown /
   * PageUp: đang kéo thì chỉnh depthOffset; không kéo mà có linh kiện
   * đang chọn ở chế độ Di chuyển thì đẩy/kéo linh kiện từng bước.
   * Không bắt phím khi đang gõ trong ô nhập.
   */
  private handleDepthKeyDown = (event: KeyboardEvent): void => {
    const delta = keyDepthDelta(event.code) || keyDepthDelta(event.key);
    if (delta === 0) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (this.adjustDragDepth(delta) || this.nudgeSelectedDepth(delta)) {
      event.preventDefault();
    }
  };

  /**
   * Nhấn chuột: ghi nhận điểm bắt đầu — click (thả ra không di chuyển) thì chọn,
   * kéo quá ngưỡng 5 px thì bắt đầu kéo/thả linh kiện (Phase 3). Nhấn trúng gizmo
   * TransformControls thì để gizmo xử lý (không bắt đầu kéo mesh).
   */
  private handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.currentModel) return;
    if (this.gizmoDragging || this.gizmo.dragging) return;
    if (this.dragState?.gesture) return; // Đang kéo bằng cử chỉ — chuột không giành.
    if (isGizmoHandleActive(this.gizmo)) return;
    this.pendingClick = { x: event.clientX, y: event.clientY };
    const componentId = this.pickComponent(event);
    if (!componentId) {
      this.dragState = null;
      return;
    }
    // Phase 6 — chế độ "kéo mô hình bằng chuột": kéo vào bất kỳ linh kiện nào
    // cũng dời CẢ mô hình (root), không kéo riêng linh kiện đó.
    if (this.modelMoveMode) {
      this.modelDrag = {
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        movedPx: 0,
        startPos: this.currentModel.root.position.clone(),
        moved: new THREE.Vector3(),
        target: null,
      };
      this.controls.enabled = false;
      return;
    }
    const { nx, ny } = this.pointerEventToNdc(event);
    this.dragState = this.createDragState(componentId, nx, ny, false, event.clientX, event.clientY);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.currentModel || this.gizmoDragging || this.gizmo.dragging) return;
    // Phase 6 — kéo mô hình: đổi pixel chuột thành mét trong không gian theo
    // hướng phải/lên của camera tại độ sâu của mô hình, kẹp trong giới hạn.
    if (this.modelDrag) {
      const drag = this.modelDrag;
      const dxPx = event.clientX - drag.lastX;
      const dyPx = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.movedPx += Math.abs(dxPx) + Math.abs(dyPx);
      const rect = this.renderer.domElement.getBoundingClientRect();
      const dist = this.camera.position.distanceTo(this.controls.target);
      const worldPerPixel = (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / Math.max(1, rect.height);
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
      drag.moved.addScaledVector(right, dxPx * worldPerPixel);
      drag.moved.addScaledVector(up, -dyPx * worldPerPixel);
      const next: Vec3 = [
        drag.startPos.x + drag.moved.x,
        drag.startPos.y + drag.moved.y,
        drag.startPos.z + drag.moved.z,
      ];
      drag.target = clampToBounds(next, MODEL_MOVE_BOUNDS).position;
      return;
    }
    if (!this.dragState) return;
    if (this.dragState.gesture) return; // Kéo bằng cử chỉ do GestureActionController điều khiển.
    // Chế độ Chọn: kéo chuột là xoay camera (OrbitControls), không kéo linh kiện.
    if (this.toolMode === 'SELECT') return;
    const state = this.dragState;
    const moved = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
    if (!state.dragging) {
      if (moved < 5) return;
      // Bắt đầu kéo: chọn linh kiện, tháo ra khỏi trạng thái lắp, tắt OrbitControls.
      this.beginDrag(state);
    }
    const { nx, ny } = this.pointerEventToNdc(event);
    const dxPx = event.clientX - state.lastX;
    const dyPx = event.clientY - state.lastY;
    // Phase 19 — Shift + kéo dọc = chiều sâu (xuống: đẩy vào sâu, lên: kéo
    // ra gần); giữ nguyên vị trí ngang/dọc trên màn hình trong lúc chỉnh sâu.
    if (event.shiftKey && this.toolMode === 'MOVE') {
      state.depthOffset = clampDepthOffset(state.depthOffset + shiftDragDepthDelta(dyPx));
      this.applyDragMove(state, state.lastNx, state.lastNy, 0, 0);
      state.lastX = event.clientX;
      state.lastY = event.clientY;
      return;
    }
    this.applyDragMove(state, nx, ny, dxPx, dyPx);
    state.lastX = event.clientX;
    state.lastY = event.clientY;
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.currentModel) return;
    // Phase 6 — thả mô hình sau khi kéo: bật lại OrbitControls; kéo chưa tới
    // 5 px thì tính là click (chọn linh kiện như thường).
    if (this.modelDrag) {
      const drag = this.modelDrag;
      this.modelDrag = null;
      if (drag.target) this.setModelPosition(drag.target); // thả ở đâu đứng đúng ở đó
      this.controls.enabled = true;
      if (drag.movedPx < 5) {
        const componentId = this.pickComponent(event);
        this.selectById(componentId);
      }
      this.pendingClick = null;
      return;
    }
    if (this.dragState?.dragging) {
      if (this.dragState.gesture) return; // Thả bằng cử chỉ do endGestureDrag xử lý.
      this.endDrag(this.dragState);
      return;
    }
    this.dragState = null;
    // Click (không kéo): chọn linh kiện trúng raycast, hoặc bỏ chọn khi nhấn nền.
    if (this.pendingClick && !this.gizmoDragging && !this.gizmo.dragging) {
      const componentId = this.pickComponent(event);
      this.selectById(componentId);
    }
    this.pendingClick = null;
  };

  /**
   * Tạo trạng thái kéo cho một linh kiện: mặt phẳng kéo vuông góc camera qua điểm
   * cầm + độ lệch điểm cầm + giới hạn theo khung model. Dùng chung cho chuột
   * (Phase 3) và cử chỉ tay (Phase 5). Cử chỉ bắt đầu kéo ngay (dragging=true);
   * chuột đợi vượt ngưỡng 5 px mới bắt đầu.
   */
  private createDragState(
    componentId: string,
    nx: number,
    ny: number,
    gesture: boolean,
    startX: number,
    startY: number,
  ): DragState | null {
    if (!this.currentModel) return null;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return null;
    // Mặt phẳng kéo: vuông góc camera, qua điểm cầm — cho phép kéo tự do trong 3D.
    const normal = new THREE.Vector3();
    this.camera.getWorldDirection(normal);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, comp.group.position);
    const grab = this.rayToPlaneAtNdc(nx, ny, plane);
    const grabOffset = grab ? grab.sub(comp.group.position) : new THREE.Vector3();
    const box = new THREE.Box3().setFromObject(this.currentModel.root);
    const scale = this.currentModel.root.scale.x || 1;
    return {
      componentId,
      startX,
      startY,
      dragging: gesture,
      plane,
      grabOffset,
      lastX: startX,
      lastY: startY,
      lastEvaluation: null,
      gesture,
      target: null,
      depthOffset: 0,
      lastNx: nx,
      lastNy: ny,
      bounds: {
        min: new THREE.Vector3(box.min.x / scale - 1, -1, box.min.z / scale - 1),
        max: new THREE.Vector3(box.max.x / scale + 1, 4, box.max.z / scale + 1),
      },
    };
  }

  /**
   * Bắt đầu kéo: chọn linh kiện, tháo ra khỏi trạng thái lắp (qua onDragStart),
   * tắt OrbitControls, highlight "đang cầm" + hiện ghost tại đích.
   */
  private beginDrag(state: DragState): void {
    state.dragging = true;
    if (!state.gesture) this.pendingClick = null;
    this.selectById(state.componentId);
    this.controls.enabled = false;
    this.events.onDragStart?.(state.componentId);
    const comp = this.currentModel?.components.find((c) => c.spec.id === state.componentId);
    if (comp) applyHologramHighlight(comp.group, 'held');
    this.showGhost(state.componentId);
    this.showSocketMarkers(state.componentId);
  }

  /**
   * Áp dụng một bước kéo: chế độ Xoay kéo ngang xoay quanh Y, chế độ Tỷ lệ kéo
   * dọc co/giãn, còn lại (Di chuyển — và luôn luôn với cử chỉ) kéo trên mặt phẳng
   * qua điểm cầm. Cập nhật ghost + highlight theo Smart Snap.
   */
  private applyDragMove(state: DragState, nx: number, ny: number, dxPx: number, dyPx: number): void {
    if (!this.currentModel) return;
    state.lastNx = nx;
    state.lastNy = ny;
    const comp = this.currentModel.components.find((c) => c.spec.id === state.componentId);
    if (!comp) return;
    const mode = state.gesture ? 'MOVE' : this.toolMode;
    let previous: THREE.Vector3 | null = null;
    if (mode === 'ROTATE') {
      // Chế độ Xoay: kéo ngang xoay quanh trục Y.
      comp.group.rotation.y += dxPx * 0.01;
    } else if (mode === 'SCALE') {
      // Chế độ Tỷ lệ: kéo dọc co/giãn đều (0,5–2×).
      const next = THREE.MathUtils.clamp(comp.group.scale.x * (1 - dyPx * 0.005), 0.5, 2);
      comp.group.scale.setScalar(next);
    } else {
      // Chế độ Di chuyển (mặc định): kéo trên mặt phẳng qua điểm cầm.
      const point = this.rayToPlaneAtNdc(nx, ny, state.plane);
      if (point) {
        const next = point.sub(state.grabOffset);
        // Phase 19 — dịch dọc trục camera theo depthOffset: plane.normal là
        // hướng nhìn (vào cảnh) nên offset dương (ra gần) trừ theo normal.
        // Nhờ vậy linh kiện tới được đích lệch chiều sâu, snap/hút 3D ăn.
        if (state.depthOffset !== 0) {
          next.addScaledVector(state.plane.normal, -state.depthOffset);
        }
        const clamped = new THREE.Vector3(
          THREE.MathUtils.clamp(next.x, state.bounds.min.x, state.bounds.max.x),
          THREE.MathUtils.clamp(next.y, state.bounds.min.y, state.bounds.max.y),
          THREE.MathUtils.clamp(next.z, state.bounds.min.z, state.bounds.max.z),
        );
        if (state.gesture) {
          // Phase 16 — chỉ ghi đích; updateGestureDrag nội suy theo khung
          // render. Đánh giá snap/magnetic chạy ở đó theo vị trí thật.
          state.target = clamped;
          return;
        }
        // Kéo chuột: đánh giá snap + lực hút tại đúng điểm con trỏ, linh kiện
        // trượt tới đó trong updateMouseDrag.
        previous = comp.group.position.clone();
        comp.group.position.copy(clamped);
      }
    }
    state.lastEvaluation = this.evaluateCurrentDrag(state.componentId, comp.group);
    // Phase 12 — Magnetic auto-snap: trong bán kính hút thì kéo mượt (lerp)
    // về đích; gần socket sai thì KHÔNG hút (đánh giá magnetic quyết định).
    const mag = this.computeMagnetic(state.componentId);
    if (mag?.shouldPull && mag.pullTarget) {
      const pulled = magneticPull(
        [comp.group.position.x, comp.group.position.y, comp.group.position.z],
        mag.pullTarget,
        mag.pullFactor,
      );
      comp.group.position.set(pulled[0], pulled[1], pulled[2]);
      state.lastEvaluation = this.evaluateCurrentDrag(state.componentId, comp.group);
    }
    this.updateMagneticVisuals(state.componentId, state.lastEvaluation);
    if (previous) {
      state.target = comp.group.position.clone();
      comp.group.position.copy(previous);
    }
  }

  /** Linh kiện / cả mô hình đang kéo bằng chuột trượt về điểm con trỏ mỗi khung hình. */
  private updateMouseDrag(dt: number): void {
    const k = followFactor(MOUSE_FOLLOW_RATE, dt);
    if (this.modelDrag?.target && this.currentModel) {
      this.currentModel.root.position.lerp(new THREE.Vector3(...this.modelDrag.target), k);
    }
    const state = this.dragState;
    if (!state?.target || state.gesture) return;
    this.getComponentGroup(state.componentId)?.position.lerp(state.target, k);
  }

  /**
   * Phase 16 — nội suy linh kiện đang kéo bằng cử chỉ về điểm đích của tay
   * theo khung render (hệ số độc lập fps, hằng số thời gian ~33 ms
   * — đủ nhanh để không cảm thấy trễ, đủ mượt để xóa giật nhịp
   * detect). Sau khi dịch chuyển mới đánh giá Smart Snap + hút magnetic
   * (lực hút quy đổi theo dt để giữ đúng cảm giác PULL_STRENGTH ở 30 bước/s
   * như trước, không mạnh lên chỉ vì render 60 fps).
   */
  private updateGestureDrag(dt: number): void {
    const state = this.dragState;
    if (!state?.gesture || !state.dragging || !state.target || !this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === state.componentId);
    if (!comp) return;
    const k = followFactor(DRAG_FOLLOW_RATE, dt);
    comp.group.position.lerp(state.target, k);
    if (comp.group.position.distanceToSquared(state.target) < 1e-8) {
      comp.group.position.copy(state.target);
    }
    state.lastEvaluation = this.evaluateCurrentDrag(state.componentId, comp.group);
    const mag = this.computeMagnetic(state.componentId);
    if (mag?.shouldPull && mag.pullTarget) {
      const pull = 1 - Math.pow(1 - mag.pullFactor, dt * 30);
      const pulled = magneticPull(
        [comp.group.position.x, comp.group.position.y, comp.group.position.z],
        mag.pullTarget,
        pull,
      );
      comp.group.position.set(pulled[0], pulled[1], pulled[2]);
      state.lastEvaluation = this.evaluateCurrentDrag(state.componentId, comp.group);
    }
    this.updateMagneticVisuals(state.componentId, state.lastEvaluation);
  }

  /** Thả linh kiện: khôi phục controls/ghost/highlight, báo AppShell đánh giá snap. */
  private endDrag(state: DragState): void {
    // Chuột: thả ở đâu đứng đúng ở đó, không để phần trượt còn lại làm lệch snap.
    if (!state.gesture && state.target) this.getComponentGroup(state.componentId)?.position.copy(state.target);
    // Phase 16 — đánh giá cuối theo vị trí thật lúc thả (nội suy có thể chưa
    // chạm đích tay; snap quyết định theo nơi linh kiện đang đứng).
    // Phase 19 — thả trong vùng hút là tự lắp (releaseSnapEvaluation).
    if (this.currentModel) {
      const release = this.computeReleaseEvaluation(state.componentId);
      if (release) state.lastEvaluation = release;
    }
    this.dragState = null;
    this.controls.enabled = true;
    this.clearGhost();
    this.clearMagneticVisuals();
    if (state.lastEvaluation?.status === 'snap') this.flashSnapPulse(state.componentId);
    this.restoreHighlight(state.componentId);
    this.events.onDragEnd?.(state.componentId, state.lastEvaluation);
  }

  /** Đổi tọa độ con trỏ chuột sang NDC (-1..1) của khung viewport. */
  private pointerEventToNdc(event: PointerEvent): { nx: number; ny: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      nx: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ny: -((event.clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  /** Raycast từ con trỏ, trả về id linh kiện trúng (chỉ tính Mesh, bỏ linh kiện ẩn). */
  private pickComponent(event: PointerEvent): string | null {
    const { nx, ny } = this.pointerEventToNdc(event);
    return this.pickComponentAtNdc(nx, ny);
  }

  private pickComponentAtNdc(nx: number, ny: number): string | null {
    if (!this.currentModel) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const hits = this.raycaster
      .intersectObjects(this.currentModel.root.children, true)
      .filter((hit) => (hit.object as THREE.Mesh).isMesh);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && !obj.userData.componentId) obj = obj.parent;
      if (!obj) continue;
      const componentId = obj.userData.componentId as string;
      if (this.hiddenIds.has(componentId)) continue;
      return componentId;
    }
    return null;
  }

  /** Giao điểm tia (NDC) với một mặt phẳng (null nếu tia song song). */
  private rayToPlaneAtNdc(nx: number, ny: number, plane: THREE.Plane): THREE.Vector3 | null {
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), this.camera);
    const point = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, point) ? point : null;
  }

  /**
   * Đánh giá Smart Snap cho vị trí/góc hiện tại của linh kiện đang kéo + cập nhật
   * ghost wireframe và highlight (xanh lá = khớp đúng, vàng = gần đúng, đỏ = sai).
   */
  private evaluateCurrentDrag(componentId: string, group: THREE.Group): SnapEvaluation | null {
    const evaluation = this.events.onDragMove?.(componentId, [group.position.x, group.position.y, group.position.z], [
      group.rotation.x,
      group.rotation.y,
      group.rotation.z,
    ]) ?? null;
    if (evaluation) {
      this.updateGhost(componentId, evaluation);
      const comp = this.currentModel?.components.find((c) => c.spec.id === componentId);
      if (comp) {
        if (evaluation.status === 'snap') applySnapHighlight(comp.group, 'ok');
        else if (evaluation.status === 'wrong-orientation' || evaluation.status === 'wrong-order') {
          applySnapHighlight(comp.group, 'warn');
        } else if (evaluation.status === 'wrong-target') applySnapHighlight(comp.group, 'bad');
        else applyHologramHighlight(comp.group, 'held');
      }
    }
    return evaluation;
  }

  /** Khôi phục highlight sau khi thả linh kiện (chọn / phát sáng hoàn thiện / mặc định). */
  private restoreHighlight(componentId: string): void {
    if (!this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    if (this.completedGlow) {
      this.applyCompletedGlowToGroup(comp.group);
      return;
    }
    if (componentId === this.selectedId) {
      applyHologramHighlight(comp.group, 'selected');
      if (this.realMaterialMode) this.applyRealHighlight(comp.group, true);
    } else {
      applyHologramHighlight(comp.group, 'default');
      if (this.realMaterialMode) this.applyRealHighlight(comp.group, false);
    }
  }

  private clearHighlight(): void {
    if (!this.currentModel || !this.selectedId) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === this.selectedId);
    if (!comp) return;
    if (this.completedGlow) {
      this.applyCompletedGlowToGroup(comp.group);
      return;
    }
    applyHologramHighlight(comp.group, 'default');
    if (this.realMaterialMode) this.applyRealHighlight(comp.group, false);
  }

  // ---------- Ghost wireframe + phát sáng hoàn thiện (Phase 3) ----------

  /** Hiện khung ghost wireframe tại vị trí đích của linh kiện đang kéo. */
  private showGhost(componentId: string): void {
    if (!this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    this.clearGhost();
    // Box3 đo theo tọa độ thế giới; ghost là con của root nên chia lại theo scale root
    // (tàu scale 0,55 — không chia thì khung ghost to gấp ~1,8 lần linh kiện).
    const rootScale = this.currentModel.root.scale.x || 1;
    const box = new THREE.Box3().setFromObject(comp.group);
    const size = box.getSize(new THREE.Vector3()).divideScalar(rootScale);
    if (size.lengthSq() === 0) size.set(1, 1, 1);
    const geo = new THREE.BoxGeometry(Math.max(size.x, 0.1), Math.max(size.y, 0.1), Math.max(size.z, 0.1));
    const mat = new THREE.MeshBasicMaterial({
      color: HOLO_CYAN,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(geo, mat);
    ghost.position.set(comp.spec.position[0], comp.spec.position[1], comp.spec.position[2]);
    ghost.rotation.set(comp.spec.rotation[0], comp.spec.rotation[1], comp.spec.rotation[2]);
    ghost.visible = true;
    this.ghost = ghost;
    this.currentModel.root.add(ghost);
  }

  /** Đổi màu ghost theo kết quả Smart Snap (lục = khớp đúng, vàng = gần đúng, đỏ = sai). */
  private updateGhost(_componentId: string, evaluation: SnapEvaluation): void {
    if (!this.ghost) return;
    const mat = this.ghost.material as THREE.MeshBasicMaterial;
    if (evaluation.status === 'snap') mat.color.setHex(0x22c55e);
    else if (evaluation.status === 'wrong-orientation' || evaluation.status === 'wrong-order') {
      mat.color.setHex(0xf59e0b);
    } else if (evaluation.status === 'wrong-target') mat.color.setHex(0xfb7185);
    else mat.color.setHex(HOLO_CYAN);
    mat.opacity = evaluation.status === 'none' ? 0.4 : 0.85;
  }

  private clearGhost(): void {
    if (!this.ghost) return;
    if (this.currentModel) this.currentModel.root.remove(this.ghost);
    this.ghost.geometry.dispose();
    (this.ghost.material as THREE.Material).dispose();
    this.ghost = null;
  }

  // ---------- Phase 12 — Magnetic auto-snap: socket markers + guide line + pulse ----------

  /** Nhấn đúp vào linh kiện → yêu cầu rõ ràng mở drawer (không phải chọn thường). */
  private handleDoubleClick = (event: MouseEvent): void => {
    if (!this.currentModel) return;
    const componentId = this.pickComponent(event as unknown as PointerEvent);
    if (componentId) this.events.onDoubleClick?.(componentId);
  };

  /** Đánh giá magnetic đầy đủ cho linh kiện đang kéo (dùng spec + trạng thái lắp thật). */
  private computeMagnetic(componentId: string): MagneticDragEvaluation | null {
    if (!this.currentModel) return null;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return null;
    const allSpecs = this.currentModel.components.map((c) => c.spec);
    const assembledIds = new Set(
      this.currentModel.components.filter((c) => c.assembled).map((c) => c.spec.id),
    );
    return evaluateMagneticDrag(
      comp.spec,
      [comp.group.position.x, comp.group.position.y, comp.group.position.z],
      [comp.group.rotation.x, comp.group.rotation.y, comp.group.rotation.z],
      allSpecs,
      assembledIds,
    );
  }

  /**
   * Phase 19 — đánh giá lúc thả: trong vùng hút (PULL_RADIUS) của đích của
   * chính linh kiện thì tính là snap để tự hút nốt vị trí + căn hướng,
   * người dùng không phải chỉnh chính xác tới ngưỡng snap.
   */
  private computeReleaseEvaluation(componentId: string): SnapEvaluation | null {
    if (!this.currentModel) return null;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return null;
    const allSpecs = this.currentModel.components.map((c) => c.spec);
    const assembledIds = new Set(
      this.currentModel.components.filter((c) => c.assembled).map((c) => c.spec.id),
    );
    return releaseSnapEvaluation(
      comp.spec,
      [comp.group.position.x, comp.group.position.y, comp.group.position.z],
      [comp.group.rotation.x, comp.group.rotation.y, comp.group.rotation.z],
      allSpecs,
      assembledIds,
    );
  }

  /**
   * Hiện marker sáng tại MỌI socket tương thích của linh kiện đang kéo
   * (hình cầu nhỏ xanh lá tại vị trí đích của từng đối tác nối).
   */
  private showSocketMarkers(componentId: string): void {
    if (!this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    this.clearSocketMarkers();
    const allSpecs = this.currentModel.components.map((c) => c.spec);
    for (const partner of findConnectorPartners(comp.spec, allSpecs)) {
      const geo = new THREE.SphereGeometry(0.09, 16, 12);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const marker = new THREE.Mesh(geo, mat);
      marker.position.set(partner.position[0], partner.position[1], partner.position[2]);
      marker.userData.partnerId = partner.id;
      this.currentModel.root.add(marker);
      this.socketMarkers.push(marker);
    }
  }

  private clearSocketMarkers(): void {
    if (!this.currentModel) {
      this.socketMarkers = [];
      return;
    }
    for (const marker of this.socketMarkers) {
      this.currentModel.root.remove(marker);
      marker.geometry.dispose();
      (marker.material as THREE.Material).dispose();
    }
    this.socketMarkers = [];
  }

  /**
   * Cập nhật marker + guide line theo đánh giá magnetic mới nhất: socket gần
   * nhất to/brighter hơn; guide line từ linh kiện đang kéo tới socket gần
   * nhất (lục = snap được, đỏ = gần socket sai, cyan = đang hút).
   */
  private updateMagneticVisuals(componentId: string, evaluation: SnapEvaluation | null): void {
    const mag = this.computeMagnetic(componentId);
    if (!mag || !this.currentModel) {
      this.clearGuideLine();
      return;
    }
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) {
      this.clearGuideLine();
      return;
    }
    for (const marker of this.socketMarkers) {
      const mat = marker.material as THREE.MeshBasicMaterial;
      const isNearest = mag.nearestSocket !== null && marker.userData.partnerId === mag.nearestSocket.partnerId;
      if (mag.incompatibleNear) {
        mat.color.setHex(0xfb7185);
        mat.opacity = 0.9;
      } else if (evaluation?.status === 'snap') {
        mat.color.setHex(0x22c55e);
        mat.opacity = 1;
      } else {
        mat.color.setHex(0x22c55e);
        mat.opacity = isNearest ? 1 : 0.55;
      }
      marker.scale.setScalar(isNearest ? 1.7 : 1);
    }
    if (mag.guideLineColor && mag.nearestSocket) {
      const color = mag.guideLineColor === 'green' ? 0x22c55e : mag.guideLineColor === 'red' ? 0xfb7185 : 0x5fe3ff;
      this.updateGuideLine(comp.group.position, new THREE.Vector3(...mag.nearestSocket.socketPosition), color);
    } else {
      this.clearGuideLine();
    }
  }

  private updateGuideLine(from: THREE.Vector3, to: THREE.Vector3, color: number): void {
    if (!this.currentModel) return;
    if (!this.guideLine) {
      const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
      const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
      this.guideLine = new THREE.Line(geo, mat);
      this.currentModel.root.add(this.guideLine);
    } else {
      const mat = this.guideLine.material as THREE.LineBasicMaterial;
      mat.color.setHex(color);
      const positions = (this.guideLine.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute;
      positions.setXYZ(0, from.x, from.y, from.z);
      positions.setXYZ(1, to.x, to.y, to.z);
      positions.needsUpdate = true;
    }
  }

  private clearGuideLine(): void {
    if (!this.guideLine) return;
    if (this.currentModel) this.currentModel.root.remove(this.guideLine);
    this.guideLine.geometry.dispose();
    (this.guideLine.material as THREE.Material).dispose();
    this.guideLine = null;
  }

  private clearMagneticVisuals(): void {
    this.clearSocketMarkers();
    this.clearGuideLine();
  }

  /** Xung xác nhận ngắn sau khi snap thành công: linh kiện phồng lên rồi về 1. */
  private flashSnapPulse(componentId: string): void {
    if (!this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    this.snapPulse = { componentId, baseScale: comp.group.scale.clone(), elapsedMs: 0 };
  }

  private updateSnapPulse(dt: number): void {
    if (!this.snapPulse || !this.currentModel) return;
    const comp = this.currentModel.components.find((c) => c.spec.id === this.snapPulse?.componentId);
    if (!comp) {
      this.snapPulse = null;
      return;
    }
    this.snapPulse.elapsedMs += dt * 1000;
    if (this.snapPulse.elapsedMs >= SNAP_PULSE_DURATION_MS) {
      comp.group.scale.copy(this.snapPulse.baseScale);
      this.snapPulse = null;
      return;
    }
    comp.group.scale.copy(this.snapPulse.baseScale).multiplyScalar(snapPulseScale(this.snapPulse.elapsedMs));
  }

  /**
   * Bật/tắt phát sáng xanh dương toàn mô hình (bước 5 của Hoàn thiện mô hình):
   * hologram → fill xanh dương đậm + viền sáng (bloom bắt sáng mạnh); vật liệu thực →
   * emissive xanh dương. Ghi lại màu gốc vào userData để khôi phục.
   */
  setCompletedGlow(enabled: boolean): void {
    if (!this.currentModel) return;
    this.completedGlow = enabled;
    for (const comp of this.currentModel.components) {
      if (enabled) this.applyCompletedGlowToGroup(comp.group);
      else this.clearCompletedGlowFromGroup(comp.group);
    }
  }

  isCompletedGlowOn(): boolean {
    return this.completedGlow;
  }

  private applyCompletedGlowToGroup(group: THREE.Group): void {
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        if (mat) {
          if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
            const basic = mat as THREE.MeshBasicMaterial;
            if (mesh.userData.glowSaved !== true) {
              mesh.userData.glowSaved = true;
              mesh.userData.glowColor = basic.color.getHex();
              mesh.userData.glowOpacity = basic.opacity;
            }
            basic.color.setHex(0x2f7bff);
            basic.opacity = 0.32;
          } else if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const standard = mat as THREE.MeshStandardMaterial;
            if (mesh.userData.glowSaved !== true) {
              mesh.userData.glowSaved = true;
              mesh.userData.glowEmissive = standard.emissive.getHex();
              mesh.userData.glowEmissiveIntensity = standard.emissiveIntensity;
            }
            standard.emissive.setHex(0x1d4ed8);
            standard.emissiveIntensity = 0.9;
          }
        }
      }
      const line = child as THREE.LineSegments;
      if (line.isLineSegments && (line.material as THREE.LineBasicMaterial).isLineBasicMaterial) {
        const lineMat = line.material as THREE.LineBasicMaterial;
        if (line.userData.glowSaved !== true) {
          line.userData.glowSaved = true;
          line.userData.glowColor = lineMat.color.getHex();
        }
        lineMat.color.setHex(HOLO_CYAN);
        lineMat.opacity = edgeOpacityScale(lineMat);
      }
    });
  }

  private clearCompletedGlowFromGroup(group: THREE.Group): void {
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        const mat = mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        if (mat && mesh.userData.glowSaved === true) {
          if ((mat as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
            const basic = mat as THREE.MeshBasicMaterial;
            basic.color.setHex(mesh.userData.glowColor as number);
            basic.opacity = mesh.userData.glowOpacity as number;
          } else if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            const standard = mat as THREE.MeshStandardMaterial;
            standard.emissive.setHex(mesh.userData.glowEmissive as number);
            standard.emissiveIntensity = mesh.userData.glowEmissiveIntensity as number;
          }
          mesh.userData.glowSaved = false;
        }
      }
      const line = child as THREE.LineSegments;
      if (
        line.isLineSegments &&
        (line.material as THREE.LineBasicMaterial).isLineBasicMaterial &&
        line.userData.glowSaved === true
      ) {
        (line.material as THREE.LineBasicMaterial).color.setHex(line.userData.glowColor as number);
        line.userData.glowSaved = false;
      }
    });
    applyHologramHighlight(group, group.userData.componentId === this.selectedId ? 'selected' : 'default');
  }

  /** Căn camera vừa khung model (tàu dài ~8 đơn vị sau scale, cầu/rô-bốt/PC nhỏ hơn). */
  private fitCameraToModel(model: BuiltModel): void {
    const box = new THREE.Box3().setFromObject(model.root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const view = MODEL_VIEWS[model.id];
    if (view) {
      this.controls.maxPolarAngle = Math.PI * 0.48;
      const direction = new THREE.Vector3(...view.direction).normalize();
      // Hạ điểm nhìn một chút để thanh công cụ dưới đáy không che chân mô hình.
      center.y -= maxDim * 0.07;
      this.camera.position.copy(center).addScaledVector(direction, Math.max(this.controls.minDistance, maxDim * view.fit));
      this.controls.target.copy(center);
      this.controls.update();
      return;
    }
    const distance = Math.max(6, maxDim * 1.6);
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.camera.position.set(center.x, center.y + distance * 0.45, center.z + distance);
    this.controls.target.copy(center);
    this.controls.update();
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animationId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.tickHandlers.forEach((handler) => handler(dt));
    this.updateSmoothMotion(dt);
    this.updateMouseDrag(dt);
    this.updateGestureDrag(dt);
    this.updateSnapPulse(dt);
    // Phase 19 — ghost đích nhấp nháy nhẹ khi đang kéo để mắt bắt đúng chỗ
    // cần đưa linh kiện tới (độ mờ dao động quanh mức updateGhost đặt).
    if (this.ghost) {
      const mat = this.ghost.material as THREE.MeshBasicMaterial;
      const base = mat.color.getHex() === 0x22c55e ? 0.85 : 0.55;
      mat.opacity = base + Math.sin(performance.now() / 180) * 0.18;
    }
    this.updateTweens(dt);
    this.updateScan(dt);
    this.updateRun(dt);
    this.controls.update();
    if (this.bloomEnabled) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  };

  /** Chấm cam tại vị trí từng connector (con của root nên tự theo scale/transform model). */
  private buildConnectionMarkers(model: BuiltModel): void {
    if (this.connectionMarkers) {
      model.root.remove(this.connectionMarkers);
      this.connectionMarkers.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        }
      });
      this.connectionMarkers = null;
    }
    const group = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.09, 10, 8);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    for (const comp of model.components) {
      for (const conn of comp.spec.connectors) {
        const dot = new THREE.Mesh(geo, mat);
        dot.position.set(
          comp.spec.position[0] + conn.position[0],
          comp.spec.position[1] + conn.position[1],
          comp.spec.position[2] + conn.position[2],
        );
        group.add(dot);
      }
    }
    group.visible = this.connectionMarkersVisible;
    this.connectionMarkers = group;
    model.root.add(group);
  }

  /** Mặt phẳng quét: chạy theo trục X qua khung model trong SCAN_SECONDS rồi tự tắt. */
  /**
   * Phase 8 — dispose toàn bộ geometry/material của các con trong scanGroup
   * (mặt phẳng quét + viền). Gọi trước `scanGroup.clear()` vì `clear()` không
   * dispose gì cả.
   */
  private disposeScanGroupChildren(): void {
    for (const child of [...this.scanGroup.children]) {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        this.disposeMaterial(mesh.material as THREE.Material | THREE.Material[]);
      }
      const line = child as THREE.LineSegments;
      if (line.isLineSegments) {
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      }
    }
  }

  private buildScanPlane(model: BuiltModel): void {
    // Phase 8 — BUG RÒ GPU: `scanGroup.clear()` chỉ gỡ con khỏi cây scene, KHÔNG
    // dispose geometry/material. Mỗi lần đổi mô hình (loadModel gọi hàm này) rò
    // 1 BoxGeometry + 1 EdgesGeometry + 2 material. Dispose trước rồi mới clear.
    this.disposeScanGroupChildren();
    this.scanGroup.clear();
    const box = new THREE.Box3().setFromObject(model.root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    this.scanMinX = box.min.x;
    this.scanMaxX = box.max.x;
    const geo = new THREE.BoxGeometry(0.06, Math.max(size.y, 0.5), Math.max(size.z, 0.5));
    const mat = new THREE.MeshBasicMaterial({
      color: HOLO_CYAN,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(geo, mat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: HOLO_CYAN, transparent: true, opacity: 1 }),
    );
    this.scanGroup.add(plane, edges);
    this.scanGroup.position.set(this.scanMinX, center.y, center.z);
  }

  private updateScan(dt: number): void {
    if (this.scanT < 0) return;
    this.scanT += dt / SCAN_SECONDS;
    if (this.scanT >= 1) {
      this.scanT = -1;
      this.scanGroup.visible = false;
      return;
    }
    this.scanGroup.position.x = this.scanMinX + (this.scanMaxX - this.scanMinX) * this.scanT;
  }

  /** Vệt luồng khí quanh mô hình tàu (LineSegments, vị trí cập nhật mỗi khung hình). */
  private buildStreaks(model: BuiltModel): void {
    if (this.streaks) {
      this.scene.remove(this.streaks);
      this.streaks.geometry.dispose();
      (this.streaks.material as THREE.Material).dispose();
      this.streaks = null;
    }
    this.streakData = [];
    if (model.id !== 'train') return;
    const box = new THREE.Box3().setFromObject(model.root);
    const positions = new Float32Array(STREAK_COUNT * 6);
    for (let i = 0; i < STREAK_COUNT; i++) {
      this.streakData.push({
        x: box.min.x + Math.random() * (box.max.x - box.min.x),
        y: box.min.y + Math.random() * (box.max.y - box.min.y + 1.2),
        z: box.min.z - 0.6 + Math.random() * (box.max.z - box.min.z + 1.2),
        len: 0.4 + Math.random() * 0.9,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: HOLO_CYAN,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.streaks = new THREE.LineSegments(geo, mat);
    this.streaks.visible = false;
    this.streaks.frustumCulled = false;
    this.scene.add(this.streaks);
  }

  /** Tăng/giảm tốc mô phỏng (theo file tham khảo: tiến tới 350 khi chạy, về 0 khi dừng). */
  private updateRun(dt: number): void {
    if (!this.currentModel) return;
    const target = this.running ? MAX_SPEED_KMH : 0;
    const rate = this.running ? 0.45 : 0.8;
    this.speedKmh += (target - this.speedKmh) * Math.min(1, dt * rate);
    if (this.speedKmh < 0.5 && !this.running) this.speedKmh = 0;
    this.reportSpeed(false);

    if (this.currentModel.id === 'train') {
      const k = this.speedKmh / MAX_SPEED_KMH;
      if (this.streaks) {
        const mat = this.streaks.material as THREE.LineBasicMaterial;
        mat.opacity = k * 0.75;
        this.streaks.visible = k > 0.02;
        if (this.streaks.visible) {
          const box = new THREE.Box3().setFromObject(this.currentModel.root);
          const attr = this.streaks.geometry.getAttribute('position') as THREE.BufferAttribute;
          const move = this.speedKmh * dt * 0.02;
          for (let i = 0; i < this.streakData.length; i++) {
            const s = this.streakData[i];
            s.x -= move;
            if (s.x < box.min.x - 1) s.x = box.max.x + 1;
            attr.setXYZ(i * 2, s.x, s.y, s.z);
            attr.setXYZ(i * 2 + 1, s.x + s.len, s.y, s.z);
          }
          attr.needsUpdate = true;
        }
      }
    } else if (this.running) {
      if (this.completedGlow) {
        // Mô hình đã hoàn thiện: animation trình diễn riêng theo mô hình (Phase 3).
        this.showcaseTime += dt;
        this.updateShowcase(dt);
      } else {
        // Chưa hoàn thiện: trình diễn xoay 360° (turntable) thay vì giả vờ "chạy".
        this.currentModel.root.rotation.y += dt * 0.6;
      }
    }
  }

  /**
   * Animation trình diễn sau hoàn thiện (Phase 3, master prompt §17):
   * - robot: giơ tay phải vẫy chào, tay trái đung đưa, đầu quay nhẹ.
   * - pc: cánh quạt quay quanh trục của nó (không đổi hướng lắp).
   * - cầu: trình tự cấu kiện sáng lần lượt theo assemblyOrder (1 s/cấu kiện).
   * - tàu: đã có tốc độ + vệt luồng khí ở nhánh trên (không vào đây).
   * Mô hình chưa hoàn thiện không có animation này (chỉ turntable).
   */
  private updateShowcase(dt: number): void {
    if (!this.currentModel) return;
    const t = this.showcaseTime;
    if (this.currentModel.id === 'robot') {
      this.applyRobotPose(t);
    } else if (this.currentModel.id === 'pc') {
      // Chỉ cánh quạt quay (quạt case, tản nhiệt, GPU); khung quạt đứng yên.
      this.currentModel.root.traverse((child) => {
        if (child.userData.rotor) child.rotateZ(dt * 9);
      });
    } else if (this.currentModel.id === 'bridge') {
      const ordered = [...this.currentModel.components].sort((a, b) => a.spec.assemblyOrder - b.spec.assemblyOrder);
      const index = Math.floor(t / 1.0) % ordered.length;
      if (index !== this.showcaseIndex) {
        this.showcaseIndex = index;
        ordered.forEach((comp, i) => {
          if (i === index) applyHologramHighlight(comp.group, 'selected');
          else this.applyCompletedGlowToGroup(comp.group);
        });
      }
    }
  }

  /** Đặt tư thế robot tại giây t của màn vẫy chào; t = 0 là tư thế đứng gốc. */
  private applyRobotPose(t: number): void {
    if (!this.currentModel) return;
    for (const [id, pose] of robotWavePose(t)) {
      const comp = this.currentModel.components.find((c) => c.spec.id === id);
      if (!comp || !comp.assembled) continue;
      comp.group.position.set(...pose.position);
      comp.group.rotation.set(...pose.rotation);
    }
  }

  private reportSpeed(force: boolean): void {
    const kmh = Math.round(this.speedKmh);
    if (!force && kmh === this.lastReportedSpeed && this.running === this.lastReportedRunning) return;
    this.lastReportedSpeed = kmh;
    this.lastReportedRunning = this.running;
    this.events.onSpeed?.(kmh, this.running);
  }

  /** Đổi vật liệu mesh sang MeshStandardMaterial (màu phân biệt theo linh kiện). */
  private applyRealMaterials(model: BuiltModel): void {
    model.components.forEach((comp, index) => {
      comp.group.traverse((child) => {
        const line = child as unknown as THREE.LineSegments;
        if (line.isLineSegments) {
          line.visible = false;
          return;
        }
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || mesh.userData.occluder) return;
        const mat = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
        if (!mesh.userData.realMaterial) {
          // Mô hình dựng bằng PartBuilder mang màu thật riêng cho từng nhóm chi tiết;
          // mô hình còn lại (tàu) dùng bảng màu phân biệt theo linh kiện như cũ.
          const look = mesh.userData.look as PartLook | undefined;
          const real = new THREE.MeshStandardMaterial({
            color: look?.color ?? REAL_PALETTE[index % REAL_PALETTE.length],
            roughness: look?.roughness ?? 0.5,
            metalness: look?.metalness ?? 0.3,
            emissive: look?.emissive ?? 0x000000,
            transparent: (look?.opacity ?? 1) < 1,
            opacity: look?.opacity ?? 1,
            depthWrite: (look?.opacity ?? 1) >= 1,
          });
          real.userData.baseEmissive = look?.emissive ?? 0x000000;
          mesh.userData.realMaterial = real;
        }
        mesh.userData.holoMaterial = mat;
        mesh.material = mesh.userData.realMaterial as THREE.MeshStandardMaterial;
        if (comp.spec.id === this.selectedId) this.applyRealHighlight(comp.group, true);
      });
    });
  }

  /** Trả vật liệu mesh về vật liệu hologram gốc, hiện lại viền cyan. */
  private applyHologramMaterials(model: BuiltModel): void {
    model.components.forEach((comp) => {
      comp.group.traverse((child) => {
        const line = child as unknown as THREE.LineSegments;
        if (line.isLineSegments) {
          line.visible = true;
          return;
        }
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || mesh.userData.occluder) return;
        if (mesh.userData.holoMaterial) mesh.material = mesh.userData.holoMaterial as THREE.Material;
      });
      applyHologramHighlight(comp.group, comp.spec.id === this.selectedId ? 'selected' : 'default');
    });
  }

  /** Highlight chọn ở chế độ vật liệu thực: emissive xanh dương trên vật liệu chuẩn. */
  private applyRealHighlight(group: THREE.Group, selected: boolean): void {
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial) return;
      // Bỏ chọn thì trả lại đèn LED gốc của chi tiết (nếu có), không tắt luôn.
      const baseEmissive = (mat.userData.baseEmissive as number | undefined) ?? 0x000000;
      mat.emissive.setHex(selected ? 0x2563eb : baseEmissive);
      mat.emissiveIntensity = selected ? 0.65 : 1;
    });
  }

  /**
   * Phase 8 — dispose material + mọi texture nó giữ (map, emissiveMap,
   * normalMap, …). Hiện các mô hình dựng bằng hình học thủ tục không dùng
   * texture nên vòng này là no-op, nhưng nếu sau này thêm texture thì dispose
   * model cũ không rò VRAM.
   */
  private disposeMaterial(material: THREE.Material | THREE.Material[]): void {
    const materials = Array.isArray(material) ? material : [material];
    for (const mat of materials) {
      const record = mat as unknown as Record<string, unknown>;
      for (const key of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'bumpMap', 'envMap']) {
        const tex = record[key] as THREE.Texture | null | undefined;
        if (tex && typeof tex.dispose === 'function') tex.dispose();
      }
      mat.dispose();
    }
  }

  private disposeModel(model: BuiltModel): void {
    model.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        this.disposeMaterial(mesh.material as THREE.Material | THREE.Material[]);
        if (mesh.userData.realMaterial) (mesh.userData.realMaterial as THREE.Material).dispose();
        if (mesh.userData.holoMaterial && mesh.userData.holoMaterial !== mesh.material) {
          (mesh.userData.holoMaterial as THREE.Material).dispose();
        }
      }
      const line = child as THREE.LineSegments;
      if (line.isLineSegments) {
        line.geometry.dispose();
        (line.material as THREE.Material).dispose();
      }
    });
  }
}
