/**
 * Progress & Report Manager (module 16/18) — theo dõi tiến độ lắp ráp (thật, Phase 2).
 * Đăng ký vào AssemblyEngine, giữ tiến độ hiện tại và lịch sử thay đổi (cho báo cáo Phase 7).
 * Phase 2 bổ sung lưu local (localStorage): trạng thái lắp từng mô hình (id linh kiện đã
 * lắp), lần mở gần đây, thời điểm "Hoàn thiện mô hình" — Dashboard/Thư viện/Báo cáo đọc
 * từ đây nên số liệu thống kê là thật, không hard-code. Không chứa secret.
 */
import type { AssemblyProgress, ModelId } from '../core/types';
import type { AssemblyEngine } from './assemblyEngine';

export interface ProgressSnapshot extends AssemblyProgress {
  at: number;
}

/** Một dòng tiến trình đã lưu của một mô hình. */
export interface ModelProgressRecord {
  modelId: ModelId;
  /** id linh kiện đang ở trạng thái đã lắp (đủ total = mô hình đang lắp xong). */
  assembledIds: string[];
  /** Tổng linh kiện của mô hình lúc ghi (để tính tỉ lệ khi registry đổi). */
  total: number;
  lastOpenedAt: number;
  openedCount: number;
  /** Thời điểm người dùng bấm "Hoàn thiện mô hình" (null = chưa hoàn thiện). */
  completedAt: number | null;
}

export interface ProgressStats {
  models: number;
  components: number;
  completedModels: number;
  /** Tổng linh kiện đã lắp trên tất cả mô hình (theo bản lưu gần nhất). */
  assembledTotal: number;
}

/** Key localStorage lưu tiến trình lắp ráp (Phase 2; Phase 7 migration đọc key này). */
export const PROGRESS_STORE_KEY = 'spacemotion.progress.v1';

const STORE_KEY = PROGRESS_STORE_KEY;

function loadStore(): Partial<Record<ModelId, ModelProgressRecord>> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<ModelId, ModelProgressRecord>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    console.warn('[ProgressManager] Không đọc được tiến trình đã lưu, bắt đầu trống.');
    return {};
  }
}

/**
 * Tập linh kiện đã lắp cần khôi phục khi mở mô hình. Chưa có bản ghi (lần đầu mở)
 * → undefined = mặc định lắp xong. Có bản ghi nhưng 0 linh kiện = người dùng đã
 * tách hết → trả về tập RỖNG, không được coi như lần đầu mở.
 * Bản ghi của phiên bản mô hình cũ (số lượng hoặc id linh kiện không còn khớp) →
 * undefined, nếu không linh kiện mới sẽ bị coi là chưa lắp và mô hình mở ra dở dang.
 */
export function assembledIdsToRestore(
  record: Pick<ModelProgressRecord, 'assembledIds' | 'total'> | null,
  componentIds: readonly string[],
): Set<string> | undefined {
  if (!record || record.total !== componentIds.length) return undefined;
  if (record.assembledIds.some((id) => !componentIds.includes(id))) return undefined;
  return new Set(record.assembledIds);
}

export class ProgressManager {
  private current: AssemblyProgress | null = null;
  private history: ProgressSnapshot[] = [];
  private listeners = new Set<(progress: AssemblyProgress) => void>();
  private store = loadStore();

  constructor(assembly: AssemblyEngine) {
    assembly.onProgress((progress) => {
      this.current = { ...progress };
      this.history.push({ ...progress, at: Date.now() });
      this.recordState(progress.modelId, assembly.getAssembledIds(), progress.total);
      this.listeners.forEach((listener) => listener(this.current as AssemblyProgress));
    });
  }

  getCurrent(): AssemblyProgress | null {
    return this.current ? { ...this.current } : null;
  }

  getHistory(): ProgressSnapshot[] {
    return [...this.history];
  }

  onChange(listener: (progress: AssemblyProgress) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Tóm tắt một dòng cho báo cáo (Phase 7 sẽ xuất file; Phase 2 chỉ tính toán + hiển thị). */
  summarize(): string {
    if (!this.current) return 'Chưa có mô hình nào được nạp.';
    return `Mô hình ${this.current.modelId}: ${this.current.assembled}/${this.current.total} linh kiện đã lắp ráp.`;
  }

  /** Ghi nhận một lần mở mô hình (danh sách "Gần đây" của Dashboard đọc từ đây). */
  recordOpen(modelId: ModelId, total: number): ModelProgressRecord {
    const prev = this.store[modelId];
    const record: ModelProgressRecord = {
      modelId,
      assembledIds: prev?.assembledIds ?? [],
      total,
      lastOpenedAt: Date.now(),
      openedCount: (prev?.openedCount ?? 0) + 1,
      completedAt: prev?.completedAt ?? null,
    };
    this.store[modelId] = record;
    this.save();
    return { ...record };
  }

  /** Lưu trạng thái lắp hiện tại của một mô hình. */
  recordState(modelId: ModelId, assembledIds: Set<string>, total: number): void {
    const prev = this.store[modelId];
    this.store[modelId] = {
      modelId,
      assembledIds: [...assembledIds],
      total,
      lastOpenedAt: prev?.lastOpenedAt ?? Date.now(),
      openedCount: prev?.openedCount ?? 0,
      completedAt: prev?.completedAt ?? null,
    };
    this.save();
  }

  /** Đánh dấu mô hình đã hoàn thiện (nút "Hoàn thiện mô hình" ở thanh công cụ dưới). */
  markCompleted(modelId: ModelId): void {
    const prev = this.store[modelId];
    if (!prev) return;
    prev.completedAt = Date.now();
    this.save();
  }

  /**
   * Hủy dấu hoàn thiện khi mô hình không còn lắp đủ (Phase 3: tháo linh kiện ra
   * khỏi mô hình đã hoàn thiện → mô hình không còn hoàn thiện, phát sáng tắt).
   */
  clearCompleted(modelId: ModelId): void {
    const prev = this.store[modelId];
    if (!prev || prev.completedAt === null) return;
    prev.completedAt = null;
    this.save();
  }

  getRecord(modelId: ModelId): ModelProgressRecord | null {
    const record = this.store[modelId];
    return record ? { ...record, assembledIds: [...record.assembledIds] } : null;
  }

  /** Tất cả bản ghi, mới mở nhất đứng trước (cho Dashboard "Gần đây"). */
  getAllRecords(): ModelProgressRecord[] {
    return Object.values(this.store)
      .filter((r): r is ModelProgressRecord => Boolean(r))
      .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
      .map((r) => ({ ...r, assembledIds: [...r.assembledIds] }));
  }

  /** Thống kê thật cho Dashboard: đếm từ registry + bản lưu local. */
  getStats(totalModels: number, totalComponents: number): ProgressStats {
    const records = this.getAllRecords();
    return {
      models: totalModels,
      components: totalComponents,
      completedModels: records.filter((r) => r.completedAt !== null).length,
      assembledTotal: records.reduce((sum, r) => sum + r.assembledIds.length, 0),
    };
  }

  private save(): void {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.store));
    } catch {
      console.warn('[ProgressManager] Không lưu được tiến trình vào localStorage.');
    }
  }
}
