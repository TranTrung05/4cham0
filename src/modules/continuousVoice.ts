/**
 * Continuous Voice — mic luôn mở (Phase 13).
 *
 * Lớp nghe liên tục bọc quanh Web Speech API với continuous=true: bật một lần
 * (trong lần bấm của người dùng — trình duyệt yêu cầu cử chỉ người dùng +
 * quyền micro ở lần bật đầu), mic nghe liên tục cho tới khi bấm lại để tắt.
 *
 * Máy trạng thái: off → starting → listening → hearing (đang nhận giọng) →
 * listening …; error là trạng thái cuối (không tự khởi động lại).
 *
 * Trung thực về trạng thái thật (không chỉ vị trí toggle):
 * - Chrome tự dừng recognition sau một khoảng lặng (bắn onend) → tự mở phiên
 *   mới ngay khi còn bật, nên mic vẫn "luôn mở" dù phiên cũ đã kết thúc.
 * - Bị từ chối quyền (not-allowed / service-not-allowed) → trạng thái error,
 *   KHÔNG khởi động lại (tránh vòng lặp xin quyền), nút chuyển về TẮT.
 * - Im lặng (no-speech) là chuyện thường khi mic luôn mở: chỉ mở phiên mới, không tính lỗi.
 * - Lỗi mạng → thử lại tối đa maxRetries lần với backoff, hết lượt mới chuyển error;
 *   nghe được giọng thì bộ đếm về 0; bấm tắt hủy ngay mọi lần thử lại.
 * - Trình duyệt không hỗ trợ → error kind 'unsupported', không thử mở phiên.
 *
 * Module thuần (không chạm window ở top-level): phiên recognition được tạo qua
 * factory do AppShell truyền vào (createContinuousRecognitionSession), nên
 * unit test được bằng Node với phiên giả — không cần trình duyệt/micro thật.
 * Mọi câu cuối (final) đều đẩy qua callback onFinal để VoiceAssistant xử lý
 * bằng đúng đường handleText cũ (Intent Parser + Executor, Phase 4).
 */

export type ContinuousMicState = 'off' | 'starting' | 'listening' | 'hearing' | 'error';

export type ContinuousMicErrorKind = 'unsupported' | 'denied' | 'device' | 'retryable' | 'unknown';

export interface ContinuousMicStateDetail {
  kind?: ContinuousMicErrorKind;
  /** Thông báo ngắn gọn để hiển thị ở dòng trạng thái (nếu có). */
  message?: string;
  /** Số lần đã thử lại (khi đang trong backoff). */
  retryCount?: number;
}

export interface ContinuousVoiceCallbacks {
  /**
   * Một câu cuối (final) đã nhận dạng xong — đẩy vào VoiceAssistant.handleText.
   * Phase 14: kèm độ tin cậy recognizer trả về (0..1; null khi API không cho
   * — Chrome thường cho, nhưng không được coi là chắc chắn).
   */
  onFinal(text: string, confidence: number | null): void;
  /** Transcript tạm (interim) — hiển thị trực tiếp "đang nghe: …". */
  onInterim(text: string): void;
  /** Trạng thái thật của mic thay đổi (để đồng bộ nút topbar + panel AI). */
  onState(state: ContinuousMicState, detail: ContinuousMicStateDetail): void;
  /** Thông báo lỗi đầy đủ để hiển thị trong panel AI (chỉ khi lỗi cuối). */
  onErrorMessage(message: string): void;
}

/** Kiểu tối thiểu của một kết quả nhận dạng (đủ cho cả API thật lẫn phiên giả). */
export interface ContinuousRecognitionAlternative {
  transcript: string;
  /** Độ tin cậy của phương án này (0..1); Web Speech API có thể không cho. */
  confidence?: number;
}
export interface ContinuousRecognitionResultItem {
  isFinal: boolean;
  length: number;
  0: ContinuousRecognitionAlternative;
}
export interface ContinuousRecognitionResultList {
  length: number;
  [index: number]: ContinuousRecognitionResultItem;
}
export interface ContinuousRecognitionResultEvent {
  /**
   * Chrome (continuous=true) trả lại MỌI câu từ đầu phiên trong `results`; `resultIndex` là
   * câu đầu tiên vừa thay đổi. Câu trước đó đã xử lý rồi, đọc lại là chạy lệnh hai lần.
   */
  resultIndex?: number;
  results: ContinuousRecognitionResultList;
}
export interface ContinuousRecognitionErrorEvent {
  error: string;
}

