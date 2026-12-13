/**
 * AI Provider Abstraction (Phase 4, master prompt §22) — interface nhà cung cấp AI
 * có thể thay đổi (Gemini chính + Groq dự phòng theo quyết định trước đây).
 *
 * QUY TẮC CỨNG: KHÔNG wire key thật, KHÔNG gọi API, KHÔNG đưa key vào
 * frontend/repo. Mọi provider cloud ở trạng thái CHƯA CẤU HÌNH: ask() reject với
 * thông báo rõ ràng, không gọi mạng, không tốn chi phí. Mặc định chạy provider
 * local (command engine + conversation engine chạy ngay trong trình duyệt).
 *
 * Cấu hình sau này (khi chủ phê duyệt): key nằm trong biến môi trường của SERVER
 * (backend proxy), không bao giờ nhập key vào trình duyệt; lúc đó mới implement
 * GeminiProvider/GroqProvider gọi qua backend proxy rồi đăng ký vào registry.
 */

export type AiProviderId = 'local' | 'gemini' | 'groq';

export interface AiProviderInfo {
  id: AiProviderId;
  displayName: string;
  /** true khi provider đã cấu hình xong và dùng được. */
  configured: boolean;
  /** Dòng trạng thái hiển thị trong Settings + panel AI. */
  statusText: string;
}

export interface AiProvider {
  readonly id: AiProviderId;
  getInfo(): AiProviderInfo;
  /**
   * Gửi câu hỏi tới nhà cung cấp. Provider chưa cấu hình phải reject với thông báo
   * rõ ràng, không gọi mạng. Provider local trả lời bằng Conversation Engine.
   */
  ask(question: string): Promise<string>;
}

/** Dòng trạng thái hiển thị khi chưa có AI API nào được cấu hình. */
export const AI_NOT_CONFIGURED_TEXT =
  'AI API chưa cấu hình — đang chạy chế độ lệnh local (không cần API key, không gọi mạng, không tốn chi phí). ' +
  'Để dùng Gemini (chính) / Groq (dự phòng) sau này: cấu hình key trong biến môi trường của server, không nhập key vào trình duyệt.';

/** Provider local — trả lời bằng engine chạy ngay trong trình duyệt (mặc định). */
export class LocalAiProvider implements AiProvider {
  readonly id: AiProviderId = 'local';

  constructor(private answerLocally: (question: string) => Promise<string>) {}

  getInfo(): AiProviderInfo {
    return {
      id: 'local',
      displayName: 'Lệnh local (không cần API)',
      configured: true,
      statusText: 'Đang chạy chế độ lệnh local — hiểu lệnh tiếng Việt và trả lời theo dữ liệu registry thật.',
    };
  }

  ask(question: string): Promise<string> {
    return this.answerLocally(question);
  }
}

/** Provider cloud chưa cấu hình — mọi lời gọi đều bị từ chối rõ ràng, không gọi mạng. */
export class UnconfiguredCloudProvider implements AiProvider {
  constructor(
    readonly id: 'gemini' | 'groq',
    private displayName: string,
    private setupHint: string,
  ) {}

  getInfo(): AiProviderInfo {
    return {
      id: this.id,
      displayName: this.displayName,
      configured: false,
      statusText: `${this.displayName} chưa cấu hình — ${this.setupHint}`,
    };
  }

  ask(_question: string): Promise<string> {
    return Promise.reject(
      new Error(
        `[AI Provider] ${this.displayName} chưa cấu hình — ${this.setupHint} ` +
          'Hiện chỉ dùng được chế độ lệnh local.',
      ),
    );
  }
}

export class AiProviderRegistry {
  private providers = new Map<AiProviderId, AiProvider>();
  private activeId: AiProviderId = 'local';

  constructor(answerLocally: (question: string) => Promise<string>) {
    this.providers.set('local', new LocalAiProvider(answerLocally));
    this.providers.set(
      'gemini',
      new UnconfiguredCloudProvider(
        'gemini',
        'Gemini (chính)',
        'chưa có API key trên server; cần phê duyệt chi phí trước khi cấu hình.',
      ),
    );
    this.providers.set(
      'groq',
      new UnconfiguredCloudProvider(
        'groq',
        'Groq (dự phòng)',
        'chưa có API key trên server; chỉ dùng khi Gemini lỗi.',
      ),
    );
  }

  list(): AiProviderInfo[] {
    return [...this.providers.values()].map((p) => p.getInfo());
  }

  getActive(): AiProvider {
    return this.providers.get(this.activeId) ?? this.providers.get('local')!;
  }

  getActiveId(): AiProviderId {
    return this.activeId;
  }

  /**
   * Đổi provider đang dùng. Provider cloud chưa cấu hình → từ chối, giữ nguyên
   * provider local (fail closed: không bao giờ rơi vào trạng thái "đang chờ AI"
   * mà không có engine trả lời).
   */
  setActive(id: AiProviderId): boolean {
    const provider = this.providers.get(id);
    if (!provider) return false;
    if (!provider.getInfo().configured) return false;
    this.activeId = id;
    return true;
  }

  /** Dòng trạng thái chung hiển thị trong Settings + panel AI. */
  getStatusText(): string {
    const active = this.getActive().getInfo();
    if (active.id === 'local') return AI_NOT_CONFIGURED_TEXT;
    return active.statusText;
  }
}
