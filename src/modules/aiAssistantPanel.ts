/**
 * AI Assistant Panel — khung hội thoại trợ lý AI trong viewer (Phase 4: ENGINE THẬT).
 * Giao diện thu gọn/mở rộng, khung hội thoại, nút micro, trạng thái + lịch sử lệnh
 * (mọi lệnh giọng nói/gõ tay đều để lại dấu vết: lệnh gì, đích nào, xong hay bị
 * từ chối, vì sao). Logic trả lời/thực thi nằm ở VoiceAssistant — panel chỉ hiển thị.
 */

import type { CommandLogEntry } from './voiceAssistant';
import type { LowConfidenceSuggestion } from './voiceAssistant';
import { formatHeardEntry, type VoiceHeardEntry } from './voiceHeardLog';
import { micDotClassSuffix, micIndicatorForState, type ContinuousMicState } from './continuousVoice';

export interface AiAssistantCallbacks {
  onSend: (text: string) => void;
  onMic: () => void;
  /** Phase 14 — người dùng bấm xác nhận gợi ý một chạm (độ tin cậy thấp). */
  onConfirmSuggestion: () => void;
}

const COMMAND_STATUS_LABEL: Record<CommandLogEntry['status'], string> = {
  running: 'Đang chạy',
  done: 'Xong',
  failed: 'Không hiểu',
  rejected: 'Từ chối',
};

export class AiAssistantPanel {
  private panel: HTMLElement;
  private log: HTMLElement;
  private commands: HTMLElement;
  private input: HTMLInputElement;
  private status: HTMLElement;
  private micButton: HTMLButtonElement;
  private toggleButton: HTMLButtonElement;
  /** Dòng "đang nghe: …" (transcript tạm) + chấm đỏ trong header panel (Phase 13). */
  private hearing: HTMLElement;
  private panelMicDot: HTMLElement;
  private panelMicLabel: HTMLElement;
  /** Phase 14 — gợi ý một chạm khi nghe không chắc + nhật ký "đã nghe". */
  private suggestion: HTMLElement;
  private suggestionText: HTMLElement;
  private suggestionButton: HTMLButtonElement;
  private heardLog: HTMLElement;
  private collapsed = true;

