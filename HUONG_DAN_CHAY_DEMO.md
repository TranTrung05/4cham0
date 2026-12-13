# HƯỚNG DẪN CHẠY DEMO — SpaceMotion Web Edition

- **Phiên bản:** 1.5.1 (Phase 15 — Cân bằng lại nhận diện tay + chỉ báo tín hiệu tay, 08/12/2026)
- **Thư mục dự án trên PC:** `D:\NCKH4cham0`
- **Stack:** Vite 7 + TypeScript 5.9 strict + Three.js 0.187 — app Web độc lập, không cần
  Unity, không cần server riêng, không gọi CDN (xem `KIEN_TRUC_SPACEMOTION_WEB.md` §1–§2).

> Tài liệu này hướng dẫn chạy demo trên chính PC đã phát triển (Windows, Node đã cài).
> Muốn kiểm chứng lại toàn bộ chương trình, xem `KET_QUA_KIEM_THU.md` (§7 là checklist
> trình duyệt thật) và `TIEN_DO_TRIEN_KHAI.md` (§Phase 15). Các giới hạn chưa khắc phục
> xem `NHUNG_HAN_CHE_CON_TON_TAI.md` — đọc trước khi demo trước khách.

---

## 1. Yêu cầu hệ thống

| Mục | Yêu cầu |
|---|---|
| Hệ điều hành | Windows 10 / 11 (64-bit) |
| Node.js / npm | Node **v24.14.0**, npm **11.9.0** (đúng bản đã dùng trên PC; xem bằng `node -v` và `npm -v`) |
| Trình duyệt | **Chrome hoặc Edge bản mới nhất** (khuyến nghị Chrome). Firefox chưa kiểm chứng |
| Micro | Có mic (mic laptop hoặc mic ngoài) — chỉ cần cho tính năng giọng nói |
| Webcam | Chỉ cần cho tính năng cử chỉ tay (không bắt buộc; có chế độ "Tay giả lập (demo)") |
| Mạng | **Không cần mạng sau khi `npm install`** — app, font, MediaPipe đều local. Ngoại lệ duy nhất: nhận giọng nói dùng Web Speech API của trình duyệt (Chrome thường gửi audio qua dịch vụ speech của Google — xem §8.4) |
| Cổng | `5173` (dev) và `4173` (preview) trên `127.0.0.1` — chỉ truy cập từ chính máy này, không mở ra mạng ngoài |
| Ổ đĩa | `dist/` sau build ~27,4 MB (chủ yếu MediaPipe); cộng thêm `node_modules/` sau `npm install` |

---

> **Cách nhanh nhất:** nháy đúp `CHAY_DEMO.bat` ở thư mục gốc. File này tự cài thư viện lần đầu,
> bật server và mở trình duyệt. Các bước dưới đây dành cho khi muốn chạy tay.

## 2. Cài đặt lần đầu (chỉ làm 1 lần)

Mở **PowerShell**, chạy:

```powershell
cd D:\NCKH4cham0
npm install
```

- Chỉ cần chạy lại `npm install` khi `package.json` đổi **dependencies**
  (hiện tại: `three`, `@mediapipe/tasks-vision`, `@fontsource/be-vietnam-pro`,
  `@fontsource/chakra-petch`; dev: `typescript`, `vite`, `@types/three`).
  Đổi mỗi version thì không cần cài lại.
- **Lưu ý:** file `package.json` **không được có BOM UTF-8** (Vite `JSON.parse` lỗi BOM —
  lỗi từng gặp ở Phase 2). Các file `.ts` / `.html` / `.css` / `.md` giữ BOM được.

---

## 3. Chạy demo — 2 cách

### Cách A — Chế độ dev (sửa code thấy ngay, dùng khi demo + chỉnh sửa)

```powershell
cd D:\NCKH4cham0
npm run dev
```

- Mở trình duyệt tới **http://127.0.0.1:5173/** (ghi đúng địa chỉ này; `localhost:5173`
  cũng được).
- Dừng server: bấm `Ctrl+C` trong cửa sổ PowerShell đó.

### Cách B — Bản build production (dùng khi demo chính thức / nghiệm thu)

```powershell
cd D:\NCKH4cham0
npm run build
npm run preview
```

- `npm run build` chạy `tsc --noEmit` (0 lỗi TypeScript) rồi `vite build` → thư mục `dist/`.
  Build chuẩn Phase 9: 68 modules, ~7,5 s, `dist/index.html` 30.631 B,
  bundle JS `dist/assets/index-*.js` 887.982 B, CSS 35.358 B.
- Mở trình duyệt tới **http://127.0.0.1:4173/**.
- Dừng server: `Ctrl+C` trong cửa sổ PowerShell đó.
- **Không sửa tay file trong `dist/`** — build lại được bất cứ lúc nào bằng `npm run build`.

### Mở trong Chrome / Edge

1. Dán đúng URL trên (`127.0.0.1:5173` hoặc `127.0.0.1:4173`) vào thanh địa chỉ.
2. Trang tải lên phải thấy ngay: thanh topbar (tên app + 3 pill trạng thái), nav trái 8 mục,
   Dashboard với 4 thẻ thống kê. Nếu trắng trang → bấm `F12` xem Console, ghi lại lỗi đỏ
   (xem §9).
3. Khi trình duyệt hỏi quyền **micro** / **camera**, bấm **Cho phép** thì tính năng tương
   ứng mới chạy; bấm **Chặn** thì app vẫn chạy, tính năng đó báo lỗi rõ ràng (không crash).

