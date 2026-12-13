/**
 * AI Conversation Engine — trò chuyện hiểu ngữ cảnh (Phase 4, master prompt §18).
 * Đã implement thật từ Phase 4: trả lời dựa trên DỮ LIỆU THẬT — mô hình hiện
 * tại, linh kiện đang chọn, trạng thái lắp ráp, lỗi từ Validation Engine, lịch sử
 * thao tác gần đây. Không gọi API, không cần key (chạy qua LocalAiProvider).
 *
 * - Hỏi về linh kiện → trả lời từ description + connector + compatibleWith +
 *   trạng thái thật trong registry.
 * - Hỏi "còn thiếu linh kiện nào" / "lắp đúng chưa" → chạy validation thật và trả
 *   lời theo kết quả.
 * - Dữ liệu không có (vd: linh kiện chưa có mô tả) → nói rõ chưa có thông tin,
 *   KHÔNG tự bịa thông số kỹ thuật.
 * - Câu là lệnh điều khiển (chọn/phóng to/xoay...) thì answerQuestion() trả null
 *   để VoiceAssistant chuyển cho VoiceCommandExecutor; ask() (interface cũ) giữ
 *   lại để tương thích và trả lời bằng gợi ý chuyển lệnh.
 */
import type { ComponentSpec, ModelId } from '../core/types';
import type { AssemblyValidationReport } from './assemblyValidation';
import { MODEL_DEFINITIONS } from '../models/registry';
import { parseVoiceCommand, SAMPLE_COMMANDS, type ParserContext } from './intentParser';
import { getPrerequisites } from './smartSnap';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
  at: number;
}

export interface AiConversation {
  /** Hỏi về mô hình/linh kiện. */
  ask(question: string): Promise<string>;
  getHistory(): ConversationTurn[];
  clearHistory(): void;
}

/** Dữ liệu thật mà engine được đọc (do AppShell cung cấp, không tự đoán). */
export interface ConversationContext {
  getCurrentModelId(): ModelId | null;
  getCurrentModelName(): string | null;
  getSelectedId(): string | null;
  getSelectedSpec(): ComponentSpec | null;
  isSelectedAssembled(): boolean | null;
  getAssemblySummary(): {
    assembled: number;
    total: number;
    percent: number;
    missingNames: string[];
    nextName: string | null;
    nextId: string | null;
  };
  /** Chạy Validation Engine thật cho mô hình đang mở (null khi chưa mở mô hình). */
  getValidationReport(): AssemblyValidationReport | null;
  listComponents(): Array<{ spec: ComponentSpec; assembled: boolean; visible: boolean }>;
  getRecentActions(): string[];
}

function joinNames(names: string[]): string {
  return names.map((n) => `“${n}”`).join(', ');
}

export class AiConversationEngine implements AiConversation {
  private history: ConversationTurn[] = [];

  constructor(private context: ConversationContext) {}

  /**
   * Trả lời câu HỎI. Trả null khi câu này là lệnh điều khiển (để VoiceAssistant
   * chuyển cho executor) hoặc khi không có mô hình nào đang mở.
   */
  async answerQuestion(question: string): Promise<string | null> {
    const text = question.trim();
    if (!text) return null;
    const ctx: ParserContext = {
      currentModelId: this.context.getCurrentModelId(),
      selectedId: this.context.getSelectedId(),
    };
    const parsed = parseVoiceCommand(text, ctx);
    if (parsed.kind === 'tool') {
      switch (parsed.call.tool) {
        case 'explain_component': {
          const spec = parsed.call.componentId
            ? this.findSpec(parsed.call.componentId)
            : this.context.getSelectedSpec();
          return spec ? this.explainSpec(spec) : 'Tôi chưa xác định được linh kiện bạn hỏi — hãy nói rõ tên linh kiện hoặc chọn linh kiện trước.';
        }
        case 'get_assembly_status':
          return this.answerAssemblyStatus(parsed.call.detail ?? 'summary');
        case 'validate_assembly':
          return this.answerValidation();
        default:
          // Lệnh điều khiển — không phải câu hỏi.
          return null;
      }
    }

    const lower = text.toLowerCase();
    if (lower.startsWith('xin chào') || lower.startsWith('chào') || lower.startsWith('hello') || lower === 'hi') {
      return (
        'Xin chào! Tôi là trợ lý AI của SpaceMotion, đang chạy chế độ lệnh local. ' +
        'Bạn có thể hỏi về linh kiện (“CPU có chức năng gì?”), hỏi tiến độ (“Còn thiếu linh kiện nào?”), ' +
        'hoặc ra lệnh (“Phóng to CPU”, “Hoàn thiện mô hình”).'
      );
    }
    if (lower.includes('giúp') || lower.includes('lệnh nào') || lower.includes('làm được gì') || lower.includes('hướng dẫn sử dụng')) {
      return `Tôi làm được các lệnh sau:\n${SAMPLE_COMMANDS.join('\n')}\nBạn cũng có thể hỏi “linh kiện này có chức năng gì” khi đang chọn một linh kiện.`;
    }
    return (
      `Tôi chưa hiểu câu “${text}”. Tôi chỉ trả lời theo dữ liệu mô hình thật và thực hiện lệnh điều khiển — thử một trong các câu mẫu:\n` +
      SAMPLE_COMMANDS.slice(0, 4).join('\n')
    );
  }