  constructor(
    panel: HTMLElement,
    toggleButton: HTMLButtonElement,
    callbacks: AiAssistantCallbacks,
  ) {
    this.panel = panel;
    this.toggleButton = toggleButton;
    const log = document.getElementById('ai-log');
    const commands = document.getElementById('ai-commands');
    const input = document.getElementById('ai-input') as HTMLInputElement | null;
    const status = document.getElementById('ai-status');
    const send = document.getElementById('ai-send') as HTMLButtonElement | null;
    const mic = document.getElementById('ai-mic') as HTMLButtonElement | null;
    const hearing = document.getElementById('ai-hearing');
    const panelMicDot = document.getElementById('mic-dot-panel');
    const panelMicLabel = document.getElementById('mic-label-panel');
    const suggestion = document.getElementById('ai-suggestion');
    const suggestionText = document.getElementById('ai-suggestion-text');
    const suggestionButton = document.getElementById('ai-suggestion-btn') as HTMLButtonElement | null;
    const heardLog = document.getElementById('ai-heard-log');
    if (!log || !commands || !input || !status || !send || !mic || !hearing || !panelMicDot || !panelMicLabel || !suggestion || !suggestionText || !suggestionButton || !heardLog) {
      throw new Error(
        '[AiAssistantPanel] Không tìm thấy các phần tử #ai-log/#ai-commands/#ai-input/#ai-status/#ai-send/#ai-mic/#ai-hearing/#mic-dot-panel/#mic-label-panel/#ai-suggestion/#ai-suggestion-text/#ai-suggestion-btn/#ai-heard-log.',
      );
    }
    this.log = log;
    this.commands = commands;
    this.input = input;
    this.status = status;
    this.micButton = mic;
    this.hearing = hearing;
    this.panelMicDot = panelMicDot;
    this.panelMicLabel = panelMicLabel;
    this.suggestion = suggestion;
    this.suggestionText = suggestionText;
    this.suggestionButton = suggestionButton;
    this.heardLog = heardLog;

    toggleButton.addEventListener('click', () => this.toggle());
    send.addEventListener('click', () => this.submit(callbacks));
    this.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this.submit(callbacks);
    });
    mic.addEventListener('click', () => callbacks.onMic());
    suggestionButton.addEventListener('click', () => callbacks.onConfirmSuggestion());
    this.setStatus('Chế độ lệnh local — AI API chưa cấu hình.');
    this.setContinuousMicState('off');
    this.addMessage(
      'assistant',
      'Xin chào! Tôi là trợ lý AI của SpaceMotion, đang chạy chế độ lệnh local (không cần API key). ' +
        'Bạn có thể gõ hoặc bấm Micro để nói tiếng Việt — vd: “Phóng to CPU”, “Chọn mũi tàu”, “Còn thiếu linh kiện nào?”, “Hoàn thiện mô hình”.',
    );
    this.applyCollapsed();
  }

  toggle(): void {
    this.collapsed = !this.collapsed;
    this.applyCollapsed();
  }

  expand(): void {
    this.collapsed = false;
    this.applyCollapsed();
  }

  isCollapsed(): boolean {
    return this.collapsed;
  }

  setStatus(text: string): void {
    this.status.textContent = text;
  }

  addMessage(role: 'user' | 'assistant', text: string): void {
    const item = document.createElement('div');
    item.className = `ai-msg ai-msg-${role}`;
    item.textContent = text;
    this.log.appendChild(item);
    this.log.scrollTop = this.log.scrollHeight;
  }

  /** Ghi một lệnh đã xử lý vào lịch sử lệnh (dấu vết: lệnh gì, đích nào, kết quả). */
  addCommandLog(entry: CommandLogEntry): void {
    const item = document.createElement('div');
    item.className = `ai-command ai-command-${entry.status}`;
    const time = new Date(entry.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const toolLabel = entry.tool === 'unknown' ? 'không hiểu' : entry.tool === 'question' ? 'hỏi đáp' : entry.tool;
    item.textContent =
      `${time} · ${COMMAND_STATUS_LABEL[entry.status]} · ${toolLabel}` +
      (entry.target ? ` · ${entry.target}` : '') +
      ` — “${entry.text}”`;
    item.title = entry.message;
    this.commands.appendChild(item);
    while (this.commands.children.length > 30) {
      this.commands.firstElementChild?.remove();
    }
    this.commands.scrollTop = this.commands.scrollHeight;
  }

  /** Cập nhật trạng thái nút Micro theo trạng thái nghe thật. */
  setMicState(state: 'idle' | 'listening' | 'unsupported' | 'denied'): void {
    switch (state) {
      case 'listening':
        this.micButton.textContent = 'Đang nghe… (bấm để dừng)';
        this.micButton.setAttribute('aria-pressed', 'true');
        this.micButton.disabled = false;
        break;
      case 'unsupported':
        this.micButton.textContent = 'Micro (không hỗ trợ)';
        this.micButton.setAttribute('aria-pressed', 'false');
        this.micButton.disabled = false;
        break;
      case 'denied':
        this.micButton.textContent = 'Micro (bị chặn quyền)';
        this.micButton.setAttribute('aria-pressed', 'false');
        this.micButton.disabled = false;
        break;
      default:
        this.micButton.textContent = 'Micro';
        this.micButton.setAttribute('aria-pressed', 'false');
        this.micButton.disabled = false;
        break;
    }
  }

  /**
   * Cập nhật nút Micro trong panel + chấm đỏ ở header panel theo trạng thái
   * mic luôn mở THẬT (Phase 13) — đồng bộ với nút mic trên topbar.
   */
  setContinuousMicState(state: ContinuousMicState): void {
    const indicator = micIndicatorForState(state);
    const live = state === 'listening' || state === 'hearing';
    switch (state) {
      case 'listening':
      case 'hearing':
        this.micButton.textContent = 'Đang nghe… (bấm để tắt mic)';
        break;
      case 'starting':
        this.micButton.textContent = 'Đang mở mic…';
        break;
      case 'error':
        this.micButton.textContent = 'Micro (lỗi — bấm để thử lại)';
        break;
      default:
        this.micButton.textContent = 'Micro (luôn mở: tắt)';
        break;
    }
    this.micButton.setAttribute('aria-pressed', String(live));
    this.micButton.disabled = false;
    this.panelMicDot.className = `mic-dot${micDotClassSuffix(state)}`;
    this.panelMicLabel.textContent = indicator.label;
  }

  /** Hiện/ẩn dòng transcript tạm "đang nghe: …" dưới header panel (Phase 13). */
  setHearing(text: string | null): void {
    this.setHeard(text, null);
  }

  /**
   * Phase 14 (1a) — luôn hiện đúng câu vừa nghe + độ tin cậy trong panel AI.
   * Interim (đang nói dở): “Bạn vừa nói: “xoay…”” (chưa có độ tin cậy —
   * Chrome chỉ cho confidence ở kết quả cuối). Final: “Bạn vừa nói: “xoay 360
   * chậm” — độ tin cậy 87%”. Người dùng thấy ngay app nghe sai ở đâu.
   */
  setHeard(text: string | null, confidence: number | null): void {
    if (!text) {
      this.hearing.textContent = '';
      this.hearing.hidden = true;
      return;
    }
    const conf =
      confidence === null ? '' : ` — độ tin cậy ${Math.round(confidence * 100)}%`;
    const suffix = confidence === null ? '…' : '';
    this.hearing.textContent = `Bạn vừa nói: “${text}${suffix}”${conf}`;
    this.hearing.hidden = false;
  }

  /**
   * Phase 14 (1c) — gợi ý một chạm khi nghe không chắc (null = ẩn). Nút bấm
   * chạy đúng lệnh gợi ý; không bấm thì không chạy gì cả.
   */
  setSuggestion(suggestion: LowConfidenceSuggestion | null): void {
    if (!suggestion) {
      this.suggestion.hidden = true;
      this.suggestionText.textContent = '';
      return;
    }
    this.suggestionText.textContent =
      `Mình nghe là “${suggestion.heardText}” (${Math.round(suggestion.confidence * 100)}%) — bạn có ý nói “${suggestion.suggestionLabel}”?`;
    this.suggestionButton.textContent = `Đúng, làm: ${suggestion.suggestionLabel}`;
    this.suggestion.hidden = false;
  }

  /** Phase 14 (1d) — nhật ký "đã nghe": 5 câu gần nhất + cách app xử lý mỗi câu. */
  setHeardLog(entries: VoiceHeardEntry[]): void {
    this.heardLog.textContent = '';
    if (entries.length === 0) {
      this.heardLog.hidden = true;
      return;
    }
    this.heardLog.hidden = false;
    const title = document.createElement('div');
    title.className = 'ai-heard-log-title';
    title.textContent = 'Đã nghe gần đây';
    this.heardLog.appendChild(title);
    for (const entry of entries) {
      const item = document.createElement('div');
      item.className = `ai-heard-entry ai-heard-${entry.outcome}`;
      item.textContent = formatHeardEntry(entry);
      this.heardLog.appendChild(item);
    }
  }

  private submit(callbacks: AiAssistantCallbacks): void {
    const text = this.input.value.trim();
    if (!text) return;
    this.input.value = '';
    this.expand();
    this.addMessage('user', text);
    callbacks.onSend(text);
  }

  private applyCollapsed(): void {
    // Phase 11 — ẩn/hiện bằng [hidden] + luật .ai-panel[hidden]{display:none}
    // trong style.css (class .collapsed cũ đã bỏ: display của class thắng [hidden]).
    this.panel.hidden = this.collapsed;
    this.toggleButton.setAttribute('aria-expanded', String(!this.collapsed));
    this.toggleButton.textContent = this.collapsed ? 'AI Assistant' : 'Thu gọn AI';
  }
}
