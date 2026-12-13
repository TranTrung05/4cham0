/**
 * Demo Mode (master prompt §28) — chế độ demo cho buổi thuyết trình, Phase 6.
 * Logic THUẦN (không Three.js / DOM / mạng) nên unit-test được bằng Node.
 *
 * Một kịch bản demo là danh sách bước; mỗi bước là một hoặc nhiều hành động
 * (DemoAction) mà DemoPort thực thi bằng ĐÚNG engine đã có — voice tool calling
 * (Phase 4), Assembly Engine + Validation Engine (Phase 3), Presentation
 * Runner (Phase 6) — không diễn bằng dữ liệu giả. Bước nào thực thi thất bại
 * (vd: validation báo lỗi sau bước cố tình lắp sai — đó là kết quả ĐÚNG mong
 * đợi, runner vẫn đi tiếp vì bước sau là bước sửa) thì runner ghi lại kết quả
 * và dừng khi bước bắt buộc thất bại.
 *
 * Kịch bản mẫu robot 10 bước (master prompt §28): mở thư viện → chọn robot →
 * xoay/phóng to bằng chuột → nói "Xoay mô hình 360 độ" → nói "Chọn cánh tay
 * robot" → highlight xanh dương → nói "Phóng to bộ phận này" → vào Assembly
 * Studio lắp ráp → cố tình lắp sai 1 linh kiện để minh họa phát hiện lỗi →
 * sửa vị trí vào đúng connector → nhấn Hoàn thiện mô hình → phát sáng xanh
 * dương + animation + chuyển Presentation Mode. PC / tàu / cầu có kịch bản
 * tương tự, ngắn gọn hơn (6 bước).
 *
 * Trạng thái demo (apply-demo-state): một vài linh kiện đã lắp, một vài chưa
 * (đế/khung đã lắp, tay/linh kiện nhỏ chưa lắp) để buổi demo có cái để lắp.
 */
import type { ModelId, Vec3 } from '../core/types';

export type DemoAction =
  | { kind: 'prepare' }
  | { kind: 'open-library' }
  | { kind: 'open-model'; modelId: ModelId }
  | { kind: 'apply-demo-state'; modelId: ModelId }
  | { kind: 'rotate-model'; angleRad: number }
  | { kind: 'zoom-model'; direction: 'in' | 'out' }
  /** Nói một câu lệnh qua đúng VoiceAssistant (Intent Parser + Tool Calling, Phase 4). */
  | { kind: 'voice'; text: string }
  | { kind: 'select'; componentId: string }
  | { kind: 'focus'; componentId: string }
  /** Kiểm tra linh kiện đang chọn đúng id mong đợi (bước highlight xanh dương). */
  | { kind: 'verify-selected'; componentId: string }
  | { kind: 'open-assembly' }
  | { kind: 'assemble-all' }
  /** Cố tình đặt linh kiện sai vị trí (minh họa phát hiện lỗi). */
  | { kind: 'misplace'; componentId: string; position: Vec3 }
  | { kind: 'validate' }
  | { kind: 'snap'; componentId: string }
  | { kind: 'complete' }
  | { kind: 'enter-presentation' }
  | { kind: 'start-presentation-auto' };

export interface DemoStep {
  id: string;
  /** Nhãn hiển thị trong danh sách bước demo. */
  label: string;
  /** Ghi chú ngắn cho người thuyết trình (nói gì / chỉ vào đâu). */
  note: string;
  actions: DemoAction[];
  /**
   * Bước "mong đợi thất bại" (vd: validate sau khi cố tình lắp sai — validation
   * báo lỗi là KẾT QUẢ ĐÚNG, không phải lỗi kịch bản; runner vẫn đi tiếp).
   */
  expectFailure?: boolean;
}

export interface DemoActionResult {
  ok: boolean;
  message: string;
}

/** Các hành động thật mà AppShell cung cấp cho runner. */
export interface DemoPort {
  execute(action: DemoAction): Promise<DemoActionResult>;
}

export type DemoStatus = 'idle' | 'running' | 'paused' | 'finished' | 'stopped' | 'failed';

/**
 * Linh kiện đã lắp sẵn trong trạng thái demo (một vài đã lắp, một vài chưa).
 * Robot: bệ + hai chân + khung chậu + thân; PC: case + mainboard; tàu: ray + 6 bogie; cầu: trụ + mặt cầu 1.
 */
