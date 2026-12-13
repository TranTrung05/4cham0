/**
 * Report Panel — trang Báo cáo (Phase 7, master prompt §27).
 *
 * Hiển thị báo cáo THẬT: báo cáo hiện tại của mô hình đang mở (chạy Validation
 * Engine thật lúc mở trang), xuất file JSON / Markdown / CSV (download thật),
 * xem lại + xóa các báo cáo đã lưu trong DataStore, lịch sử thao tác đã lưu.
 * Không bịa số liệu — mọi con số đều từ registry + trạng thái lắp + validation.
 */
import type { ActionLogEntry } from './dataStore';
import {
  downloadTextFile,
  reportFileName,
  reportToCsv,
  reportToJson,
  reportToMarkdown,
  type ReportRecord,
} from './reportBuilder';

export interface ReportPanelCallbacks {
  /** Tạo báo cáo hiện tại từ mô hình đang mở (chạy validation thật). null = chưa mở mô hình. */
  onBuildCurrentReport: () => ReportRecord | null;
  /** Lưu báo cáo hiện tại vào kho (tự gọi khi Hoàn thiện mô hình cũng dùng đường này). */
  onSaveCurrentReport: () => Promise<ReportRecord | null>;
  /** Liệt kê báo cáo đã lưu trong kho (mới nhất trước). */
  onListSavedReports: () => Promise<ReportRecord[]>;
  /** Xóa một báo cáo đã lưu. */
  onDeleteSavedReport: (id: string) => Promise<void>;
  /** Lịch sử thao tác đã lưu (mới nhất cuối). */
  onGetActionHistory: () => Promise<ActionLogEntry[]>;
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[ReportPanel] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString('vi-VN');
}

export class ReportPanel {
  private status = el<HTMLParagraphElement>('reports-status');
  private currentHost = el<HTMLDivElement>('reports-current');
  private savedHost = el<HTMLDivElement>('reports-saved');
  private actionsHost = el<HTMLDivElement>('reports-actions');
  /** Báo cáo đang hiển thị chi tiết (hiện tại hoặc một báo cáo đã lưu đang mở lại). */
  private viewing: ReportRecord | null = null;

  constructor(private callbacks: ReportPanelCallbacks) {
    el<HTMLButtonElement>('btn-report-export-json').addEventListener('click', () => this.exportCurrent('json'));
    el<HTMLButtonElement>('btn-report-export-md').addEventListener('click', () => this.exportCurrent('md'));
    el<HTMLButtonElement>('btn-report-export-csv').addEventListener('click', () => this.exportCurrent('csv'));
    el<HTMLButtonElement>('btn-report-save').addEventListener('click', () => void this.saveCurrent());
    el<HTMLButtonElement>('btn-report-refresh').addEventListener('click', () => void this.refresh());
  }

  /** Dòng trạng thái lưu trữ / backend ở đầu trang Báo cáo. */
  setStatus(text: string): void {
    this.status.textContent = text;
  }

  /** Vẽ lại toàn bộ trang Báo cáo: hiện tại + đã lưu + lịch sử thao tác. */
  async refresh(): Promise<void> {
    const current = this.callbacks.onBuildCurrentReport();
    this.viewing = current;
    this.renderCurrent(current, false);
    const saved = await this.callbacks.onListSavedReports();
    this.renderSaved(saved);
    const actions = await this.callbacks.onGetActionHistory();
    this.renderActions(actions);
  }

  /** Hiển thị chi tiết một báo cáo (hiện tại hoặc đã lưu đang mở lại). */
  renderCurrent(report: ReportRecord | null, isSaved: boolean): void {
    this.currentHost.innerHTML = '';
    if (!report) {
      const note = document.createElement('p');
      note.className = 'muted';
      note.textContent =
        'Chưa mở mô hình nào để lập báo cáo. Mở một mô hình trong Thư viện rồi quay lại đây — báo cáo chạy Validation Engine thật trên trạng thái lắp hiện tại.';
      this.currentHost.appendChild(note);
      return;
    }
    const head = document.createElement('p');
    head.className = report.valid ? 'ok' : 'bad';
    head.textContent =
      `${isSaved ? 'Báo cáo đã lưu' : 'Báo cáo hiện tại'} — ${report.modelName}: ` +
      `${report.valid ? 'ĐẠT' : 'CHƯA ĐẠT'} — ${report.percent}% hoàn thành ` +
      `(${report.correctCount} đúng · ${report.wrongCount} sai · ${report.missingCount} thiếu) · ` +
      `đã lắp ${report.assembledCount}/${report.total} · thời gian thực hiện: ${report.durationText} · ` +
      `tạo lúc ${formatTime(report.createdAt)}.`;
    this.currentHost.appendChild(head);

    const addSection = (title: string, names: string[]): void => {
      const titleEl = document.createElement('h3');
      titleEl.textContent = title;
      this.currentHost.appendChild(titleEl);
      const list = document.createElement('ul');
      list.className = 'report-list';
      if (names.length === 0) {
        const item = document.createElement('li');
        item.className = 'muted';
        item.textContent = '—';
        list.appendChild(item);
      } else {
        for (const name of names) {
          const item = document.createElement('li');
          item.textContent = name;
          list.appendChild(item);
        }
      }
      this.currentHost.appendChild(list);
    };

    addSection('Linh kiện đã lắp', report.assembled.map((c) => c.displayName));
    addSection('Linh kiện còn thiếu', report.missing.map((c) => c.displayName));
    addSection(
      'Lỗi vị trí',
      report.positionErrors.map((e) => `${e.displayName}: ${e.message} Cách sửa: ${e.fix}`),
    );
    addSection(
      'Lỗi góc xoay',
      report.rotationErrors.map((e) => `${e.displayName}: ${e.message} Cách sửa: ${e.fix}`),
    );
    addSection(
      'Lỗi kết nối',
      report.connectionErrors.map((e) => `${e.displayName}: ${e.message} Cách sửa: ${e.fix}`),
    );
    addSection(
      'Lỗi thứ tự lắp ráp',
      report.orderErrors.map((e) => `${e.displayName}: ${e.message} Cách sửa: ${e.fix}`),
    );
  }

