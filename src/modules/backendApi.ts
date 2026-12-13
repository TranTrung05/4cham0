/**
 * Backend / API Integration (module 18/18) — IMPLEMENT Ở PHASE 7 (Backend & Persistence).
 *
 * Kiến trúc (master prompt §§26–27, 32): KHÔNG tạo backend server mới — đây là
 * demo local. App có 2 adapter qua cùng interface `BackendApi`:
 *
 * 1. `LocalDemoBackend` (MẶC ĐỊNH): lưu/đọc qua DataStore (IndexedDB, fallback
 *    localStorage/RAM), giả lập độ trễ mạng ngắn + trạng thái online/offline.
 *    Khi offline, ghi tiến độ/báo cáo được xếp vào hàng chờ (outbox) trong
 *    DataStore và đồng bộ lại bằng `syncOutbox()` khi có mạng.
 * 2. `HttpBackend`: fetch tới URL cấu hình được trong Cài đặt (`backendUrl`).
 *    Mặc định TẮT — không có URL mặc định trỏ tới server nào. Mọi lỗi mạng đều
 *    trả về `{ ok: false, reason }` rõ ràng, không throw, app vẫn chạy offline.
 *
 * `createBackendApi(settings, store)` chọn adapter theo settings: `backendUrl`
 * trống → LocalDemoBackend; có URL → HttpBackend.
 * Không chứa secret/key. Không gọi mạng khi ở chế độ demo local.
 */
import type { ComponentSpec } from '../core/types';
import { MODEL_DEFINITIONS } from '../models/registry';
import type { DataStore } from './dataStore';
import type { ReportRecord } from './reportBuilder';

export interface BackendProgressPayload {
  modelId: string;
  assembled: number;
  total: number;
  at: number;
}

export type BackendMode = 'local' | 'http';

export interface BackendApi {
  /** 'local' = demo local (IndexedDB), 'http' = backend qua URL đã cấu hình. */
  getMode(): BackendMode;
  /** Dòng mô tả ngắn hiển thị trong UI. */
  getLabel(): string;
  /** Kiểm tra backend có reachable không (local: luôn ok khi online). */
  ping(): Promise<{ ok: boolean; reason: string }>;
  /** Gửi tiến độ lắp ráp lên backend (local: ghi vào DataStore). */
  saveProgress(payload: BackendProgressPayload): Promise<{ ok: boolean; reason: string }>;
  /** Tải tiến độ đã lưu (local: đọc bản sao lưu trong DataStore). */
  loadProgress(modelId: string): Promise<BackendProgressPayload | null>;
  /** Lưu một bản ghi báo cáo. */
  saveReport(report: ReportRecord): Promise<{ ok: boolean; reason: string }>;
  /** Liệt kê báo cáo đã lưu (mới nhất trước). */
  listReports(): Promise<ReportRecord[]>;
  /** Lấy cấu hình mô hình (spec linh kiện) từ backend. */
  fetchModelConfig(modelId: string): Promise<{ modelId: string; specs: ComponentSpec[] } | null>;
  /** Bật/tắt mô phỏng offline (chỉ có tác dụng với LocalDemoBackend). */
  setOffline(offline: boolean): void;
  /** Đồng bộ hàng chờ outbox (local: ghi các mục đã xếp hàng vào kho). */
  syncOutbox(): Promise<{ synced: number; reason: string }>;
}

const LOCAL_LATENCY_MS = 80;

/** Ngủ `ms` — giả lập độ trễ mạng cho adapter demo local. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Adapter "local demo backend": lưu/đọc qua DataStore, giả lập độ trễ + offline. */
export class LocalDemoBackend implements BackendApi {
  private offline = false;

  constructor(private store: DataStore) {}

  getMode(): BackendMode {
    return 'local';
  }

  getLabel(): string {
    const kind = this.store.getBackendKind();
    const storeLabel =
      kind === 'indexeddb' ? 'IndexedDB' : kind === 'localstorage' ? 'localStorage' : 'bộ nhớ RAM';
    return `Chế độ demo local — dữ liệu lưu trên trình duyệt (${storeLabel})${this.offline ? ' · đang offline (mô phỏng)' : ''}`;
  }

