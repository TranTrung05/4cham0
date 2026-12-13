/**
 * Drawer Policy (Phase 12 — Item 3).
 * Logic THUẦN (không phụ thuộc DOM) nên unit-test được bằng Node: drawer bảng
 * điều khiển (rightbar) CHỈ mở khi người dùng yêu cầu rõ ràng — không bao giờ
 * tự mở khi chọn/kéo linh kiện (kể cả chọn bằng cử chỉ tay trỏ hay kéo bằng
 * cử chỉ). Đây là chính sách duy nhất quyết định việc mở drawer; AppShell và
 * Viewer chỉ gọi nó, không tự quyết ở chỗ khác.
 */
export type DrawerOpenTrigger =
  | 'select' // nhấn chọn linh kiện (chuột / danh sách / giọng nói / AI)
  | 'drag' // bắt đầu kéo / đang kéo linh kiện
  | 'gesture-point' // cử chỉ trỏ trúng linh kiện
  | 'gesture-drag' // kéo linh kiện bằng cử chỉ tay
  | 'details-button' // bấm nút "Chi tiết"
  | 'double-click' // nhấn đúp vào linh kiện trong khung 3D
  | 'menu-nav' // bấm "Chi tiết linh kiện" trong Menu
  | 'gesture-button'; // bấm nút "Cử chỉ" trên thanh lõi (mở drawer tới panel cử chỉ)

/** Trigger này có được tự mở drawer không? Chỉ các yêu cầu rõ ràng mới được. */
export function shouldOpenDrawerOn(trigger: DrawerOpenTrigger): boolean {
  switch (trigger) {
    case 'details-button':
    case 'double-click':
    case 'menu-nav':
    case 'gesture-button':
      return true;
    case 'select':
    case 'drag':
    case 'gesture-point':
    case 'gesture-drag':
      return false;
  }
}

/** Nút "Chi tiết" chỉ bật khi đang có linh kiện được chọn. */
export function isDetailsButtonEnabled(selectedId: string | null): boolean {
  return selectedId !== null && selectedId !== '';
}