export function demoAssembledIds(modelId: ModelId): string[] {
  switch (modelId) {
    case 'robot':
      return ['robot-base', 'robot-leg-right', 'robot-leg-left', 'robot-pelvis', 'robot-torso'];
    case 'pc':
      return ['pc-case', 'pc-mainboard'];
    case 'train':
      return [
        'train-track',
        'train-bogie-head-front',
        'train-bogie-head-rear',
        'train-bogie-mid-front',
        'train-bogie-mid-rear',
        'train-bogie-tail-front',
        'train-bogie-tail-rear',
      ];
    case 'bridge':
      return ['bridge-pillars', 'bridge-deck-1'];
    default:
      return [];
  }
}

/** Kịch bản mẫu robot — đúng 10 bước theo master prompt §28. */
export function buildRobotDemoScript(): DemoStep[] {
  return [
    {
      id: 'robot-1-open-library',
      label: 'Mở Thư viện mô hình',
      note: 'Mở thư viện để khán giả thấy cả 4 nhóm mô hình.',
      actions: [{ kind: 'open-library' }],
    },
    {
      id: 'robot-2-select-robot',
      label: 'Chọn mô hình Robot',
      note: 'Mở robot ở trạng thái demo: bệ, hai chân và thân đã lắp; đầu và hai tay chưa lắp.',
      actions: [{ kind: 'open-model', modelId: 'robot' }, { kind: 'apply-demo-state', modelId: 'robot' }],
    },
    {
      id: 'robot-3-mouse',
      label: 'Xoay / phóng to bằng chuột',
      note: 'Kéo chuột để xoay 360°, cuộn để phóng to — mô phỏng thao tác chuột thật.',
      actions: [
        { kind: 'rotate-model', angleRad: Math.PI / 4 },
        { kind: 'zoom-model', direction: 'in' },
      ],
    },
    {
      id: 'robot-4-voice-rotate',
      label: 'Nói: “Xoay mô hình 360 độ”',
      note: 'Lệnh giọng nói qua Intent Parser + Tool Calling (Phase 4).',
      actions: [{ kind: 'voice', text: 'Xoay mô hình 360 độ' }],
    },
    {
      id: 'robot-5-voice-select-arm',
      label: 'Nói: “Chọn cánh tay robot”',
      note: 'Chọn khớp vai & bắp tay phải — gốc của cánh tay robot.',
      actions: [{ kind: 'voice', text: 'Chọn cánh tay robot' }],
    },
    {
      id: 'robot-6-highlight',
      label: 'Highlight xanh dương khớp vai',
      note: 'Linh kiện đang chọn phát sáng xanh dương + viền cam.',
      actions: [{ kind: 'verify-selected', componentId: 'robot-shoulder' }],
    },
    {
      id: 'robot-7-voice-zoom',
      label: 'Nói: “Phóng to bộ phận này”',
      note: 'Camera tập trung vào khớp vai đang chọn.',
      actions: [{ kind: 'voice', text: 'Phóng to bộ phận này' }],
    },
    {
      id: 'robot-8-misplace',
      label: 'Vào Assembly Studio — lắp ráp rồi cố tình lắp sai bàn tay phải',
      note: 'Lắp ráp toàn bộ, rồi đặt bàn tay phải sai vị trí để minh họa phát hiện lỗi.',
      actions: [
        { kind: 'open-assembly' },
        { kind: 'assemble-all' },
        { kind: 'misplace', componentId: 'robot-gripper', position: [3.2, 2.1, -1.4] },
      ],
    },
    {
      id: 'robot-9-fix',
      label: 'Kiểm tra báo lỗi — sửa bàn tay phải vào đúng connector',
      note: 'Validation Engine báo sai vị trí bàn tay phải, rồi lắp lại vào đúng connector.',
      expectFailure: true,
      actions: [
        { kind: 'validate' },
        { kind: 'snap', componentId: 'robot-gripper' },
      ],
    },
    {
      id: 'robot-10-complete',
      label: 'Nhấn Hoàn thiện mô hình → Trình chiếu',
      note: 'Phát sáng xanh dương toàn mô hình + robot vẫy tay chào + chuyển Presentation Mode tự chạy.',
      actions: [
        { kind: 'complete' },
        { kind: 'enter-presentation' },
        { kind: 'start-presentation-auto' },
      ],
    },
  ];
}