  async ping(): Promise<{ ok: boolean; reason: string }> {
    await sleep(LOCAL_LATENCY_MS);
    if (this.offline) {
      return { ok: false, reason: 'Đang offline (mô phỏng) — dữ liệu vẫn lưu local, sẽ đồng bộ khi có mạng.' };
    }
    return { ok: true, reason: this.getLabel() };
  }

  async saveProgress(payload: BackendProgressPayload): Promise<{ ok: boolean; reason: string }> {
    await sleep(LOCAL_LATENCY_MS);
    if (this.offline) {
      await this.store.enqueueOutbox({ type: 'progress', payload });
      return {
        ok: false,
        reason: 'Offline (mô phỏng) — tiến độ đã xếp vào hàng chờ đồng bộ, không mất dữ liệu.',
      };
    }
    // Tiến trình chính do ProgressManager giữ ở localStorage; ở đây chỉ lưu
    // bản mới nhất vào kho để loadProgress đọc lại được.
    await this.store.saveLatestProgress(payload);
    return { ok: true, reason: 'Đã lưu tiến độ vào kho local (demo local).' };
  }

  async loadProgress(modelId: string): Promise<BackendProgressPayload | null> {
    await sleep(LOCAL_LATENCY_MS);
    const latest = await this.store.getLatestProgress(modelId);
    if (latest) return latest;
    const backup = await this.store.getProgressBackup();
    const record = backup?.records.find((r) => r.modelId === modelId);
    if (!record) return null;
    return {
      modelId: record.modelId,
      assembled: record.assembledIds.length,
      total: record.total,
      at: record.lastOpenedAt,
    };
  }

  async saveReport(report: ReportRecord): Promise<{ ok: boolean; reason: string }> {
    await sleep(LOCAL_LATENCY_MS);
    if (this.offline) {
      await this.store.enqueueOutbox({ type: 'report', payload: report });
      return {
        ok: false,
        reason: 'Offline (mô phỏng) — báo cáo đã xếp vào hàng chờ đồng bộ, không mất dữ liệu.',
      };
    }
    await this.store.saveReport(report);
    return { ok: true, reason: `Đã lưu báo cáo ${report.modelName} (${report.percent}%) vào kho local.` };
  }

  async listReports(): Promise<ReportRecord[]> {
    await sleep(LOCAL_LATENCY_MS);
    return this.store.listReports();
  }

  async fetchModelConfig(modelId: string): Promise<{ modelId: string; specs: ComponentSpec[] } | null> {
    await sleep(LOCAL_LATENCY_MS);
    const def = MODEL_DEFINITIONS.find((d) => d.id === modelId);
    if (!def) return null;
    return { modelId: def.id, specs: [...def.specs] };
  }

  setOffline(offline: boolean): void {
    this.offline = offline;
  }

  isOffline(): boolean {
    return this.offline;
  }

  async syncOutbox(): Promise<{ synced: number; reason: string }> {
    await sleep(LOCAL_LATENCY_MS);
    if (this.offline) {
      return { synced: 0, reason: 'Vẫn đang offline (mô phỏng) — chưa đồng bộ được hàng chờ.' };
    }
    const outbox = await this.store.getOutbox();
    let synced = 0;
    for (const entry of outbox) {
      if (entry.type === 'report') {
        await this.store.saveReport(entry.payload as ReportRecord);
        synced++;
      } else if (entry.type === 'progress') {
        // Tiến độ trong hàng chờ đã có trong localStorage (ProgressManager là
        // nguồn chính); chỉ ghi log để có dấu vết đồng bộ.
        await this.store.logAction({
          kind: 'sync-progress',
          modelId: (entry.payload as BackendProgressPayload).modelId,
          componentId: null,
          text: `Đồng bộ tiến độ từ hàng chờ (demo local).`,
        });
        synced++;
      }
    }
    await this.store.clearOutbox();
    return {
      synced,
      reason: synced === 0 ? 'Hàng chờ trống — không có gì để đồng bộ.' : `Đã đồng bộ ${synced} mục từ hàng chờ vào kho local.`,
    };
  }
}

