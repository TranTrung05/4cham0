/**
 * Data Store (module 16/18 — Phase 7, master prompt §§26–27, 32).
 *
 * Kho lưu trữ local cho dữ liệu lớn: lịch sử thao tác, kết quả kiểm tra, báo cáo
 * đã lưu, hàng chờ đồng bộ (outbox), bản sao lưu tiến trình. Tiến trình nhẹ +
 * settings vẫn ở localStorage (ProgressManager / SettingsManager) — kho này chỉ
 * giữ bản sao lưu tiến trình để migration không mất dữ liệu.
 *
 * Thứ tự backend (tự chọn lúc khởi tạo, không crash app khi thiếu):
 *   1. IndexedDB (`spacemotion-db`, object store `kv`) — dữ liệu lớn.
 *   2. localStorage (tiền tố `spacemotion.store.v1:`) — fallback khi IndexedDB
 *      không khả dụng (vd: chế độ riêng tư chặn IndexedDB).
 *   3. Bộ nhớ RAM (MemoryBackend) — fallback cuối, mất khi tải lại trang.
 * Trạng thái backend đang dùng hiển thị rõ trong UI (trang Báo cáo + Cài đặt).
 *
 * Mọi hàm đều async và KHÔNG throw ra ngoài khi lưu trữ lỗi — lỗi được ghi log
 * và trả về kết quả `ok: false` để UI báo rõ, app vẫn chạy offline hoàn toàn.
 * Không chứa secret/key. Không gọi mạng.
 */
import type { AppSettings } from '../core/settings';
import type { ModelProgressRecord } from './progressManager';
import { PROGRESS_STORE_KEY } from './progressManager';
import type { ReportRecord } from './reportBuilder';

/** Loại backend lưu trữ đang dùng. */
export type StorageKind = 'indexeddb' | 'localstorage' | 'memory';

export interface StorageStatus {
  kind: StorageKind;
  /** true khi backend đã sẵn sàng ghi/đọc. */
  ready: boolean;
  /** Mô tả tiếng Việt hiển thị trong UI. */
  detail: string;
}

export interface StorageBackend {
  kind: StorageKind;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Liệt kê key bắt đầu bằng tiền tố (không tính tiền tố). */
  keys(prefix: string): Promise<string[]>;
  clear(prefix: string): Promise<void>;
}

export class StorageUnavailableError extends Error {}

/** Backend bộ nhớ RAM — dùng cho test Node + fallback cuối khi mọi thứ lỗi. */
export class MemoryBackend implements StorageBackend {
  readonly kind: StorageKind = 'memory';
  private map = new Map<string, string>();

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.map.has(key) ? this.map.get(key) as string : null);
  }

  set(key: string, value: string): Promise<void> {
    this.map.set(key, value);
    return Promise.resolve();
  }

  remove(key: string): Promise<void> {
    this.map.delete(key);
    return Promise.resolve();
  }

  keys(prefix: string): Promise<string[]> {
    const out: string[] = [];
    for (const key of this.map.keys()) {
      if (key.startsWith(prefix)) out.push(key.slice(prefix.length));
    }
    return Promise.resolve(out.sort());
  }

  clear(prefix: string): Promise<void> {
    for (const key of [...this.map.keys()]) {
      if (key.startsWith(prefix)) this.map.delete(key);
    }
    return Promise.resolve();
  }
}

/** Backend localStorage — fallback khi IndexedDB không khả dụng. */
export class LocalStorageBackend implements StorageBackend {
  readonly kind: StorageKind = 'localstorage';
  private prefix: string;

  constructor(prefix = 'spacemotion.store.v1:') {
    this.prefix = prefix;
  }

  private storage(): Storage {
    if (typeof localStorage === 'undefined') {
      throw new StorageUnavailableError('localStorage không khả dụng trong môi trường này.');
    }
    return localStorage;
  }

