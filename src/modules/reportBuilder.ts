/**
 * Report Builder (module 16/18 — Phase 7, master prompt §27).
 *
 * Tạo báo cáo kết quả lắp ráp THẬT từ dữ liệu thật: registry + trạng thái lắp +
 * Validation Engine + thời gian thực hiện + lịch sử thao tác đã lưu.
 * LOGIC THUẦN (không Three.js / DOM / mạng) nên unit-test được bằng Node.
 * Xuất file JSON / Markdown / CSV (download thật từ trình duyệt — hàm
 * `downloadTextFile` dùng Blob, chỉ chạy trong trình duyệt).
 */
import type { ComponentSpec, ModelId } from '../core/types';
import type { AssemblyValidationReport, IssueCode } from './assemblyValidation';

/** Nguồn tạo báo cáo: tự động khi Hoàn thiện mô hình, hoặc tạo tay ở trang Báo cáo. */
export type ReportSource = 'completion' | 'manual';

export interface ReportComponentLine {
  componentId: string;
  displayName: string;
}

export interface ReportIssueLine {
  componentId: string;
  displayName: string;
  code: IssueCode;
  message: string;
  fix: string;
}

/** Một bản ghi báo cáo đầy đủ, lưu được vào DataStore + xuất file. */
export interface ReportRecord {
  id: string;
  createdAt: number;
  source: ReportSource;
  modelId: ModelId;
  modelName: string;
  total: number;
  assembledCount: number;
  missingCount: number;
  correctCount: number;
  wrongCount: number;
  /** Tỷ lệ hoàn thành % (theo Validation Engine: số Đúng / tổng số). */
  percent: number;
  /** true khi mọi linh kiện bắt buộc đều Đúng. */
  valid: boolean;
  assembled: ReportComponentLine[];
  missing: ReportComponentLine[];
  positionErrors: ReportIssueLine[];
  rotationErrors: ReportIssueLine[];
  connectionErrors: ReportIssueLine[];
  orderErrors: ReportIssueLine[];
  /** Lúc bắt đầu lắp ráp (null = không rõ — vd: mở mô hình đã lắp sẵn rồi hoàn thiện). */
  startedAt: number | null;
  /** Thời gian thực hiện (ms) = createdAt − startedAt; null khi không rõ lúc bắt đầu. */
  durationMs: number | null;
  /** Thời gian thực hiện dạng đọc được, vd "12 phút 30 giây". */
  durationText: string;
  /** Lịch sử thao tác (mới nhất cuối) tại lúc tạo báo cáo. */
  actionHistory: string[];
}

export interface BuildReportInput {
  modelId: ModelId;
  modelName: string;
  specs: ComponentSpec[];
  assembledIds: Set<string> | string[];
  /** Kết quả chạy Validation Engine thật cho trạng thái hiện tại. */
  validation: AssemblyValidationReport;
  startedAt: number | null;
  completedAt: number;
  actionHistory: string[];
  source: ReportSource;
  /** Cho phép test truyền id cố định; mặc định sinh id duy nhất. */
  id?: string;
}

export function makeReportId(): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
  return `rep-${uuid}`;
}