  async ask(question: string): Promise<string> {
    this.history.push({ role: 'user', text: question, at: Date.now() });
    const answer =
      (await this.answerQuestion(question)) ??
      'Câu này là lệnh điều khiển — tôi đã chuyển cho bộ thực thi lệnh (xem lịch sử lệnh bên dưới).';
    this.history.push({ role: 'assistant', text: answer, at: Date.now() });
    if (this.history.length > 50) this.history.splice(0, this.history.length - 50);
    return answer;
  }

  getHistory(): ConversationTurn[] {
    return [...this.history];
  }

  clearHistory(): void {
    this.history = [];
  }

  /** Giải thích một linh kiện theo id (dùng cho executor — lệnh explain_component). */
  explainById(componentId: string): string {
    const spec = this.findSpec(componentId);
    if (!spec) return `Không có linh kiện nào có id “${componentId}” trong mô hình đang mở.`;
    return this.explainSpec(spec);
  }

  /** Mô tả trạng thái lắp ráp theo chi tiết yêu cầu (dùng cho executor — get_assembly_status). */
  describeAssemblyStatus(detail: 'missing' | 'next' | 'guide' | 'structure' | 'summary'): string {
    return this.answerAssemblyStatus(detail);
  }

  // ---------- Trả lời từ dữ liệu thật ----------

  private findSpec(componentId: string): ComponentSpec | null {
    return this.context.listComponents().find((c) => c.spec.id === componentId)?.spec ?? null;
  }

  /** Giải thích một linh kiện: mô tả + kết nối + trạng thái thật. Không bịa thông số. */
  private explainSpec(spec: ComponentSpec): string {
    const lines: string[] = [];
    lines.push(`“${spec.displayName}”${spec.description ? ` — ${spec.description}` : ' — chưa có mô tả trong registry, tôi không bịa thêm thông tin.'}`);
    const assembled = this.context.listComponents().find((c) => c.spec.id === spec.id);
    if (assembled) {
      lines.push(`Trạng thái: ${assembled.assembled ? 'đã lắp' : 'chưa lắp (đang ở vị trí chờ lắp)'} · ${assembled.visible ? 'đang hiện' : 'đang ẩn'}.`);
    }
    lines.push(`Thứ tự lắp: ${spec.assemblyOrder} (0 = nền/khung lắp đầu tiên).`);
    const all = this.context.listComponents();
    const partnerNames = new Set<string>();
    for (const conn of spec.connectors) {
      for (const otherId of conn.compatibleWith) {
        const other = all.find((c) => c.spec.id === otherId);
        if (other) partnerNames.add(other.spec.displayName);
      }
    }
    for (const otherId of spec.compatibleWith) {
      const other = all.find((c) => c.spec.id === otherId);
      if (other) partnerNames.add(other.spec.displayName);
    }
    if (partnerNames.size > 0) {
      lines.push(`Kết nối với: ${joinNames([...partnerNames])}.`);
    } else {
      lines.push('Không có kết nối trực tiếp với linh kiện nào trong dữ liệu registry.');
    }
    if (spec.connectors.length > 0) {
      lines.push(
        `Connector: ${spec.connectors.map((c) => `${c.id} (loại ${c.type})`).join('; ')}.`,
      );
    }
    return lines.join('\n');
  }

