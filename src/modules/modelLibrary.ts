/**
 * Model Library — giao diện Thư viện mô hình (module 3/18, Phase 2).
 * Hiển thị đầy đủ 4 nhóm (tàu, robot, cầu đường, PC): tên, mô tả ngắn, độ khó,
 * số linh kiện, trạng thái hoàn thiện/chưa (đọc từ registry + tiến trình lưu local).
 * Nút "Xem trước" và "Bắt đầu lắp ráp" đều mở đúng mô hình trong viewer:
 * Xem trước mở ở trạng thái lắp ráp xong; Bắt đầu lắp ráp mở ở trạng thái tách lớp.
 * Định nghĩa + dữ liệu nằm ở src/models/registry.ts (MODEL_DEFINITIONS, ModelLibrary).
 */
import type { ModelDefinition, ModelId } from '../core/types';
import type { ModelProgressRecord } from './progressManager';

export { MODEL_DEFINITIONS, ModelLibrary } from '../models/registry';

export interface ModelLibraryCallbacks {
  onPreview: (modelId: ModelId) => void;
  onStartAssembly: (modelId: ModelId) => void;
}

export class ModelLibraryPanel {
  private container: HTMLElement;
  private filterBar: HTMLElement;
  private callbacks: ModelLibraryCallbacks;
  private filter: string = 'all';

  constructor(container: HTMLElement, filterBar: HTMLElement, callbacks: ModelLibraryCallbacks) {
    this.container = container;
    this.filterBar = filterBar;
    this.callbacks = callbacks;
  }

  render(models: ModelDefinition[], records: ModelProgressRecord[]): void {
    this.lastRecords = records;
    this.lastModels = models;
    this.renderFilters();
    this.container.innerHTML = '';
    const visible = models.filter((m) => this.filter === 'all' || m.groupLabel === this.filter);
    if (visible.length === 0) {
      this.container.innerHTML = '<p class="muted">Không có mô hình nào thuộc nhóm này.</p>';
      return;
    }
    for (const def of visible) {
      const record = records.find((r) => r.modelId === def.id);
      const card = document.createElement('article');
      card.className = 'model-card';
      const title = document.createElement('h3');
      title.textContent = def.displayName;
      const desc = document.createElement('p');
      desc.textContent = def.description;
      const meta = document.createElement('p');
      meta.className = 'muted';
      const state = record
        ? record.completedAt !== null
          ? 'Đã hoàn thiện'
          : `Đã lắp ${record.assembledIds.length}/${record.total} linh kiện`
        : 'Chưa mở';
      meta.textContent = `${def.groupLabel} · Độ khó: ${def.difficulty} · ${def.specs.length} linh kiện · ${state}`;
      const actions = document.createElement('div');
      actions.className = 'btn-row';
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'btn';
      preview.textContent = 'Xem trước';
      preview.addEventListener('click', () => this.callbacks.onPreview(def.id));
      const start = document.createElement('button');
      start.type = 'button';
      start.className = 'btn btn-primary';
      start.textContent = 'Bắt đầu lắp ráp';
      start.addEventListener('click', () => this.callbacks.onStartAssembly(def.id));
      actions.append(preview, start);
      card.append(title, desc, meta, actions);
      this.container.appendChild(card);
    }
  }

  private renderFilters(): void {
    this.filterBar.innerHTML = '';
    const groups = ['all', ...Array.from(new Set(this.lastModels.map((m) => m.groupLabel)))];
    for (const group of groups) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = group === 'all' ? 'Tất cả' : group;
      button.setAttribute('aria-pressed', String(this.filter === group));
      button.addEventListener('click', () => {
        this.filter = group;
        this.render(this.lastModels, this.lastRecords);
      });
      this.filterBar.appendChild(button);
    }
  }

  private lastRecords: ModelProgressRecord[] = [];
  private lastModels: ModelDefinition[] = [];

  /** Lưu bản ghi gần nhất để lọc lại không cần gọi render từ ngoài. */
  setRecords(records: ModelProgressRecord[]): void {
    this.lastRecords = records;
  }
}
