/**
 * Presentation Panel — giao diện trang Trình chiếu + thanh trình chiếu (Phase 6).
 * Chỉ là DOM UI: mọi logic kịch bản nằm ở `modules/presentationMode.ts`, mọi
 * kịch bản demo nằm ở `modules/demoMode.ts`, di chuyển nằm ở
 * `modules/modelMovement.ts`. Panel không tự quyết định gì — chỉ chuyển nút
 * bấm thành callback cho AppShell và hiển thị caption/bước/trạng thái.
 *
 * Khi đang trình chiếu (AppShell thêm class `presenting` vào #app): CSS ẩn
 * leftnav / rightbar / bottom-toolbar / AI panel, chỉ giữ khung 3D + thanh
 * trình chiếu nổi (#presentation-bar) + chú thích.
 */
import type { DemoStep, DemoStepResult } from './demoMode';
import type { MoveDirection } from './modelMovement';
import type { PresentationStep } from './presentationMode';
import type { ModelId } from '../core/types';

export interface PresentationPanelCallbacks {
  onSelectModel(modelId: ModelId): void;
  onEnter(): void;
  onExit(): void;
  onNext(): void;
  onPrevious(): void;
  onAuto(): void;
  onPauseResume(): void;
  onStop(): void;
  onToggleAutoRotate(): void;
  onToggleExploded(): void;
  onToggleConnections(): void;
  onTopView(): void;
  onMoveStart(direction: MoveDirection): void;
  onMoveStop(): void;
  onResetPosition(): void;
  onToggleModelMove(): void;
  onRunDemo(modelId: ModelId): void;
  onStopDemo(): void;
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[PresentationPanel] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

export class PresentationPanel {
  private caption = el<HTMLParagraphElement>('pres-caption');
  private stepLabel = el<HTMLSpanElement>('pres-step');
  private componentInfo = el<HTMLParagraphElement>('pres-component-info');
  private modelName = el<HTMLSpanElement>('pres-model-name');
  private moveStatus = el<HTMLParagraphElement>('pres-move-status');
  private demoStatus = el<HTMLParagraphElement>('demo-status');
  private demoSteps = el<HTMLOListElement>('demo-steps');
  private barCaption = el<HTMLSpanElement>('presbar-caption');
  private barStep = el<HTMLSpanElement>('presbar-step');
  private barDots = el<HTMLSpanElement>('presbar-dots');
  private autoButton = el<HTMLButtonElement>('pres-auto');
  private barAutoButton = el<HTMLButtonElement>('presbar-auto');
  private pauseButton = el<HTMLButtonElement>('pres-pause');
  private barPauseButton = el<HTMLButtonElement>('presbar-pause');