  /** Danh sách báo cáo đã lưu: mở lại + xóa (có xác nhận). */
  private renderSaved(saved: ReportRecord[]): void {
    this.savedHost.innerHTML = '';
    if (saved.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent =
        'Chưa có báo cáo nào được lưu. Mỗi lần bấm “Hoàn thiện mô hình” sẽ tự tạo 1 bản ghi báo cáo ở đây; hoặc bấm “Lưu báo cáo này” để lưu báo cáo hiện tại.';
      this.savedHost.appendChild(empty);
      return;
    }
    for (const report of saved) {
      const row = document.createElement('div');
      row.className = 'report-row';
      const text = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = `${report.modelName} — ${report.percent}% ${report.valid ? '(ĐẠT)' : '(chưa đạt)'}`;
      const meta = document.createElement('span');
      meta.className = 'muted';
      meta.textContent =
        `Đã lắp ${report.assembledCount}/${report.total} · ${report.durationText} · ${formatTime(report.createdAt)}` +
        (report.source === 'completion' ? ' · tự tạo khi hoàn thiện' : ' · tạo tay');
      text.append(name, document.createElement('br'), meta);
      const actions = document.createElement('div');
      actions.className = 'btn-row';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'btn btn-small';
      open.textContent = 'Mở lại';
      open.addEventListener('click', () => {
        this.viewing = report;
        this.renderCurrent(report, true);
        this.currentHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-small';
      del.textContent = 'Xóa';
      del.addEventListener('click', () => {
        if (!window.confirm(`Xóa báo cáo “${report.modelName} — ${report.percent}%” lúc ${formatTime(report.createdAt)}? Không khôi phục được.`)) {
          return;
        }
        void this.callbacks.onDeleteSavedReport(report.id).then(() => this.refresh());
      });
      actions.append(open, del);
      row.append(text, actions);
      this.savedHost.appendChild(row);
    }
  }

  /** Lịch sử thao tác đã lưu (20 dòng gần nhất, mới nhất cuối). */
  private renderActions(actions: ActionLogEntry[]): void {
    this.actionsHost.innerHTML = '';
    if (actions.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Chưa ghi được thao tác nào trong kho lưu trữ.';
      this.actionsHost.appendChild(empty);
      return;
    }
    const list = document.createElement('ul');
    list.className = 'report-list';
    for (const entry of actions.slice(-20)) {
      const item = document.createElement('li');
      item.textContent = `${formatTime(entry.at)} — ${entry.text}`;
      list.appendChild(item);
    }
    this.actionsHost.appendChild(list);
    const count = document.createElement('p');
    count.className = 'muted';
    count.textContent = `Tổng ${actions.length} thao tác đã lưu trong kho (hiển thị 20 gần nhất).`;
    this.actionsHost.appendChild(count);
  }

  /** Tải báo cáo đang hiển thị (hiện tại hoặc đã lưu đang mở lại) ra file thật. */
  private exportCurrent(format: 'json' | 'md' | 'csv'): void {
    const report = this.viewing ?? this.callbacks.onBuildCurrentReport();
    if (!report) return;
    if (format === 'json') {
      downloadTextFile(reportFileName(report, 'json'), reportToJson(report), 'application/json');
    } else if (format === 'md') {
      downloadTextFile(reportFileName(report, 'md'), reportToMarkdown(report), 'text/markdown');
    } else {
      downloadTextFile(reportFileName(report, 'csv'), reportToCsv(report), 'text/csv');
    }
  }

  /** Lưu báo cáo hiện tại vào kho (nút "Lưu báo cáo này"). */
  private async saveCurrent(): Promise<void> {
    const saved = await this.callbacks.onSaveCurrentReport();
    if (!saved) return;
    await this.refresh();
  }
}