---

## 4. Dùng từng tính năng chính

> **Điều hướng (Phase 11 — giao diện tối giản):** không còn thanh nav trái cố
> định. Bấm nút **☰ Menu** ở góc phải topbar để mở menu overlay (8 mục + trạng
> thái + mục "Chi tiết linh kiện"); chọn mục xong menu tự đóng. **Esc** đóng
> menu/drawer/Cài đặt (theo thứ tự trên cùng trước). Khung 3D chiếm toàn màn
> hình; các panel chỉ mở khi cần (xem §4.3).

### 4.1 Dashboard (mục 1)

- Dashboard rút gọn (Phase 11): chỉ còn **4 thẻ mô hình** — mỗi thẻ có hình minh
  họa hologram (SVG) + tên + số linh kiện + 2 nút **"Xem trước"** /
  **"Bắt đầu lắp ráp"**. Hero banner, 4 thẻ thống kê, "Mô hình gần đây" đã ẩn
  (vẫn chạy ngầm, không xóa — mở lại được bằng cách bỏ thuộc tính `hidden`
  trong `index.html` nếu cần đối chiếu).

### 4.2 Thư viện mô hình (mục 2) — 4 nhóm

- Lọc theo nhóm bằng các chip phía trên lưới; mỗi mô hình có 2 nút:
  - **"Xem trước"** — mở mô hình đã lắp xong trong Không gian 3D.
  - **"Bắt đầu lắp ráp"** — mở ở trạng thái tách lớp để lắp từ đầu.
- 4 nhóm: **Tàu cao tốc** (13 linh kiện), **Robot** (13), **Cầu Rồng** (7), **PC** (9)
  — tổng 42 linh kiện.

### 4.3 Không gian 3D (mục 3) — Viewer

- **Mặc định chỉ có khung 3D toàn màn hình** (Phase 11): topbar gọn — nay có thêm
  **pill chế độ** luôn hiển thị (Phase 12: "Xem mô hình" cyan / "Lắp ráp" cam /
  "Đã tách lớp" tím / "Trình chiếu" lục / "Cử chỉ tay" hồng) + **nút mic luôn mở**
  (Phase 13: biểu tượng mic + chấm đỏ + chữ "Đang nghe"/"Mic tắt", ngay cạnh pill
  chế độ — nhìn vào là thấy ngay, không nằm trong menu/panel/Cài đặt) + tiến độ
  **"Đã lắp x/13"** + tên linh kiện đang chọn + nút **"Chi tiết"** (chỉ bật khi
  có linh kiện được chọn) + nút ☰ Menu. Thanh công cụ lõi dưới khung 3D với đúng
  5 nút: **Tách lớp / Lắp ráp** (đổi chữ theo trạng thái), **Chạy tàu**,
  **Trình chiếu**, **AI**, **Cử chỉ**. Không còn panel phải hay thanh công cụ dài
  khi mở trang. Hint bar dưới khung 3D đổi nội dung theo chế độ hiện tại; chip
  tốc độ chỉ hiện khi tàu đang chạy (đứng yên thì ẩn, không còn "Tốc độ: 0 km/h").
- **Xoay:** kéo chuột trái (xoay 360°). **Zoom:** lăn chuột hoặc nút Phóng to / Thu nhỏ
  (trong drawer). **Pan:** kéo chuột phải. **Reset:** nút Reset trong drawer.
- **Bảng điều khiển (drawer phải) — Phase 12: KHÔNG còn tự mở khi chọn/kéo.**
  Mở drawer chỉ bằng yêu cầu rõ ràng: nút **"Chi tiết"** ở topbar (cho linh kiện
  đang chọn), **nhấn đúp** vào một linh kiện trong khung 3D, mục **"Chi tiết linh
  kiện"** trong menu ☰, hoặc nút **Cử chỉ** trên thanh lõi (cuộn tới panel cử chỉ).
  Nhấn chọn hoặc kéo linh kiện (chuột, cử chỉ trỏ) chỉ highlight, không mở drawer.
  Drawer chứa: thanh công cụ đầy đủ (Chọn / Di chuyển / Xoay /
  Tỷ lệ, Phóng to / Thu nhỏ, Tách lớp, Connection View, Reset, Hoàn thiện mô hình),
  tab đổi mô hình, 6 góc nhìn đặt sẵn, danh sách linh kiện, panel Thuộc tính
  (vị trí/góc xoay/tỷ lệ, Tháo ra / Lắp vào vị trí, Tách lớp / Lắp ráp / Góc nhìn
  gốc), trạng thái validation, panel cử chỉ. Đóng bằng nút **Đóng ✕**, bấm ra
  ngoài nền, hoặc **Esc**.
- **Chọn linh kiện:** nhấn vào linh kiện trong khung 3D hoặc trong danh sách "Linh kiện"
  trong drawer → highlight xanh dương + viền cam, linh kiện còn lại cyan mờ + viền cyan;
  panel thông tin hiện tên, mô tả, vị trí, góc xoay, tỷ lệ, trạng thái kết nối / lắp ráp.
