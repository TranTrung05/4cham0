/**
 * Speech Recognition — nhận giọng nói tiếng Việt qua Web Speech API (Phase 4, master prompt §18).
 * Đã implement thật từ Phase 4: SpeechRecognition / webkitSpeechRecognition,
 * lang 'vi-VN', kết quả cuối (final) trả về transcript + confidence; kết quả tạm
 * (interim) báo qua callback để hiển thị "đang nghe...".
 *
 * Trung thực về giới hạn (không giả vờ nghe được):
 * - Trình duyệt không hỗ trợ → isSupported() = false, startListening() reject với
 *   thông báo rõ ràng (Firefox/Safari chưa hỗ trợ Web Speech API).
 * - Chưa cấp quyền micro → lỗi 'not-allowed' → thông báo hướng dẫn cấp quyền.
 * - Không nghe thấy giọng nói → lỗi 'no-speech'.
 * - Chrome gửi âm thanh lên máy chủ Google để nhận dạng → cần mạng (lỗi 'network'
 *   khi mất mạng).
 * - File này chỉ chạy trong trình duyệt; import trong Node an toàn (không chạm
 *   window ở top-level).
 */

export interface VoiceRecognitionResult {
  transcript: string;
  confidence: number;
}

export interface VoiceRecognition {
  /** Trình duyệt có hỗ trợ nhận giọng nói không. */
  isSupported(): boolean;
  /** Bắt đầu nghe (một lần). Resolve khi có kết quả cuối. */
  startListening(): Promise<VoiceRecognitionResult>;
  /** Dừng nghe. */
  stopListening(): void;
  /** Đang nghe hay không. */
  isListening(): boolean;
}

/** Kiểu tối thiểu của Web Speech API (TS DOM lib không có webkitSpeechRecognition). */
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}
interface SpeechRecognitionEventLike extends Event {
  results: SpeechRecognitionResultListLike;
}
interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}
interface SpeechRecognitionConstructorLike {
  new (): SpeechRecognitionLike;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  }
}

function errorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Trình duyệt đã từ chối quyền micro — hãy bấm biểu tượng micro trên thanh địa chỉ, cho phép micro cho trang này rồi thử lại.';
    case 'no-speech':
      return 'Không nghe thấy giọng nói — hãy nói to, rõ hơn, gần micro hơn rồi thử lại.';
    case 'audio-capture':
      return 'Không tìm thấy micro trên máy — hãy kiểm tra micro đã cắm/bật chưa rồi thử lại.';
    case 'network':
      return 'Nhận giọng nói cần mạng (Chrome gửi âm thanh lên máy chủ để nhận dạng) — hãy kiểm tra kết nối mạng rồi thử lại.';
    case 'aborted':
      return 'Đã dừng nghe.';
    default:
      return `Nhận giọng nói lỗi (${code}) — hãy thử lại.`;
  }
}

import type { ContinuousRecognitionSession } from './continuousVoice';

export class WebSpeechRecognition implements VoiceRecognition {
  private recognition: SpeechRecognitionLike | null = null;
  private listening = false;
  /** Callback nhận transcript tạm (interim) để hiển thị "đang nghe...". */
  onInterim: ((text: string) => void) | null = null;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    );
  }

  startListening(): Promise<VoiceRecognitionResult> {
    if (!this.isSupported()) {
      return Promise.reject(
        new Error(
          'Trình duyệt này không hỗ trợ nhận giọng nói (Web Speech API) — hãy dùng Chrome hoặc Edge trên máy tính để nói tiếng Việt.',
        ),
      );
    }
    if (this.listening) {
      return Promise.reject(new Error('Đang nghe rồi — hãy nói câu lệnh rồi đợi kết quả.'));
    }
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      return Promise.reject(new Error('Trình duyệt này không hỗ trợ nhận giọng nói (Web Speech API).'));
    }
    const recognition = new Ctor();
    recognition.lang = 'vi-VN';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    this.recognition = recognition;
    this.listening = true;

    return new Promise<VoiceRecognitionResult>((resolve, reject) => {
      let settled = false;
      const settleOk = (result: VoiceRecognitionResult): void => {
        if (settled) return;
        settled = true;
        this.listening = false;
        resolve(result);
      };
      const settleErr = (error: Error): void => {
        if (settled) return;
        settled = true;
        this.listening = false;
        reject(error);
      };
      recognition.onresult = (event) => {
        const results = event.results;
        let interim = '';
        for (let i = 0; i < results.length; i++) {
          const result = results[i];
          const alt = result[0];
          if (!alt) continue;
          if (result.isFinal) {
            settleOk({ transcript: alt.transcript.trim(), confidence: alt.confidence });
            return;
          }
          interim += alt.transcript;
        }
        if (interim.trim()) this.onInterim?.(interim.trim());
      };
      recognition.onerror = (event) => {
        settleErr(new Error(`[SpeechRecognition] ${errorMessage(event.error)}`));
      };
      recognition.onend = () => {
        this.listening = false;
        if (!settled) {
          settleErr(
            new Error('[SpeechRecognition] Không nghe thấy giọng nói — hãy bấm Micro rồi nói rõ câu lệnh.'),
          );
        }
      };
      try {
        recognition.start();
      } catch (error) {
        settleErr(
          error instanceof Error
            ? error
            : new Error('[SpeechRecognition] Không khởi động được nhận giọng nói.'),
        );
      }
    });
  }

  stopListening(): void {
    this.listening = false;
    try {
      this.recognition?.stop();
    } catch {
      // Đã dừng rồi — bỏ qua.
    }
    this.recognition = null;
  }

  isListening(): boolean {
    return this.listening;
  }
}

/**
 * Tạo một phiên nhận dạng LIÊN TỤC (continuous=true) cho mic luôn mở (Phase 13).
 * Trả null khi trình duyệt không hỗ trợ Web Speech API. Chỉ gọi trong trình
 * duyệt; import trong Node an toàn (không chạm window ở top-level).
 */
export function createContinuousRecognitionSession(): ContinuousRecognitionSession | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = 'vi-VN';
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;
  return recognition as unknown as ContinuousRecognitionSession;
}
