/**
 * Dashboard (module 2/18) — giao diện điều khiển DOM (thật, Phase 2).
 * - Trang Dashboard: thẻ thống kê thật từ registry + tiến trình lưu local (ProgressManager),
 *   danh sách mô hình gần đây, nút mở nhanh từng mô hình (Xem trước / Bắt đầu lắp ráp).
 * - Sidebar phải của viewer: tabs chuyển mô hình, danh sách linh kiện (chọn + ẩn/hiện),
 *   panel thông tin + thuộc tính linh kiện đang chọn (vị trí, góc xoay, tỉ lệ, kết nối,
 *   trạng thái lắp ráp), nút Tách lớp / Lắp ráp / Góc nhìn gốc, dòng trạng thái validation.
 * - Trang Kiểm tra kỹ thuật: kết quả Validation Engine thật (chạy lúc khởi động).
 * - Trang Báo cáo: tóm tắt tiến độ thật từ ProgressManager (xuất file thuộc Phase 7).
 */
import type {
  AssemblyProgress,
  ComponentSpec,
  ComponentTransform,
  ModelDefinition,
  ModelId,
  Vec3,
} from '../core/types';
import type { Connection } from './connectionEngine';
import type { ModelProgressRecord, ProgressStats } from './progressManager';
import type { AssemblyValidationReport, ComponentCheckStatus } from './assemblyValidation';
import { findConnectorPartners } from './smartSnap';
import type { ValidationResult } from './validationEngine';

export interface TransformInput {
  position: Vec3;
  /** Góc xoay theo radian (panel hiển thị độ, chuyển đổi khi nhập). */
  rotation: Vec3;
  /** Tỷ lệ đồng đều (0,5–2). */
  scale: number;
}

export interface DashboardCallbacks {
  onSelectModel: (modelId: ModelId) => void;
  onSelectComponent: (componentId: string) => void;
  onScatter: () => void;
  onAssemble: () => void;
  onResetView: () => void;
  onOpenModel: (modelId: ModelId, mode: 'preview' | 'assemble') => void;
  onToggleComponentVisibility: (componentId: string, visible: boolean) => void;
  onFocusComponent: () => void;
  onHideSelected: () => void;
  /** Nhập số vị trí/góc/tỷ lệ ở panel Thuộc tính (Phase 3: chỉnh được thật). */
  onTransformInput: (componentId: string, transform: TransformInput) => void;
  /** Tháo linh kiện đang chọn về vị trí chờ lắp (animation). */
  onDetach: (componentId: string) => void;
  /** Lắp linh kiện đang chọn vào đúng vị trí đích (animation). */
  onAttach: (componentId: string) => void;
  /** Chạy Validation Engine lắp ráp cho mô hình đang mở. */
  onRunAssemblyValidation: () => void;
  /** Mở Không gian 3D (dùng từ trang Lắp ráp). */
  onOpenViewer: () => void;
  /** Chạy quy trình Hoàn thiện mô hình 7 bước. */
  onCompleteModel: () => void;
  /** Mở Trình chiếu (nút hero trên Dashboard — Phase 10). */
  onOpenPresentation: () => void;
  /** Chạy kịch bản Demo Mode cho một mô hình (nút hero — Phase 10). */
  onRunDemo: (modelId: ModelId) => void;
  /** Mở modal "Hướng dẫn cử chỉ tay" (nút hero — Phase 10). */
  onOpenGestureGuide: () => void;
}