- **Chế độ xem** (trong drawer): nút "Hiệu ứng hologram (bloom): Bật/Tắt" (UnrealBloomPass),
  "Chế độ xem thực: Bật/Tắt" (vật liệu chuẩn — màu phân biệt theo linh kiện, xem
  `NHUNG_HAN_CHE_CON_TON_TAI.md` mục 6), "Quét" (mặt phẳng quét qua mô hình trong 2,2 s),
  "Chạy tàu" (chỉ có tác dụng với tàu: 0–350 km/h + vệt luồng khí; mô hình khác thì chạy
  trình diễn xoay 360°), "Tự xoay", "Lưới không gian", "Trục tọa độ".
- **Di chuyển mô hình** (dời cả mô hình, không phải camera): xem §4.6.

### 4.4 Lắp ráp (mục 4) — Assembly Engine

1. Mở mục **Lắp ráp** (hoặc "Bắt đầu lắp ráp" từ Thư viện) → mô hình ở trạng thái tách lớp.
2. **Kéo** 1 linh kiện trong khung 3D tới gần vị trí đích → **Magnetic auto-snap**
   (Phase 12): mọi **socket tương thích sáng marker xanh lá** tại vị trí đích của
   đối tác nối (socket gần nhất to/sáng hơn), **đường guide line** nối linh kiện
   đang kéo tới socket gần nhất (**lục = snap được, cyan = đang hút, đỏ = gần
   socket sai**); trong bán kính hút 1,0 linh kiện bị **kéo mượt (lerp) về đích**,
   không nhảy tức thời; thả trong ngưỡng snap 0,58 → khớp đúng vị trí + **xung
   xác nhận** ngắn; kéo tới gần socket không tương thích → **đỏ, không hút, không
   snap**. Ghost wireframe vẫn hiện tại đích như cũ: **lục = đúng, vàng = gần đúng,
   đỏ = sai**.
3. Thả đúng → linh kiện khớp vào vị trí, tiến độ cập nhật (pill topbar "Lắp ráp: …").
4. Cách khác để lắp: nhập số vị trí / góc xoay / tỷ lệ ở panel Thuộc tính; nút
   **"Tháo ra"** / **"Lắp vào vị trí"**; nút **"Tách lớp"** / **"Lắp ráp"** (animation
   0,7 s/linh kiện, theo đúng thứ tự lắp); gizmo Di chuyển / Xoay / Tỷ lệ.
5. Lắp sai vị trí / góc / thứ tự / kết nối → báo lỗi rõ + hướng dẫn sửa (mục Kiểm tra
   kỹ thuật §4.5).
6. Lắp đủ → bấm **"HOÀN THIỆN MÔ HÌNH"** → mô hình phát sáng xanh dương + banner hoàn
   thành + **tự tạo 1 bản ghi báo cáo** trong mục Báo cáo.
7. **Tải lại trang → tiến độ lắp đã lưu còn nguyên** (localStorage + IndexedDB).

### 4.5 Kiểm tra kỹ thuật (mục 5)

- Bấm **"Chạy kiểm tra lắp ráp"** → Validation Engine thật chạy trên trạng thái hiện
  tại: liệt kê linh kiện đã lắp / còn thiếu, lỗi vị trí / góc xoay / kết nối / thứ tự,
  kèm thông báo + cách sửa từng lỗi, tỷ lệ hoàn thành %.

### 4.6 Trình chiếu + Di chuyển mô hình (mục 6)

- **Chọn mô hình trình chiếu** (Tàu / Cầu / Robot / PC) rồi bấm **"Bắt đầu trình chiếu"**:
  chuyển sang Không gian 3D toàn màn hình (ẩn nav/panel, chỉ giữ thanh trình chiếu),
  chạy **kịch bản 8 bước**: tổng thể → xoay → tách linh kiện → highlight từng bộ phận →
  kết nối → lắp ráp lại → hoàn thiện → chạy animation.
- Điều khiển: Trước / Tiếp theo / Tự động trình diễn / Tạm dừng / Dừng / Thoát.
  Phím tắt khi đang trình chiếu: `→` / `←` chuyển bước, `Space` tạm dừng/tiếp tục,
  `Esc` thoát (camera + trạng thái khôi phục về trước khi trình chiếu).
- **Mới (Phase 10):** thanh trình chiếu có **chấm tiến độ 8 bước** (cam = bước hiện
  tại, cyan = đã qua) và chú thích bước hiển thị to hơn, sân khấu hơn.
- **Di chuyển mô hình** (dời cả mô hình, camera đứng yên): giữ nút Tiến / Lùi / Trái /
  Phải / Lên / Xuống (thả ra để dừng), hoặc phím **WASD** khi bật "Kéo mô hình bằng
  chuột", hoặc kéo trực tiếp mô hình bằng chuột khi bật chế độ đó.
  Giới hạn vị trí: X/Z ±4, Y −1..3 — chạm giới hạn thì dừng. Nút "Dừng di chuyển" /
  "Đặt lại vị trí".
- **Demo Mode** (kịch bản mẫu cho buổi thuyết trình): chọn **Demo Robot (10 bước)**,
  Demo PC / Tàu / Cầu (6 bước) → demo tự chạy các thao tác mẫu bằng đúng engine đã có
  (giọng nói / lắp ráp / validation / trình chiếu); bước 9 của demo robot cố tình lắp
  sai rồi sửa đúng; bước 10 hoàn thiện → trình chiếu → tự chạy. Nút "Dừng demo" dừng
  giữa chừng.

### 4.7 Giọng nói + AI Assistant (trong Không gian 3D)