  private answerAssemblyStatus(detail: 'missing' | 'next' | 'guide' | 'structure' | 'summary'): string {
    const modelId = this.context.getCurrentModelId();
    if (!modelId) return 'Chưa mở mô hình nào — hãy mở một mô hình trong Thư viện trước.';
    const modelName = this.context.getCurrentModelName() ?? modelId;
    const summary = this.context.getAssemblySummary();
    const items = this.context.listComponents();

    switch (detail) {
      case 'missing':
        if (summary.missingNames.length === 0) {
          return `Mô hình ${modelName} đã lắp đủ ${summary.total} linh kiện — không còn thiếu linh kiện nào.`;
        }
        return (
          `Mô hình ${modelName} còn thiếu ${summary.missingNames.length} linh kiện: ${joinNames(summary.missingNames)}. ` +
          `Đã lắp ${summary.assembled}/${summary.total} (${summary.percent}%).`
        );
      case 'next': {
        if (!summary.nextId || !summary.nextName) {
          return `Mô hình ${modelName} đã lắp đủ — không còn linh kiện tiếp theo. Bạn có thể nói “Hoàn thiện mô hình” để kiểm tra và hoàn thiện.`;
        }
        const spec = this.findSpec(summary.nextId);
        const prereq = spec ? getPrerequisites(spec, items.map((i) => i.spec)) : [];
        const missingPrereq = prereq.filter((p) => !items.find((i) => i.spec.id === p.id)?.assembled);
        let text = `Linh kiện tiếp theo nên lắp là “${summary.nextName}” (thứ tự ${spec?.assemblyOrder ?? '?'}).`;
        if (missingPrereq.length > 0) {
          text += ` Nhưng cần lắp trước: ${joinNames(missingPrereq.map((p) => p.displayName))}.`;
        } else {
          text += ' Kéo linh kiện này từ vị trí chờ lắp về đích (khung ghost xanh lá) hoặc nói “Lắp linh kiện vào vị trí” khi đang chọn nó.';
        }
        return text;
      }
      case 'guide': {
        const ordered = [...items].sort((a, b) => a.spec.assemblyOrder - b.spec.assemblyOrder);
        const lines = ordered.map(
          (c, i) => `${i + 1}. ${c.spec.displayName} — ${c.assembled ? 'đã lắp' : 'chưa lắp'}`,
        );
        return `Hướng dẫn lắp ráp ${modelName} từ đầu (theo thứ tự):\n${lines.join('\n')}\nLắp từng linh kiện theo thứ tự trên; mỗi linh kiện kéo về gần đích sẽ được Smart Snap hút vào (ngưỡng 0,58).`;
      }
      case 'structure': {
        const def = MODEL_DEFINITIONS.find((d) => d.id === modelId);
        const ordered = [...items].sort((a, b) => a.spec.assemblyOrder - b.spec.assemblyOrder);
        const lines = ordered.map((c) => `• ${c.spec.displayName} (thứ tự ${c.spec.assemblyOrder})`);
        return (
          `${modelName}: ${def?.description ?? ''}\n` +
          `Gồm ${items.length} linh kiện:\n${lines.join('\n')}`
        );
      }
      case 'summary':
      default: {
        const recent = this.context.getRecentActions();
        let text = `Mô hình ${modelName}: đã lắp ${summary.assembled}/${summary.total} linh kiện (${summary.percent}%).`;
        if (summary.missingNames.length > 0) {
          text += ` Còn thiếu: ${joinNames(summary.missingNames)}.`;
        } else {
          text += ' Đã lắp đủ — nói “Kiểm tra lắp ráp” để xác nhận đúng vị trí/góc, rồi “Hoàn thiện mô hình”.';
        }
        if (recent.length > 0) {
          text += `\nThao tác gần đây: ${recent.slice(-3).join(' · ')}.`;
        }
        return text;
      }
    }
  }

  /** Trả lời "lắp đúng chưa" bằng kết quả Validation Engine thật. */
  private answerValidation(): string {
    const report = this.context.getValidationReport();
    if (!report) return 'Chưa mở mô hình nào để kiểm tra — hãy mở một mô hình trong Thư viện trước.';
    if (report.valid) {
      return `Kiểm tra lắp ráp: ĐẠT — ${report.modelName} ${report.percent}% (${report.correctCount}/${report.total} linh kiện đúng vị trí, góc và thứ tự). Bạn có thể nói “Hoàn thiện mô hình”.`;
    }
    const lines: string[] = [
      `Kiểm tra lắp ráp: ${report.modelName} ${report.percent}% — ${report.wrongCount} sai · ${report.missingCount} thiếu.`,
    ];
    const shown = report.items.filter((i) => i.issues.length > 0).slice(0, 5);
    for (const item of shown) {
      lines.push(`• ${item.displayName}: ${item.issues[0].message} ${item.issues[0].fix}`);
    }
    const remaining = report.items.filter((i) => i.issues.length > 0).length - shown.length;
    if (remaining > 0) lines.push(`…và còn ${remaining} linh kiện lỗi khác — xem chi tiết ở trang Kiểm tra kỹ thuật.`);
    return lines.join('\n');
  }
}