export interface ComponentInfo {
  spec: ComponentSpec;
  assembled: boolean;
  transform: ComponentTransform | null;
  connections: Connection[];
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[Dashboard] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return 'vừa xong';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} phút trước`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} giờ trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

export class Dashboard {
  private modelTabs = el<HTMLDivElement>('model-tabs');
  private partsList = el<HTMLDivElement>('parts-list');
  private infoTag = el<HTMLParagraphElement>('info-tag');
  private infoName = el<HTMLHeadingElement>('info-name');
  private infoText = el<HTMLParagraphElement>('info-text');
  private infoMeta = el<HTMLParagraphElement>('info-meta');
  private propPos = el<HTMLParagraphElement>('prop-pos');
  private propRot = el<HTMLParagraphElement>('prop-rot');
  private propScale = el<HTMLParagraphElement>('prop-scale');
  private propConn = el<HTMLParagraphElement>('prop-conn');
  private propAsm = el<HTMLParagraphElement>('prop-asm');
  private statusModel = el<HTMLSpanElement>('status-model');
  private statusProgress = el<HTMLSpanElement>('status-progress');
  private validationStatus = el<HTMLParagraphElement>('validation-status');
  private statModels = el<HTMLSpanElement>('stat-models');
  private statComponents = el<HTMLSpanElement>('stat-components');
  private statCompleted = el<HTMLSpanElement>('stat-completed');
  private statAssembled = el<HTMLSpanElement>('stat-assembled');
  private statCurrent = el<HTMLParagraphElement>('stat-current');
  private recentList = el<HTMLDivElement>('recent-list');
  private dashboardModels = el<HTMLDivElement>('dashboard-models');
  private inspectionResults = el<HTMLDivElement>('inspection-results');

  private selectedComponentId: string | null = null;
  /** id linh kiện đang chỉnh số ở panel Thuộc tính (để cập nhật số liệu trực tiếp). */
  private editingComponentId: string | null = null;

  constructor(private callbacks: DashboardCallbacks) {
    el<HTMLButtonElement>('btn-scatter').addEventListener('click', () => this.callbacks.onScatter());
    el<HTMLButtonElement>('btn-assemble').addEventListener('click', () => this.callbacks.onAssemble());
    el<HTMLButtonElement>('btn-reset-view').addEventListener('click', () => this.callbacks.onResetView());
    el<HTMLButtonElement>('btn-focus-component').addEventListener('click', () => this.callbacks.onFocusComponent());
    el<HTMLButtonElement>('btn-hide-component').addEventListener('click', () => this.callbacks.onHideSelected());
    el<HTMLButtonElement>('btn-detach-component').addEventListener('click', () => {
      if (this.selectedComponentId) this.callbacks.onDetach(this.selectedComponentId);
    });
    el<HTMLButtonElement>('btn-attach-component').addEventListener('click', () => {
      if (this.selectedComponentId) this.callbacks.onAttach(this.selectedComponentId);
    });
    el<HTMLButtonElement>('btn-run-validation').addEventListener('click', () =>
      this.callbacks.onRunAssemblyValidation(),
    );
    el<HTMLButtonElement>('btn-assembly-open').addEventListener('click', () => this.callbacks.onOpenViewer());
    el<HTMLButtonElement>('btn-assembly-scatter').addEventListener('click', () => this.callbacks.onScatter());
    el<HTMLButtonElement>('btn-assembly-assemble').addEventListener('click', () => this.callbacks.onAssemble());
    el<HTMLButtonElement>('btn-assembly-validate').addEventListener('click', () =>
      this.callbacks.onRunAssemblyValidation(),
    );
    el<HTMLButtonElement>('btn-assembly-complete').addEventListener('click', () => this.callbacks.onCompleteModel());
    // Phase 10 — nút hero trên Dashboard.
    el<HTMLButtonElement>('btn-hero-presentation').addEventListener('click', () => this.callbacks.onOpenPresentation());
    el<HTMLButtonElement>('btn-hero-demo').addEventListener('click', () => this.callbacks.onRunDemo('robot'));
    el<HTMLButtonElement>('btn-hero-gesture-guide').addEventListener('click', () => this.callbacks.onOpenGestureGuide());
  }

  // ---------- Trang Dashboard ----------

  renderStats(stats: ProgressStats, current: AssemblyProgress | null): void {
    this.statModels.textContent = String(stats.models);
    this.statComponents.textContent = String(stats.components);
    this.statCompleted.textContent = `${stats.completedModels}/${stats.models}`;
    this.statAssembled.textContent = `${stats.assembledTotal}/${stats.components}`;
    this.statCurrent.textContent = current
      ? `Mô hình đang mở: ${current.modelId} — đã lắp ${current.assembled}/${current.total} linh kiện · Chế độ: ${current.toolMode}`
      : 'Chưa mở mô hình nào.';
  }

  renderRecent(records: ModelProgressRecord[], models: ModelDefinition[]): void {
    this.recentList.innerHTML = '';
    if (records.length === 0) {
      this.recentList.innerHTML = '<p class="muted">Chưa mở mô hình nào trong phiên này. Mở một mô hình ở Thư viện để bắt đầu.</p>';
      return;
    }
    for (const record of records) {
      const def = models.find((m) => m.id === record.modelId);
      if (!def) continue;
      const row = document.createElement('div');
      row.className = 'recent-row';
      const text = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = def.displayName;
      const meta = document.createElement('span');
      meta.className = 'muted';
      const done = record.completedAt !== null ? ' · Đã hoàn thiện' : '';
      meta.textContent = `Đã lắp ${record.assembledIds.length}/${record.total} · Mở ${timeAgo(record.lastOpenedAt)}${done}`;
      text.append(name, document.createElement('br'), meta);
      // Phase 10: thanh tiến độ lắp ráp trong dòng "Mô hình gần đây".
      const progress = document.createElement('div');
      progress.className = 'model-progress';
      const fill = document.createElement('div');
      fill.className = 'model-progress-fill';
      fill.style.width = `${record.total === 0 ? 0 : Math.round((record.assembledIds.length / record.total) * 100)}%`;
      progress.appendChild(fill);
      text.appendChild(progress);
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'btn btn-small';
      open.textContent = 'Mở nhanh';
      open.addEventListener('click', () => this.callbacks.onOpenModel(record.modelId, 'preview'));
      row.append(text, open);
      this.recentList.appendChild(row);
    }
  }

  /**
   * Thẻ mô hình trên Dashboard (Phase 11 — giao diện tối giản): chỉ giữ hình
   * minh họa SVG + tên + số linh kiện + 2 nút mở. Bỏ huy hiệu độ khó, đoạn mô
   * tả, thanh tiến độ và trạng thái lắp (xem chi tiết trong Không gian 3D).
   * _records giữ lại trong chữ ký để khỏi đổi call-site (không dùng tới nữa).
   */
  renderDashboardModels(models: ModelDefinition[], _records: ModelProgressRecord[]): void {
    this.dashboardModels.innerHTML = '';
    for (const def of models) {
      const card = document.createElement('article');
      card.className = 'model-card';
      // Phase 10: hình minh họa hologram (SVG line-art, không cần asset ngoài).
      const visual = document.createElement('div');
      visual.className = 'model-visual';
      visual.innerHTML = modelVisualSvg(def.id);
      visual.setAttribute('aria-hidden', 'true');
      const title = document.createElement('h3');
      title.textContent = def.displayName;
      const meta = document.createElement('p');
      meta.className = 'muted';
      meta.textContent = `${def.specs.length} linh kiện`;
      const actions = document.createElement('div');
      actions.className = 'btn-row';
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'btn';
      preview.textContent = 'Xem trước';
      preview.addEventListener('click', () => this.callbacks.onOpenModel(def.id, 'preview'));
      const start = document.createElement('button');
      start.type = 'button';
      start.className = 'btn btn-primary';
      start.textContent = 'Bắt đầu lắp ráp';
      start.addEventListener('click', () => this.callbacks.onOpenModel(def.id, 'assemble'));
      actions.append(preview, start);
      card.append(visual, title, meta, actions);
      this.dashboardModels.appendChild(card);
    }
  }

  // ---------- Sidebar viewer: tabs + danh sách linh kiện + thông tin ----------

  renderModelTabs(models: ModelDefinition[], activeId: ModelId): void {
    this.modelTabs.innerHTML = '';
    for (const model of models) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = model.displayName;
      button.title = model.description;
      button.setAttribute('aria-pressed', String(model.id === activeId));
      button.addEventListener('click', () => this.callbacks.onSelectModel(model.id));
      this.modelTabs.appendChild(button);
    }
  }

  renderPartsList(
    specs: ComponentSpec[],
    selectedId: string | null,
    assembled: Set<string>,
    hidden: Set<string>,
  ): void {
    this.selectedComponentId = selectedId;
    this.partsList.innerHTML = '';
    for (const spec of specs) {
      const row = document.createElement('div');
      row.className = 'part-row';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'part-name';
      button.setAttribute('aria-pressed', String(spec.id === selectedId));
      const state = document.createElement('span');
      state.className = 'part-state';
      state.textContent = assembled.has(spec.id) ? 'Đã lắp' : 'Chờ lắp';
      button.append(document.createTextNode(spec.displayName), state);
      button.addEventListener('click', () => this.callbacks.onSelectComponent(spec.id));
      const eye = document.createElement('button');
      eye.type = 'button';
      eye.className = 'btn btn-small part-eye';
      eye.textContent = hidden.has(spec.id) ? 'Hiện' : 'Ẩn';
      eye.title = hidden.has(spec.id) ? 'Hiện lại linh kiện' : 'Ẩn linh kiện khỏi khung 3D';
      eye.setAttribute('aria-pressed', String(!hidden.has(spec.id)));
      eye.addEventListener('click', () =>
        this.callbacks.onToggleComponentVisibility(spec.id, hidden.has(spec.id)),
      );
      row.append(button, eye);
      this.partsList.appendChild(row);
    }
  }

  showComponentInfo(info: ComponentInfo | null, progress: AssemblyProgress | null): void {
    const detachBtn = el<HTMLButtonElement>('btn-detach-component');
    const attachBtn = el<HTMLButtonElement>('btn-attach-component');
    if (!info) {
      this.editingComponentId = null;
      this.infoTag.textContent = 'Hướng dẫn';
      this.infoName.textContent = 'Chọn một linh kiện';
      this.infoText.textContent =
        'Nhấn vào một linh kiện trong khung 3D hoặc trong danh sách để xem mô tả. Kéo linh kiện để lắp ghép (Smart Snap ngưỡng 0,58), hoặc nhập số vị trí/góc/tỷ lệ ở dưới. Bấm “Tách lớp” để kéo các linh kiện ra như đang mổ xẻ bản thiết kế.';
      this.infoMeta.textContent = progress
        ? `Đã lắp ${progress.assembled}/${progress.total} linh kiện · Chế độ: ${progress.toolMode}`
        : '';
      this.propPos.textContent = '—';
      this.propRot.textContent = '—';
      this.propScale.textContent = '—';
      this.propConn.textContent = '—';
      this.propAsm.textContent = progress
        ? `${progress.assembled}/${progress.total} linh kiện đã lắp`
        : '—';
      detachBtn.disabled = true;
      attachBtn.disabled = true;
      return;
    }
    const { spec } = info;
    this.editingComponentId = spec.id;
    this.infoTag.textContent = spec.tags.join(' · ') || spec.modelId;
    this.infoName.textContent = spec.displayName;
    this.infoText.textContent = spec.description;
    const connectors = spec.connectors.map((c) => `${c.type} (${c.description})`).join('; ');
    this.infoMeta.textContent = `Kết nối: ${connectors || '—'}`;
    if (info.transform) {
      this.renderTransformEditors(spec.id, info.transform);
    } else {
      this.propPos.textContent = '—';
      this.propRot.textContent = '—';
      this.propScale.textContent = '—';
    }
    this.propConn.textContent =
      info.connections.length > 0
        ? info.connections
            .map((c) => `${c.connectorType}: ${c.fromConnector.id} ↔ ${c.toConnector.id}`)
            .join('; ')
        : 'Không có kết nối hợp lệ với linh kiện khác';
    this.propAsm.textContent = info.assembled ? 'Đã lắp ráp' : 'Chờ lắp (đang tách lớp)';
    detachBtn.disabled = !info.assembled;
    attachBtn.disabled = info.assembled;
  }

  /**
   * Ô nhập số vị trí / góc xoay (độ) / tỷ lệ — Phase 3: chỉnh được thật, áp dụng
   * ngay vào mesh khi đổi giá trị (sự kiện change). Góc hiển thị theo độ cho dễ
   * đọc; nội bộ dùng radian như spec.
   */
  private renderTransformEditors(componentId: string, transform: ComponentTransform): void {
    const toDeg = (rad: number): number => Math.round(((rad * 180) / Math.PI) * 100) / 100;
    const scaleValue = typeof transform.scale === 'number' ? transform.scale : transform.scale[0];

    this.propPos.innerHTML = '';
    this.propPos.append(
      this.makeVecEditor(
        transform.position.map((n) => Math.round(n * 100) / 100),
        0.05,
        ['X', 'Y', 'Z'],
        () => this.readTransformInput(componentId),
      ),
    );
    this.propRot.innerHTML = '';
    this.propRot.append(
      this.makeVecEditor(
        transform.rotation.map((n) => toDeg(n)),
        5,
        ['X°', 'Y°', 'Z°'],
        () => this.readTransformInput(componentId),
      ),
    );
    this.propScale.innerHTML = '';
    const scaleInput = document.createElement('input');
    scaleInput.type = 'number';
    scaleInput.className = 'prop-input';
    scaleInput.min = '0.5';
    scaleInput.max = '2';
    scaleInput.step = '0.05';
    scaleInput.value = String(Math.round(scaleValue * 100) / 100);
    scaleInput.setAttribute('aria-label', 'Tỷ lệ');
    scaleInput.dataset.propField = 'scale';
    scaleInput.addEventListener('change', () => this.readTransformInput(componentId));
    this.propScale.append(scaleInput);
  }

  /** Hàng 3 ô số có nhãn (X/Y/Z hoặc X°/Y°/Z°). */
  private makeVecEditor(
    values: number[],
    step: number,
    labels: string[],
    onChange: () => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'prop-input-row';
    values.forEach((value, index) => {
      const label = document.createElement('label');
      label.className = 'prop-input-label';
      label.textContent = labels[index];
      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'prop-input';
      input.step = String(step);
      input.value = String(value);
      input.setAttribute('aria-label', `Giá trị ${labels[index]}`);
      input.dataset.propField = `v${index}`;
      input.addEventListener('change', onChange);
      label.append(input);
      row.append(label);
    });
    return row;
  }

  /** Đọc toàn bộ ô nhập số của linh kiện đang chỉnh rồi báo về AppShell. */
  private readTransformInput(componentId: string): void {
    const readVec = (dd: HTMLElement, isDegrees: boolean): Vec3 => {
      const inputs = [...dd.querySelectorAll<HTMLInputElement>('input[data-prop-field^="v"]')];
      const values = inputs.map((input) => {
        const n = Number.parseFloat(input.value);
        return Number.isFinite(n) ? n : 0;
      });
      while (values.length < 3) values.push(0);
      const vec: Vec3 = [values[0], values[1], values[2]];
      return isDegrees
        ? [vec[0], vec[1], vec[2]].map((deg) => (deg * Math.PI) / 180) as Vec3
        : vec;
    };
    const scaleInput = this.propScale.querySelector<HTMLInputElement>('input[data-prop-field="scale"]');
    const scaleRaw = scaleInput ? Number.parseFloat(scaleInput.value) : 1;
    const scale = Number.isFinite(scaleRaw) ? Math.min(2, Math.max(0.5, scaleRaw)) : 1;
    this.callbacks.onTransformInput(componentId, {
      position: readVec(this.propPos, false),
      rotation: readVec(this.propRot, true),
      scale,
    });
  }

  /**
   * Cập nhật số liệu hiển thị khi transform đổi từ viewport (kéo/thả, gizmo) —
   * không ghi đè ô đang được nhập (input đang focus giữ nguyên giá trị người gõ).
   */
  updateTransformReadout(componentId: string, transform: ComponentTransform): void {
    if (this.editingComponentId !== componentId) return;
    const toDeg = (rad: number): number => Math.round(((rad * 180) / Math.PI) * 100) / 100;
    const setVec = (dd: HTMLElement, values: number[]): void => {
      const inputs = [...dd.querySelectorAll<HTMLInputElement>('input[data-prop-field^="v"]')];
      inputs.forEach((input, index) => {
        if (document.activeElement !== input && values[index] !== undefined) {
          input.value = String(Math.round(values[index] * 100) / 100);
        }
      });
    };
    setVec(this.propPos, transform.position.map((n) => Math.round(n * 100) / 100));
    setVec(this.propRot, transform.rotation.map((n) => toDeg(n)));
    const scaleInput = this.propScale.querySelector<HTMLInputElement>('input[data-prop-field="scale"]');
    if (scaleInput && document.activeElement !== scaleInput) {
      const scaleValue = typeof transform.scale === 'number' ? transform.scale : transform.scale[0];
      scaleInput.value = String(Math.round(scaleValue * 100) / 100);
    }
  }

  getSelectedComponentId(): string | null {
    return this.selectedComponentId;
  }

  setStatusModel(displayName: string): void {
    this.statusModel.textContent = `Mô hình: ${displayName}`;
  }

  setStatusProgress(progress: AssemblyProgress | null): void {
    this.statusProgress.textContent = progress
      ? `Lắp ráp: ${progress.assembled}/${progress.total} · ${progress.toolMode}`
      : 'Lắp ráp: —';
  }

  setValidationStatus(result: ValidationResult): void {
    if (result.ok) {
      this.validationStatus.textContent =
        `Registry OK: ${result.checkedModels} mô hình, ${result.checkedComponents} linh kiện — không phát hiện lỗi tham chiếu.`;
    } else {
      this.validationStatus.textContent =
        `Registry CÓ LỖI (${result.issues.length}): ${result.issues.slice(0, 3).join(' | ')}`;
    }
  }

  // ---------- Trang Kiểm tra kỹ thuật (kết quả Validation Engine thật) ----------

  renderInspection(result: ValidationResult, assemblyReport?: AssemblyValidationReport | null): void {
    this.inspectionResults.innerHTML = '';
    const head = document.createElement('p');
    head.textContent = result.ok
      ? `Kiểm tra registry: ĐẠT — ${result.checkedModels} mô hình, ${result.checkedComponents} linh kiện, không phát hiện lỗi tham chiếu.`
      : `Kiểm tra registry: CÓ ${result.issues.length} LỖI — ${result.checkedModels} mô hình, ${result.checkedComponents} linh kiện.`;
    head.className = result.ok ? 'ok' : 'bad';
    this.inspectionResults.appendChild(head);
    if (result.issues.length > 0) {
      const list = document.createElement('ul');
      for (const issue of result.issues) {
        const item = document.createElement('li');
        item.textContent = issue;
        list.appendChild(item);
      }
      this.inspectionResults.appendChild(list);
    }
    const assemblyHead = document.createElement('h2');
    assemblyHead.textContent = 'Kiểm tra lắp ráp (Validation Engine — Phase 3)';
    this.inspectionResults.appendChild(assemblyHead);
    this.renderAssemblyReportInto(this.inspectionResults, assemblyReport ?? null);
  }

  /** Kết quả validation lắp ráp thật: tỷ lệ % + trạng thái từng linh kiện + lỗi + cách sửa. */
  renderAssemblyReportInto(host: HTMLElement, report: AssemblyValidationReport | null): void {
    if (!report) {
      const note = document.createElement('p');
      note.className = 'muted';
      note.textContent =
        'Chưa chạy kiểm tra lắp ráp cho mô hình đang mở. Bấm “Chạy kiểm tra lắp ráp” để kiểm tra linh kiện thiếu, sai vị trí, sai góc xoay, kết nối không hợp lệ và sai thứ tự.';
      host.appendChild(note);
      return;
    }
    const summary = document.createElement('p');
    summary.className = report.valid ? 'ok' : 'bad';
    summary.textContent = report.valid
      ? `ĐẠT — ${report.modelName}: ${report.percent}% (${report.correctCount}/${report.total} linh kiện đúng). Đủ điều kiện Hoàn thiện mô hình.`
      : `${report.modelName}: ${report.percent}% hoàn thành — ${report.correctCount} đúng · ${report.wrongCount} sai · ${report.missingCount} thiếu. Sửa các lỗi dưới đây rồi kiểm tra lại.`;
    host.appendChild(summary);
    const list = document.createElement('ul');
    list.className = 'val-list';
    const statusLabel: Record<ComponentCheckStatus, string> = {
      correct: 'Đúng',
      wrong: 'Sai',
      missing: 'Thiếu',
      unchecked: 'Chưa kiểm tra',
    };
    for (const item of report.items) {
      const row = document.createElement('li');
      row.className = `val-item val-${item.status}`;
      const title = document.createElement('strong');
      title.textContent = `${item.displayName} — ${statusLabel[item.status]}`;
      row.appendChild(title);
      for (const issue of item.issues) {
        const issueEl = document.createElement('p');
        issueEl.textContent = issue.message;
        const fixEl = document.createElement('p');
        fixEl.className = 'val-fix';
        fixEl.textContent = `Cách sửa: ${issue.fix}`;
        row.append(issueEl, fixEl);
      }
      list.appendChild(row);
    }
    host.appendChild(list);
  }

  // ---------- Trang Lắp ráp (Phase 3: quy tắc lắp ráp + Smart Snap) ----------

  renderAssemblyPage(models: ModelDefinition[], assemblyReport?: AssemblyValidationReport | null): void {
    const rulesHost = el<HTMLDivElement>('assembly-rules');
    const validationHost = el<HTMLDivElement>('assembly-validation');
    rulesHost.innerHTML = '';
    validationHost.innerHTML = '';
    const intro = document.createElement('p');
    intro.textContent =
      'Smart Snap ngưỡng hút 0,58 (kế thừa scene-dragon.js): kéo linh kiện tới gần vị trí đích thì tự căn chỉnh vị trí + góc xoay về đúng connector, kèm highlight xanh lá + thông báo “lắp đúng”. Sai loại / sai hướng / sai thứ tự thì cảnh báo vàng hoặc đỏ và KHÔNG tự gắn. Linh kiện chỉ tính là “đã lắp” khi snap đúng connector tương thích.';
    rulesHost.appendChild(intro);
    for (const model of models) {
      const title = document.createElement('h3');
      title.textContent = `${model.displayName} — thứ tự lắp ráp`;
      rulesHost.appendChild(title);
      const ordered = [...model.specs].sort((a, b) => a.assemblyOrder - b.assemblyOrder);
      const list = document.createElement('ol');
      list.className = 'assembly-steps';
      for (const spec of ordered) {
        const partners = findConnectorPartners(spec, model.specs)
          .map((p) => p.displayName)
          .join(', ');
        const item = document.createElement('li');
        item.textContent =
          `Bước ${spec.assemblyOrder + 1}: ${spec.displayName}` +
          (partners ? ` — nối với: ${partners}` : ' — nền/khung, lắp đầu tiên');
        list.appendChild(item);
      }
      rulesHost.appendChild(list);
    }
    const validationTitle = document.createElement('h3');
    validationTitle.textContent = 'Kết quả kiểm tra lắp ráp gần nhất';
    validationHost.appendChild(validationTitle);
    this.renderAssemblyReportInto(validationHost, assemblyReport ?? null);
  }

  // ---------- Trang Báo cáo (Phase 7: do ReportPanel quản lý — xem modules/reportPanel.ts) ----------
}

/**
 * Hình minh họa hologram cho thẻ mô hình (Phase 10): SVG line-art vẽ bằng code,
 * không cần asset ngoài. Mỗi nhóm một hình riêng (tàu / cầu rồng / robot / PC),
 * tô bằng màu cyan qua CSS (.model-visual svg).
 */
export function modelVisualSvg(modelId: ModelId): string {
  const open = '<svg viewBox="0 0 200 110" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  switch (modelId) {
    case 'train':
      return (
        open +
        // Đường ray + tà vẹt.
        '<path d="M10 92 H190"/><path d="M10 100 H190"/>' +
        '<path d="M30 92 V100 M70 92 V100 M110 92 V100 M150 92 V100"/>' +
        // Thân tàu: mũi + 2 toa + cửa sổ.
        '<path d="M30 88 V52 Q30 44 42 44 H150 Q168 44 176 56 L182 72 Q186 80 178 84 L172 88 Z"/>' +
        '<path d="M60 44 V88 M110 44 V88"/>' +
        '<rect x="70" y="54" width="14" height="10" rx="2"/><rect x="120" y="54" width="14" height="10" rx="2"/>' +
        '<rect x="160" y="54" width="12" height="10" rx="2"/>' +
        // Cần lấy điện (pantograph).
        '<path d="M95 44 L108 28 L121 44"/><path d="M104 28 H112"/>' +
        '</svg>'
      );
    case 'bridge':
      return (
        open +
        // Vòm cầu + mặt cầu + trụ.
        '<path d="M20 88 Q100 8 180 88"/>' +
        '<path d="M14 88 H186"/>' +
        '<path d="M45 88 V62 M100 88 V34 M155 88 V62"/>' +
        // Dây treo + đầu rồng (đường cong gợi hình).
        '<path d="M45 62 L100 34 L155 62"/>' +
        '<path d="M100 34 Q112 22 124 30 Q114 36 106 34"/>' +
        // Sóng nước dưới cầu.
        '<path d="M30 100 Q40 94 50 100 T70 100 T90 100 T110 100 T130 100 T150 100 T170 100"/>' +
        '</svg>'
      );
    case 'robot':
      return (
        open +
        // Ăng-ten + đầu.
        '<path d="M100 14 V26"/><circle cx="100" cy="11" r="3"/>' +
        '<rect x="76" y="26" width="48" height="28" rx="6"/>' +
        '<circle cx="90" cy="40" r="3"/><circle cx="110" cy="40" r="3"/>' +
        '<path d="M90 48 H110"/>' +
        // Thân + tay + chân.
        '<rect x="70" y="60" width="60" height="30" rx="6"/>' +
        '<path d="M70 66 L48 78 M130 66 L152 78"/>' +
        '<circle cx="46" cy="80" r="4"/><circle cx="154" cy="80" r="4"/>' +
        '<path d="M84 90 V102 M116 90 V102"/>' +
        '<rect x="88" y="70" width="24" height="10" rx="2"/>' +
        '</svg>'
      );
    case 'pc':
      return (
        open +
        // Màn hình + chân đế.
        '<rect x="24" y="18" width="76" height="52" rx="4"/>' +
        '<path d="M62 70 V84 M46 84 H78"/>' +
        '<path d="M34 30 H90 M34 42 H78"/>' +
        // Thùng máy + quạt + nút.
        '<rect x="118" y="18" width="58" height="66" rx="4"/>' +
        '<circle cx="147" cy="46" r="14"/>' +
        '<circle cx="147" cy="46" r="3"/>' +
        '<path d="M147 32 V60 M133 46 H161 M137 36 L157 56 M157 36 L137 56"/>' +
        '<path d="M126 74 H168"/>' +
        // Bàn phím.
        '<path d="M24 92 H100"/>' +
        '</svg>'
      );
    default:
      return `${open}<rect x="60" y="30" width="80" height="50" rx="6"/></svg>`;
  }
}