- **Mic luôn mở (Phase 13) — cách dùng khi demo:** bấm nút **Mic** trên thanh
  top (ngay cạnh pill chế độ: biểu tượng mic + chấm đỏ + chữ "Đang nghe"/"Mic
  tắt") **một lần để bật** — mic nghe liên tục cho tới khi bấm lại để tắt, cứ
  nói lệnh tiếng Việt bất cứ lúc nào, không cần bấm lại trước mỗi câu. Nút tương
  ứng trong panel AI (nút **Micro**) bật/tắt cùng một chế độ, trạng thái luôn
  đồng bộ. **Lần bật đầu trình duyệt sẽ hỏi quyền micro** (bấm "Cho phép") —
  đây là quy định của trình duyệt, không phải lỗi; mic **TẮT mặc định khi tải
  trang**. Khi đang nói, dòng **"Đang nghe: …"** hiện transcript tạm trong panel
  AI; chấm đỏ **nhấp nháy nhanh + sáng hơn** khi đang nhận giọng, **nhấp nháy
  chậm** khi đang nghe chờ lệnh, **xám** khi mic tắt, **hổ phách** khi đang mở
  mic/lỗi. Bị từ chối quyền → panel báo rõ cách mở quyền (bấm biểu tượng
  micro/khóa trên thanh địa chỉ → "Cho phép micro") và mic giữ TẮT, không tự
  bật lại. Mất mạng/không nghe thấy → tự thử lại tối đa 3 lần rồi báo lỗi.
- Bấm nút **"AI Assistant"** (góc dưới khung 3D) để mở panel; bấm **Micro** rồi nói
  tiếng Việt, hoặc gõ lệnh vào ô chat rồi bấm **Gửi**.
- Câu lệnh mẫu (đã test logic 40+ mẫu ở Phase 4, thêm 63 checks Phase 10):
  - `"Phóng to CPU"` · `"Chọn mũi tàu"` · `"Chọn cánh tay robot"`
  - `"Xoay mô hình 360 độ"` (xoay mượt ~1,2 s) · `"Còn thiếu linh kiện nào?"`
  - `"Kiểm tra lắp ráp"` · `"Hoàn thiện mô hình"` · `"Dừng lại"`
  - **Mới (Phase 10) — câu hỏi tự nhiên:** `"Có những linh kiện nào trong này?"` /
    `"Trong này có gì?"` / `"Liệt kê linh kiện"` → trả danh sách tên thật của mô hình
    đang mở; `"Xoay 360 chậm"` / `"Xoay chậm một vòng"` → xoay chậm một vòng (~6 giây,
    dừng được bằng `"Dừng lại"` / `"Dừng xoay"`); `"Bấm vào toa giữa"` (chọn),
    `"Zoom vào CPU"`, `"Tách ra"` (tách lớp), `"Cho tàu chạy đi"`, `"Làm xong mô hình"`
    (hoàn thiện), `"Quay mô hình 360 độ"`, `"Quay lại vị trí ban đầu"` (reset).
  - `"Di chuyển mô hình về phía trước"` (mỗi lệnh dời **0,5 đơn vị** — muốn đi xa thì
    nói nhiều lần hoặc giữ nút di chuyển ở mục Trình chiếu)
  - `"Di chuyển CPU sang phải"` (dời 1 linh kiện riêng)
- Câu không hiểu → trả lời "không hiểu" + gợi ý mẫu câu (không bịa câu trả lời).
- **Mới (Phase 14) — nghe nhầm được xử lý rõ ràng:** panel AI luôn hiện đúng
  câu app đã nghe — **"Bạn vừa nói: …" + "— độ tin cậy N%"** (cả câu tạm lẫn câu
  cuối) — nên nói sai là thấy ngay. Lệnh nghe được nhưng **độ tin cậy < 50%** thì
  app **không chạy lệnh đoán mò** mà hỏi: "Mình nghe là '…' — bạn có ý nói
  <lệnh gần nhất>?" kèm **nút bấm một chạm** → bấm nút thì lệnh mới chạy. **Nhật
  ký giọng nói** trong panel AI ghi 5 câu đã nghe gần nhất kèm kết quả từng câu
  (đã thực thi / đã hỏi lại / không hiểu). Nói **không dấu vẫn hiểu** ("xoay 360
  cham", "phong to se pe u") và **từ đệm bị bỏ qua** ("làm ơn", "giúp tôi", "vui
  lòng", "hãy…"). **Giới hạn trung thực:** bộ nhận dạng là của Chrome, không thể
  thay — app chỉ khôi phục khéo hơn khi nghe nhầm, độ chính xác tuyệt đối vẫn
  phụ thuộc Chrome (xem §8.4).
- Hỏi về linh kiện → trả lời từ dữ liệu registry thật (tên, thứ tự lắp, kết nối),
  không bịa thông số.
- Bật **"Đọc to câu trả lời của AI"** trong Cài đặt để nghe TTS giọng tiếng Việt
  (giọng đọc phụ thuộc giọng có sẵn trong trình duyệt).
- Panel AI luôn ghi rõ: **"Chế độ lệnh local — AI API chưa cấu hình."**

### 4.8 Cử chỉ tay (trong Không gian 3D — mở bằng nút **Cử chỉ** trên thanh lõi)

1. Vào **Cài đặt** (menu ☰ → Cài đặt, mở dạng overlay) → bật **"Bật điều khiển bằng cử chỉ tay"** (mặc định TẮT — camera
   chỉ mở khi người dùng bấm nút, không tự mở, không ghi hình, không gửi video đi đâu).
2. Quay lại Không gian 3D → bấm **"Cử chỉ"** trên thanh lõi (drawer mở ở panel cử chỉ) → bấm **"Bật camera"** → dòng trạng thái hiện
   "Đang tải MediaPipe HandLandmarker (local)…" rồi chuyển sang đang chạy; khung
   preview hiện tay + skeleton. (MediaPipe nạp lười — chỉ tải khi bật cử chỉ.)
3. **Mới (Phase 14) — vùng dwell 2 giây (bắt buộc trước mọi cử chỉ):** tay chỉ có
   hiệu lực khi nằm trong khung nét đứt **và giữ yên trong khung đủ 2 giây liên tục**.
   Khung nét đứt hiện cả trong preview camera và trong khung 3D, tô màu theo trạng
   thái: **hổ phách = chưa kích hoạt** ("Đặt tay vào khung 2 giây để kích hoạt"),
   **cyan = đang giữ** (vòng tiến độ quanh tâm tay + đếm ngược 2,0 → 0 giây),
   **xanh lá = đã kích hoạt** ("Đã kích hoạt — cử chỉ sẵn sàng"). Tay rời khung
   trước 2 s → tiến độ reset ngay; đã kích hoạt rồi mà tay rời khung quá ~1 s →
   khóa lại, phải giữ lại đủ 2 s. **Trong lúc khóa, mọi cử chỉ đều bị bỏ qua** —
   vẫy tay, chụm ngón, nắm tay đều không làm gì. Đây là cách app chặn nhận nhầm
   tay mà chủ dự án đã thấy khi test thật.
4. Cử chỉ (sau khi đã kích hoạt bằng dwell 2 giây; tay chỉ có hiệu lực khi nằm trong khung nét đứt — vùng hiệu chỉnh):
   - **Bàn tay mở** — bật chế độ điều khiển; di chuyển tay để xoay mô hình.
   - **Chụm ngón cái–trỏ** — chọn linh kiện tại vị trí tay; giữ chụm để kéo.
   - **Nắm tay** — giữ/kéo linh kiện đang chọn.
   - **Hai tay** — mở rộng để phóng to, thu hẹp để thu nhỏ.
   - **Xoay cổ tay** (tay mở, giữ yên vị trí) — xoay mô hình.
   - **Hai ngón tay** — đổi chế độ công cụ (Chọn/Di chuyển/Xoay/Tỷ lệ).
   - **Chỉ 1 ngón** — chọn linh kiện tại đầu ngón trỏ.
   - **Mới (Phase 11) — Nắm tay rồi xòe 5 ngón** — tách toàn bộ linh kiện ra
     (đúng 1 lần mỗi lần chuyển đổi, chỉ khi mô hình chưa tách lớp).
   - **Mới (Phase 11) — Shaka (chỉ thò ngón cái + ngón út)** — lắp ráp lại toàn
     bộ linh kiện (đúng 1 lần mỗi lần nhận diện, chỉ khi mô hình đang tách lớp).
   - **Mới (Phase 14) — Vuốt ngang (bàn tay mở)** — sau khi đã kích hoạt, vuốt
     nhanh tay mở sang trái/phải trong khung: mô hình xoay quanh trục đứng theo
     hướng vuốt, vuốt càng nhanh xoay càng nhanh; dừng tay thì mô hình **trớn
     chậm dần rồi dừng** (không dừng đột ngột). Màn hình hiện mũi tên cong +
     tốc độ °/s khi đang vuốt. **Phân biệt:** di chuyển tay mở **chậm** vẫn là
     xoay camera như trước — chỉ vuốt **nhanh** mới thành vuốt xoay; đang chụm
     ngón kéo linh kiện thì vuốt không xoay mô hình.
   - **Mới (Phase 11) — Điểm trỏ tay:** khi bật cử chỉ và thấy tay, khung 3D hiện
     vòng phát sáng + chấm tròn theo vị trí tay; trỏ trúng linh kiện thì linh kiện
     đó highlight (kiểu highlight khi chọn); đang kéo thì vòng chuyển cam đậm.
5. Không có webcam → bấm **"Tay giả lập (demo)"** (có nhãn demo rõ ràng).
   Tay giả lập chạy đủ chu kỳ 11 giây gồm cả Shaka (lắp ráp lại sau khi tách).
   **Mới (Phase 14): tay giả lập cũng phải giữ đủ 2 giây trong khung mới kích
   hoạt** (nó luôn ở giữa khung nên sau ~2 s tự kích hoạt, demo chạy bình thường
   sau đó — không có đường bypass ẩn).
6. Tắt camera → preview dừng, trạng thái về "Cử chỉ tay đang tắt."
7. Hiệu chỉnh độ nhạy trong Cài đặt: ngưỡng tin cậy (0,5–0,9), làm mượt, số frame ổn
   định, vùng hiệu chỉnh. **Mới (Phase 15):** ngưỡng tin cậy mặc định **0,60**
   (hạ từ 0,65 — Phase 14 tăng lên 0,65 đã chặn cả cử chỉ thật khi tay hơi mờ),
   MediaPipe detection/presence/tracking **0,5** (về đúng mặc định MediaPipe —
   Phase 14 tăng lên 0,7/0,7/0,6 đã "đói" detection); chống nhận nhầm dồn về
   vùng dwell 2 giây. Số frame ổn định giữ **4** (tăng lên 5 làm cử chỉ thật chậm đi); tay
   có < 70% khớp trong khung hình bị bỏ qua, tay tin cậy nhất được ưu tiên khi
   thấy 2 tay.
8. **Hướng dẫn cử chỉ trong app:** bấm nút **"? Cử chỉ tay"** trên
   khung 3D, nút **"Hướng dẫn cử chỉ"** trong panel cử chỉ, hoặc nút trong **Cài đặt**
   để mở modal hướng dẫn: đủ 9 cử chỉ (cách làm + tác dụng + câu nói mẫu), dòng trạng
   thái hiển thị trực tiếp cử chỉ đang nhận được, mục đang nhận được sáng lên, nút
   **"Phóng to preview"** để xem skeleton tay rõ hơn. Kịch bản demo từng bước cho
   người thuyết trình xem file **`docs/HUONG_DAN_DEMO_CU_CHI.md`**.
9. **Mới (Phase 15) — chỉ báo tín hiệu tay trực tiếp:** panel cử chỉ và góc khung 3D
   hiện vạch sóng + nhãn + % điểm tin cậy MediaPipe từng frame: **`"Không thấy tay"`**
   (0 vạch — camera chưa phát hiện được tay), **`"Tay mờ — lại gần hơn / đủ sáng hơn"`**
   (1–2 vạch — tay cách camera 30–60 cm, đủ sáng, nền trơn, giữ cả bàn tay trong khung
   hình), **`"Tay rõ"`** (3 vạch — tín hiệu tốt, giữ tay trong khung nét đứt 2 giây để
   kích hoạt). Chỉ báo chỉ để chẩn đoán — không chặn cử chỉ.
   Lưu ý: dùng **camera tích hợp của laptop** để demo cử chỉ (đã bật lại lúc ~09:50
   ngày 08/12); camera Astra Pro vẫn lỗi đọc khung RGB.

### 4.9 Báo cáo (mục 7)

- Trang Báo cáo chạy Validation Engine thật trên trạng thái hiện tại: tên mô hình,
  linh kiện đã lắp / còn thiếu, lỗi + cách sửa, tỷ lệ hoàn thành %, thời gian thực
  hiện (tính từ mốc bắt đầu lắp ráp gần nhất — xem `NHUNG_HAN_CHE_CON_TON_TAI.md` mục 7),
  lịch sử thao tác.
- **Xuất file thật** (tải về máy): **Tải JSON** / **Tải Markdown** / **Tải CSV**
  (tên `bao-cao-<model>-YYYY-MM-DD-HHMMSS.<ext>`; CSV 1 dòng/linh kiện).
- **"Lưu báo cáo này"** → lưu vào kho (IndexedDB) + hiện trong "Báo cáo đã lưu"
  (mở lại / xóa có xác nhận). Mỗi lần Hoàn thiện mô hình tự tạo 1 bản ghi báo cáo.
- Dòng trạng thái kho phải ghi **"IndexedDB"** (pill topbar: "Demo local · IndexedDB").
  Tải lại trang → báo cáo đã lưu còn nguyên.

### 4.10 Cài đặt (menu ☰ → Cài đặt — mở dạng overlay, đóng bằng nút Đóng ✕ / bấm ra ngoài / Esc)

- Mô hình mặc định (áp dụng lần mở sau), tự xoay camera + tốc độ, hiện lưới, đọc to câu
  trả lời AI, màu nhấn giao diện, cài đặt cử chỉ (xem §4.8 mục 6).
- **Backend HTTP (đồng bộ tiến độ / báo cáo):** để trống = chế độ demo local (không gọi
  mạng, dữ liệu lưu trong trình duyệt). Nhập URL backend rồi bấm **"Kiểm tra kết nối"**
  để kiểm tra thật (xem §5).
- **"Xóa toàn bộ dữ liệu local"** (xác nhận 2 lớp): chỉ xóa dữ liệu demo trong trình
  duyệt (kho IndexedDB + mọi key `spacemotion.*` trong localStorage) rồi tải lại trang;
  không chạm file gốc trên đĩa.
- **"Khôi phục mặc định"**: trả cài đặt về mặc định.

---

## 5. Cấu hình backend HTTP (tùy chọn, hiện chưa có backend thật)

- Mặc định app chạy **chế độ demo local**: tiến độ + báo cáo lưu trong trình duyệt
  (IndexedDB, object store `kv`, database `spacemotion-db`); mất mạng vẫn chạy; có
  hàng chờ đồng bộ (outbox) khi offline.
- Khi nào có backend thật, nhập URL vào Cài đặt → **"Kiểm tra kết nối"** (gọi `ping()`
  thật, timeout 3–5 s). Hợp đồng API đang chờ server thật:
  `GET /api/health`, `/api/progress`, `/api/reports`, `/api/models/:id`
  (xem `KIEN_TRUC_SPACEMOTION_WEB.md` §14.2).
- Không có URL mặc định trỏ tới server nào; nhập URL sai → báo lỗi rõ + app vẫn chạy
  offline. **Dự án này không tạo backend server riêng** (master prompt cấm tạo backend
  trùng lặp không cần thiết).

---

## 6. Cấu hình AI provider sau này (Gemini / Groq — HIỆN CHƯA CẤU HÌNH)

- **Hiện tại app chạy chế độ lệnh local:** hiểu lệnh tiếng Việt (khớp từ khóa + thực
  thể sau khi chuẩn hóa dấu) và trả lời theo dữ liệu registry thật — không cần API key,
  không gọi mạng, không tốn chi phí.
- **Gemini (chính) / Groq (dự phòng) đang ở trạng thái CHƯA CẤU HÌNH:** mọi lời gọi
  đều bị từ chối rõ ràng (fail closed), không gọi mạng. Panel AI và Cài đặt đều ghi rõ
  trạng thái này.
- **Khi chủ dự án phê duyệt (cần phê duyệt chi phí trước):**
  1. Lấy API key của Gemini / Groq, đặt trong **biến môi trường của SERVER (backend
     proxy)** — **không bao giờ nhập key vào trình duyệt**, không đưa key vào
     frontend/repo/file báo cáo.
  2. Implement `GeminiProvider` / `GroqProvider` gọi qua backend proxy rồi đăng ký vào
     `AiProviderRegistry` (`src/modules/aiProviders.ts` — xem ghi chú trong file).
  3. Kiểm thử lại: provider lỗi → fallback đúng thứ tự, không rơi vào trạng thái
     "đang chờ AI" (fail closed).
- Trường `aiProvider` trong settings hiện chỉ nhận `'local'` (giữ sẵn để sau này đổi
  provider mà không đổi cấu trúc settings).

---

## 7. Kiểm thử nhanh (cho người nghiệm thu)

```powershell
cd D:\NCKH4cham0
npm test        # bộ test gộp 1 lệnh: 617 checks PASS (P3 122 + P4 79 + P5 60 + P6 93 + P7 79 + P10 63 + P11 39 + P12 52 + QA tĩnh P8 30)
npm run build   # phải exit 0, 0 lỗi TypeScript
```

- Test chạy bằng Node, không cần trình duyệt, không gọi mạng. Cảnh báo
  `THREE_CJS_DEPRECATED` khi chạy test là cảnh báo deprecation của test script biên dịch
  CommonJS — không ảnh hưởng kết quả (exit 0).
- Kiểm thử bằng trình duyệt thật (render, click/kéo, STT/mic, camera, IndexedDB,
  download, FPS) chưa làm ở bất kỳ phase nào — checklist chi tiết ở
  `KET_QUA_KIEM_THU.md` §7 (cho agent kiểm chứng / chủ dự án).

---

## 8. Lưu ý quan trọng khi demo

### 8.1 Dữ liệu ở đâu

- Mọi tiến trình + báo cáo + cài đặt chỉ lưu **trong trình duyệt này**
  (localStorage key `spacemotion.*` + IndexedDB `spacemotion-db`). Mở trình duyệt khác /
  máy khác → dữ liệu trống. Xóa dữ liệu trình duyệt → mất dữ liệu demo.

### 8.2 Không có tài khoản / đăng nhập

- App không có đăng nhập, không có tài khoản, không phân quyền — mở là dùng.

### 8.3 Không gửi dữ liệu đi đâu

- Bundle chính không chứa URL `https://` nào (kiểm chứng tĩnh Phase 8/9: 0 lượt),
  không CDN, không analytics. Riêng STT xem §8.4.

### 8.4 Giọng nói dùng Web Speech API của trình duyệt

- STT dùng `SpeechRecognition` / `webkitSpeechRecognition` (`lang='vi-VN'`) và TTS dùng
  `speechSynthesis` của trình duyệt. Trên Chrome, STT thường cần mạng (audio gửi qua
  dịch vụ speech của trình duyệt) — đây là hành vi của trình duyệt, không phải của app;
  app tự thân không gọi mạng. Cần kiểm chứng thật bằng mic trên Chrome (xem checklist
  `KET_QUA_KIEM_THU.md` §7.3). Trình duyệt không hỗ trợ / chưa cấp quyền mic → báo lỗi
  rõ, app vẫn chạy.
- **Mic luôn mở (Phase 13):** phiên recognition chạy `continuous=true`; Chrome tự
  dừng phiên sau một khoảng lặng (bắn `onend`) nên app tự mở phiên mới ngay khi còn
  bật — mic vẫn "luôn mở" dù phiên cũ đã kết thúc. Bật mic **bắt buộc phải bấm trong
  trang** (lần đầu trình duyệt hỏi quyền micro trong chính lần bấm đó); không thể tự
  bật mic khi tải trang. Tắt mic dừng phiên và hủy ngay mọi lần thử lại đang chờ.
- **Giọng nói fuzzy + hỏi lại (Phase 14) — giới hạn trung thực:** bộ nhận dạng là
  của Chrome (`SpeechRecognition`, `lang='vi-VN'`), app **không thể thay** bộ nhận
  dạng trong ngân sách này. Phase 14 chỉ cải thiện cách xử lý đầu ra: khớp mờ
  không dấu + sửa lỗi nghe nhầm (Levenshtein, không đoán mò khi có 2 ứng viên),
  bỏ từ đệm, hiện đúng câu đã nghe + độ tin cậy, và **hỏi lại thay vì thực thi
  khi độ tin cậy < 50%**. Độ chính xác tuyệt đối vẫn bị giới hạn bởi Chrome:
  phòng ồn, giọng địa phương, câu dài vẫn có thể nghe sai — khi đó app hỏi lại
  hoặc báo không hiểu, không hành động sai thay người dùng.

### 8.5 Đổi mô hình không có spinner

- Có chủ đích: đổi mô hình là build đồng bộ hình học thủ tục (không mạng, không tài
  nguyên ngoài) nên spinner không kịp vẽ; thay vào đó lỗi build/load sẽ báo toast rõ
  ràng và giữ nguyên mô hình cũ.

---

## 9. Khắc phục sự cố

| Triệu chứng | Cách xử lý |
|---|---|
| `npm run dev` báo cổng 5173 đã dùng | Tắt tiến trình đang giữ cổng 5173 rồi chạy lại; hoặc đổi cổng trong `vite.config.ts` (`server.port`) |
| `npm run preview` báo cổng 4173 đã dùng | Tắt preview cũ (tìm PID theo cổng 4173 rồi `Stop-Process`) rồi chạy lại |
| `npm run build` lỗi `JSON.parse` / BOM | Kiểm tra `package.json` không có BOM UTF-8 (mở bằng editor hiện BOM, lưu lại dạng UTF-8 không BOM) |
| Trang trắng, console có lỗi đỏ | Ghi lại đúng dòng lỗi đỏ (F12 → Console) + làm lại các bước; kiểm tra `npm run build` có exit 0 không |
| Trang tải nhưng không thấy mô hình 3D | Kiểm tra WebGL có bật trong trình duyệt không (`chrome://gpu`); thử tắt bloom ("Hiệu ứng hologram: Tắt") rồi đo lại |
| Bấm Micro không nhận giọng nói | Nhìn chấm đỏ + chữ trạng thái trên nút Mic ở topbar (xám "Mic tắt" = chưa bật; hổ phách "Mic lỗi" = xem thông báo trong panel AI); kiểm tra quyền mic (icon mic trên thanh địa chỉ) + mic mặc định của Windows + thử nói câu mẫu ngắn "Phóng to CPU"; xem §8.4 |
| Bấm "Bật camera" báo lỗi / kẹt ở "Đang tải…" | Kiểm tra quyền camera + webcam có bị app khác giữ không; thử "Tay giả lập (demo)"; kiểm tra file `public/vendor/mediapipe/hand_landmarker.task` còn đủ trên đĩa |
| Báo cáo đã lưu biến mất sau khi tải lại trang | Kiểm tra DevTools → Application → IndexedDB → `spacemotion-db` có dữ liệu không; nếu trình duyệt ở chế độ ẩn danh / chặn storage thì dữ liệu không giữ được |
| `npm test` FAIL ở Phase 8 QA | Đọc dòng `FAIL:` đầu tiên trong log — QA tĩnh kiểm tra version pin (1.5.1), không CDN/TODO, MediaPipe nạp lười, dispose đúng, vendor đủ file; sửa đúng nguyên nhân, không xóa test để cho pass |
| Cử chỉ không nhận dù tay trong khung | **Mới (Phase 14):** tay phải giữ trong khung đủ **2 giây** mới kích hoạt — xem khung nét đứt: hổ phách = chưa kích hoạt, cyan = đang đếm, xanh lá = đã kích hoạt; tay rời khung quá ~1 s thì khóa lại, giữ lại đủ 2 s. Kiểm tra thêm: tay có < 70% khớp trong khung bị bỏ qua. **Mới (Phase 15):** xem chỉ báo tín hiệu tay trong panel cử chỉ + góc khung 3D — "Không thấy tay" = camera chưa phát hiện được tay (đưa tay vào giữa khung, đủ sáng, tay cách camera 30–60 cm); "Tay mờ" = lại gần hơn / đủ sáng hơn / giữ cả bàn tay trong khung; "Tay rõ" mà cử chỉ vẫn không chạy thì kiểm tra dwell (khung phải xanh lá = đã kích hoạt). |
| Nói lệnh nhưng app hỏi lại thay vì chạy | **Mới (Phase 14):** độ tin cậy < 50% → app hỏi "Mình nghe là '…' — bạn có ý nói <lệnh>?" thay vì đoán mò — bấm nút gợi ý để chạy lệnh, hoặc nói lại rõ hơn; xem dòng "Bạn vừa nói: … — độ tin cậy N%" để biết app nghe sai ở đâu |

---

## 10. File báo cáo đi kèm (đủ 7 file theo master prompt §34)

| File | Nội dung |
|---|---|
| `BAO_CAO_KHAO_SAT_DU_AN.md` | Báo cáo audit Phase 0 |
| `KIEN_TRUC_SPACEMOTION_WEB.md` | Kiến trúc Phase 1–9 (D1–D4, stack, 18 module, luồng dữ liệu) |
| `DANH_SACH_TAI_NGUYEN_3D.md` | Bảng kiểm kê tài nguyên 3D (Phase 0) |
| `TIEN_DO_TRIEN_KHAI.md` | Trạng thái Phase 0–9 + kiểm chứng cuối |
| `KET_QUA_KIEM_THU.md` | Kết quả kiểm thử đầy đủ (§29–§30) + checklist trình duyệt thật (§7) |
| `HUONG_DAN_CHAY_DEMO.md` | File này |
| `NHUNG_HAN_CHE_CON_TON_TAI.md` | Giới hạn chưa khắc phục + bảng đối chiếu Definition of Done §33 |
| `docs/HUONG_DAN_DEMO_CU_CHI.md` | **Mới (Phase 10)** — kịch bản demo cử chỉ tay từng bước cho người thuyết trình |

Tài liệu tham khảo gốc (Phase 0): `docs/Hologram_tau_cao_toc.html`.