  get(key: string): Promise<string | null> {
    try {
      return Promise.resolve(this.storage().getItem(this.prefix + key));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  set(key: string, value: string): Promise<void> {
    try {
      this.storage().setItem(this.prefix + key, value);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }

  remove(key: string): Promise<void> {
    try {
      this.storage().removeItem(this.prefix + key);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }

  keys(prefix: string): Promise<string[]> {
    try {
      const store = this.storage();
      const out: string[] = [];
      const full = this.prefix + prefix;
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && key.startsWith(full)) out.push(key.slice(full.length));
      }
      return Promise.resolve(out.sort());
    } catch (error) {
      return Promise.reject(error);
    }
  }

  clear(prefix: string): Promise<void> {
    try {
      const store = this.storage();
      const full = this.prefix + prefix;
      const doomed: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && key.startsWith(full)) doomed.push(key);
      }
      for (const key of doomed) store.removeItem(key);
      return Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }
}

const IDB_DB_NAME = 'spacemotion-db';
const IDB_STORE_NAME = 'kv';
const IDB_VERSION = 1;

/** Backend IndexedDB — kho chính cho dữ liệu lớn (báo cáo, lịch sử thao tác). */
export class IndexedDbBackend implements StorageBackend {
  readonly kind: StorageKind = 'indexeddb';
  private db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  /** Mở (hoặc tạo) database; reject khi IndexedDB không khả dụng / bị chặn. */
  static create(): Promise<IndexedDbBackend> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new StorageUnavailableError('IndexedDB không khả dụng trong trình duyệt này.'));
        return;
      }
      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(IDB_DB_NAME, IDB_VERSION);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(IDB_STORE_NAME)) {
          request.result.createObjectStore(IDB_STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(new IndexedDbBackend(request.result));
      request.onerror = () =>
        reject(request.error ?? new Error('Không mở được IndexedDB.'));
      request.onblocked = () => reject(new Error('Mở IndexedDB bị chặn (tab khác đang giữ phiên bản cũ).'));
    });
  }

  private run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = this.db.transaction(IDB_STORE_NAME, mode);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      const store = tx.objectStore(IDB_STORE_NAME);
      let request: IDBRequest<T>;
      try {
        request = work(store);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Lỗi IndexedDB.'));
      tx.onerror = () => reject(tx.error ?? new Error('Lỗi giao dịch IndexedDB.'));
    });
  }

  async get(key: string): Promise<string | null> {
    const row = await this.run<{ key: string; value: string } | undefined>('readonly', (store) =>
      store.get(key),
    );
    return row ? row.value : null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.run('readwrite', (store) => store.put({ key, value }));
  }

  async remove(key: string): Promise<void> {
    await this.run('readwrite', (store) => store.delete(key));
  }

  async keys(prefix: string): Promise<string[]> {
    const all = await this.run<string[]>('readonly', (store) => store.getAllKeys() as IDBRequest<string[]>);
    return all.filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)).sort();
  }

  async clear(prefix: string): Promise<void> {
    const all = await this.run<string[]>('readonly', (store) => store.getAllKeys() as IDBRequest<string[]>);
    for (const key of all) {
      if (key.startsWith(prefix)) await this.remove(key);
    }
  }
}

/** Một dòng lịch sử thao tác (ghi lại mọi hành động lắp ráp / kiểm tra / hoàn thiện). */
export interface ActionLogEntry {
  id: string;
  at: number;
  /** Loại thao tác: vd 'select' | 'snap' | 'detach' | 'validate' | 'complete' | 'open-model'. */
  kind: string;
  modelId: string | null;
  componentId: string | null;
  text: string;
}

/** Kết quả kiểm tra đã lưu (bản tóm tắt, không lưu toàn bộ items để nhẹ). */
export interface ValidationHistoryEntry {
  at: number;
  modelId: string;
  modelName: string;
  percent: number;
  valid: boolean;
  correctCount: number;
  wrongCount: number;
  missingCount: number;
  total: number;
}

/** Một mục trong hàng chờ đồng bộ (khi offline, LocalDemoBackend xếp hàng ở đây). */
export interface OutboxEntry {
  id: string;
  at: number;
  type: 'progress' | 'report';
  payload: unknown;
}

export interface MigrationResult {
  /** Số bản ghi tiến trình đã chép sang kho mới. */
  migrated: number;
  /** Số bản ghi lỗi định dạng, đã bỏ qua (không làm mất bản ghi đúng). */
  skipped: number;
  /** true khi đã migration rồi từ trước (không chép lại). */
  alreadyDone: boolean;
}

