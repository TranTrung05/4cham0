/**
 * Intent Parser — bộ phân tích ý định tiếng Việt chạy LOCAL (Phase 4, master prompt §19).
 * Logic THUẦN (không phụ thuộc Three.js / DOM / mạng) nên unit-test được bằng Node.
 *
 * - Chuẩn hóa dấu tiếng Việt (NFD + đ→d) rồi khớp từ khóa + thực thể.
 * - Thực thể nhận diện bằng tên + alias tiếng Việt trong registry (displayName,
 *   name, aliases), ưu tiên mô hình hiện tại, rồi tới linh kiện đang chọn khi câu
 *   nói "bộ phận này / linh kiện này".
 * - Chỉ trả về lệnh có cấu trúc (StructuredToolCall) — việc thực thi thuộc về
 *   VoiceCommandExecutor + toolCalling.validateToolCall. Câu không hiểu → kind
 *   'unknown' kèm lý do + gợi ý câu mẫu, KHÔNG bịa hành động.
 * - Không gọi API, không cần key.
 */
import type { ComponentSpec, ModelId } from '../core/types';
import { MODEL_DEFINITIONS } from '../models/registry';

/** Đúng 19 công cụ cho phép (master prompt §20) — không thêm công cụ ngoài danh sách này. */
export type ToolName =
  | 'select_component'
  | 'zoom_model'
  | 'zoom_component'
  | 'rotate_model'
  | 'rotate_component'
  | 'move_model'
  | 'move_component'
  | 'reset_model'
  | 'show_component'
  | 'hide_component'
  | 'start_assembly'
  | 'snap_component'
  | 'remove_component'
  | 'validate_assembly'
  | 'complete_assembly'
  | 'start_animation'
  | 'stop_animation'
  | 'explain_component'
  | 'get_assembly_status';

/** Lệnh có cấu trúc — AI/engine chỉ trả về dạng này, không trả về text tự do để thực thi. */
export interface StructuredToolCall {
  tool: ToolName;
  componentId?: string;
  /** Góc xoay (radian; + = ngược chiều kim đồng hồ nhìn từ trên xuống, trục Y). */
  angleRad?: number;
  /** Xoay chậm (Phase 10): một vòng chậm ~6 giây thay vì ~1,2 giây. Chỉ dùng cho rotate_model. */
  slow?: boolean;
  /** Trục xoay ('y' mặc định). */
  axis?: 'x' | 'y' | 'z';
  direction?: 'in' | 'out' | 'forward' | 'back' | 'left' | 'right' | 'up' | 'down';
  mode?: 'assemble' | 'scatter';
  /** Chi tiết trạng thái lắp ráp cần hỏi (chỉ cho get_assembly_status). */
  detail?: 'missing' | 'next' | 'guide' | 'structure' | 'summary';
}

export interface ParserContext {
  currentModelId: ModelId | null;
  selectedId: string | null;
}

export type ParseResult =
  | {
      kind: 'tool';
      call: StructuredToolCall;
      rawText: string;
      /** Tên hiển thị của thực thể đã nhận diện (nếu có). */
      entityName?: string;
      /** true khi thực thể thuộc mô hình khác với mô hình đang mở (executor sẽ từ chối). */
      otherModel?: boolean;
      /**
       * Phase 14 — câu gốc đã được sửa lỗi nghe nhầm (fuzzy) mới khớp lệnh.
       * Hiển thị để người dùng thấy app đã "đoán" lại câu của mình.
       */
      correctedFrom?: string;
    }
  | { kind: 'unknown'; rawText: string; reason: string };

/** Câu lệnh mẫu gợi ý khi không hiểu (hiển thị trong panel AI). */
export const SAMPLE_COMMANDS: string[] = [
  '“Phóng to CPU”',
  '“Chọn mũi tàu”',
  '“Xoay mô hình 360 độ”',
  '“Xoay 360 chậm”',
  '“Có những linh kiện nào trong này?”',
  '“Còn thiếu linh kiện nào?”',
  '“Hướng dẫn tôi lắp linh kiện tiếp theo”',
  '“Kiểm tra lắp ráp”',
  '“Hoàn thiện mô hình”',
  '“Dừng lại”',
];