/** Kịch bản mẫu PC — 6 bước, theo đúng §28 (rút gọn từ kịch bản robot). */
export function buildPcDemoScript(): DemoStep[] {
  return [
    {
      id: 'pc-1-open-library',
      label: 'Mở Thư viện mô hình',
      note: 'Mở thư viện để khán giả thấy cả 4 nhóm mô hình.',
      actions: [{ kind: 'open-library' }],
    },
    {
      id: 'pc-2-select-pc',
      label: 'Chọn mô hình PC',
      note: 'Mở PC ở trạng thái demo: case + mainboard đã lắp, linh kiện còn lại chưa lắp.',
      actions: [{ kind: 'open-model', modelId: 'pc' }, { kind: 'apply-demo-state', modelId: 'pc' }],
    },
    {
      id: 'pc-3-mouse',
      label: 'Xoay / phóng to bằng chuột',
      note: 'Kéo chuột để xoay, cuộn để phóng to — mô phỏng thao tác chuột thật.',
      actions: [
        { kind: 'rotate-model', angleRad: Math.PI / 4 },
        { kind: 'zoom-model', direction: 'in' },
      ],
    },
    {
      id: 'pc-4-voice-select-cpu',
      label: 'Nói: “Chọn CPU”',
      note: 'Chọn CPU qua giọng nói — highlight xanh dương.',
      actions: [{ kind: 'voice', text: 'Chọn CPU' }],
    },
    {
      id: 'pc-5-voice-zoom',
      label: 'Nói: “Phóng to bộ phận này”',
      note: 'Camera tập trung vào CPU đang chọn.',
      actions: [{ kind: 'voice', text: 'Phóng to bộ phận này' }],
    },
    {
      id: 'pc-6-complete',
      label: 'Lắp sai RAM → sửa → Hoàn thiện → Trình chiếu',
      note: 'Lắp ráp toàn bộ, đặt RAM sai vị trí, kiểm tra báo lỗi, lắp lại đúng connector, hoàn thiện rồi trình chiếu tự chạy.',
      expectFailure: true,
      actions: [
        { kind: 'open-assembly' },
        { kind: 'assemble-all' },
        { kind: 'misplace', componentId: 'pc-ram', position: [2.4, 1.8, 1.2] },
        { kind: 'validate' },
        { kind: 'snap', componentId: 'pc-ram' },
        { kind: 'complete' },
        { kind: 'enter-presentation' },
        { kind: 'start-presentation-auto' },
      ],
    },
  ];
}

/** Kịch bản mẫu tàu — 6 bước, theo đúng §28 (rút gọn từ kịch bản robot). */
export function buildTrainDemoScript(): DemoStep[] {
  return [
    {
      id: 'train-1-open-library',
      label: 'Mở Thư viện mô hình',
      note: 'Mở thư viện để khán giả thấy cả 4 nhóm mô hình.',
      actions: [{ kind: 'open-library' }],
    },
    {
      id: 'train-2-select-train',
      label: 'Chọn mô hình Tàu cao tốc',
      note: 'Mở tàu ở trạng thái demo: ray + 6 giá chuyển hướng đã lắp, toa chưa lắp.',
      actions: [{ kind: 'open-model', modelId: 'train' }, { kind: 'apply-demo-state', modelId: 'train' }],
    },
    {
      id: 'train-3-mouse',
      label: 'Xoay / phóng to bằng chuột',
      note: 'Kéo chuột để xoay, cuộn để phóng to — mô phỏng thao tác chuột thật.',
      actions: [
        { kind: 'rotate-model', angleRad: Math.PI / 4 },
        { kind: 'zoom-model', direction: 'in' },
      ],
    },
    {
      id: 'train-4-voice-select-nose',
      label: 'Nói: “Chọn mũi tàu”',
      note: 'Chọn mũi tàu qua giọng nói — highlight xanh dương.',
      actions: [{ kind: 'voice', text: 'Chọn mũi tàu' }],
    },
    {
      id: 'train-5-voice-run',
      label: 'Nói: “Cho tàu chạy”',
      note: 'Tàu chạy mô phỏng 0–350 km/h kèm vệt luồng khí (lệnh start_animation).',
      actions: [{ kind: 'voice', text: 'Cho tàu chạy' }],
    },
    {
      id: 'train-6-complete',
      label: 'Lắp sai cần lấy điện → sửa → Hoàn thiện → Trình chiếu',
      note: 'Dừng tàu, lắp ráp toàn bộ, đặt cần lấy điện sai vị trí, kiểm tra báo lỗi, lắp lại đúng connector, hoàn thiện rồi trình chiếu tự chạy.',
      expectFailure: true,
      actions: [
        { kind: 'voice', text: 'Dừng lại' },
        { kind: 'open-assembly' },
        { kind: 'assemble-all' },
        { kind: 'misplace', componentId: 'train-panto', position: [0.5, 2.6, 2.0] },
        { kind: 'validate' },
        { kind: 'snap', componentId: 'train-panto' },
        { kind: 'complete' },
        { kind: 'enter-presentation' },
        { kind: 'start-presentation-auto' },
      ],
    },
  ];
}

