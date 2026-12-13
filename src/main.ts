/**
 * Điểm vào app — SpaceMotion Web Edition, Phase 9 (Final Delivery, v1.0.0).
 * Font bundle local qua @fontsource (offline hoàn toàn, không CDN).
 * Khởi tạo Application Shell; mọi lỗi khởi động đều hiển thị rõ trên trang (không crash trắng).
 */
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './style.css';
import { AppShell } from './modules/applicationShell';

function bootstrap(): void {
  const viewport = document.getElementById('viewport');
  if (!viewport) {
    document.body.innerHTML =
      '<p style="color:#ffb347;padding:24px">Lỗi: không tìm thấy #viewport trong index.html.</p>';
    return;
  }
  try {
    const app = new AppShell(viewport);
    app.init();
    window.addEventListener('beforeunload', () => app.dispose());
    console.info('[SpaceMotion] App khởi động xong (Phase 15 — v1.5.1: cân bằng lại nhận diện tay + chỉ báo tín hiệu tay).');
  } catch (error) {
    console.error('[SpaceMotion] Khởi động thất bại:', error);
    viewport.innerHTML = `<p style="color:#ffb347;padding:24px">Không khởi động được app 3D: ${
      error instanceof Error ? error.message : String(error)
    }</p>`;
  }
}

bootstrap();
