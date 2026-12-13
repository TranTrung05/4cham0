/**
 * Presentation Mode (module 15/18) — chế độ thuyết trình + kịch bản tự động,
 * Phase 6 (master prompt §25). Logic THUẦN (không Three.js / DOM / mạng) nên
 * unit-test được bằng Node; phần hiển thị (panel + thanh trình chiếu + CSS
 * ẩn nav/panel) nằm ở `modules/presentationPanel.ts` + AppShell.
 *
 * Kịch bản trình diễn 8 bước (master prompt §25), xây từ dữ liệu registry thật:
 *  (1) hiển thị tổng thể, (2) xoay mô hình, (3) tách linh kiện (Exploded View),
 *  (4) highlight từng bộ phận (kèm tên + mô tả — một bước con mỗi linh kiện,
 *  theo assemblyOrder), (5) minh họa các kết nối (Connection View),
 *  (6) lắp ráp lại, (7) hoàn thiện, (8) chạy animation phù hợp với mô hình.
 * Bước (7) chạy Validation Engine thật: đạt mới phát sáng xanh dương; chưa đạt
 * thì chú thích ghi rõ % + lỗi, KHÔNG giả vờ hoàn thiện.
 *
 * Animation phù hợp từng mô hình (master prompt §25 bước 8, dùng engine đã có):
 *  tàu → chạy 0–350 km/h + vệt luồng khí; robot → cử động khớp vai/khuỷu/cổ tay;
 *  PC → quạt case quay; cầu → trình tự cấu kiện sáng lần lượt theo assemblyOrder.
 * Runner chạy từng bước bằng PresentationPort (AppShell nối vào Viewer /
 * AssemblyEngine / ValidationEngine thật). Tự chạy bằng timer — tạm dừng/dừng
 * giữa chừng được; thoát trình chiếu khôi phục trạng thái trước đó (AppShell
 * snapshot camera + vị trí mô hình + panel).
 */
import type { ModelDefinition, ModelId } from '../core/types';

export type PresentationPhase =
  | 'overview'
  | 'rotate'
  | 'explode'
  | 'highlight'
  | 'connections'
  | 'assemble'
  | 'complete'
  | 'run';

export const PRESENTATION_PHASES: PresentationPhase[] = [
  'overview',
  'rotate',
  'explode',
  'highlight',
  'connections',
  'assemble',
  'complete',
  'run',
];

export const PRESENTATION_PHASE_TITLES: Record<PresentationPhase, string> = {
  overview: 'Hiển thị tổng thể',
  rotate: 'Xoay mô hình',
  explode: 'Tách linh kiện',
  highlight: 'Highlight từng bộ phận',
  connections: 'Minh họa các kết nối',
  assemble: 'Lắp ráp lại',
  complete: 'Hoàn thiện',
  run: 'Chạy animation',
};

/** Một bước hiển thị trong kịch bản (bước highlight có một mục mỗi linh kiện). */
export interface PresentationStep {
  /** Bước lớn 1..8 theo master prompt §25. */
  phaseIndex: number;
  phase: PresentationPhase;
  title: string;
  /** Chú thích hiển thị khi đang ở bước này. */
  caption: string;
  /** id linh kiện đang highlight (chỉ bước highlight). */
  componentId: string | null;
  /** "3/7" trong bước highlight; 0 khi không phải bước con. */
  subIndex: number;
  subTotal: number;
}

/** Kết quả validation tối thiểu mà bước Hoàn thiện cần (không kéo ValidationEngine vào đây). */
export interface PresentationValidationSummary {
  valid: boolean;
  percent: number;
  wrongCount: number;
  missingCount: number;
}

/** Các hành động thật mà AppShell cung cấp cho runner. */
export interface PresentationPort {
  showOverview(): void;
  setAutoRotate(on: boolean): void;
  explode(): Promise<void>;
  assemble(): Promise<void>;
  highlightComponent(componentId: string | null): void;
  focusComponent(componentId: string): void;
  showConnections(on: boolean): void;
  validateAssembly(): PresentationValidationSummary | null;
  setCompletedGlow(on: boolean): void;
  startAnimation(): boolean;
  stopAnimation(): void;
  /** Hiển thị chú thích bước hiện tại lên UI (panel trình chiếu). */
  setCaption(text: string): void;
}

