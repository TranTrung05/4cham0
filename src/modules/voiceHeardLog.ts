/**
 * Voice Heard Log — nhật ký "đã nghe" (Phase 14, Item 1d).
 *
 * Ghi lại 5 câu nghe được gần nhất cùng cách app xử lý mỗi câu: đã thực thi /
 * đã hỏi lại (độ tin cậy thấp) / không hiểu. Người dùng nhìn vào là thấy ngay
 * app nghe sai ở đâu thay vì lệnh biến mất trong im lặng.
 *
 * Logic thuần, không DOM — unit test được bằng Node.
 */

export type HeardOutcome = 'executed' | 'asked' | 'not-understood';

export const HEARD_OUTCOME_LABEL: Record<HeardOutcome, string> = {
  executed: 'Đã thực thi',
  asked: 'Đã hỏi lại',
  'not-understood': 'Không hiểu',
};

export interface VoiceHeardEntry {
  at: number;
  /** Câu nghe được (đúng như recognizer trả về, chưa chuẩn hóa). */
  text: string;
  /** Độ tin cậy recognizer trả về (0..1); null khi không có (vd: gõ tay). */
  confidence: number | null;
  outcome: HeardOutcome;
  /** Ghi chú ngắn: lệnh nào đã chạy / đã gợi ý lệnh nào / vì sao không hiểu. */
  detail: string;
}

/** Giữ tối đa 5 câu gần nhất (Phase 14, Item 1d). */
export const VOICE_HEARD_LOG_MAX = 5;

export class VoiceHeardLog {
  private entries: VoiceHeardEntry[] = [];

  add(entry: Omit<VoiceHeardEntry, 'at'> & { at?: number }): VoiceHeardEntry {
    const full: VoiceHeardEntry = { at: entry.at ?? Date.now(), ...entry };
    this.entries.push(full);
    while (this.entries.length > VOICE_HEARD_LOG_MAX) this.entries.shift();
    return full;
  }

  getEntries(): VoiceHeardEntry[] {
    return [...this.entries];
  }

  clear(): void {
    this.entries = [];
  }
}

/** Dòng hiển thị một mục trong panel AI: “HH:MM:SS · “câu nghe được” (87%) — Đã thực thi: …”. */
export function formatHeardEntry(entry: VoiceHeardEntry): string {
  const time = new Date(entry.at).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const conf =
    entry.confidence === null ? '' : ` (${Math.round(entry.confidence * 100)}%)`;
  const detail = entry.detail ? `: ${entry.detail}` : '';
  return `${time} · “${entry.text}”${conf} — ${HEARD_OUTCOME_LABEL[entry.outcome]}${detail}`;
}