/** Chuẩn hóa tiếng Việt: thường hoá, bỏ dấu, đ→d, gọn khoảng trắng. */
export function normalizeVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9%°]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- Phase 14 — Fuzzy matching: nhận diện chịu lỗi nghe nhầm ----------

/**
 * Khoảng cách Levenshtein (số ký tự chèn/xóa/thay tối thiểu để biến a thành b).
 * Dùng để sửa từ nghe nhầm ("xoai" → "xoay", "soay" → "xoay") mà không cần
 * liệt kê từng lỗi nghe có thể xảy ra.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let cur = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[b.length]!;
}

/** Từ đệm/lịch sự thường lẫn trong câu nói — bỏ đi trước khi khớp lệnh. */
const FILLER_PHRASES = [
  'lam on',
  'giup toi',
  'giup minh',
  'cho toi',
  'cho minh',
  'vui long',
  'toi muon',
  'minh muon',
  'ban oi',
  'lam giup',
];
const FILLER_TRAILING_TOKENS = ['oi', 'nhe', 'nha'];

/** Từ khóa lệnh — từ điển để sửa lỗi nghe nhầm (cộng thêm từ tên linh kiện). */
const COMMAND_WORDS: ReadonlySet<string> = new Set([
  'chon', 'phong', 'to', 'thu', 'nho', 'zoom', 'xoay', 'quay', 'di', 'chuyen',
  'tien', 'len', 'lui', 'lai', 'xuong', 'tren', 'duoi', 'sang', 'trai', 'phai',
  'an', 'hien', 'thao', 'go', 'ra', 'lap', 'vao', 'vi', 'tri', 'ban', 'dau',
  'dat', 'reset', 'hoan', 'thien', 'kiem', 'tra', 'bat', 'tach', 'lop', 'roi',
  'chay', 'tau', 'trinh', 'dien', 'dung', 'tam', 'mo', 'hinh', 'linh', 'kien',
  'bo', 'phan', 'nay', 'do', 'dang', 'cai', 'la', 'gi', 'chuc', 'nang', 'de',
  'lam', 'ket', 'noi', 'voi', 'nao', 'con', 'thieu', 'nhung', 'huong', 'dan',
  'tiep', 'theo', 'tu', 'giai', 'thich', 'cau', 'tao', 'gom', 'liet', 'ke',
  'ten', 'cac', 'trong', 'co', 'trang', 'thai', 'tien', 'do', 'sao', 'mot',
  'vong', 'cham', 'lon', 'phia', 'sau', 'ben', 'xem', 'chi', 'bam',
  'nhan', 'cham', 'het', 'ca', 'tat', 'lay', 'gan', 'xa', 'nhanh',
]);

let vocabularyCache: Set<string> | null = null;

/** Toàn bộ từ hợp lệ: từ khóa lệnh + từ trong tên/alias mọi linh kiện. */
function buildVocabulary(): Set<string> {
  if (vocabularyCache) return vocabularyCache;
  const vocab = new Set<string>(COMMAND_WORDS);
  for (const spec of allSpecs()) {
    for (const phrase of candidatePhrases(spec)) {
      for (const word of phrase.split(' ')) if (word) vocab.add(word);
    }
  }
  vocabularyCache = vocab;
  return vocab;
}

/**
 * Ngưỡng sửa tối đa cho một từ (ký tự Levenshtein) — càng ngắn càng chặt để
 * không sửa nhầm lệnh này thành lệnh khác.
 * Từ <= 6 ký tự: tối đa 1; từ >= 7 ký tự: tối đa 2.
 */
export function fuzzyMaxDistance(word: string): number {
  return word.length >= 7 ? 2 : 1;
}

/**
 * Bỏ từ đệm trong câu đã chuẩn hóa (không dấu). Chỉ bỏ cụm nguyên dạng và
 * từ đệm ở cuối câu — không cắt từ giữa cụm lệnh.
 */
export function stripFillerWords(normalized: string): string {
  let padded = ` ${normalized} `;
  for (const phrase of FILLER_PHRASES) {
    padded = padded.split(` ${phrase} `).join(' ');
  }
  let tokens = padded.trim().split(' ').filter(Boolean);
  while (tokens.length > 1 && FILLER_TRAILING_TOKENS.includes(tokens[tokens.length - 1]!)) {
    tokens.pop();
  }
  if (tokens[0] === 'hay') tokens = tokens.slice(1);
  return tokens.join(' ');
}