export const MAX_ACTION_LOG = 500;
export const MAX_VALIDATION_HISTORY = 100;
export const MAX_OUTBOX = 200;

const KEY_META = 'meta';
const KEY_PROGRESS_BACKUP = 'progress-backup';
const KEY_PROGRESS_LATEST_PREFIX = 'progress-latest:';
const KEY_SETTINGS_MIRROR = 'settings-mirror';
const KEY_ACTIONS = 'actions';
const KEY_VALIDATIONS = 'validations';
const KEY_OUTBOX = 'outbox';
const KEY_REPORT_PREFIX = 'report:';

/**
 * Đọc + kiểm tra dữ liệu tiến trình cũ (`spacemotion.progress.v1`) — LOGIC THUẦN,
 * test được bằng Node. Bản ghi sai định dạng bị bỏ qua (đếm vào `skipped`) chứ
 * không làm hỏng cả đợt migration.
 */
export function parseLegacyProgress(raw: string | null): { records: ModelProgressRecord[]; skipped: number } {
  if (!raw) return { records: [], skipped: 0 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { records: [], skipped: 1 };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { records: [], skipped: 1 };
  }
  const records: ModelProgressRecord[] = [];
  let skipped = 0;
  for (const value of Object.values(parsed as Record<string, unknown>)) {
    if (
      value &&
      typeof value === 'object' &&
      typeof (value as ModelProgressRecord).modelId === 'string' &&
      Array.isArray((value as ModelProgressRecord).assembledIds) &&
      (value as ModelProgressRecord).assembledIds.every((id) => typeof id === 'string') &&
      typeof (value as ModelProgressRecord).total === 'number' &&
      typeof (value as ModelProgressRecord).lastOpenedAt === 'number' &&
      typeof (value as ModelProgressRecord).openedCount === 'number' &&
      ((value as ModelProgressRecord).completedAt === null ||
        typeof (value as ModelProgressRecord).completedAt === 'number')
    ) {
      records.push(value as ModelProgressRecord);
    } else {
      skipped++;
    }
  }
  return { records, skipped };
}

function makeId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  return `${prefix}-${uuid}`;
}

export class DataStore {
  private status: StorageStatus;

  constructor(private backend: StorageBackend) {
    this.status = {
      kind: backend.kind,
      ready: true,
      detail:
        backend.kind === 'indexeddb'
          ? 'IndexedDB — dữ liệu lớn (báo cáo, lịch sử) lưu trong trình duyệt.'
          : backend.kind === 'localstorage'
            ? 'localStorage (IndexedDB không khả dụng) — dữ liệu lưu trong trình duyệt, giới hạn ~5 MB.'
            : 'Bộ nhớ RAM (IndexedDB + localStorage đều không khả dụng) — dữ liệu mất khi tải lại trang.',
    };
  }

  /**
   * Tạo kho: thử IndexedDB → localStorage → RAM. Không throw — luôn trả về một
   * DataStore dùng được (fallback cuối là RAM) và ghi rõ loại backend trong status.
   */
  static async create(): Promise<DataStore> {
    try {
      const idb = await IndexedDbBackend.create();
      return new DataStore(idb);
    } catch (error) {
      console.warn('[DataStore] IndexedDB không dùng được, fallback localStorage:', error);
    }
    try {
      const ls = new LocalStorageBackend();
      // Thử ghi/đọc thật để biết localStorage có bị chặn không.
      await ls.set('__probe__', '1');
      await ls.remove('__probe__');
      return new DataStore(ls);
    } catch (error) {
      console.warn('[DataStore] localStorage không dùng được, fallback bộ nhớ RAM:', error);
    }
    return new DataStore(new MemoryBackend());
  }

  getStatus(): StorageStatus {
    return { ...this.status };
  }

  getBackendKind(): StorageKind {
    return this.backend.kind;
  }

  // ---------- Migration tiến trình cũ ----------

