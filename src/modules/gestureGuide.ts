/**
 * Gesture Guide — hướng dẫn cử chỉ tay trong app (Phase 10, Problem 3;
 * Phase 11 thêm Shaka; Phase 14 thêm Vuốt xoay).
 *
 * Dữ liệu 9 cử chỉ KHỚP CHÍNH XÁC với những gì GestureRecognition +
 * GestureActionController đã implement (Phase 5 + Phase 11 + Phase 14) — không bịa thêm
 * cử chỉ nào:
 * - 6 cử chỉ tĩnh: bàn tay mở, chỉ 1 ngón, chụm ngón, nắm tay, hai ngón tay, Shaka.
 * - 3 hành vi động: hai tay (phóng to/thu nhỏ), xoay cổ tay (xoay mô hình), vuốt ngang (xoay mô hình theo tốc độ vuốt).
 *
 * Phần dữ liệu + ánh xạ (GESTURE_GUIDE_ENTRIES, resolveGuideEntryId) là logic
 * THUẦN nên unit-test được bằng Node. Phần modal (GestureGuideModal) chỉ là
 * DOM UI: hiển thị danh sách, highlight cử chỉ đang nhận được (live feedback),
 * nút bật camera + phóng to preview — mọi nhận diện vẫn do engine Phase 5 làm.
 */
import { GESTURE_LABELS_VI } from './gestureActions';

export type GestureGuideEntryId =
  | 'open-palm'
  | 'point'
  | 'pinch'
  | 'fist'
  | 'two-fingers'
  | 'two-hands'
  | 'wrist-rotate'
  | 'shaka'
  | 'swipe-rotate';

export interface GestureGuideEntry {
  id: GestureGuideEntryId;
  /** Tên hiển thị (khớp nhãn GESTURE_LABELS_VI khi có). */
  name: string;
  /** Cách làm: hình dạng tay + vị trí tay trước camera. */
  how: string;
  /** Tác dụng thật trong app. */
  does: string;
  /** Câu nói mẫu khi demo trước khán giả. */
  demo: string;
}