/** Kịch bản mẫu cầu — 6 bước, theo đúng §28 (rút gọn từ kịch bản robot). */
export function buildBridgeDemoScript(): DemoStep[] {
  return [
    {
      id: 'bridge-1-open-library',
      label: 'Mở Thư viện mô hình',
      note: 'Mở thư viện để khán giả thấy cả 4 nhóm mô hình.',
      actions: [{ kind: 'open-library' }],
    },
    {
      id: 'bridge-2-select-bridge',
      label: 'Chọn mô hình Cầu Rồng',
      note: 'Mở cầu ở trạng thái demo: trụ + mặt cầu 1 đã lắp, mặt cầu 2, rồng và dây treo chưa lắp.',
      actions: [{ kind: 'open-model', modelId: 'bridge' }, { kind: 'apply-demo-state', modelId: 'bridge' }],
    },
    {
      id: 'bridge-3-mouse',
      label: 'Xoay / phóng to bằng chuột',
      note: 'Kéo chuột để xoay, cuộn để phóng to — mô phỏng thao tác chuột thật.',
      actions: [
        { kind: 'rotate-model', angleRad: Math.PI / 4 },
        { kind: 'zoom-model', direction: 'in' },
      ],
    },
    {
      id: 'bridge-4-voice-select-head',
      label: 'Nói: “Chọn đầu rồng”',
      note: 'Chọn đầu rồng qua giọng nói — highlight xanh dương.',
      actions: [{ kind: 'voice', text: 'Chọn đầu rồng' }],
    },
    {
      id: 'bridge-5-voice-zoom',
      label: 'Nói: “Phóng to bộ phận này”',
      note: 'Camera tập trung vào đầu rồng đang chọn.',
      actions: [{ kind: 'voice', text: 'Phóng to bộ phận này' }],
    },
    {
      id: 'bridge-6-complete',
      label: 'Lắp sai đầu rồng → sửa → Hoàn thiện → Trình chiếu',
      note: 'Lắp ráp toàn bộ, đặt đầu rồng sai vị trí, kiểm tra báo lỗi, lắp lại đúng connector, hoàn thiện rồi trình chiếu tự chạy.',
      expectFailure: true,
      actions: [
        { kind: 'open-assembly' },
        { kind: 'assemble-all' },
        { kind: 'misplace', componentId: 'bridge-dragon-head', position: [-2.5, 2.4, 1.6] },
        { kind: 'validate' },
        { kind: 'snap', componentId: 'bridge-dragon-head' },
        { kind: 'complete' },
        { kind: 'enter-presentation' },
        { kind: 'start-presentation-auto' },
      ],
    },
  ];
}

export function buildDemoScript(modelId: ModelId): DemoStep[] {
  switch (modelId) {
    case 'robot':
      return buildRobotDemoScript();
    case 'pc':
      return buildPcDemoScript();
    case 'train':
      return buildTrainDemoScript();
    case 'bridge':
      return buildBridgeDemoScript();
    default:
      return [];
  }
}

export interface DemoStepResult {
  stepId: string;
  /** true khi bước xong như mong đợi (kể cả bước expectFailure mà action validate trả về lỗi). */
  ok: boolean;
  messages: string[];
}

/**
 * Runner chạy kịch bản demo: từng bước chạy tuần tự các action qua port.
 * - Bước có `expectFailure`: action validate trả về ok=false là KẾT QUẢ ĐÚNG
 *   (đang minh họa phát hiện lỗi) — bước vẫn tính là xong, runner đi tiếp.
 * - Bước thường mà action trả về ok=false → runner dừng, status 'failed'.
 * - Chạy tự động: mỗi bước cách nhau `stepDelayMs` (mặc định 700 ms) để khán
 *   giả theo kịp; dừng giữa chừng bằng stop().
 */
export class DemoRunner {
  private steps: DemoStep[] = [];
  private index = -1;
  private status: DemoStatus = 'idle';
  private results: DemoStepResult[] = [];
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
  private delayResolve: (() => void) | null = null;
  private stopped = false;

  constructor(
    private port: DemoPort,
    private onStep?: (step: DemoStep | null, index: number, total: number, result?: DemoStepResult) => void,
  ) {}

  load(steps: DemoStep[]): void {
    this.stop();
    this.steps = steps;
    this.index = -1;
    this.results = [];
    this.status = 'idle';
    this.notify();
  }