/**
 * Sửa lỗi nghe nhầm theo từng từ: từ nào không có trong từ điển thì tìm từ
 * gần nhất trong từ điển (Levenshtein <= ngưỡng); nếu có 2 từ cùng gần nhất
 * thì KHÔNG sửa (không đoán mò giữa 2 lệnh). Số và từ đã đúng giữ nguyên.
 */
export function fuzzyCorrectText(normalized: string): string {
  const cleaned = stripFillerWords(normalized);
  const vocab = buildVocabulary();
  const tokens = cleaned.split(' ').filter(Boolean);
  const corrected = tokens.map((token) => {
    if (!token || vocab.has(token) || /^\d+$/.test(token)) return token;
    let best: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    let tie = false;
    for (const word of vocab) {
      if (Math.abs(word.length - token.length) > fuzzyMaxDistance(token)) continue;
      const d = levenshtein(token, word);
      if (d < bestDist) {
        bestDist = d;
        best = word;
        tie = false;
      } else if (d === bestDist) {
        tie = true;
      }
    }
    if (best !== null && bestDist <= fuzzyMaxDistance(token) && !tie) return best;
    return token;
  });
  return corrected.join(' ');
}

function allSpecs(): ComponentSpec[] {
  return MODEL_DEFINITIONS.flatMap((d) => d.specs);
}

function findSpecById(id: string): ComponentSpec | undefined {
  return allSpecs().find((s) => s.id === id);
}

function candidatePhrases(spec: ComponentSpec): string[] {
  const phrases = new Set<string>();
  const add = (s: string): void => {
    const n = normalizeVietnamese(s.replace(/\(.*?\)/g, ''));
    if (n.length >= 2) phrases.add(n);
  };
  add(spec.displayName);
  add(spec.name);
  for (const alias of spec.aliases) add(alias);
  return [...phrases];
}

/** Cụm từ chỉ "linh kiện đang chọn" (ngữ cảnh). */
const THIS_PART_PHRASES = [
  'bo phan nay',
  'linh kien nay',
  'bo phan dang chon',
  'linh kien dang chon',
  'bo phan do',
  'linh kien do',
  'cai nay',
];

export type EntityResolution =
  | { found: true; spec: ComponentSpec; otherModel: boolean }
  | { found: false; reason: 'no-selection' | 'not-found'; mention?: string };

/**
 * Nhận diện thực thể trong câu đã chuẩn hóa. Ưu tiên: (1) "bộ phận này" → linh kiện
 * đang chọn; (2) cụm tên/alias dài nhất khớp nguyên cụm; (3) mô hình hiện tại thắng
 * khi hòa (vd: "thân" vừa là thân robot vừa là thân rồng).
 */
export function resolveComponentMention(
  normalized: string,
  ctx: ParserContext,
  allowGenericSelected = false,
): EntityResolution {
  const padded = ` ${normalized} `;
  if (THIS_PART_PHRASES.some((p) => padded.includes(` ${p} `) || normalized.endsWith(p))) {
    if (!ctx.selectedId) return { found: false, reason: 'no-selection' };
    const spec = findSpecById(ctx.selectedId);
    if (!spec) return { found: false, reason: 'no-selection' };
    return { found: true, spec, otherModel: spec.modelId !== ctx.currentModelId };
  }
  let best: ComponentSpec | null = null;
  let bestLen = 0;
  let bestCurrentModel = false;
  for (const spec of allSpecs()) {
    for (const phrase of candidatePhrases(spec)) {
      if (phrase.length < 2 || !padded.includes(` ${phrase} `)) continue;
      const isCurrent = spec.modelId === ctx.currentModelId;
      if (phrase.length > bestLen || (phrase.length === bestLen && isCurrent && !bestCurrentModel)) {
        best = spec;
        bestLen = phrase.length;
        bestCurrentModel = isCurrent;
      }
    }
  }
  if (!best) {
    // "Xoay linh kiện sang phải" / "ẩn linh kiện" (không nêu tên): hành động trên
    // linh kiện đang chọn. Riêng lệnh "chọn" không dùng đường này (tránh chọn nhầm).
    if (
      allowGenericSelected &&
      ctx.selectedId &&
      (padded.includes(' linh kien ') || padded.includes(' bo phan ') || normalized.endsWith('linh kien') || normalized.endsWith('bo phan'))
    ) {
      const spec = findSpecById(ctx.selectedId);
      if (spec) return { found: true, spec, otherModel: spec.modelId !== ctx.currentModelId };
    }
    return { found: false, reason: 'not-found' };
  }
  return { found: true, spec: best, otherModel: best.modelId !== ctx.currentModelId };
}