/** Định dạng thời lượng ms thành text tiếng Việt, vd "1 giờ 2 phút 30 giây". */
export function formatDuration(durationMs: number | null): string {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) {
    return 'không rõ (không ghi được lúc bắt đầu lắp ráp)';
  }
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} giờ`);
  if (minutes > 0) parts.push(`${minutes} phút`);
  parts.push(`${seconds} giây`);
  return parts.join(' ');
}

function issueLines(
  validation: AssemblyValidationReport,
  code: IssueCode,
): ReportIssueLine[] {
  const out: ReportIssueLine[] = [];
  for (const item of validation.items) {
    for (const issue of item.issues) {
      if (issue.code === code) {
        out.push({
          componentId: item.componentId,
          displayName: item.displayName,
          code: issue.code,
          message: issue.message,
          fix: issue.fix,
        });
      }
    }
  }
  return out;
}

/**
 * Tạo báo cáo từ trạng thái thật. Số liệu (đã lắp / thiếu / lỗi / %) lấy từ
 * Validation Engine + registry, KHÔNG tự tính lại theo cách khác để tránh lệch.
 */
export function buildReport(input: BuildReportInput): ReportRecord {
  const assembledSet =
    input.assembledIds instanceof Set ? input.assembledIds : new Set(input.assembledIds);
  const assembled: ReportComponentLine[] = [];
  const missing: ReportComponentLine[] = [];
  for (const spec of input.specs) {
    const line = { componentId: spec.id, displayName: spec.displayName };
    if (assembledSet.has(spec.id)) assembled.push(line);
    else missing.push(line);
  }
  const durationMs =
    input.startedAt === null ? null : Math.max(0, input.completedAt - input.startedAt);
  return {
    id: input.id ?? makeReportId(),
    createdAt: input.completedAt,
    source: input.source,
    modelId: input.modelId,
    modelName: input.modelName,
    total: input.specs.length,
    assembledCount: assembled.length,
    missingCount: missing.length,
    correctCount: input.validation.correctCount,
    wrongCount: input.validation.wrongCount,
    percent: input.validation.percent,
    valid: input.validation.valid,
    assembled,
    missing,
    positionErrors: issueLines(input.validation, 'WRONG_POSITION'),
    rotationErrors: issueLines(input.validation, 'WRONG_ROTATION'),
    connectionErrors: issueLines(input.validation, 'INVALID_CONNECTION'),
    orderErrors: issueLines(input.validation, 'WRONG_ORDER'),
    startedAt: input.startedAt,
    durationMs,
    durationText: formatDuration(durationMs),
    actionHistory: [...input.actionHistory],
  };
}

/** Tên file xuất báo cáo, vd `bao-cao-robot-2026-12-08-040512.json`. */
export function reportFileName(report: ReportRecord, ext: 'json' | 'md' | 'csv'): string {
  const date = new Date(report.createdAt);
  const pad = (n: number): string => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(
    date.getHours(),
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `bao-cao-${report.modelId}-${stamp}.${ext}`;
}

/** Xuất báo cáo dạng JSON (đầy đủ trường, đọc lại được bằng DataStore). */
export function reportToJson(report: ReportRecord): string {
  return JSON.stringify(report, null, 2);
}

/** Xuất báo cáo dạng Markdown (đọc được, dán vào tài liệu). */
export function reportToMarkdown(report: ReportRecord): string {
  const lines: string[] = [];
  const created = new Date(report.createdAt).toLocaleString('vi-VN');
  lines.push(`# Báo cáo lắp ráp — ${report.modelName}`);
  lines.push('');
  lines.push(`- Thời điểm: ${created}`);
  lines.push(`- Nguồn: ${report.source === 'completion' ? 'Tự tạo khi Hoàn thiện mô hình' : 'Tạo tay ở trang Báo cáo'}`);
  lines.push(`- Kết quả: ${report.valid ? 'ĐẠT' : 'CHƯA ĐẠT'} — ${report.percent}% hoàn thành`);
  lines.push(`- Đã lắp: ${report.assembledCount}/${report.total} linh kiện (đúng ${report.correctCount}, sai ${report.wrongCount}, thiếu ${report.missingCount})`);
  lines.push(`- Thời gian thực hiện: ${report.durationText}`);
  lines.push('');
  lines.push('## Linh kiện đã lắp');
  lines.push('');
  if (report.assembled.length === 0) lines.push('- (chưa lắp linh kiện nào)');
  for (const c of report.assembled) lines.push(`- ${c.displayName} (\`${c.componentId}\`)`);
  lines.push('');
  lines.push('## Linh kiện còn thiếu');
  lines.push('');
  if (report.missing.length === 0) lines.push('- (không còn thiếu linh kiện nào)');
  for (const c of report.missing) lines.push(`- ${c.displayName} (\`${c.componentId}\`)`);
  lines.push('');
  const issueSection = (title: string, items: ReportIssueLine[]): void => {
    lines.push(`## ${title}`);
    lines.push('');
    if (items.length === 0) {
      lines.push('- Không có lỗi.');
    } else {
      for (const issue of items) {
        lines.push(`- **${issue.displayName}**: ${issue.message}`);
        lines.push(`  - Cách sửa: ${issue.fix}`);
      }
    }
    lines.push('');
  };
  issueSection('Lỗi vị trí', report.positionErrors);
  issueSection('Lỗi góc xoay', report.rotationErrors);
  issueSection('Lỗi kết nối', report.connectionErrors);
  issueSection('Lỗi thứ tự lắp ráp', report.orderErrors);
  lines.push('## Lịch sử thao tác');
  lines.push('');
  if (report.actionHistory.length === 0) lines.push('- (không ghi được lịch sử thao tác)');
  for (const action of report.actionHistory) lines.push(`- ${action}`);
  lines.push('');
  return lines.join('\n');
}

/** Escape một ô CSV (dấu phẩy / ngoặc kép / xuống dòng → bọc ngoặc kép, nhân đôi ngoặc kép). */
export function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/**
 * Xuất báo cáo dạng CSV — một dòng mỗi linh kiện: mô hình, linh kiện, trạng thái
 * (Đúng/Sai/Thiếu), lỗi, cách sửa. Mở được bằng Excel/Sheets (UTF-8).
 */
export function reportToCsv(report: ReportRecord): string {
  const rows: string[][] = [
    ['model_id', 'model_name', 'component_id', 'component_name', 'status', 'issues', 'fix'],
  ];
  const statusOf = (componentId: string): string => {
    if (report.missing.some((c) => c.componentId === componentId)) return 'Thiếu';
    if (
      report.positionErrors.some((e) => e.componentId === componentId) ||
      report.rotationErrors.some((e) => e.componentId === componentId) ||
      report.connectionErrors.some((e) => e.componentId === componentId) ||
      report.orderErrors.some((e) => e.componentId === componentId)
    ) {
      return 'Sai';
    }
    return 'Đúng';
  };
  const issuesOf = (componentId: string): { messages: string; fixes: string } => {
    const all = [
      ...report.positionErrors,
      ...report.rotationErrors,
      ...report.connectionErrors,
      ...report.orderErrors,
    ].filter((e) => e.componentId === componentId);
    return {
      messages: all.map((e) => e.message).join('; '),
      fixes: all.map((e) => e.fix).join('; '),
    };
  };
  const allComponents = [...report.assembled, ...report.missing];
  for (const comp of allComponents) {
    const issues = issuesOf(comp.componentId);
    rows.push([
      report.modelId,
      report.modelName,
      comp.componentId,
      comp.displayName,
      statusOf(comp.componentId),
      issues.messages,
      issues.fixes,
    ]);
  }
  return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
}

/**
 * Tải file text thật từ trình duyệt (Blob + URL.createObjectURL + click ẩn).
 * Chỉ dùng trong trình duyệt — test Node không gọi hàm này.
 */
export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
