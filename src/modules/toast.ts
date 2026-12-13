/**
 * Toast — thông báo nhỏ góc màn hình (Phase 2).
 * Dùng để báo rõ khi một nút thuộc phase sau được bấm (vd: "chưa có ở Phase 3"),
 * thay vì im lặng hoặc giả vờ chạy.
 */

let root: HTMLElement | null = null;

function getRoot(): HTMLElement | null {
  if (!root) root = document.getElementById('toast-root');
  return root;
}

export function showToast(message: string, kind: 'info' | 'warn' = 'info'): void {
  const host = getRoot();
  if (!host) {
    console.info(`[Toast] ${message}`);
    return;
  }
  const item = document.createElement('div');
  item.className = `toast toast-${kind}`;
  item.setAttribute('role', 'status');
  item.textContent = message;
  host.appendChild(item);
  window.setTimeout(() => {
    item.classList.add('toast-out');
    window.setTimeout(() => item.remove(), 300);
  }, 4200);
}