/** Tên mô hình trong câu (để phân biệt "tàu chạy" với "di chuyển mô hình"). */
function mentionsModel(normalized: string, modelId: ModelId): boolean {
  const words: Record<ModelId, string[]> = {
    train: ['tau cao toc', 'tau'],
    bridge: ['cau rong', 'cau'],
    robot: ['robot'],
    pc: ['may tinh', 'pc'],
  };
  const padded = ` ${normalized} `;
  return words[modelId].some((w) => padded.includes(` ${w} `));
}

function extractDegrees(normalized: string): number | null {
  const m = normalized.match(/(\d{1,3})\s*do\b/);
  if (!m) return null;
  const deg = Number(m[1]);
  return Number.isFinite(deg) ? deg : null;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function unknown(rawText: string, reason: string): ParseResult {
  return { kind: 'unknown', rawText, reason };
}

function unknownEntity(rawText: string, verb: string): ParseResult {
  return unknown(
    rawText,
    `Tôi chưa xác định được linh kiện trong câu “${rawText}” (${verb} linh kiện nào?). ` +
      `Hãy nói rõ tên linh kiện (vd: CPU, mũi tàu, tay gắp) hoặc chọn linh kiện trước rồi nói “bộ phận này”.`,
  );
}

/**
 * Phân tích một câu nói/văn bản thành lệnh có cấu trúc. Khớp chính xác trước,
 * không khớp thì thử sửa lỗi nghe nhầm (Phase 14, fuzzy) rồi khớp lại.
 */
export function parseVoiceCommand(rawText: string, ctx: ParserContext): ParseResult {
  const text = rawText.trim();
  if (!text) return unknown(rawText, 'Tôi chưa nghe thấy câu lệnh nào.');
  const n = normalizeVietnamese(text);
  // 1. Khớp chính xác trước (hành vi cũ, không đổi).
  const exact = parseExact(n, text, ctx);
  if (exact.kind === 'tool') return exact;
  // 2. Phase 14 — không khớp chính xác: thử sửa lỗi nghe nhầm (bỏ từ đệm +
  // sửa từng từ theo Levenshtein) rồi khớp lại. Chỉ nhận khi sửa xong khớp
  // đúng một lệnh; vẫn không hiểu thì trả unknown như cũ (không đoán mò).
  const corrected = fuzzyCorrectText(n);
  if (corrected !== n) {
    const fuzzy = parseExact(corrected, text, ctx);
    if (fuzzy.kind === 'tool') {
      return { ...fuzzy, correctedFrom: text };
    }
  }
  return exact;
}

/**
 * Khớp chính xác một câu đã chuẩn hóa (không dấu). Thứ tự kiểm tra: dừng →
 * hoàn thiện → kiểm tra/trạng thái → giải thích → lắp ráp/chạy → chọn → zoom →
 * xoay → di chuyển → reset → ẩn/hiện → tháo → lắp vào vị trí → "là gì".
 */
function parseExact(n: string, rawText: string, ctx: ParserContext): ParseResult {
  const padded = ` ${n} `;

  /** Khớp cụm từ ở bất cứ đâu trong câu (dùng cho mẫu dài, đặc trưng: câu hỏi, "hoàn thiện"...). */
  const has = (...phrases: string[]): boolean =>
    phrases.some((p) => padded.includes(` ${p} `));

  /**
   * Khớp ĐỘNG TỪ ở đầu câu (lệnh tiếng Việt đặt động từ trước: "chọn CPU", "tháo...").
   * BẮT BUỘC cho động từ ngắn ("chọn", "ẩn", "tháo") vì chúng còn xuất hiện ở cuối
   * câu dưới dạng bổ ngữ ("linh kiện ĐANG CHỌN") — khớp giữa câu sẽ nhận nhầm lệnh.
   */
  const startsVerb = (...phrases: string[]): boolean =>
    phrases.some((p) => n === p || n.startsWith(`${p} `));

  // 1. Dừng lại — dừng tàu/trình diễn/animation đang chạy.
  // ("dừng" đứng một mình mới tính; "lắp đúng chưa" chứa "đúng" nhưng không phải lệnh dừng.)
  // Phase 10: "dừng xoay"/"dừng quay" cũng dừng chuyển động đang chạy (kể cả xoay chậm).
  if (
    has('dung lai', 'dung tau', 'dung chay', 'dung di chuyen', 'tam dung', 'dung trinh dien', 'dung xoay', 'dung quay') ||
    n === 'dung'
  ) {
    return { kind: 'tool', call: { tool: 'stop_animation' }, rawText };
  }

  // 2. Hoàn thiện mô hình.
  if (has('hoan thien mo hinh', 'hoan thien', 'lam xong mo hinh')) {
    return { kind: 'tool', call: { tool: 'complete_assembly' }, rawText };
  }

  // 3. Trạng thái lắp ráp / kiểm tra.
  if (
    has('con thieu linh kien nao', 'thieu linh kien nao', 'con thieu gi', 'thieu cai nao', 'con thieu nhung gi', 'thieu nhung gi', 'linh kien nao con thieu', 'nhung gi con thieu')
  ) {
    return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'missing' }, rawText };
  }
  if (has('lap dung chua', 'da lap dung chua', 'toi da lap dung chua', 'lap co dung khong', 'lap dung khong')) {
    return { kind: 'tool', call: { tool: 'validate_assembly' }, rawText };
  }
  if (has('kiem tra lap rap', 'kiem tra lap', 'kiem tra mo hinh', 'kiem tra ky thuat')) {
    return { kind: 'tool', call: { tool: 'validate_assembly' }, rawText };
  }
  if (
    has(
      'huong dan toi lap linh kien tiep theo',
      'linh kien tiep theo',
      'tiep theo lap gi',
      'lap cai nao tiep theo',
      'lap linh kien tiep theo',
    )
  ) {
    return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'next' }, rawText };
  }
  if (has('huong dan lap rap tu dau', 'huong dan lap rap')) {
    return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'guide' }, rawText };
  }
  if (has('giai thich cau tao mo hinh', 'giai thich cau tao', 'cau tao mo hinh', 'mo hinh gom nhung gi')) {
    return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'structure' }, rawText };
  }
  // 3b. Liệt kê linh kiện trong mô hình đang mở (Phase 10 — câu hỏi tự nhiên).
  // Trả về danh sách tên thật từ registry (qua get_assembly_status detail
  // 'structure'). Loại trừ câu hỏi về linh kiện CÒN THIẾU (đã xử lý ở trên).
  if (
    !has('con thieu', 'thieu') &&
    has(
      'co nhung linh kien nao',
      'trong nay co gi',
      'trong nay co nhung gi',
      'trong nay gom nhung gi',
      'liet ke linh kien',
      'liet ke cac linh kien',
      'ke ten linh kien',
      'ke ten cac linh kien',
      'gom nhung gi',
      'gom nhung linh kien nao',
      'mo hinh nay co gi',
      'trong mo hinh co gi',
      'co nhung bo phan nao',
      'nhung linh kien nao trong nay',
      'co nhung gi trong nay',
    )
  ) {
    return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'structure' }, rawText };
  }

  // 4. Hỏi về linh kiện đang chọn / một linh kiện cụ thể.
  if (has('co chuc nang gi', 'chuc nang cua', 'de lam gi', 'ket noi voi bo phan nao', 'ket noi voi linh kien nao', 'ket noi voi cai nao')) {
    const entity = resolveComponentMention(n, ctx, true);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn hỏi về “bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước rồi hỏi lại.')
        : unknownEntity(rawText, 'hỏi về');
    }
    return {
      kind: 'tool',
      call: { tool: 'explain_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }

  // 5. Bắt đầu lắp ráp / tách lớp.
  if (has('bat dau lap rap', 'lap rap lai', 'lap rap')) {
    return { kind: 'tool', call: { tool: 'start_assembly', mode: 'assemble' }, rawText };
  }
  if (has('tach lop', 'thao roi', 'tach ra', 'tach cac bo phan ra', 'tach roi ra')) {
    return { kind: 'tool', call: { tool: 'start_assembly', mode: 'scatter' }, rawText };
  }

  // 6. Chạy tàu / trình diễn ("cho tàu di chuyển về phía trước" = chạy tàu, không phải dời root).
  if (
    has('cho tau chay', 'tau chay', 'tau chay di', 'chay tau', 'bat dau chay', 'cho tau di chuyen', 'tau di chuyen', 'trinh dien', 'chay di')
  ) {
    return { kind: 'tool', call: { tool: 'start_animation' }, rawText };
  }

  // 7. Chọn linh kiện (Phase 10: "bấm vào"/"nhấn vào" cũng là chọn; Phase 14: "chạm vào").
  if (startsVerb('chon', 'bam vao', 'nhan vao', 'cham vao')) {
    const entity = resolveComponentMention(n, ctx);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn nói “chọn bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước.')
        : unknownEntity(rawText, 'chọn');
    }
    return {
      kind: 'tool',
      call: { tool: 'select_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }

  // 8. Phóng to / thu nhỏ (Phase 10: "zoom" cũng là phóng to/thu nhỏ;
  // Phase 14: "mở to"/"to lên"/"phóng lớn" = phóng to, "nhỏ lại" = thu nhỏ).
  if (startsVerb('phong to', 'thu nho', 'zoom', 'mo to', 'to len', 'phong lon', 'nho lai')) {
    const zoomOut = startsVerb('thu nho', 'nho lai') || has('thu nho', 'zoom ra', 'thu lai', 'nho lai');
    const zoomIn = !zoomOut;
    if (has('mo hinh') && !THIS_PART_PHRASES.some((p) => n.includes(p))) {
      return {
        kind: 'tool',
        call: { tool: 'zoom_model', direction: zoomIn ? 'in' : 'out' },
        rawText,
      };
    }
    const entity = resolveComponentMention(n, ctx, true);
    if (entity.found) {
      return {
        kind: 'tool',
        call: { tool: 'zoom_component', componentId: entity.spec.id },
        rawText,
        entityName: entity.spec.displayName,
        otherModel: entity.otherModel,
      };
    }
    if (entity.reason === 'no-selection') {
      return unknown(rawText, 'Bạn nói “bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước rồi nói lại.');
    }
    // Không nêu tên linh kiện: phóng to/thu nhỏ toàn mô hình.
    return {
      kind: 'tool',
      call: { tool: 'zoom_model', direction: zoomIn ? 'in' : 'out' },
      rawText,
    };
  }

  // 9. Xoay (mô hình / linh kiện; góc theo số độ, "sang trái/phải" = 45°).
  // Phase 10: "quay" = xoay ("quay mô hình 360 độ"); "chậm" = xoay chậm
  // (một vòng chậm ~6 giây, dừng được bằng "Dừng lại"); "một vòng"/"360" = 360°.
  // Ngoại lệ: "quay lại (vị trí ban đầu)" là reset, xử lý ở mục 11.
  if (startsVerb('xoay') || (startsVerb('quay') && !has('quay lai'))) {
    const slow = has('cham');
    let degrees = extractDegrees(n);
    if (degrees === null && has('mot vong', '1 vong', '360', 'quay vong', 'xoay vong')) degrees = 360;
    let angleRad: number;
    if (degrees !== null) angleRad = degToRad(degrees);
    else if (has('sang trai')) angleRad = -Math.PI / 4;
    else if (has('sang phai')) angleRad = Math.PI / 4;
    else if (slow) angleRad = Math.PI * 2;
    else angleRad = Math.PI / 2;
    const entity = resolveComponentMention(n, ctx, true);
    if (entity.found) {
      return {
        kind: 'tool',
        call: { tool: 'rotate_component', componentId: entity.spec.id, angleRad, axis: 'y' },
        rawText,
        entityName: entity.spec.displayName,
        otherModel: entity.otherModel,
      };
    }
    if (entity.reason === 'no-selection') {
      return unknown(rawText, 'Bạn nói “bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước rồi nói lại.');
    }
    return { kind: 'tool', call: { tool: 'rotate_model', angleRad, axis: 'y', slow }, rawText };
  }

  // 10. Di chuyển (mô hình / linh kiện; "cho tàu di chuyển" đã xử lý ở mục 6).
  if (startsVerb('di chuyen', 'tien len', 'lui lai', 'di len', 'di xuong')) {
    let direction: 'forward' | 'back' | 'left' | 'right' | 'up' | 'down' = 'forward';
    if (has('phia sau', 'lui lai')) direction = 'back';
    else if (has('sang trai', 'ben trai')) direction = 'left';
    else if (has('sang phai', 'ben phai')) direction = 'right';
    else if (has('len tren', 'di len')) direction = 'up';
    else if (has('xuong duoi', 'di xuong')) direction = 'down';
    const entity = resolveComponentMention(n, ctx, true);
    if (entity.found) {
      return {
        kind: 'tool',
        call: { tool: 'move_component', componentId: entity.spec.id, direction },
        rawText,
        entityName: entity.spec.displayName,
        otherModel: entity.otherModel,
      };
    }
    if (entity.reason === 'no-selection') {
      return unknown(rawText, 'Bạn nói “bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước rồi nói lại.');
    }
    return { kind: 'tool', call: { tool: 'move_model', direction }, rawText };
  }

  // 11. Về vị trí ban đầu / đặt lại (Phase 10: "quay lại" cũng là về ban đầu).
  if (has('ve vi tri ban dau', 've goc nhin goc', 'dat lai', 'reset', 've ban dau', 'quay lai', 'tro lai vi tri ban dau')) {
    return { kind: 'tool', call: { tool: 'reset_model' }, rawText };
  }

  // 12. Ẩn / hiện linh kiện.
  if (startsVerb('an')) {
    const entity = resolveComponentMention(n, ctx, true);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn nói “ẩn bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước.')
        : unknownEntity(rawText, 'ẩn');
    }
    return {
      kind: 'tool',
      call: { tool: 'hide_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }
  if (startsVerb('hien')) {
    const entity = resolveComponentMention(n, ctx, true);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn nói “hiện bộ phận này” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước.')
        : unknownEntity(rawText, 'hiện');
    }
    return {
      kind: 'tool',
      call: { tool: 'show_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }

  // 13. Tháo linh kiện.
  if (startsVerb('thao', 'go ra')) {
    const entity = resolveComponentMention(n, ctx, true);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn nói “tháo linh kiện đang chọn” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước.')
        : unknownEntity(rawText, 'tháo');
    }
    return {
      kind: 'tool',
      call: { tool: 'remove_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }

  // 14. Lắp linh kiện vào vị trí (snap / hút vào đích).
  if (has('lap vao vi tri', 'lap linh kien vao vi tri', 'gan vao vi tri', 'lap vao')) {
    const entity = resolveComponentMention(n, ctx, true);
    if (!entity.found) {
      return entity.reason === 'no-selection'
        ? unknown(rawText, 'Bạn nói “lắp linh kiện vào vị trí” nhưng chưa chọn linh kiện nào — hãy nhấn vào một linh kiện trước.')
        : unknownEntity(rawText, 'lắp');
    }
    return {
      kind: 'tool',
      call: { tool: 'snap_component', componentId: entity.spec.id },
      rawText,
      entityName: entity.spec.displayName,
      otherModel: entity.otherModel,
    };
  }

  // 15. "X là gì?" — giải thích linh kiện.
  if (has('la gi')) {
    const entity = resolveComponentMention(n, ctx);
    if (entity.found) {
      return {
        kind: 'tool',
        call: { tool: 'explain_component', componentId: entity.spec.id },
        rawText,
        entityName: entity.spec.displayName,
        otherModel: entity.otherModel,
      };
    }
  }

  // 16. Hỏi chung về mô hình (không nêu linh kiện) — trạng thái tổng quan.
  if (mentionsModel(n, 'train') || mentionsModel(n, 'bridge') || mentionsModel(n, 'robot') || mentionsModel(n, 'pc')) {
    if (has('trang thai', 'tien do', 'the nao', 'ra sao')) {
      return { kind: 'tool', call: { tool: 'get_assembly_status', detail: 'summary' }, rawText };
    }
  }

  return unknown(
    rawText,
    `Tôi chưa hiểu câu “${rawText}”. Tôi chỉ làm được các lệnh điều khiển mô hình và hỏi về linh kiện trong thư viện — thử một trong các câu mẫu dưới đây.`,
  );
}
