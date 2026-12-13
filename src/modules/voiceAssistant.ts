/**
 * Voice Assistant — điều phối toàn bộ pipeline giọng nói + AI (Phase 4, master prompt §§18–22).
 *
 * Luồng: text (gõ / STT) → Intent Parser (local) → câu hỏi thì Conversation Engine,
 * lệnh thì validate + VoiceCommandExecutor → phản hồi hiển thị trong panel + đọc to
 * (TTS, nếu bật trong Cài đặt) + ghi lịch sử lệnh.
 *
 * Phản hồi trực quan theo master prompt §21: vd "Phóng to CPU" → hiển thị câu đã
 * nhận diện → xác định CPU → highlight CPU xanh dương → hiển thị "Đang phóng to
 * CPU" → khi hoàn tất phản hồi "Đã phóng to CPU". Mọi lệnh đều để lại dấu vết
 * trong lịch sử lệnh của panel AI.
 */
import type { StructuredToolCall, ToolName } from './intentParser';
import { parseVoiceCommand, SAMPLE_COMMANDS, type ParserContext, type ParseResult } from './intentParser';
import { describeAction } from './toolCalling';
import type { AiConversationEngine } from './aiConversation';
import type { VoiceCommandExecutor } from './voiceCommandExecutor';
import type { WebSpeechRecognition } from './voiceRecognition';
import type { TextToSpeech } from './textToSpeech';
import { VoiceHeardLog, type VoiceHeardEntry } from './voiceHeardLog';

export type CommandLogStatus = 'running' | 'done' | 'failed' | 'rejected';

export interface CommandLogEntry {
  at: number;
  text: string;
  tool: ToolName | 'question' | 'unknown';
  target?: string;
  status: CommandLogStatus;
  message: string;
}

export interface VoiceAssistantCallbacks {
  /** Câu người dùng (chỉ gọi cho nguồn voice — nguồn text panel đã tự thêm). */
  onUserText(text: string): void;
  /** Câu trả lời / trạng thái tiến trình hiển thị trong panel. */
  onAssistantText(text: string): void;
  /** Dòng trạng thái ngắn (micro / đang nghe / lỗi). */
  onStatus(text: string): void;
  /** Một lệnh đã xử lý xong — ghi vào lịch sử lệnh của panel. */
  onCommandLog(entry: CommandLogEntry): void;
  onMicState(state: 'idle' | 'listening' | 'unsupported' | 'denied'): void;
  /** Transcript tạm khi đang nghe (hiển thị "đang nghe: ..."). */
  onInterimTranscript(text: string): void;
  /** Phase 14 — câu cuối đã nghe xong + độ tin cậy (hiển thị "Bạn vừa nói: …"). */
  onHeardFinal(text: string, confidence: number | null): void;
  /** Phase 14 — nhật ký "đã nghe" (5 câu gần nhất) thay đổi. */
  onHeardLog(entries: VoiceHeardEntry[]): void;
  /** Phase 14 — gợi ý một chạm khi độ tin cậy thấp (null = ẩn gợi ý). */
  onSuggestion(suggestion: LowConfidenceSuggestion | null): void;
  /** Lấy ngữ cảnh parser hiện tại (mô hình đang mở, linh kiện đang chọn). */
  getParserContext(): ParserContext;
  /** TTS có bật trong Cài đặt không. */
  isSpeakEnabled(): boolean;
}

/**
 * Phase 14 — gợi ý khi recognizer nghe không chắc: câu nghe được + độ tin
 * cậy + lệnh gần nhất mà parser đoán được (để người dùng bấm một chạm xác nhận).
 */
export interface LowConfidenceSuggestion {
  heardText: string;
  confidence: number;
  /** Lệnh sẽ chạy khi người dùng bấm xác nhận (đúng câu đã nghe — parser chạy lại cho cùng kết quả). */
  suggestionText: string;
  /** Mô tả lệnh bằng tiếng Việt (vd: "phóng to CPU"). */
  suggestionLabel: string;
}

