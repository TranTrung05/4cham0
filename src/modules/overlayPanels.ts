/**
 * OverlayManager — quản lý trạng thái mở/đóng các lớp phủ (Phase 11, giao diện tối giản).
 *
 * Logic THUẦN, không chạm DOM nên unit-test được bằng Node: chỉ quyết định lớp
 * phủ nào đang mở. AppShell áp dụng kết quả xuống DOM bằng thuộc tính [hidden]
 * (kèm luật CSS `[hidden]{display:none}` — xem style.css, bài học từ lỗi modal).
 *
 * Chính sách: các lớp phủ modal (menu điều hướng, drawer bảng điều khiển) chỉ mở
 * ĐÚNG MỘT cái tại một thời điểm — mở cái mới thì tự đóng cái đang mở. Cài đặt
 * không qua đây: nó là một "view" (showView) nên AppShell tự đồng bộ khi mở/đóng.
 * Panel AI và modal hướng dẫn cử chỉ có chủ sở hữu riêng (AiAssistantPanel,
 * GestureGuideModal) nên cũng không qua đây.
 */
export type ModalOverlayId = 'menu' | 'drawer';

export interface OverlayChange {
  /** Lớp phủ vừa được mở (null nếu không có gì thay đổi ở phía mở). */
  opened: ModalOverlayId | null;
  /** Lớp phủ vừa bị đóng do mở cái khác / toggle (null nếu không có). */
  closed: ModalOverlayId | null;
}

export class OverlayManager {
  private openId: ModalOverlayId | null = null;

  /** Mở một lớp phủ; nếu đang mở cái khác thì đóng cái đó. Mở lại cái đang mở thì không đổi gì. */
  open(id: ModalOverlayId): OverlayChange {
    if (this.openId === id) return { opened: null, closed: null };
    const closed = this.openId;
    this.openId = id;
    return { opened: id, closed };
  }

  /** Đóng một lớp phủ cụ thể. Trả về true nếu nó đang mở (có thay đổi thật). */
  close(id: ModalOverlayId): boolean {
    if (this.openId !== id) return false;
    this.openId = null;
    return true;
  }

  /** Bật/tắt một lớp phủ (nút Menu, nút đóng). */
  toggle(id: ModalOverlayId): OverlayChange {
    if (this.openId === id) {
      this.openId = null;
      return { opened: null, closed: id };
    }
    return this.open(id);
  }

  /** Đóng hết (vd: vào trình chiếu, chuyển view). Trả về cái vừa đóng (nếu có). */
  closeAll(): ModalOverlayId | null {
    const closed = this.openId;
    this.openId = null;
    return closed;
  }

  /** Đóng cái đang mở (phím Esc). Trả về cái vừa đóng (nếu có). */
  closeOpen(): ModalOverlayId | null {
    return this.closeAll();
  }

  isOpen(id: ModalOverlayId): boolean {
    return this.openId === id;
  }

  getOpen(): ModalOverlayId | null {
    return this.openId;
  }
}