/** 9 mục hướng dẫn — thứ tự demo khuyên dùng (từ dễ tới khó). */
export const GESTURE_GUIDE_ENTRIES: GestureGuideEntry[] = [
  {
    id: 'open-palm',
    name: 'Bàn tay mở',
    how: 'Xòe cả 5 ngón, lòng bàn tay hướng về camera, giữ tay trong khung nét đứt.',
    does: 'Bật chế độ điều khiển bằng tay. Sau đó di chuyển tay: tay sang ngang để xoay mô hình, tay lên/xuống để nghiêng góc nhìn. Nắm tay rồi xòe 5 ngón sẽ tách toàn bộ linh kiện ra (chỉ khi mô hình chưa tách lớp).',
    demo: '“Giơ bàn tay mở — đây là công tắc, tay đã bật chế độ điều khiển.”',
  },
  {
    id: 'point',
    name: 'Chỉ 1 ngón',
    how: 'Chỉ duỗi ngón trỏ, các ngón khác gập lại; đầu ngón trỏ hướng vào linh kiện muốn chọn.',
    does: 'Chọn linh kiện tại đầu ngón trỏ (như bấm chuột, không kéo).',
    demo: '“Chỉ ngón trỏ vào toa giữa — mô hình chọn đúng linh kiện đó.”',
  },
  {
    id: 'pinch',
    name: 'Chụm ngón cái–trỏ',
    how: 'Chạm đầu ngón cái vào đầu ngón trỏ (tạo thành vòng nhỏ) ngay trên linh kiện.',
    does: 'Chọn linh kiện tại vị trí chụm rồi kéo luôn: giữ chụm và di chuyển tay để kéo linh kiện, mở tay ra để thả. Smart Snap hút vào vị trí đích khi kéo gần.',
    demo: '“Chụm ngón vào cần lấy điện, kéo ra khỏi vị trí — mở tay là thả, khớp snap hút vào.”',
  },
  {
    id: 'fist',
    name: 'Nắm tay',
    how: 'Nắm chặt bàn tay (sau khi đã chọn một linh kiện bằng chuột, chỉ tay hoặc chụm ngón).',
    does: 'Giữ và kéo linh kiện ĐANG CHỌN theo tay; mở tay để thả. Chưa chọn linh kiện nào thì chỉ báo, không làm gì.',
    demo: '“Chọn sẵn toa giữa rồi nắm tay lại — kéo đi đâu, linh kiện theo tới đó.”',
  },
  {
    id: 'two-hands',
    name: 'Hai tay',
    how: 'Giơ cả hai bàn tay mở trước camera, giữ cả hai trong khung nét đứt.',
    does: 'Mở rộng hai tay ra xa nhau để phóng to, thu hẹp hai tay lại để thu nhỏ (theo tỉ lệ khoảng cách hai tay).',
    demo: '“Hai tay mở rộng ra — mô hình phóng to; thu lại — mô hình thu nhỏ.”',
  },
  {
    id: 'wrist-rotate',
    name: 'Xoay cổ tay',
    how: 'Tay mở, giữ yên vị trí (không di chuyển tay), chỉ xoay cổ tay.',
    does: 'Xoay mô hình quanh trục Y theo góc xoay cổ tay.',
    demo: '“Giữ tay yên một chỗ, xoay cổ tay — mô hình quay theo đúng góc tay.”',
  },
  {
    id: 'two-fingers',
    name: 'Hai ngón tay',
    how: 'Duỗi ngón trỏ và ngón giữa thành hình chữ V, các ngón khác gập.',
    does: 'Đổi chế độ công cụ: Chọn → Di chuyển → Xoay → Tỷ lệ (mỗi lần giơ là đổi một nấc).',
    demo: '“Giơ hai ngón — chế độ công cụ đổi từ Chọn sang Di chuyển.”',
  },
  {
    id: 'shaka',
    name: 'Shaka (ngón cái + ngón út)',
    how: 'Nắm tay lại, chỉ thò ngón cái và ngón út ra ngoài; 3 ngón giữa (trỏ, giữa, áp út) gập lại.',
    does: 'Lắp ráp lại toàn bộ linh kiện đã tách (chỉ có tác dụng khi mô hình đang tách lớp; đã lắp xong thì không làm gì).',
    demo: '“Nắm tay, thò cái và út ra — mô hình lắp ráp lại toàn bộ.”',
  },
  {
    id: 'swipe-rotate',
    name: 'Vuốt ngang (bàn tay mở)',
    how: 'Bàn tay mở, vuốt nhanh sang trái hoặc sang phải trong khung nét đứt (sau khi cử chỉ đã kích hoạt bằng cách giữ tay 2 giây).',
    does: 'Xoay mô hình quanh trục Y theo hướng vuốt; vuốt càng nhanh mô hình xoay càng nhanh, vuốt xong mô hình trớn dần rồi dừng hẳn. Di chuyển tay mở chậm vẫn là xoay camera như trước — chỉ vuốt nhanh mới thành vuốt xoay.',
    demo: '“Vuốt tay sang phải — mô hình xoay theo đúng hướng tay, càng vuốt nhanh càng xoay nhanh.”',
  },
];

/**
 * Ánh xạ (tên cử chỉ + câu hành động đang làm) → mục hướng dẫn cần highlight.
 * Hai hành vi động (hai tay, xoay cổ tay) không có tên cử chỉ riêng trong
 * GestureFrameResult nên nhận diện qua câu hành động của GestureActionController.
 * Trả null khi không có tay / không nhận diện được (không highlight mục nào).
 */
export function resolveGuideEntryId(
  gestureLabel: string,
  actionLabel: string,
): GestureGuideEntryId | null {
  if (actionLabel.includes('Vuốt')) return 'swipe-rotate';
  if (actionLabel.includes('Hai tay')) return 'two-hands';
  if (actionLabel.includes('Xoay cổ tay')) return 'wrist-rotate';
  for (const [key, label] of Object.entries(GESTURE_LABELS_VI)) {
    if (key === 'none') continue;
    if (label === gestureLabel) return key as GestureGuideEntryId;
  }
  return null;
}