/**
 * Phase 14 — dưới ngưỡng này thì KHÔNG thực thi lệnh nghe được: Chrome chỉ
 * "đoán" câu nói với độ tin cậy thấp, thực thi sẽ làm sai ý người dùng.
 * Ngưỡng 0,5: đủ thấp để không hỏi lại những câu nghe rõ, đủ cao để chặn
 * những câu nghe nhầm rõ rệt. Không có độ tin cậy (null) thì vẫn chạy như cũ
 * (một số trình duyệt không trả confidence).
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.5;

export interface VoiceAssistantDeps {
  recognition: WebSpeechRecognition;
  tts: TextToSpeech;
  conversation: AiConversationEngine;
  executor: VoiceCommandExecutor;
}

const READ_ONLY_TOOLS: ReadonlySet<ToolName> = new Set(['explain_component', 'get_assembly_status', 'validate_assembly']);

export class VoiceAssistant {
  private commandHistory: CommandLogEntry[] = [];
  /** Phase 14 — nhật ký "đã nghe" (5 câu gần nhất). */
  private heardLog = new VoiceHeardLog();
  /** Phase 14 — lệnh đang chờ người dùng bấm xác nhận (độ tin cậy thấp). */
  private pendingSuggestion: {
    parsed: Extract<ParseResult, { kind: 'tool' }>;
    text: string;
    confidence: number;
    logEntry: VoiceHeardEntry;
  } | null = null;

  constructor(
    private deps: VoiceAssistantDeps,
    private callbacks: VoiceAssistantCallbacks,
  ) {
    this.deps.recognition.onInterim = (text) => {
      this.callbacks.onInterimTranscript(text);
      this.callbacks.onStatus(`Đang nghe: “${text}…”`);
    };
  }

  getCommandHistory(): CommandLogEntry[] {
    return [...this.commandHistory];
  }

  /** Phase 14 — 5 câu nghe được gần nhất + cách app xử lý mỗi câu. */
  getHeardLog(): VoiceHeardEntry[] {
    return this.heardLog.getEntries();
  }

  /** Phase 14 — gợi ý đang chờ xác nhận (null khi không có). */
  getPendingSuggestion(): LowConfidenceSuggestion | null {
    if (!this.pendingSuggestion) return null;
    const { parsed, text, confidence } = this.pendingSuggestion;
    return {
      heardText: text,
      confidence,
      suggestionText: text,
      suggestionLabel: describeAction(parsed.call, parsed.entityName),
    };
  }

  isListening(): boolean {
    return this.deps.recognition.isListening();
  }

  /**
   * Xử lý một câu text (gõ tay hoặc từ STT).
   * @param confidence độ tin cậy recognizer trả về (0..1) — chỉ có với nguồn
   * voice; null = không có / gõ tay. Dưới ngưỡng thì hỏi lại thay vì thực thi.
   */
  async handleText(text: string, source: 'text' | 'voice', confidence: number | null = null): Promise<void> {
    const clean = text.trim();
    if (!clean) return;
    if (source === 'voice') {
      this.callbacks.onUserText(clean);
      this.callbacks.onHeardFinal(clean, confidence);
    }

    // Phase 14 (1c) — nghe không chắc: KHÔNG thực thi lệnh đoán mò. Hỏi lại
    // kèm gợi ý gần nhất; chỉ chạy khi người dùng bấm xác nhận một chạm.
    if (source === 'voice' && confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD) {
      const parsed = parseVoiceCommand(clean, this.callbacks.getParserContext());
      if (parsed.kind === 'tool') {
        const label = describeAction(parsed.call, parsed.entityName);
        const logEntry = this.heardLog.add({
          text: clean,
          confidence,
          outcome: 'asked',
          detail: `Đã gợi ý “${label}” — chờ bạn xác nhận`,
        });
        this.pendingSuggestion = { parsed, text: clean, confidence, logEntry };
        this.emitHeardLog();
        this.callbacks.onSuggestion({
          heardText: clean,
          confidence,
          suggestionText: clean,
          suggestionLabel: label,
        });
        await this.reply(
          `Mình nghe là “${clean}” (độ tin cậy ${Math.round(confidence * 100)}%) — ` +
            `bạn có ý nói “${label}”? Bấm nút bên dưới nếu đúng, hoặc nói lại rõ hơn.`,
        );
        return;
      }
      this.heardLog.add({
        text: clean,
        confidence,
        outcome: 'not-understood',
        detail: 'Nghe không rõ, chưa gợi ý được lệnh nào — hãy nói lại',
      });
      this.emitHeardLog();
      this.callbacks.onSuggestion(null);
      await this.reply(
        `Mình nghe là “${clean}” nhưng độ tin cậy chỉ ${Math.round(confidence * 100)}% ` +
          `nên chưa dám làm gì — bạn nói lại to, rõ hơn được không?`,
      );
      return;
    }

    const parsed = parseVoiceCommand(clean, this.callbacks.getParserContext());
    // Câu mới (gõ hoặc nghe rõ) thì gợi ý cũ hết hiệu lực.
    this.dismissPendingSuggestion();
    await this.executeParsed(parsed, clean, source, confidence);
  }

  /**
   * Phase 14 — người dùng bấm xác nhận gợi ý một chạm: chạy đúng lệnh đã gợi
   * ý (không nghe lại), cập nhật mục nhật ký từ "Đã hỏi lại" thành "Đã thực thi".
   */
  async confirmPendingSuggestion(): Promise<void> {
    const pending = this.pendingSuggestion;
    this.pendingSuggestion = null;
    this.callbacks.onSuggestion(null);
    if (!pending) return;
    // Chạy lệnh đã gợi ý nhưng KHÔNG ghi thêm mục nhật ký mới — cập nhật
    // chính mục "Đã hỏi lại" thành "Đã thực thi" (một câu nói = một mục log).
    await this.executeParsed(pending.parsed, pending.text, 'voice', 1, false);
    pending.logEntry.outcome = 'executed';
    pending.logEntry.detail = `Đã xác nhận và thực thi “${describeAction(pending.parsed.call, pending.parsed.entityName)}”`;
    this.emitHeardLog();
  }

  /** Phase 14 — hủy gợi ý đang chờ (người dùng nói câu khác / gõ lệnh mới). */
  dismissPendingSuggestion(): void {
    this.pendingSuggestion = null;
    this.callbacks.onSuggestion(null);
  }

  private async executeParsed(
    parsed: ParseResult,
    clean: string,
    source: 'text' | 'voice',
    confidence: number | null,
    logHeard = true,
  ): Promise<void> {
    if (parsed.kind === 'unknown') {
      const reply = `${parsed.reason}\nThử: ${SAMPLE_COMMANDS.slice(0, 4).join(' · ')}`;
      this.log({ text: clean, tool: 'unknown', status: 'failed', message: parsed.reason });
      if (source === 'voice' && logHeard) {
        this.heardLog.add({ text: clean, confidence, outcome: 'not-understood', detail: 'Không hiểu câu lệnh' });
        this.emitHeardLog();
      }
      await this.reply(reply);
      return;
    }

    const call: StructuredToolCall = parsed.call;
    if (READ_ONLY_TOOLS.has(call.tool)) {
      const answer = await this.deps.conversation.answerQuestion(clean);
      const reply = answer ?? 'Tôi chưa có thông tin cho câu hỏi này.';
      this.log({ text: clean, tool: call.tool, target: parsed.entityName, status: 'done', message: reply });
      if (source === 'voice' && logHeard) {
        this.heardLog.add({ text: clean, confidence, outcome: 'executed', detail: 'Đã trả lời câu hỏi' });
        this.emitHeardLog();
      }
      await this.reply(reply);
      return;
    }

    // Lệnh hành động: báo "Đang..." trước, chỉ báo xong khi executor hoàn tất.
    const action = describeAction(call, parsed.entityName);
    this.callbacks.onAssistantText(`Đang ${action}…`);
    this.callbacks.onStatus(`Đang ${action}…`);
    const result = await this.deps.executor.execute(call);
    this.log({
      text: clean,
      tool: call.tool,
      target: parsed.entityName,
      status: result.ok ? 'done' : 'rejected',
      message: result.message,
    });
    if (source === 'voice' && logHeard) {
      this.heardLog.add({
        text: clean,
        confidence,
        outcome: 'executed',
        detail: result.ok ? `Đã thực thi: ${action}` : 'Lệnh bị từ chối — xem lý do bên dưới',
      });
      this.emitHeardLog();
    }
    this.callbacks.onStatus(result.ok ? 'Sẵn sàng nghe lệnh.' : 'Lệnh bị từ chối — xem lý do bên dưới.');
    await this.reply(result.message);
  }

  /** Bật/tắt micro. Lỗi quyền / không hỗ trợ được báo rõ, không giả vờ nghe được. */
  async toggleListening(): Promise<void> {
    if (this.deps.recognition.isListening()) {
      this.deps.recognition.stopListening();
      this.callbacks.onMicState('idle');
      this.callbacks.onStatus('Đã dừng nghe.');
      return;
    }
    if (!this.deps.recognition.isSupported()) {
      this.callbacks.onMicState('unsupported');
      const message =
        'Trình duyệt này không hỗ trợ nhận giọng nói (Web Speech API) — hãy dùng Chrome hoặc Edge trên máy tính để nói tiếng Việt. Bạn vẫn có thể gõ lệnh vào ô chat.';
      this.callbacks.onStatus('Micro: trình duyệt không hỗ trợ.');
      await this.reply(message);
      return;
    }
    this.callbacks.onMicState('listening');
    this.callbacks.onStatus('Đang nghe… hãy nói câu lệnh tiếng Việt.');
    try {
      const result = await this.deps.recognition.startListening();
      this.callbacks.onMicState('idle');
      this.callbacks.onStatus('Đã nghe xong.');
      if (result.transcript) {
        await this.handleText(result.transcript, 'voice', result.confidence);
      }
    } catch (error) {
      this.callbacks.onMicState('idle');
      const message = error instanceof Error ? error.message : 'Nhận giọng nói lỗi — hãy thử lại.';
      if (message.includes('từ chối quyền micro')) {
        this.callbacks.onMicState('denied');
      }
      this.callbacks.onStatus('Micro: lỗi — xem thông báo bên dưới.');
      await this.reply(message.replace('[SpeechRecognition] ', ''));
    }
  }

  private emitHeardLog(): void {
    this.callbacks.onHeardLog(this.heardLog.getEntries());
  }

  private log(entry: Omit<CommandLogEntry, 'at'>): void {
    const full: CommandLogEntry = { ...entry, at: Date.now() };
    this.commandHistory.push(full);
    if (this.commandHistory.length > 100) this.commandHistory.splice(0, this.commandHistory.length - 100);
    this.callbacks.onCommandLog(full);
  }

  private async reply(text: string): Promise<void> {
    this.callbacks.onAssistantText(text);
    if (this.callbacks.isSpeakEnabled()) {
      await this.deps.tts.speak(text);
    }
  }
}