/** Fetch có timeout (AbortController) — tránh treo khi backend không phản hồi. */
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/** Adapter HTTP: fetch tới URL backend đã cấu hình trong Cài đặt (mặc định TẮT). */
export class HttpBackend implements BackendApi {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  getMode(): BackendMode {
    return 'http';
  }

  getLabel(): string {
    return `Backend HTTP — ${this.baseUrl}`;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async ping(): Promise<{ ok: boolean; reason: string }> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/health`, { method: 'GET' }, 3000);
      if (!res.ok) return { ok: false, reason: `Backend trả HTTP ${res.status} — kiểm tra lại URL trong Cài đặt.` };
      return { ok: true, reason: `Đã kết nối backend ${this.baseUrl}.` };
    } catch (error) {
      return { ok: false, reason: `Không kết nối được backend: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  async saveProgress(payload: BackendProgressPayload): Promise<{ ok: boolean; reason: string }> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 5000);
      if (!res.ok) return { ok: false, reason: `Lưu tiến độ thất bại — backend trả HTTP ${res.status}.` };
      return { ok: true, reason: 'Đã lưu tiến độ lên backend.' };
    } catch (error) {
      return { ok: false, reason: `Không gửi được tiến độ: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  async loadProgress(modelId: string): Promise<BackendProgressPayload | null> {
    try {
      const res = await fetchWithTimeout(
        `${this.baseUrl}/api/progress/${encodeURIComponent(modelId)}`,
        { method: 'GET' },
        5000,
      );
      if (res.status === 404) return null;
      if (!res.ok) return null;
      const parsed = (await res.json()) as BackendProgressPayload;
      if (parsed && typeof parsed.modelId === 'string' && typeof parsed.assembled === 'number') {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  async saveReport(report: ReportRecord): Promise<{ ok: boolean; reason: string }> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      }, 5000);
      if (!res.ok) return { ok: false, reason: `Lưu báo cáo thất bại — backend trả HTTP ${res.status}.` };
      return { ok: true, reason: 'Đã lưu báo cáo lên backend.' };
    } catch (error) {
      return { ok: false, reason: `Không gửi được báo cáo: ${error instanceof Error ? error.message : String(error)}` };
    }
  }

  async listReports(): Promise<ReportRecord[]> {
    try {
      const res = await fetchWithTimeout(`${this.baseUrl}/api/reports`, { method: 'GET' }, 5000);
      if (!res.ok) return [];
      const parsed = (await res.json()) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (r): r is ReportRecord =>
          Boolean(r) && typeof (r as ReportRecord).id === 'string' && typeof (r as ReportRecord).modelId === 'string',
      );
    } catch {
      return [];
    }
  }

  async fetchModelConfig(modelId: string): Promise<{ modelId: string; specs: ComponentSpec[] } | null> {
    try {
      const res = await fetchWithTimeout(
        `${this.baseUrl}/api/models/${encodeURIComponent(modelId)}`,
        { method: 'GET' },
        5000,
      );
      if (!res.ok) return null;
      const parsed = (await res.json()) as { modelId?: string; specs?: ComponentSpec[] };
      if (parsed && parsed.modelId === modelId && Array.isArray(parsed.specs)) {
        return { modelId, specs: parsed.specs };
      }
      return null;
    } catch {
      return null;
    }
  }

  setOffline(): void {
    // HTTP adapter dùng mạng thật — không mô phỏng offline.
  }

  syncOutbox(): Promise<{ synced: number; reason: string }> {
    return Promise.resolve({ synced: 0, reason: 'HTTP adapter không dùng hàng chờ offline.' });
  }
}

/**
 * Chọn adapter theo cài đặt: `backendUrl` trống → demo local; có URL → HTTP.
 * Không có URL mặc định nào trỏ tới server thật.
 */
export function createBackendApi(settings: { backendUrl: string }, store: DataStore): BackendApi {
  const url = settings.backendUrl.trim();
  if (url) return new HttpBackend(url);
  return new LocalDemoBackend(store);
}