  getSteps(): DemoStep[] {
    return [...this.steps];
  }

  getCurrentStep(): DemoStep | null {
    return this.index >= 0 && this.index < this.steps.length ? this.steps[this.index] : null;
  }

  getCurrentIndex(): number {
    return this.index;
  }

  getStatus(): DemoStatus {
    return this.status;
  }

  getResults(): DemoStepResult[] {
    return [...this.results];
  }

  /** Chạy toàn bộ kịch bản tự động (chuẩn bị demo trước: mở AI Assistant, thử bật micro/cử chỉ). */
  async start(stepDelayMs = 700): Promise<void> {
    if (this.steps.length === 0) return;
    this.stopped = false;
    this.index = -1;
    this.results = [];
    this.status = 'running';
    this.notify();
    // Chuẩn bị: mở AI Assistant, thử bật micro (nếu được phép) + cử chỉ
    // (nếu đã bật trong Cài đặt). Thất bại ở đây không dừng demo — port trả
    // về ok=false kèm lý do (vd: chưa cấp quyền micro) và demo vẫn chạy tiếp.
    await this.port.execute({ kind: 'prepare' });
    if (this.stopped) {
      this.status = 'stopped';
      this.notify();
      return;
    }
    await this.runLoop(stepDelayMs);
  }

  /** Chạy một bước tiếp theo (điều khiển tay từng bước). False khi hết kịch bản. */
  async next(): Promise<boolean> {
    if (this.steps.length === 0 || this.status === 'finished') return false;
    if (this.index >= this.steps.length - 1) {
      this.status = 'finished';
      this.notify();
      return false;
    }
    this.index++;
    const ok = await this.executeStep(this.steps[this.index]);
    if (!ok) {
      // Dừng giữa chừng (stop()) thì là 'stopped', thất bại thật thì 'failed'.
      this.status = this.stopped ? 'stopped' : 'failed';
      this.notify();
      return false;
    }
    if (this.index >= this.steps.length - 1) this.status = 'finished';
    else if (this.status !== 'failed') this.status = 'paused';
    this.notify();
    return true;
  }

  /** Dừng demo giữa chừng (hủy timer tự chạy; bước đang chạy vẫn xong). */
  stop(): void {
    this.stopped = true;
    if (this.autoTimer !== null) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
    if (this.delayResolve) {
      const resolve = this.delayResolve;
      this.delayResolve = null;
      resolve();
    }
    if (this.status === 'running' || this.status === 'paused') {
      this.status = 'stopped';
      this.notify();
    }
  }

  private async runLoop(stepDelayMs: number): Promise<void> {
    while (!this.stopped && this.index < this.steps.length - 1) {
      this.index++;
      const ok = await this.executeStep(this.steps[this.index]);
      if (!ok) {
        this.status = this.stopped ? 'stopped' : 'failed';
        this.notify();
        return;
      }
      if (this.index < this.steps.length - 1) {
        await new Promise<void>((resolve) => {
          this.delayResolve = resolve;
          this.autoTimer = setTimeout(() => {
            this.autoTimer = null;
            this.delayResolve = null;
            resolve();
          }, stepDelayMs);
        });
      }
    }
    if (this.stopped) {
      this.status = 'stopped';
    } else {
      this.status = 'finished';
    }
    this.notify();
  }

  /** Chạy một bước: mọi action tuần tự qua port; trả false khi bước thất bại thật. */
  private async executeStep(step: DemoStep): Promise<boolean> {
    const messages: string[] = [];
    let stepOk = true;
    for (const action of step.actions) {
      if (this.stopped) {
        this.results.push({ stepId: step.id, ok: false, messages: [...messages, 'Đã dừng demo giữa chừng.'] });
        this.notify(undefined);
        return false;
      }
      const result = await this.port.execute(action);
      messages.push(result.message);
      if (!result.ok) {
        // Bước "mong đợi thất bại" (vd: validate sau khi lắp sai): kết quả lỗi
        // là đúng kịch bản — ghi nhận rồi đi tiếp action sau trong cùng bước.
        if (step.expectFailure && action.kind === 'validate') continue;
        stepOk = false;
        break;
      }
    }
    const result: DemoStepResult = { stepId: step.id, ok: stepOk, messages };
    this.results.push(result);
    this.notify(result);
    return stepOk;
  }

  private notify(result?: DemoStepResult): void {
    this.onStep?.(this.getCurrentStep(), this.index, this.steps.length, result);
  }
}