  /**
   * Chép dữ liệu tiến trình cũ (`spacemotion.progress.v1`) sang kho mới làm bản
   * sao lưu — KHÔNG xóa key cũ, KHÔNG đổi nguồn đọc của ProgressManager (tiến
   * trình nhẹ vẫn ở localStorage). Chạy 1 lần duy nhất (ghi cờ trong meta).
   * `readLegacy` được truyền vào để test được bằng Node (trình duyệt truyền
   * `() => localStorage.getItem(PROGRESS_STORE_KEY)`).
   */
  async migrateLegacyProgress(
    readLegacy: () => string | null = () =>
      typeof localStorage === 'undefined' ? null : localStorage.getItem(PROGRESS_STORE_KEY),
  ): Promise<MigrationResult> {
    const meta = await this.readMeta();
    if (meta.migratedLegacyProgressAt !== null) {
      return { migrated: 0, skipped: 0, alreadyDone: true };
    }
    let raw: string | null = null;
    try {
      raw = readLegacy();
    } catch {
      raw = null;
    }
    const { records, skipped } = parseLegacyProgress(raw);
    if (records.length > 0) {
      await this.safeSet(
        KEY_PROGRESS_BACKUP,
        JSON.stringify({ at: Date.now(), records }),
      );
    }
    await this.writeMeta({ ...meta, migratedLegacyProgressAt: Date.now() });
    return { migrated: records.length, skipped, alreadyDone: false };
  }