  constructor(private callbacks: PresentationPanelCallbacks) {
    // Chọn mô hình để trình chiếu (mở mô hình đó trong viewer).
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-pres-model]')) {
      button.addEventListener('click', () => {
        this.callbacks.onSelectModel(button.getAttribute('data-pres-model') as ModelId);
      });
    }
    // Điều khiển trình chiếu (trang Trình chiếu).
    el<HTMLButtonElement>('pres-enter').addEventListener('click', () => this.callbacks.onEnter());
    el<HTMLButtonElement>('pres-exit').addEventListener('click', () => this.callbacks.onExit());
    el<HTMLButtonElement>('pres-prev').addEventListener('click', () => this.callbacks.onPrevious());
    el<HTMLButtonElement>('pres-next').addEventListener('click', () => this.callbacks.onNext());
    this.autoButton.addEventListener('click', () => this.callbacks.onAuto());
    this.pauseButton.addEventListener('click', () => this.callbacks.onPauseResume());
    el<HTMLButtonElement>('pres-stop').addEventListener('click', () => this.callbacks.onStop());
    el<HTMLButtonElement>('pres-autorotate').addEventListener('click', () => this.callbacks.onToggleAutoRotate());
    el<HTMLButtonElement>('pres-exploded').addEventListener('click', () => this.callbacks.onToggleExploded());
    el<HTMLButtonElement>('pres-connections').addEventListener('click', () => this.callbacks.onToggleConnections());
    el<HTMLButtonElement>('pres-topview').addEventListener('click', () => this.callbacks.onTopView());
    // Thanh trình chiếu nổi (khi đang trình chiếu toàn màn hình).
    el<HTMLButtonElement>('presbar-prev').addEventListener('click', () => this.callbacks.onPrevious());
    el<HTMLButtonElement>('presbar-next').addEventListener('click', () => this.callbacks.onNext());
    this.barAutoButton.addEventListener('click', () => this.callbacks.onAuto());
    this.barPauseButton.addEventListener('click', () => this.callbacks.onPauseResume());
    el<HTMLButtonElement>('presbar-exit').addEventListener('click', () => this.callbacks.onExit());
    el<HTMLButtonElement>('presbar-model-move').addEventListener('click', () => this.callbacks.onToggleModelMove());
    el<HTMLButtonElement>('presbar-stop-move').addEventListener('click', () => this.callbacks.onMoveStop());
    // Di chuyển mô hình: giữ nút để di chuyển liên tục, thả ra để dừng.
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-move-dir]')) {
      const direction = button.getAttribute('data-move-dir') as MoveDirection;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.callbacks.onMoveStart(direction);
      });
      button.addEventListener('pointerup', () => this.callbacks.onMoveStop());
      button.addEventListener('pointerleave', () => this.callbacks.onMoveStop());
      button.addEventListener('pointercancel', () => this.callbacks.onMoveStop());
    }
    el<HTMLButtonElement>('pres-stop-move').addEventListener('click', () => this.callbacks.onMoveStop());
    el<HTMLButtonElement>('pres-reset-position').addEventListener('click', () => this.callbacks.onResetPosition());
    el<HTMLButtonElement>('pres-toggle-model-move').addEventListener('click', () => this.callbacks.onToggleModelMove());
    // Demo Mode: chọn kịch bản theo mô hình + dừng demo.
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-demo-model]')) {
      button.addEventListener('click', () => {
        this.callbacks.onRunDemo(button.getAttribute('data-demo-model') as ModelId);
      });
    }
    el<HTMLButtonElement>('demo-stop').addEventListener('click', () => this.callbacks.onStopDemo());
  }

  setModelName(name: string): void {
    this.modelName.textContent = name;
  }

  /** Chú thích bước hiện tại (hiển thị cả ở trang Trình chiếu và thanh nổi). */
  setCaption(text: string): void {
    this.caption.textContent = text;
    this.barCaption.textContent = text;
  }

  setStep(index: number, total: number): void {
    const text = total > 0 && index >= 0 ? `Bước ${index + 1}/${total}` : 'Chưa bắt đầu trình chiếu';
    this.stepLabel.textContent = text;
    this.barStep.textContent = text;
  }

  /** Chấm tiến độ 8 bước lớn của kịch bản (Phase 10): chấm cam = bước hiện tại, chấm cyan = đã qua. */
  setPhaseDots(phaseIndex: number): void {
    if (this.barDots.childElementCount !== 8) {
      this.barDots.innerHTML = '';
      for (let i = 1; i <= 8; i++) {
        const dot = document.createElement('span');
        dot.className = 'pres-dot';
        dot.title = `Bước ${i}/8`;
        this.barDots.appendChild(dot);
      }
    }
    for (const [i, dot] of [...this.barDots.children].entries()) {
      dot.classList.toggle('pres-dot-done', i + 1 < phaseIndex);
      dot.classList.toggle('pres-dot-current', i + 1 === phaseIndex);
    }
  }

  setComponentInfo(text: string): void {
    this.componentInfo.textContent = text;
  }

  /** Dòng trạng thái di chuyển: ghi rõ CAMERA / MÔ HÌNH / LINH KIỆN đang di chuyển. */
  setMoveStatus(text: string): void {
    this.moveStatus.textContent = text;
  }

  setAutoState(state: 'running' | 'paused' | 'idle'): void {
    const autoLabel = state === 'running' ? 'Đang tự chạy…' : 'Tự động trình diễn';
    this.autoButton.textContent = autoLabel;
    this.barAutoButton.textContent = autoLabel;
    const pauseLabel = state === 'paused' ? 'Tiếp tục' : 'Tạm dừng';
    this.pauseButton.textContent = pauseLabel;
    this.barPauseButton.textContent = pauseLabel;
    this.pauseButton.disabled = state === 'idle';
    this.barPauseButton.disabled = state === 'idle';
  }

  setModelMovePressed(on: boolean): void {
    for (const id of ['pres-toggle-model-move', 'presbar-model-move']) {
      el<HTMLButtonElement>(id).setAttribute('aria-pressed', String(on));
    }
  }

  setExplodedPressed(on: boolean): void {
    el<HTMLButtonElement>('pres-exploded').setAttribute('aria-pressed', String(on));
  }

  setConnectionsPressed(on: boolean): void {
    el<HTMLButtonElement>('pres-connections').setAttribute('aria-pressed', String(on));
  }

  setAutoRotatePressed(on: boolean): void {
    el<HTMLButtonElement>('pres-autorotate').setAttribute('aria-pressed', String(on));
  }

  /** Vẽ danh sách bước demo + đánh dấu bước đang chạy / đã xong / thất bại. */
  renderDemoSteps(steps: DemoStep[], currentIndex: number, results: DemoStepResult[]): void {
    this.demoSteps.innerHTML = '';
    steps.forEach((step, i) => {
      const li = document.createElement('li');
      const result = results.find((r) => r.stepId === step.id);
      const state = result ? (result.ok ? '✓' : '✗') : i === currentIndex ? '▶' : '·';
      li.textContent = `${state} Bước ${i + 1}: ${step.label}`;
      if (result && !result.ok) li.classList.add('demo-step-failed');
      if (i === currentIndex) li.classList.add('demo-step-current');
      li.title = step.note;
      this.demoSteps.appendChild(li);
    });
  }

  setDemoStatus(text: string): void {
    this.demoStatus.textContent = text;
  }

  /** Cập nhật chú thích + thông tin linh kiện khi runner sang bước mới. */
  onPresentationStep(step: PresentationStep | null, index: number, total: number): void {
    this.setStep(index, total);
    this.setPhaseDots(step?.phaseIndex ?? 0);
    if (step?.componentId) {
      this.setComponentInfo(`Đang highlight: ${step.caption}`);
    } else if (step) {
      this.setComponentInfo(step.title);
    } else {
      this.setComponentInfo('Chưa chọn linh kiện nào.');
    }
  }
}
