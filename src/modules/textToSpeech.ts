/**
 * Text-to-Speech — đọc to câu trả lời bằng giọng tiếng Việt (Phase 4, master prompt §18).
 * Implement THẬT qua SpeechSynthesis: ưu tiên voice có lang bắt đầu bằng 'vi'
 * (vi-VN), fallback voice mặc định của trình duyệt khi máy không có voice Việt.
 * Có bật/tắt trong Cài đặt (speakResponses) — VoiceAssistant chỉ gọi speak khi bật.
 *
 * Trung thực về giới hạn: voice Việt có hay không tùy máy/trình duyệt (Windows +
 * Edge/Chrome thường có Microsoft An / HoaiMy...); nếu không có voice Việt thì vẫn
 * đọc bằng voice mặc định và báo rõ trong console, không giả vờ là giọng Việt.
 * File này chỉ chạy trong trình duyệt; import trong Node an toàn.
 */

export class TextToSpeech {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  /** Voice tiếng Việt tốt nhất trên máy (ưu tiên vi-VN), null nếu máy không có. */
  getVietnameseVoice(): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
      null
    );
  }

  listVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices();
  }

  /** Đọc một câu. Resolve khi đọc xong hoặc khi lỗi/không hỗ trợ (không reject để không vỡ luồng chat). */
  async speak(text: string): Promise<void> {
    if (!this.isSupported()) return;
    const clean = text.trim();
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      await this.waitForVoices();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'vi-VN';
      const voice = this.getVietnameseVoice();
      if (voice) {
        utterance.voice = voice;
      } else {
        console.info('[TextToSpeech] Máy không có voice tiếng Việt — đọc bằng voice mặc định.');
      }
      utterance.rate = 1;
      utterance.pitch = 1;
      await new Promise<void>((resolve) => {
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
        // Phòng trường hợp onend không bắn (một số trình duyệt khi tab nền): timeout an toàn.
        window.setTimeout(resolve, Math.max(5000, clean.length * 120));
      });
    } catch {
      // TTS lỗi thì chỉ bỏ qua việc đọc — câu trả lời vẫn hiển thị trong panel.
    }
  }

  stop(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Bỏ qua.
    }
  }

  isSpeaking(): boolean {
    if (!this.isSupported()) return false;
    return window.speechSynthesis.speaking;
  }

  /** Đợi danh sách voice nạp xong (Chrome nạp bất đồng bộ sau sự kiện voiceschanged). */
  private waitForVoices(): Promise<void> {
    if (!this.isSupported()) return Promise.resolve();
    if (window.speechSynthesis.getVoices().length > 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        resolve();
      };
      window.speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
      window.setTimeout(finish, 1000);
    });
  }
}