/** Câu mô tả animation phù hợp với từng mô hình (bước 8 — không bịa chuyển động). */
export function describeRunAnimation(modelId: ModelId): string {
  switch (modelId) {
    case 'train':
      return 'Tàu chạy về phía trước, tăng tốc mô phỏng 0–350 km/h kèm vệt luồng khí.';
    case 'robot':
      return 'Robot giơ tay phải vẫy chào: khớp vai, khớp khuỷu và cổ tay phối hợp, tay trái đung đưa nhẹ.';
    case 'pc':
      return 'Quạt case, quạt tản nhiệt CPU và quạt card đồ họa quay liên tục.';
    case 'bridge':
      return 'Cầu hiển thị trình tự cấu kiện: từng linh kiện sáng lần lượt theo thứ tự lắp ráp.';
    default:
      return 'Mô hình xoay trình diễn 360°.';
  }
}

/**
 * Xây kịch bản 8 bước từ định nghĩa mô hình thật. Bước highlight mở rộng thành
 * một bước con mỗi linh kiện (theo assemblyOrder, kèm tên + mô tả trong caption).
 */
export function buildPresentationScript(definition: ModelDefinition): PresentationStep[] {
  const steps: PresentationStep[] = [];
  const modelName = definition.displayName;
  const specs = [...definition.specs].sort((a, b) => a.assemblyOrder - b.assemblyOrder);
  const totalConnections = specs.reduce((sum, s) => sum + s.connectors.length, 0);

  steps.push({
    phaseIndex: 1,
    phase: 'overview',
    title: PRESENTATION_PHASE_TITLES.overview,
    caption: `Tổng thể mô hình ${modelName} — ${specs.length} linh kiện, camera về góc nhìn gốc.`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  steps.push({
    phaseIndex: 2,
    phase: 'rotate',
    title: PRESENTATION_PHASE_TITLES.rotate,
    caption: `Xoay mô hình ${modelName} tự động để xem từ mọi góc.`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  steps.push({
    phaseIndex: 3,
    phase: 'explode',
    title: PRESENTATION_PHASE_TITLES.explode,
    caption: `Tách lớp (Exploded View): ${specs.length} linh kiện tách ra vị trí chờ lắp theo thứ tự ngược.`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  specs.forEach((spec, i) => {
    steps.push({
      phaseIndex: 4,
      phase: 'highlight',
      title: PRESENTATION_PHASE_TITLES.highlight,
      caption: `${spec.displayName} — ${spec.description}`,
      componentId: spec.id,
      subIndex: i + 1,
      subTotal: specs.length,
    });
  });
  steps.push({
    phaseIndex: 5,
    phase: 'connections',
    title: PRESENTATION_PHASE_TITLES.connections,
    caption: `Minh họa các kết nối: ${totalConnections} connector trên ${specs.length} linh kiện (chấm cam = vị trí connector).`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  steps.push({
    phaseIndex: 6,
    phase: 'assemble',
    title: PRESENTATION_PHASE_TITLES.assemble,
    caption: `Lắp ráp lại toàn bộ linh kiện về đúng vị trí theo thứ tự lắp ráp.`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  steps.push({
    phaseIndex: 7,
    phase: 'complete',
    title: PRESENTATION_PHASE_TITLES.complete,
    caption: `Hoàn thiện mô hình ${modelName} — kiểm tra lắp ráp thật, đạt mới phát sáng xanh dương.`,
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  steps.push({
    phaseIndex: 8,
    phase: 'run',
    title: PRESENTATION_PHASE_TITLES.run,
    caption: describeRunAnimation(definition.id),
    componentId: null,
    subIndex: 0,
    subTotal: 0,
  });
  return steps;
}

export type PresentationStatus = 'idle' | 'running' | 'paused' | 'finished';

/** Thời gian mỗi bước khi tự chạy (ms) — highlight ngắn hơn vì có nhiều bước con. */
export const AUTO_STEP_MS = 4000;
export const AUTO_HIGHLIGHT_MS = 3500;

/**
 * Runner chạy kịch bản: từng bước gọi đúng engine qua port, await animation
 * tách/lắp xong mới sang bước sau. Tự chạy bằng timer — pause/stop giữa chừng.
 */
export class PresentationRunner {
  private steps: PresentationStep[] = [];
  private index = -1;
  private status: PresentationStatus = 'idle';
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
  /** true khi đang ở chế độ tự chạy (timer có thể đang chờ giữa hai bước). */
  private auto = false;
  private autoStepMs = AUTO_STEP_MS;
  private executing = false;

  constructor(
    private port: PresentationPort,
    private onStep?: (step: PresentationStep | null, index: number, total: number) => void,
  ) {}

  load(steps: PresentationStep[]): void {
    this.stopAuto();
    this.steps = steps;
    this.index = -1;
    this.status = 'idle';
    this.notify();
  }

  getSteps(): PresentationStep[] {
    return [...this.steps];
  }

  getCurrentStep(): PresentationStep | null {
    return this.index >= 0 && this.index < this.steps.length ? this.steps[this.index] : null;
  }

  getCurrentIndex(): number {
    return this.index;
  }

  getTotalSteps(): number {
    return this.steps.length;
  }

  getStatus(): PresentationStatus {
    return this.status;
  }

  isAutoRunning(): boolean {
    return this.auto;
  }

  /** Bắt đầu từ bước đầu tiên (chạy bước 1 ngay). */
  async start(): Promise<void> {
    if (this.steps.length === 0) return;
    // Chỉ hủy timer đang chờ (không đụng cờ auto — startAuto() đặt cờ trước khi gọi start()).
    if (this.autoTimer !== null) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    this.index = 0;
    this.status = 'running';
    await this.executeCurrent();
    this.notify();
  }

  /** Sang bước tiếp theo; false khi đã hết kịch bản (đánh dấu finished). */
  async next(): Promise<boolean> {
    if (this.steps.length === 0) return false;
    if (this.index >= this.steps.length - 1) {
      this.status = 'finished';
      this.stopAuto();
      this.notify();
      return false;
    }
    this.index++;
    this.status = 'running';
    await this.executeCurrent();
    this.notify();
    if (this.auto) this.scheduleNext();
    return true;
  }

  /** Về bước trước; false khi đang ở bước đầu tiên. */
  async previous(): Promise<boolean> {
    if (this.index <= 0) return false;
    this.stopAuto();
    this.index--;
    this.status = 'running';
    await this.executeCurrent();
    this.notify();
    return true;
  }

  /** Chạy toàn bộ kịch bản tự động (mỗi bước một khoảng thời gian rồi tự sang bước sau). */
  startAuto(stepMs = AUTO_STEP_MS): void {
    if (this.steps.length === 0 || this.status === 'finished') return;
    this.autoStepMs = stepMs;
    this.auto = true;
    if (this.status === 'idle') {
      void this.start().then(() => {
        if (this.auto) this.scheduleNext();
      });
      return;
    }
    this.status = 'running';
    this.scheduleNext();
    this.notify();
  }

  /** Tạm dừng tự chạy (giữ nguyên bước hiện tại, bấm tiếp để chạy tiếp). */
  pauseAuto(): void {
    this.auto = false;
    this.stopAuto();
    if (this.status === 'running') this.status = 'paused';
    this.notify();
  }

  /** Tiếp tục tự chạy sau khi tạm dừng. */
  resumeAuto(stepMs = AUTO_STEP_MS): void {
    if (this.status !== 'paused') return;
    this.autoStepMs = stepMs;
    this.auto = true;
    this.status = 'running';
    this.scheduleNext();
    this.notify();
  }

  /** Dừng hẳn tự chạy (không dừng animation mô hình — dùng stop() để dừng cả hai). */
  stopAuto(): void {
    this.auto = false;
    if (this.autoTimer !== null) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
  }

  /** Dừng trình chiếu: tắt tự chạy + tắt xoay tự động + ẩn connection + dừng animation. */
  stop(): void {
    this.stopAuto();
    this.status = 'idle';
    this.index = -1;
    this.port.setAutoRotate(false);
    this.port.showConnections(false);
    this.port.stopAnimation();
    this.port.highlightComponent(null);
    this.notify();
  }

  private scheduleNext(): void {
    if (this.autoTimer !== null) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    const current = this.getCurrentStep();
    const delay = current?.phase === 'highlight' ? AUTO_HIGHLIGHT_MS : this.autoStepMs;
    this.autoTimer = setTimeout(() => {
      this.autoTimer = null;
      void this.next();
    }, delay);
  }

  /** Thực thi bước hiện tại qua port (await animation tách/lắp xong mới xong). */
  private async executeCurrent(): Promise<void> {
    if (this.executing) return;
    const step = this.getCurrentStep();
    if (!step) return;
    this.executing = true;
    try {
      const caption = this.formatCaption(step);
      switch (step.phase) {
        case 'overview':
          this.port.setAutoRotate(false);
          this.port.showConnections(false);
          this.port.showOverview();
          break;
        case 'rotate':
          this.port.setAutoRotate(true);
          break;
        case 'explode':
          this.port.setAutoRotate(false);
          await this.port.explode();
          break;
        case 'highlight':
          this.port.setAutoRotate(false);
          if (step.componentId) {
            this.port.highlightComponent(step.componentId);
            this.port.focusComponent(step.componentId);
          }
          break;
        case 'connections':
          this.port.highlightComponent(null);
          this.port.showConnections(true);
          break;
        case 'assemble':
          this.port.showConnections(false);
          await this.port.assemble();
          break;
        case 'complete': {
          const report = this.port.validateAssembly();
          if (report && report.valid) {
            this.port.setCompletedGlow(true);
          }
          break;
        }
        case 'run':
          this.port.startAnimation();
          break;
        default:
          break;
      }
      this.port.setCaption(caption);
    } finally {
      this.executing = false;
    }
  }

  /** Chú thích hiển thị: "Bước 4/8 — Highlight từng bộ phận (3/7): Khớp vai — …". */
  private formatCaption(step: PresentationStep): string {
    const sub = step.subTotal > 0 ? ` (${step.subIndex}/${step.subTotal})` : '';
    return `Bước ${step.phaseIndex}/8 — ${step.title}${sub}: ${step.caption}`;
  }

  private notify(): void {
    this.onStep?.(this.getCurrentStep(), this.index, this.steps.length);
  }
}

/**
 * PresentationMode — vỏ điều khiển chế độ thuyết trình (giữ tên class cũ để
 * AppShell nối vào; runner + script nằm trong cùng file này).
 */
export class PresentationMode {
  private active = false;
  private runner: PresentationRunner | null = null;
  private port: PresentationPort | null = null;
  private onStepChange: ((step: PresentationStep | null, index: number, total: number) => void) | null = null;

  /** Nối port thật (AppShell gọi sau khi Viewer/AssemblyEngine sẵn sàng). */
  setPort(port: PresentationPort): void {
    this.port = port;
    this.runner = new PresentationRunner(port, (step, index, total) => {
      this.onStepChange?.(step, index, total);
    });
  }

  setOnStepChange(handler: (step: PresentationStep | null, index: number, total: number) => void): void {
    this.onStepChange = handler;
  }

  isActive(): boolean {
    return this.active;
  }

  getRunner(): PresentationRunner | null {
    return this.runner;
  }

  getCurrentStep(): PresentationStep | null {
    return this.runner?.getCurrentStep() ?? null;
  }

  getStatus(): PresentationStatus {
    return this.runner?.getStatus() ?? 'idle';
  }

  /** Bắt đầu thuyết trình cho một mô hình: xây kịch bản 8 bước rồi chạy bước 1. */
  async enter(definition: ModelDefinition): Promise<void> {
    if (!this.runner || !this.port) {
      console.warn('[PresentationMode] Chưa nối port — không vào được chế độ thuyết trình.');
      return;
    }
    this.active = true;
    this.runner.load(buildPresentationScript(definition));
    await this.runner.start();
  }

  /** Thoát trình chiếu: dừng runner + tắt xoay/connection/animation. */
  exit(): void {
    this.runner?.stop();
    this.active = false;
  }

  async next(): Promise<boolean> {
    return (await this.runner?.next()) ?? false;
  }

  async previous(): Promise<boolean> {
    return (await this.runner?.previous()) ?? false;
  }

  startAuto(stepMs = AUTO_STEP_MS): void {
    this.runner?.startAuto(stepMs);
  }

  pauseAuto(): void {
    this.runner?.pauseAuto();
  }

  resumeAuto(stepMs = AUTO_STEP_MS): void {
    this.runner?.resumeAuto(stepMs);
  }

  stopAuto(): void {
    this.runner?.stopAuto();
  }
}