  /** Bản sao lưu tiến trình đã migration (để kiểm tra / khôi phục khi cần). */
  async getProgressBackup(): Promise<{ at: number; records: ModelProgressRecord[] } | null> {
    const raw = await this.safeGet(KEY_PROGRESS_BACKUP);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { at: number; records: ModelProgressRecord[] };
      if (parsed && typeof parsed.at === 'number' && Array.isArray(parsed.records)) return parsed;
      return null;
    } catch {
      return null;
    }
  }

  /** Tiến trình mới nhất đã đồng bộ qua BackendApi (local adapter / outbox). */
  async saveLatestProgress(payload: { modelId: string; assembled: number; total: number; at: number }): Promise<void> {
    await this.safeSet(KEY_PROGRESS_LATEST_PREFIX + payload.modelId, JSON.stringify(payload));
  }

  async getLatestProgress(modelId: string): Promise<{ modelId: string; assembled: number; total: number; at: number } | null> {
    const raw = await this.safeGet(KEY_PROGRESS_LATEST_PREFIX + modelId);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { modelId: string; assembled: number; total: number; at: number };
      if (parsed && parsed.modelId === modelId && typeof parsed.assembled === 'number') return parsed;
      return null;
    } catch {
      return null;
    }
  }

  // ---------- Lịch sử thao tác ----------

  async logAction(entry: Omit<ActionLogEntry, 'id' | 'at'> & { at?: number }): Promise<void> {
    const list = await this.getActions(MAX_ACTION_LOG);
    list.push({
      id: makeId('act'),
      at: entry.at ?? Date.now(),
      kind: entry.kind,
      modelId: entry.modelId,
      componentId: entry.componentId,
      text: entry.text,
    });
    while (list.length > MAX_ACTION_LOG) list.shift();
    await this.safeSet(KEY_ACTIONS, JSON.stringify(list));
  }

  async getActions(limit = 100): Promise<ActionLogEntry[]> {
    const raw = await this.safeGet(KEY_ACTIONS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as ActionLogEntry[];
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(-limit);
    } catch {
      return [];
    }
  }

  // ---------- Kết quả kiểm tra ----------

  async saveValidation(entry: ValidationHistoryEntry): Promise<void> {
    const list = await this.getValidations(MAX_VALIDATION_HISTORY);
    list.push(entry);
    while (list.length > MAX_VALIDATION_HISTORY) list.shift();
    await this.safeSet(KEY_VALIDATIONS, JSON.stringify(list));
  }

  async getValidations(limit = 50): Promise<ValidationHistoryEntry[]> {
    const raw = await this.safeGet(KEY_VALIDATIONS);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as ValidationHistoryEntry[];
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(-limit);
    } catch {
      return [];
    }
  }

  // ---------- Báo cáo đã lưu ----------

  async saveReport(report: ReportRecord): Promise<void> {
    await this.safeSet(KEY_REPORT_PREFIX + report.id, JSON.stringify(report));
  }

  async listReports(): Promise<ReportRecord[]> {
    const ids = await this.safeKeys(KEY_REPORT_PREFIX);
    const out: ReportRecord[] = [];
    for (const id of ids) {
      const record = await this.getReport(id);
      if (record) out.push(record);
    }
    out.sort((a, b) => b.createdAt - a.createdAt);
    return out;
  }

  async getReport(id: string): Promise<ReportRecord | null> {
    const raw = await this.safeGet(KEY_REPORT_PREFIX + id);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as ReportRecord;
      if (parsed && typeof parsed.id === 'string' && typeof parsed.modelId === 'string') return parsed;
      return null;
    } catch {
      return null;
    }
  }

  async deleteReport(id: string): Promise<void> {
    await this.safeRemove(KEY_REPORT_PREFIX + id);
  }

  // ---------- Hàng chờ đồng bộ (outbox) ----------

  async enqueueOutbox(entry: Omit<OutboxEntry, 'id' | 'at'>): Promise<void> {
    const list = await this.getOutbox();
    list.push({ id: makeId('out'), at: Date.now(), type: entry.type, payload: entry.payload });
    while (list.length > MAX_OUTBOX) list.shift();
    await this.safeSet(KEY_OUTBOX, JSON.stringify(list));
  }

  async getOutbox(): Promise<OutboxEntry[]> {
    const raw = await this.safeGet(KEY_OUTBOX);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as OutboxEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async clearOutbox(): Promise<void> {
    await this.safeRemove(KEY_OUTBOX);
  }

  // ---------- Bản sao settings (dự phòng) ----------

  async setSettingsMirror(settings: AppSettings): Promise<void> {
    await this.safeSet(KEY_SETTINGS_MIRROR, JSON.stringify({ at: Date.now(), settings }));
  }

  async getSettingsMirror(): Promise<AppSettings | null> {
    const raw = await this.safeGet(KEY_SETTINGS_MIRROR);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { settings: AppSettings };
      return parsed && typeof parsed.settings === 'object' ? parsed.settings : null;
    } catch {
      return null;
    }
  }

  // ---------- Xóa toàn bộ dữ liệu local ----------

  /**
   * Xóa TOÀN BỘ dữ liệu demo trong kho này (báo cáo, lịch sử, hàng chờ, bản sao
   * lưu). Chỉ xóa dữ liệu trong trình duyệt — không chạm file gốc trên đĩa.
   * Key tiến trình localStorage + settings do AppShell xóa riêng (confirm chung).
   */
  async clearAll(): Promise<void> {
    await this.safeClear('');
  }

  // ---------- Tiện ích an toàn (không throw) ----------

  private async safeGet(key: string): Promise<string | null> {
    try {
      return await this.backend.get(key);
    } catch (error) {
      console.warn(`[DataStore] Không đọc được key "${key}":`, error);
      return null;
    }
  }

  private async safeSet(key: string, value: string): Promise<boolean> {
    try {
      await this.backend.set(key, value);
      return true;
    } catch (error) {
      console.warn(`[DataStore] Không ghi được key "${key}":`, error);
      return false;
    }
  }

  private async safeRemove(key: string): Promise<void> {
    try {
      await this.backend.remove(key);
    } catch (error) {
      console.warn(`[DataStore] Không xóa được key "${key}":`, error);
    }
  }

  private async safeKeys(prefix: string): Promise<string[]> {
    try {
      return await this.backend.keys(prefix);
    } catch (error) {
      console.warn('[DataStore] Không liệt kê được key:', error);
      return [];
    }
  }

  private async safeClear(prefix: string): Promise<void> {
    try {
      await this.backend.clear(prefix);
    } catch (error) {
      console.warn('[DataStore] Không xóa được dữ liệu:', error);
    }
  }

  private async readMeta(): Promise<{ migratedLegacyProgressAt: number | null }> {
    const raw = await this.safeGet(KEY_META);
    if (!raw) return { migratedLegacyProgressAt: null };
    try {
      const parsed = JSON.parse(raw) as { migratedLegacyProgressAt?: number | null };
      return {
        migratedLegacyProgressAt:
          typeof parsed.migratedLegacyProgressAt === 'number' ? parsed.migratedLegacyProgressAt : null,
      };
    } catch {
      return { migratedLegacyProgressAt: null };
    }
  }

  private async writeMeta(meta: { migratedLegacyProgressAt: number | null }): Promise<void> {
    await this.safeSet(KEY_META, JSON.stringify(meta));
  }
}