export interface GestureGuideCallbacks {
  /** Bật/tắt camera (AppShell nối vào toggleGestureCamera). */
  onToggleCamera: () => void;
  /** Phóng to/thu nhỏ khung preview cử chỉ (AppShell nối vào GesturePanel). */
  onTogglePreviewLarge: () => void;
}

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[GestureGuide] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

/** Modal "Hướng dẫn cử chỉ tay" — mở từ nút ? trong Không gian 3D và từ Cài đặt. */
export class GestureGuideModal {
  private overlay = el<HTMLDivElement>('gesture-guide-modal');
  private list = el<HTMLDivElement>('gesture-guide-list');
  private live = el<HTMLParagraphElement>('gesture-guide-live');
  private cameraButton = el<HTMLButtonElement>('btn-guide-camera');
  private enlargeButton = el<HTMLButtonElement>('btn-guide-enlarge');
  private rows = new Map<GestureGuideEntryId, HTMLDivElement>();
  private openState = false;

  constructor(private callbacks: GestureGuideCallbacks) {
    for (const [index, entry] of GESTURE_GUIDE_ENTRIES.entries()) {
      const row = document.createElement('div');
      row.className = 'guide-row';
      row.dataset.guideId = entry.id;
      const num = document.createElement('span');
      num.className = 'guide-num';
      num.textContent = String(index + 1);
      const body = document.createElement('div');
      body.className = 'guide-body';
      const name = document.createElement('strong');
      name.textContent = entry.name;
      const how = document.createElement('p');
      how.innerHTML = `<span class="guide-label">Cách làm:</span> ${entry.how}`;
      const does = document.createElement('p');
      does.innerHTML = `<span class="guide-label">Tác dụng:</span> ${entry.does}`;
      const demo = document.createElement('p');
      demo.className = 'guide-demo';
      demo.textContent = entry.demo;
      body.append(name, how, does, demo);
      const badge = document.createElement('span');
      badge.className = 'guide-live-badge';
      badge.textContent = 'Đang nhận';
      badge.hidden = true;
      row.append(num, body, badge);
      this.list.appendChild(row);
      this.rows.set(entry.id, row);
    }
    el<HTMLButtonElement>('btn-guide-close').addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (event) => {
      if (event.target === this.overlay) this.close();
    });
    this.cameraButton.addEventListener('click', () => this.callbacks.onToggleCamera());
    this.enlargeButton.addEventListener('click', () => this.callbacks.onTogglePreviewLarge());
  }

  open(): void {
    this.openState = true;
    this.overlay.hidden = false;
  }

  close(): void {
    this.openState = false;
    this.overlay.hidden = true;
  }

  isOpen(): boolean {
    return this.openState;
  }

  /** Cập nhật nút camera theo trạng thái engine thật (đang chạy / chưa chạy). */
  setCameraState(running: boolean): void {
    this.cameraButton.textContent = running ? 'Tắt camera' : 'Bật camera';
    this.cameraButton.setAttribute('aria-pressed', String(running));
  }

  /** Cập nhật nút phóng to preview theo trạng thái thật của GesturePanel. */
  setPreviewLargeState(large: boolean): void {
    this.enlargeButton.textContent = large ? 'Thu nhỏ preview' : 'Phóng to preview';
    this.enlargeButton.setAttribute('aria-pressed', String(large));
  }

  /**
   * Phản hồi trực tiếp (live feedback): dòng trạng thái + highlight đúng mục
   * cử chỉ đang nhận được; không có tay thì bỏ highlight và báo rõ.
   */
  setLiveGesture(gestureLabel: string, actionLabel: string, handCount: number): void {
    const entryId = resolveGuideEntryId(gestureLabel, actionLabel);
    for (const [id, row] of this.rows) {
      const active = id === entryId;
      row.classList.toggle('guide-row-active', active);
      const badge = row.querySelector<HTMLElement>('.guide-live-badge');
      if (badge) badge.hidden = !active;
    }
    this.live.textContent =
      handCount === 0
        ? 'Không thấy tay trong khung hình — giơ tay vào trong khung nét đứt trên preview.'
        : `Đang nhận: ${gestureLabel} · ${handCount} tay — ${actionLabel}`;
  }
}