/** Một phiên recognition liên tục (continuous=true). */
export interface ContinuousRecognitionSession {
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: ContinuousRecognitionResultEvent) => void) | null;
  onerror: ((event: ContinuousRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

/** Tạo một phiên mới; trả null khi trình duyệt không hỗ trợ. */
export type ContinuousRecognitionFactory = () => ContinuousRecognitionSession | null;

export interface ContinuousVoiceOptions {
  /** Số lần thử lại tối đa khi lỗi tạm thời (mặc định 3). */
  maxRetries?: number;
  /** Độ trễ cơ sở cho backoff thử lại, nhân với số lần đã thử (mặc định 800ms). */
  retryBaseDelayMs?: number;
  /** Khoảng lặng sau transcript tạm thì quay về 'listening' (mặc định 1500ms). */
  hearingQuietMs?: number;
}

export const CONTINUOUS_MIC_UNSUPPORTED_MESSAGE =
  'Trình duyệt này không hỗ trợ nhận diện giọng nói (Web Speech API) — hãy dùng Chrome hoặc Edge trên máy tính để nói tiếng Việt. Bạn vẫn có thể gõ lệnh vào ô chat.';

export const CONTINUOUS_MIC_DENIED_MESSAGE =
  'Trình duyệt đã từ chối quyền micro — hãy bấm biểu tượng micro/khóa trên thanh địa chỉ, chọn “Cho phép micro” cho trang này rồi bấm nút Mic để bật lại.';

export const CONTINUOUS_MIC_DEVICE_MESSAGE =
  'Không tìm thấy micro trên máy — hãy kiểm tra micro đã cắm/bật chưa rồi bấm nút Mic để bật lại.';

export function continuousMicExhaustedMessage(code: string): string {
  if (code === 'network') {
    return 'Nhận giọng nói cần mạng (Chrome gửi âm thanh lên máy chủ Google để nhận dạng) — hãy kiểm tra kết nối mạng rồi bấm nút Mic để bật lại.';
  }
  return 'Không nghe thấy giọng nói sau nhiều lần thử — hãy nói to, rõ hơn, gần micro hơn rồi bấm nút Mic để bật lại.';
}

export const CONTINUOUS_MIC_UNKNOWN_MESSAGE =
  'Nhận giọng nói lỗi — hãy bấm nút Mic để bật lại.';

/** Trạng thái hiển thị của chấm đỏ (indicator) theo trạng thái mic thật. */
export interface MicIndicator {
  /** Màu chấm: đỏ = đang nghe, xám = tắt, hổ phách = đang mở/lỗi. */
  dot: 'red' | 'grey' | 'amber';
  /** Nhịp nhấp nháy: nhanh khi đang nhận giọng, chậm khi đang nghe, không nháy khi tắt/lỗi. */
  pulse: 'none' | 'slow' | 'fast';
  /** Chữ trạng thái đọc được trực tiếp (không chỉ tooltip). */
  label: string;
}

export function micIndicatorForState(state: ContinuousMicState): MicIndicator {
  switch (state) {
    case 'listening':
      return { dot: 'red', pulse: 'slow', label: 'Đang nghe' };
    case 'hearing':
      return { dot: 'red', pulse: 'fast', label: 'Đang nghe' };
    case 'starting':
      return { dot: 'amber', pulse: 'slow', label: 'Đang mở mic…' };
    case 'error':
      return { dot: 'amber', pulse: 'none', label: 'Mic lỗi' };
    default:
      return { dot: 'grey', pulse: 'none', label: 'Mic tắt' };
  }
}

/** Hậu tố class CSS cho chấm đỏ (.mic-dot + hậu tố) theo trạng thái mic thật. */
export function micDotClassSuffix(state: ContinuousMicState): string {
  switch (state) {
    case 'listening':
      return ' mic-dot-live';
    case 'hearing':
      return ' mic-dot-hearing';
    case 'starting':
      return ' mic-dot-starting';
    case 'error':
      return ' mic-dot-error';
    default:
      return '';
  }
}

const RETRYABLE_ERRORS: ReadonlySet<string> = new Set(['network']);
/** Chrome luôn bắn onend sau no-speech; quá thời gian này mà chưa có thì tự mở phiên mới. */
const QUIET_RESTART_FALLBACK_MS = 1500;

export class ContinuousVoice {
  private enabled = false;
  private state: ContinuousMicState = 'off';
  private session: ContinuousRecognitionSession | null = null;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private hearingTimer: ReturnType<typeof setTimeout> | null = null;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  /** Câu cuối đã đẩy đi trong phiên hiện tại, theo vị trí (cùng vị trí, khác chữ thì là câu mới). */
  private deliveredFinals = new Map<number, string>();
  private lastEmittedState: ContinuousMicState | null = null;
  private lastEmittedMessage: string | undefined = undefined;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly hearingQuietMs: number;

  constructor(
    private factory: ContinuousRecognitionFactory,
    private callbacks: ContinuousVoiceCallbacks,
    options: ContinuousVoiceOptions = {},
  ) {
    this.maxRetries = options.maxRetries ?? 3;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 800;
    this.hearingQuietMs = options.hearingQuietMs ?? 1500;
  }

  /** Mic luôn mở có đang bật không (người dùng đã bật và chưa tắt / chưa lỗi cuối). */
  isEnabled(): boolean {
    return this.enabled;
  }

  getState(): ContinuousMicState {
    return this.state;
  }

  getRetryCount(): number {
    return this.retryCount;
  }

  /** Bật mic luôn mở — phải gọi trong lần bấm của người dùng (lần đầu trình duyệt hỏi quyền micro). */
  enable(): void {
    if (this.enabled) return;
    this.enabled = true;
    this.retryCount = 0;
    this.startSession();
  }

  /** Tắt mic luôn mở — dừng phiên hiện tại và hủy ngay mọi lần thử lại đang chờ. */
  disable(): void {
    this.enabled = false;
    this.clearRetryTimer();
    this.clearQuietTimer();
    this.clearHearingTimer();
    this.stopSession();
    if (this.state !== 'off') this.setState('off');
  }

  private startSession(): void {
    if (!this.enabled) return;
    const session = this.factory();
    if (!session) {
      this.fail('unsupported', CONTINUOUS_MIC_UNSUPPORTED_MESSAGE);
      return;
    }
    this.session = session;
    this.deliveredFinals = new Map();
    this.setState('starting');
    session.onresult = (event) => this.handleResult(session, event);
    session.onerror = (event) => this.handleError(session, event.error);
    session.onend = () => this.handleEnd(session);
    session.onstart = () => {
      if (this.enabled && this.session === session && this.state === 'starting') {
        this.setState('listening');
      }
    };
    try {
      session.start();
    } catch {
      this.handleError(session, 'unknown');
    }
  }

  private handleResult(session: ContinuousRecognitionSession, event: ContinuousRecognitionResultEvent): void {
    if (!this.enabled || this.session !== session) return;
    const results = event.results;
    let interim = '';
    const finals: Array<{ text: string; confidence: number | null }> = [];
    const from = typeof event.resultIndex === 'number' && event.resultIndex >= 0 ? event.resultIndex : 0;
    for (let i = from; i < results.length; i++) {
      const result = results[i];
      if (!result) continue;
      const alt = result[0];
      if (!alt) continue;
      const text = alt.transcript.trim();
      if (!text) continue;
      if (result.isFinal) {
        if (this.deliveredFinals.get(i) === text) continue;
        this.deliveredFinals.set(i, text);
        const conf = typeof alt.confidence === 'number' && Number.isFinite(alt.confidence) ? alt.confidence : null;
        finals.push({ text, confidence: conf });
      } else interim += alt.transcript;
    }
    // Nghe được giọng: kết nối đang tốt, lần lỗi mạng sau được thử lại đủ lượt.
    if (interim.trim() || finals.length > 0) this.retryCount = 0;
    if (interim.trim()) {
      this.callbacks.onInterim(interim.trim());
      this.setState('hearing');
      this.resetHearingTimer();
    }
    for (const final of finals) {
      this.clearHearingTimer();
      this.setState('listening');
      this.callbacks.onFinal(final.text, final.confidence);
    }
  }

  private handleError(session: ContinuousRecognitionSession, code: string): void {
    if (!this.enabled || this.session !== session) return;
    this.clearHearingTimer();
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      // Quyền bị từ chối: lỗi cuối, KHÔNG khởi động lại (tránh vòng lặp xin quyền).
      this.session = null;
      this.fail('denied', CONTINUOUS_MIC_DENIED_MESSAGE);
      return;
    }
    if (code === 'audio-capture') {
      this.session = null;
      this.fail('device', CONTINUOUS_MIC_DEVICE_MESSAGE);
      return;
    }
    if (code === 'no-speech') {
      // Im lặng vài giây: Chrome kết thúc phiên (onend ngay sau) — mở phiên mới, mic vẫn bật.
      this.clearQuietTimer();
      this.quietTimer = setTimeout(() => {
        this.quietTimer = null;
        if (this.enabled && this.session === session) {
          this.session = null;
          this.startSession();
        }
      }, QUIET_RESTART_FALLBACK_MS);
      return;
    }
    if (code === 'aborted') {
      // Phiên bị hủy ngoài ý muốn trong khi còn bật → mở phiên mới (như onend).
      this.session = null;
      this.startSession();
      return;
    }
    if (RETRYABLE_ERRORS.has(code)) {
      this.session = null;
      if (this.retryCount < this.maxRetries) {
        this.retryCount += 1;
        const delay = this.retryBaseDelayMs * this.retryCount;
        const message = `Nhận dạng bị gián đoạn — đang thử lại lần ${this.retryCount}/${this.maxRetries}…`;
        this.setState('starting', { message, retryCount: this.retryCount });
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          if (this.enabled) this.startSession();
        }, delay);
        return;
      }
      this.fail('retryable', continuousMicExhaustedMessage(code));
      return;
    }
    this.session = null;
    this.fail('unknown', CONTINUOUS_MIC_UNKNOWN_MESSAGE);
  }

  private handleEnd(session: ContinuousRecognitionSession): void {
    if (!this.enabled || this.session !== session) return;
    // Đang chờ thử lại theo backoff thì để timer đó mở phiên mới (tránh mở trùng).
    if (this.retryTimer !== null) return;
    this.clearQuietTimer();
    // Chrome tự dừng recognition sau khoảng lặng → mở phiên mới ngay để mic luôn mở.
    this.session = null;
    this.startSession();
  }

  /** Lỗi cuối: dừng hẳn (không khởi động lại), nút chuyển về TẮT + chấm hổ phách. */
  private fail(kind: ContinuousMicErrorKind, message: string): void {
    this.enabled = false;
    this.clearRetryTimer();
    this.clearQuietTimer();
    this.clearHearingTimer();
    this.stopSession();
    this.setState('error', { kind, message });
    this.callbacks.onErrorMessage(message);
  }

  private stopSession(): void {
    const session = this.session;
    this.session = null;
    if (!session) return;
    try {
      session.stop();
    } catch {
      // Phiên đã dừng rồi — bỏ qua.
    }
  }

  private setState(state: ContinuousMicState, detail: ContinuousMicStateDetail = {}): void {
    const changed = state !== this.state || detail.message !== this.lastEmittedMessage;
    this.state = state;
    if (!changed && this.lastEmittedState === state) return;
    this.lastEmittedState = state;
    this.lastEmittedMessage = detail.message;
    this.callbacks.onState(state, detail);
  }

  private resetHearingTimer(): void {
    this.clearHearingTimer();
    this.hearingTimer = setTimeout(() => {
      this.hearingTimer = null;
      if (this.enabled && this.state === 'hearing') this.setState('listening');
    }, this.hearingQuietMs);
  }

  private clearHearingTimer(): void {
    if (this.hearingTimer !== null) {
      clearTimeout(this.hearingTimer);
      this.hearingTimer = null;
    }
  }

  private clearQuietTimer(): void {
    if (this.quietTimer !== null) {
      clearTimeout(this.quietTimer);
      this.quietTimer = null;
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }
}
