# NHỮNG HẠN CHẾ CÒN TỒN TẠI — SpaceMotion Web Edition

- **Phiên bản:** 1.1.0 (Phase 10 — Presentation polish & AI/gesture upgrade, 08/12/2026)
- **Thư mục dự án trên PC:** `D:\NCKH4cham0`

Tài liệu này liệt kê trung thực mọi giới hạn chưa khắc phục sau Phase 10. Không có mục
nào dưới đây được giấu đi hay ghi "sẽ sửa" mà không có căn cứ. Mục nào cần trình duyệt
thật để kiểm chứng đều ghi rõ **NOT TESTED** — build pass và unit test pass không đồng
nghĩa với render/tương tác đúng trên trình duyệt thật.

> **Cập nhật Phase 10:** 3 vấn đề chủ dự án phản hồi lúc ~09:33 ngày 08/12 (giao diện
> quá tối giản, AI không hiểu câu tự nhiên, không biết demo cử chỉ) **đã khắc phục
> ở mức code + unit test** (xem §9 bên dưới) — nhưng phần hiển thị/tương tác Phase 10
> trên trình duyệt thật **vẫn chưa kiểm chứng**.

---

## 1. Chưa kiểm chứng bằng trình duyệt thật (giới hạn lớn nhất)

Real-browser (rendering, tương tác chuột/kéo, STT/mic, camera, IndexedDB/download, FPS)
**đã có baseline một phần ngày 08/12 ~09:15 (trước Phase 10)** — chủ dự án mở trang
trong Chrome của mình: render + tương tác cơ bản **PASS** (trang tải đầy đủ, 8 mục nav,
4 nhóm/35 linh kiện, bấm toa giữa → panel cập nhật "Toa giữa", Tách lớp 12/13→0/13,
Chạy tàu 0→350 km/h kèm vệt luồng khí, lắp lại 13/13). Console DevTools **chưa đọc
được trực tiếp** (bằng chứng gián tiếp: Registry OK, không lỗi tham chiếu, không CDN).
Giọng nói thật, cử chỉ thật, FPS, persistence **vẫn NOT TESTED**. Giao diện Phase 10
(hero, thẻ SVG, modal cử chỉ, dots trình chiếu, lệnh AI mới) **chưa kiểm chứng trên
trình duyệt thật**.
Checklist chi tiết từng mục để kiểm chứng: `KET_QUA_KIEM_THU.md` §7 + §9.3. Cụ thể:

- **Rendering + Viewer:** trang tải lên có trắng không, console có lỗi đỏ không; 4 nhóm
  có hiện đúng mô hình 3D không; xoay 360°/zoom/pan có mượt không; 6 góc nhìn đặt sẵn có
  đúng không; click chọn linh kiện có highlight đúng (xanh dương + viền cam) không;
  hologram (bloom) + chế độ xem thực + Quét + chạy tàu 350 km/h có đổi hình đúng không.
- **Assembly thật:** kéo linh kiện tới đích có hiện ghost wireframe đúng màu không
  (lục/vàng/đỏ); thả đúng có khớp + cập nhật tiến độ không; lắp sai có báo lỗi + hướng
  dẫn sửa không; Hoàn thiện có phát sáng + banner + báo cáo tự tạo không; tải lại trang
  tiến độ có còn không.
- **Voice thật (Chrome, mic + quyền):** nói mẫu câu có thực hiện đúng không; câu không
  hiểu có trả lời "không hiểu" + gợi ý không; trình duyệt không hỗ trợ / chưa cấp quyền
  mic có báo lỗi rõ + app vẫn chạy không; TTS có đọc trả lời không.
- **Gesture thật (Chrome/Edge, webcam + quyền):** bật camera có hiện trạng thái tải
  MediaPipe + preview tay/skeleton không; 6 cử chỉ + 2 tay + xoay cổ tay có tác dụng
  đúng không; từ chối quyền camera có báo lỗi rõ không; "Tay giả lập (demo)" có chạy
  khi không có webcam không.
- **Backend / Báo cáo / Cài đặt thật:** trang Báo cáo có ghi "IndexedDB" + pill topbar
  "Demo local · IndexedDB" không; Hoàn thiện PC có tạo báo cáo trong "Báo cáo đã lưu"
  không; Tải JSON/Markdown/CSV có tải về đúng nội dung không; tải lại trang báo cáo có
  còn không; DevTools → IndexedDB → `spacemotion-db` có dữ liệu không; nhập URL backend
  sai → Kiểm tra kết nối có báo lỗi rõ + app vẫn chạy offline không.
- **Presentation / Demo thật:** kịch bản 8 bước có tự chạy đúng không (next/previous/
  pause/stop); thoát trình chiếu camera + trạng thái có khôi phục không; demo robot
  10 bước có chạy hết qua VoiceAssistant thật không.

**Rà soát tĩnh Phase 9 đã làm thay cho kiểm chứng thật:** mở được tất cả 8 mục nav
(`showView` + `ViewId` đủ 8 giá trị, `wireNavigation` gắn click cho mọi `[data-view]`);
toàn bộ ID trong `index.html` (163 id) khớp code TS — không có id nào code gọi mà HTML
thiếu; toàn bộ nút trong HTML (60+ nút `btn-*`/`tool-*`/`pres*`/`presbar*`/`set-*`/
`gesture-*`/`demo-*`/`reports-*`) đều có tham chiếu trong TS — **không phát hiện nút
chết hay trang placeholder**; grep `TODO|FIXME|stub` trong `src/` + `index.html` = 0.
Nhưng đây vẫn chỉ là kiểm chứng tĩnh — click/kéo/render thật chưa ai thử.

---

## 2. Hiệu năng chưa đo thật

- **FPS 45–60 trên máy demo: NOT TESTED.** Chưa đo được từ worker (cần trình duyệt thật).
  Hướng dẫn đo: DevTools → Rendering → Frame Rendering Stats (hoặc Performance record
  10 s khi xoay + chạy tàu). Nếu tụt dưới 45 thì tắt bloom trong Cài đặt rồi đo lại để
  đối chiếu (xem `KET_QUA_KIEM_THU.md` §4.4).
- **VRAM / rò GPU: chưa đo thật.** Sửa rò ở Phase 8 (`disposeScanGroupChildren` trước
  `clear()`, `composer.dispose()`, `disposeMaterial()` kèm texture) mới kiểm chứng bằng
  đọc code + QA tĩnh + chuỗi dispose có trong bundle. Cần đo thật: đổi mô hình 10 lần
  liên tiếp → DevTools → Performance → Memory: số geometry/material không tăng vô hạn;
  đối chiếu `renderer.info` nếu có.
- **Kích thước đo thật (Phase 9):** `dist/` tổng **28.708.661 B (~27,4 MB)**; bundle JS
  chính 887.982 B (gzip ~229 kB); CSS 35.358 B; `dist/index.html` 30.631 B; build
  68 modules, vite ~7,5 s. Kích thước lớn chủ yếu do MediaPipe (xem mục 8).

---

## 3. Giọng nói / AI — giới hạn đã biết

- **STT / TTS / mic thật: NOT TESTED** (cần Chrome + mic + quyền; xem §1).
- **STT dùng Web Speech API của trình duyệt** (`SpeechRecognition` /
  `webkitSpeechRecognition`, `lang='vi-VN'`). Trên Chrome, STT thường cần mạng (audio
  gửi qua dịch vụ speech của trình duyệt) — đây là hành vi của trình duyệt, không phải
  của app; app tự thân không gọi mạng (bundle chính chứa 0 URL `https://`). Chưa kiểm
  chứng thật trên Chrome.
- **Mic luôn mở (Phase 13) — caveat Chrome đã biết, chưa kiểm chứng thật:** nhận
  dạng cần mạng (Chrome gửi âm thanh lên máy chủ Google để nhận dạng — app không tự
  upload audio đi đâu, nhưng dịch vụ speech của trình duyệt thì có); mất mạng →
  lỗi `network`, app tự thử lại tối đa 3 lần rồi báo lỗi. Bật mic bắt buộc phải bấm
  trong trang (lần đầu trình duyệt hỏi quyền micro) — không thể tự bật khi tải
  trang, mic TẮT mặc định. Chrome tự dừng phiên sau khoảng lặng — app tự mở phiên
  mới (đã test logic bằng phiên giả, chưa kiểm chứng bằng mic thật trên Chrome).
- **TTS giọng tiếng Việt phụ thuộc giọng có sẵn trong trình duyệt** (`speechSynthesis`);
  máy không có giọng vi-VN thì câu trả lời không đọc được tiếng Việt chuẩn.
- **Parser khớp từ khóa, chưa hiểu câu tự do.** Intent Parser chuẩn hóa dấu tiếng Việt
  (NFD + đ→d) rồi khớp từ khóa + thực thể theo mẫu lệnh. **Phase 10 đã thêm các cách
  nói tự nhiên thường gặp** (liệt kê linh kiện 12 cách nói, xoay chậm, bấm/nhấn vào,
  zoom vào/ra, tách ra, cho tàu chạy đi, làm xong mô hình, quay lại vị trí ban đầu —
  63 checks PASS) nhưng câu diễn đạt tự do ngoài mẫu → `unknown` + gợi ý mẫu câu
  (không bịa) — đúng thiết kế, người dùng vẫn phải nói theo mẫu mới điều khiển được.
- **Phase 14 — khớp mờ + hỏi lại (đã làm, chưa kiểm chứng thật):** `fuzzyCorrectText`
  sửa lỗi nghe nhầm theo khoảng cách Levenshtein (ngưỡng 1 với từ ≤ 6 ký tự, 2 với
  từ ≥ 7 ký tự; không sửa khi có 2 ứng viên cùng khoảng cách — không đoán mò), bỏ
  từ đệm, thêm alias tự nhiên; câu không dấu vẫn hiểu. Độ tin cậy < 50% → hỏi lại
  thay vì thực thi, kèm nút một chạm. Panel AI hiện đúng câu đã nghe + độ tin cậy
  và nhật ký 5 câu gần nhất. **Giới hạn còn nguyên:** bộ nhận dạng là của Chrome —
  app chỉ khôi phục khéo hơn khi nghe nhầm, độ chính xác tuyệt đối vẫn phụ thuộc
  Chrome; câu dài, phòng ồn, giọng địa phương vẫn có thể nghe sai (khi đó app hỏi
  lại hoặc báo không hiểu, không hành động sai). Kiểm chứng thật xem
  `KET_QUA_KIEM_THU.md` §13.2.
- **Phase 14 — vùng dwell 2 giây + siết nhận diện (đã làm, chưa kiểm chứng thật):**
  tay phải giữ trong khung đủ 2 s mới kích hoạt cử chỉ (khung hổ phách/cyan/xanh lá
  trong preview + khung 3D, vòng tiến độ, rời khung quá ~1 s grace thì khóa lại);
  khi khóa, mọi cử chỉ bị bỏ qua — chặn nhận nhầm tay. MediaPipe detection/presence
  0,7, tracking 0,6, classifier 0,65, stableFrames giữ 4; tay < 70% khớp trong khung
  bị bỏ qua; tay giả lập tuân thủ dwell như tay thật. Chưa kiểm chứng trên camera
  thật (xem `KET_QUA_KIEM_THU.md` §13.2) — dwell có thể khiến demo chậm hơn ~2 s
  ở lần kích hoạt đầu, và tay rung/ánh sáng yếu vẫn có thể làm dwell reset liên tục.
- **Di chuyển mô hình bằng giọng nói: từng bước 0,5 đơn vị** (`MOVE_STEP = 0.5`,
  `src/modules/modelMovement.ts`). Không giữ để di chuyển liên tục bằng giọng nói —
  muốn đi xa thì nói nhiều lần, hoặc giữ nút di chuyển / dùng WASD / kéo chuột.
- **Xoay linh kiện riêng vẫn tức thời.** (Đính chính ghi chú cũ: xoay **mô hình** bằng
  giọng nói đã mượt từ Phase 6 — nội suy tween, 45° ~300 ms, 360° ~1.200 ms, tối đa
  1.500 ms; **Phase 10 thêm xoay chậm: 1 vòng ~6.000 ms, dừng được giữa chừng bằng
  "Dừng lại"**; chỉ lệnh xoay **linh kiện riêng** (`rotate_component`) vẫn gán góc ngay
  tức khắc qua `rotateComponentBy`.)
- **Không kiểm tra va chạm vật lý.** Không có collision detection: linh kiện kéo đi có
  thể đi xuyên qua linh kiện khác; Smart Snap chỉ xét khoảng cách tới đích (ngưỡng
  0,58), không xét va chạm với vật xung quanh. Validation chỉ kiểm tra vị trí / góc /
  thứ tự / kết nối so với đích, không kiểm tra chồng lấn hình học.
- **AI provider cloud chưa cấu hình (Gemini chính / Groq dự phòng).** Mọi lời gọi đều
  bị từ chối rõ ràng (fail closed), không gọi mạng, không tốn chi phí. Cấu hình sau này
  cần phê duyệt chi phí + key đặt trong biến môi trường của server (backend proxy),
  không bao giờ nhập key vào trình duyệt (xem `HUONG_DAN_CHAY_DEMO.md` §6).

---

## 4. Cử chỉ tay — giới hạn đã biết

- **Camera / nhận diện tay thật: NOT TESTED** (cần Chrome/Edge + webcam + quyền; xem §1).
- **Phase 10 đã thêm hướng dẫn cử chỉ trong app** (modal mở từ nút "?" trên khung 3D,
  panel cử chỉ, Cài đặt — đủ 7 cử chỉ thật, live feedback + highlight cử chỉ đang
  nhận, phóng to preview) **và kịch bản demo `docs/HUONG_DAN_DEMO_CU_CHI.md`** — nhưng
  modal + kịch bản này **chưa kiểm chứng trên trình duyệt thật**. Lưu ý thực tế:
  camera tích hợp của laptop đã bật lại lúc ~09:50 ngày 08/12 (trước đó bị tắt nên
  app không tìm thấy camera); dùng camera tích hợp để demo, camera Astra Pro vẫn
  lỗi đọc khung RGB.
- **Rust WASM (`kineverse_core`) và delegate GPU/CPU của MediaPipe chưa chạy thật trên
  máy demo** — fallback TS/CPU đã có trong code (lỗi GPU → thử CPU; lỗi WASM → dùng bộ
  phân loại TS), nhưng đường chạy thật qua WASM/GPU chưa ai thử.
- **Classifier kế thừa ngưỡng/shape gate của `JsFallbackPipeline` gốc** — tay thật có
  thể cần hiệu chỉnh độ nhạy; đã có sẵn chỉnh ngưỡng tin cậy / làm mượt / số frame ổn
  định / vùng hiệu chỉnh trong Cài đặt.
- **Kéo bằng cử chỉ luôn dùng ngữ nghĩa MOVE**, khác kéo chuột ở chế độ Xoay/Tỷ lệ
  (gizmo theo tool mode) — hành vi khác nhau có chủ đích, cần nhớ khi demo cử chỉ.
- **Tay chỉ có hiệu lực khi nằm trong khung nét đứt** (vùng hiệu chỉnh) trên khung
  preview; tay ra ngoài khung thì cử chỉ không tác dụng.

---

## 5. Backend / Persistence — giới hạn đã biết

- **IndexedDB thật + download file thật + migration tiến trình cũ: NOT TESTED** trên
  trình duyệt (xem §1). Logic đã test đầy đủ bằng Node (DataStore, migration 1 lần +
  bản ghi hỏng bị bỏ qua, báo cáo CRUD, lịch sử 500 FIFO, outbox, settings mirror,
  xuất JSON/Markdown/CSV — 79 checks Phase 7).
- **HttpBackend chưa có backend thật.** Chỉ test qua server HTTP local trong unit test.
  Hợp đồng API `/api/health`, `/api/progress`, `/api/reports`, `/api/models/:id` đang
  chờ server thật. Không thuộc phạm vi dự án này (master prompt cấm tạo backend trùng
  lặp không cần thiết); khi nào có backend thật thì nhập URL vào Cài đặt + bấm Kiểm tra
  kết nối.
- **Thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất** (mở chế độ lắp
  ráp / Tách lớp / cầm kéo linh kiện lần đầu; fallback lần mở gần nhất). Nếu người dùng
  mở mô hình đã lắp sẵn rồi bấm Hoàn thiện ngay thì thời gian tính từ lần mở gần nhất —
  vẫn là ước lượng trung thực (ghi rõ nguồn trong code), không phải thời gian lắp thực.

---

## 6. Hiển thị / mô hình — sai khác có chủ đích

- **"Chế độ xem thực" không phải vật liệu thật.** Bật chế độ này đổi sang
  `MeshStandardMaterial` với **màu phân biệt theo linh kiện** — không phải vật liệu/
  texture thật của tàu/robot/cầu/PC (mô hình dựng bằng hình học thủ tục, không có
  texture thật). Tên nút "xem thực" dễ gây hiểu là vật liệu thật — thực chất chỉ là
  màu chuẩn phân biệt linh kiện.
- **Tà vẹt tàu** đổi từ line sang hộp mỏng để raycast được (sai khác nhỏ so với bản
  gốc, có chủ đích).
- **Bản gốc ghi "4 nhịp mặt cầu" nhưng `PIECE_SPECS` chỉ có 2 mảnh mặt cầu** — giữ đúng
  2 mảnh theo code gốc (kế thừa từ `kineverse-ai/web/`).
- **Đổi mô hình không có spinner** (quyết định có chủ đích — build đồng bộ hình học thủ
  tục, không mạng/tài nguyên ngoài, spinner không kịp vẽ; đã bù bằng báo lỗi rõ ràng
  khi build/load thất bại + giữ nguyên mô hình cũ).
- **Bước Hoàn thiện trong kịch bản trình chiếu** ghi nhận `markCompleted` khi validation
  đạt nhưng **không hiện banner hoàn thành** (banner chỉ hiện khi bấm nút Hoàn thiện
  ngoài trình chiếu).
- **Demo Mode:** `toggleListening` không await trong `prepareDemo` (ghi trong
  `KIEN_TRUC_SPACEMOTION_WEB.md` §14) — chuẩn bị demo có thể chưa bật mic xong đã chạy
  bước tiếp theo; demo vẫn chạy hết (đã test logic), nhưng mic có thể chưa sẵn ở bước
  đầu khi chạy thật.

---

## 7. Dung lượng / kỹ thuật

- **`dist/` ~27,4 MB chủ yếu là MediaPipe:** 2 bản wasm SIMD (9.502.124 B) +
  non-SIMD (9.376.240 B) + model `hand_landmarker.task` (7.819.105 B) + font local
  440.236 B (2 họ font × 3 trọng số × 4 subset, cả woff + woff2). Không xóa bản
  non-SIMD vì sẽ hỏng máy không hỗ trợ SIMD (thiết kế có sẵn của MediaPipe
  FilesetResolver, tự chọn bản phù hợp lúc chạy).
- **Cảnh báo `THREE_CJS_DEPRECATED`** khi chạy unit test Node (test script biên dịch
  CommonJS; `require("three")` sẽ bị loại bỏ trong tương lai) — chỉ là cảnh báo, exit 0,
  không ảnh hưởng build/test. Sửa triệt để cần chuyển test sang ESM/tsx — ngoài phạm vi.
- **Console output `npm test` qua SSH đôi lúc lỗi font tiếng Việt** ở vài dòng (hiện
  tượng truyền tải qua SSH; file log trên đĩa vẫn đúng) — không phải lỗi sản phẩm.
- **File thừa ở thư mục gốc:** `main.ts` + `style.css` ở gốc `D:\NCKH4cham0` là bản sao
  cũ (Phase 7 / Phase 1) của `src/main.ts` + `src/style.css`; app thực chạy
  `/src/main.ts` theo `index.html`, file gốc không được dùng. Để nguyên, không xóa
  trong Phase 9 để tránh đụng chạm ngoài phạm vi — dọn khi chủ dự án đồng ý.
- **Comment cũ còn sót trong code (không ảnh hưởng chạy):** `src/modules/toast.ts`
  còn ghi ví dụ "chưa có ở Phase 3"; `src/viewer/Viewer.ts` còn ghi "Chưa có ở
  Phase 2 (thuộc Phase 3)" — đều là ghi chú lịch sử, chức năng đã implement đầy đủ.
  QA tĩnh vẫn PASS vì grep chỉ cấm `TODO|FIXME|stub`.

---

## 8. Bảng đối chiếu Definition of Done (master prompt §33)

> **Ghi chú về nguồn:** bản text verbatim của master prompt §33 (20 tiêu chí) không có
> trong `D:\NCKH4cham0` (đã tìm trong toàn bộ file `.md` của dự án — không có file nào
> ghi §33). Bảng dưới đây đối chiếu theo các yêu cầu đã được ghi thành văn trong dự án:
> checklist kiểm thử §29 + hiệu năng §30 (`KET_QUA_KIEM_THU.md` §§3–4), phạm vi từng
> phase (§32, `TIEN_DO_TRIEN_KHAI.md`), và kiến trúc (`KIEN_TRUC_SPACEMOTION_WEB.md`).
> Tiêu chí nào chưa có bằng chứng trình duyệt thật thì ghi **CHƯA ĐẠT / ĐẠT MỘT PHẦN**,
> không đánh dấu đạt khống.

| # | Tiêu chí (§33 — diễn giải theo §29/§30 + §32) | Kết quả | Bằng chứng / lý do |
|---|---|---|---|
| 1 | Đủ 4 nhóm mô hình / 35 linh kiện, mở được từng nhóm | ✅ **ĐẠT** | Registry đủ 4 nhóm + 35 linh kiện có `assemblyOrder`; unit test P3 122 checks PASS; chuyển đổi mô hình có xử lý lỗi (toast, Phase 8). Render thật: **PASS ngày 08/12 ~09:15** (4 nhóm/35 linh kiện hiện đúng, bấm toa giữa → panel cập nhật) |
| 2 | Viewer: xoay 360° / zoom / pan / reset / 6 góc nhìn | ✅ **ĐẠT (logic)** / thao tác chuột thật NOT TESTED | Code `Viewer.ts`: OrbitControls + `fitCameraToModel` + preset; logic rotate/tween test P6 93 checks PASS. Thao tác chuột thật: NOT TESTED |
| 3 | Chọn linh kiện (raycast) + highlight + panel thông tin | ✅ **ĐẠT** | Logic chọn test qua P3/P4 (selectById, executor chọn CPU/GPU); highlight + panel có trong code. Click thật: **PASS ngày 08/12 ~09:15** (bấm toa giữa → panel "Toa giữa") |
| 4 | Hologram (bloom) + chế độ xem thực + Quét + chạy tàu | ✅ **ĐẠT (logic)** / đổi hình thật một phần | EffectComposer + bloom + xem thực + quét 2,2 s + chạy tàu 0–350 km/h có trong code (P2). Chạy tàu thật: **PASS ngày 08/12 ~09:15** (0→350 km/h kèm vệt luồng khí). Bloom/xem thực/quét thật: NOT TESTED. Xem thực ≠ vật liệu thật (mục 6) |
| 5 | Lắp ráp: kéo/thả, Smart Snap 0,58, ghost wireframe đúng màu | ✅ **ĐẠT** | Unit test P3: snap đúng 35/35 linh kiện tại đích; ghost lục/vàng/đỏ theo kết quả snap — 122 checks PASS |
| 6 | Validation đúng/sai (vị trí/góc/đích/thứ tự/kết nối) + Hoàn thiện | ✅ **ĐẠT** | Unit test P3/P6: wrong-orientation/target/order, validation 100%/thiếu/sai vị trí/sai góc/sai thứ tự/lỗi kết nối; demo robot lắp đủ → valid 100% → hoàn thiện → trình chiếu |
| 7 | Giọng nói vi-VN: STT, parser 40+ mẫu, executor + từ chối lệnh sai | ✅ **ĐẠT (logic)** / STT thật NOT TESTED | Unit test P4 79 checks: normalize tiếng Việt, parse, alias, validate, executor chỉ thực thi khi validation OK, câu không hiểu → unknown + gợi ý. **Phase 10: +63 checks** (liệt kê linh kiện, xoay chậm, cách nói tự nhiên). Mic/STT thật: NOT TESTED |
| 8 | AI trả lời từ dữ liệu thật, không bịa; provider cloud fail-closed | ✅ **ĐẠT (logic)** | `aiConversation.ts` trả lời theo registry; `aiProviders.ts`: Gemini/Groq `configured: false`, `ask()` reject, không gọi mạng, không tốn chi phí; UI ghi rõ "AI API chưa cấu hình" |
| 9 | Cử chỉ: 6 cử chỉ + 2 tay + xoay cổ tay + vùng hiệu chỉnh | ✅ **ĐẠT (logic)** / camera thật NOT TESTED | Unit test P5 60 checks: classifier (ổn định 4 frame, ngưỡng tin cậy), TwoHandWristTracker, vùng hiệu chỉnh, GestureActionController. **Phase 10: +modal hướng dẫn trong app (7 cử chỉ thật) + kịch bản demo `docs/HUONG_DAN_DEMO_CU_CHI.md`** — chưa kiểm chứng trên trình duyệt thật. Tay thật qua webcam: NOT TESTED |
| 10 | Di chuyển mô hình thật (nút/WASD/kéo chuột/giọng nói), kẹp giới hạn | ✅ **ĐẠT (logic)** / kéo thật NOT TESTED | Unit test P6: `ModelMovementController` + clamp X/Z ±4, Y −1..3 — 93 checks PASS. Kéo/WASD thật: NOT TESTED. Giọng nói dời từng bước 0,5 (mục 3) |
| 11 | Trình chiếu 8 bước (4 mô hình) + Demo robot 10 bước (§28) | ✅ **ĐẠT (logic)** / chạy thật NOT TESTED | Unit test P6: kịch bản đủ 8 bước + runner next/previous/auto/pause/stop; demo robot chạy xong finished, bước 9 lắp sai rồi sửa, bước 10 hoàn thiện → trình chiếu → tự chạy. Toàn màn hình thật: NOT TESTED |
| 12 | Backend demo local + IndexedDB + outbox + HttpBackend | ⚠️ **ĐẠT MỘT PHẦN** | Logic PASS 79 checks P7 (LocalDemoBackend ping/save/load, offline → outbox 2 mục + sync 2, HttpBackend qua server HTTP local thật). IndexedDB/download thật: NOT TESTED. HttpBackend với backend thật: NOT TESTED (chưa có server thật) |
| 13 | Báo cáo đầy đủ + xuất JSON/Markdown/CSV thật | ✅ **ĐẠT (logic)** / download thật NOT TESTED | Unit test P7: reportBuilder (100%/thiếu CPU 78%/sai vị trí/lỗi kết nối), xuất file JSON parse lại đúng, Markdown có tên + 100%, CSV đủ 9 dòng PC + escape đúng, tên file `bao-cao-<model>-*.json`. Tải file thật trên trình duyệt: NOT TESTED |
| 14 | Không stub/placeholder/TODO, không CDN, offline | ✅ **ĐẠT** | QA tĩnh P8 30 checks PASS (chạy lại ở P9 sau khi bump version): grep `TODO\|FIXME\|stub` trong `src/` + `index.html` = 0; bundle `https://` = 0, `cdn.jsdelivr\|cdnjs\|unpkg\|googleapis` = False; `BackendApiStub\|TODO Phase` = False. Rà soát tĩnh P9: 8 mục nav mở được, không nút chết |
| 15 | Build pass + test gộp 1 lệnh toàn bộ PASS | ✅ **ĐẠT** | `npm test` Phase 10: **526 checks PASS, exit 0** (P3 122 + P4 79 + P5 60 + P6 93 + P7 79 + QA tĩnh P8 30 + P10 mới 63). `npm run build` Phase 10: **exit 0**, 68 modules, vite 6,56 s, 0 lỗi TS |
| 16 | Hiệu năng: bundle gọn, preview 200, vendor đủ | ✅ **ĐẠT** (kích thước) / FPS NOT TESTED | Preview WMI cổng 4173 Phase 10: trang chính **200** (33.532 B — đúng index.html v1.1.0), PID mới 8116. FPS 45–60 + đo VRAM: NOT TESTED (mục 2) |
| 17 | Loading indicator + báo lỗi tải tài nguyên rõ ràng | ✅ **ĐẠT** | MediaPipe: trạng thái "Đang tải… " + kiểm tra HEAD file `.task` 404 → báo rõ đường dẫn + fallback GPU→CPU, WASM→TS. Đổi mô hình: không spinner (có lý do, mục 6) + báo lỗi toast rõ ràng khi build/load thất bại, giữ mô hình cũ (Phase 8) |
| 18 | Tương thích Chrome/Edge + dọn dẹp (không file tạm, không rò) | ⚠️ **ĐẠT MỘT PHẦN** | Build pass, preview 200, không CDN/TODO, không còn file `.tmp-*` sau test, server preview đã tắt sau kiểm chứng. **Render/tương tác cơ bản PASS trên Chrome thật ngày 08/12 ~09:15** (trước Phase 10); giao diện Phase 10 chưa kiểm chứng; đo rò GPU thật vẫn NOT TESTED (mục 2) |
| 19 | Đủ 7 file báo cáo theo §34 | ✅ **ĐẠT** | `BAO_CAO_KHAO_SAT_DU_AN.md`, `KIEN_TRUC_SPACEMOTION_WEB.md`, `DANH_SACH_TAI_NGUYEN_3D.md`, `TIEN_DO_TRIEN_KHAI.md`, `KET_QUA_KIEM_THU.md`, `HUONG_DAN_CHAY_DEMO.md`, `NHUNG_HAN_CHE_CON_TON_TAI.md` (file này) — tất cả đã cập nhật Phase 10 (v1.1.0); thêm `docs/HUONG_DAN_DEMO_CU_CHI.md` (kịch bản demo cử chỉ, Phase 10) |
| 20 | Không secret/key, không chi phí API, không đổi D1–D4 | ✅ **ĐẠT** | Chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code (key AI nằm ngoài dự án, chưa cấu hình); không mua dịch vụ, không phát sinh chi phí API; quyết định D1–D4 giữ nguyên; không gửi email |

**Tổng kết đối chiếu:** 16/20 ĐẠT (trong đó 5 tiêu chí ĐẠT ở mức logic, phần trình duyệt
thật vẫn chờ kiểm chứng), 2 ĐẠT MỘT PHẦN (12, 18), 0 tiêu chí ghi ĐẠT khống. Điểm nghẽn
còn lại là **kiểm chứng bằng trình duyệt thật** — render/tương tác cơ bản đã PASS
ngày 08/12 ~09:15 (trước Phase 10); giao diện Phase 10 + giọng nói/cử chỉ thật + FPS
+ persistence vẫn chờ kiểm chứng (checklist `KET_QUA_KIEM_THU.md` §7 + §9.3) — do
agent kiểm chứng / chủ dự án thực hiện sau Phase 10.

---

## 9. Phase 10 — 3 vấn đề chủ dự án phản hồi đã khắc phục (08/12/2026 ~10:45, v1.1.0)

Chủ dự án thử demo thật lúc ~09:33 ngày 08/12 và phản hồi 3 vấn đề; cả 3 đã sửa
ở mức code + unit test trong Phase 10:

| # | Vấn đề chủ dự án phản hồi | Đã làm (Phase 10) | Trạng thái |
|---|---|---|---|
| 1 | Giao diện quá đơn giản/tối giản, không trình bày được với khán giả | Hero banner Dashboard + thẻ mô hình có hình SVG hologram, badge độ khó, thanh tiến độ; hiệu ứng chuyển trang/hover; Presentation Mode có chấm tiến độ 8 bước + chú thích to hơn | ✅ **ĐÃ SỬA (code + test)** — render thật chưa kiểm chứng |
| 2 | AI chỉ thực thi câu lệnh đơn giản, không hiểu câu tự nhiên | Parser hiểu liệt kê linh kiện (12 cách nói, trả tên thật từ registry), xoay 360 chậm (~6 s, dừng được), 7 cách nói tự nhiên khác; 63 checks PASS | ✅ **ĐÃ SỬA (code + test)** — mic thật chưa kiểm chứng |
| 3 | Không biết demo cử chỉ tay bằng camera | Modal hướng dẫn cử chỉ trong app (3 lối vào, 7 cử chỉ thật, live feedback, phóng to preview) + kịch bản demo `docs/HUONG_DAN_DEMO_CU_CHI.md` | ✅ **ĐÃ SỬA (code + test)** — camera thật chưa kiểm chứng |

**Vẫn chưa khắc phục (không đổi so với trước Phase 10):** giọng nói thật (STT/TTS/mic),
cử chỉ thật qua webcam, FPS 45–60, IndexedDB/download thật, console DevTools chưa đọc
trực tiếp, HttpBackend chưa có server thật, parser vẫn khớp từ khóa (chưa hiểu câu tự
do hoàn toàn), xoay linh kiện riêng vẫn tức thời, không va chạm vật lý, `dist/` ~27 MB
do MediaPipe, 2 file thừa ở gốc (`main.ts`, `style.css`).

---

## 10. Phase 11 — Gesture demo upgrade + giao diện tối giản (08/12/2026 ~11:30, v1.2.0)

| # | Yêu cầu Phase 11 | Đã làm | Trạng thái |
|---|---|---|---|
| 1 | Điểm trỏ tay trong khung 3D (vòng + chấm theo tay, trỏ trúng thì highlight) | Viewer thật thêm `pickComponentAtNormalized`/`setHoverComponent`; controller thêm `onPointer`/`hidePointer`; AppShell đặt vị trí marker; 5 test điểm trỏ PASS | ✅ **ĐÃ LÀM (code + test)** — camera thật + trình duyệt thật chưa kiểm chứng |
| 2 | Nắm tay → xòe 5 ngón = tách toàn bộ, đúng 1 lần/chuyển đổi, chỉ khi chưa tách | ACTIVATE + `prevGesture === 'fist'` + guard `isExploded() === false` + không animation; 5 test PASS | ✅ **ĐÃ LÀM (code + test)** — camera thật chưa kiểm chứng |
| 3 | Cử chỉ Shaka = lắp ráp lại toàn bộ, đúng 1 lần/nhận diện, chỉ khi đang tách | Lớp `SHAKA` + sự kiện `REASSEMBLE` + case controller + guide 8 mục + demo 11 s; 11 test Shaka + 3 test lắp ráp PASS | ✅ **ĐÃ LÀM (code + test)** — camera thật chưa kiểm chứng |
| 4 | Giao diện tối giản nhất: 3D toàn màn hình, panel chỉ mở khi cần | Topbar gọn + menu overlay + drawer phải + Cài đặt overlay + Dashboard 4 thẻ + thanh lõi 5 nút + OverlayManager (11 test PASS); AI panel + thanh trình chiếu sang `[hidden]` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 5 | Mọi ẩn/hiện dùng `[hidden]` + guard, không lặp lỗi "bấm đóng không được" | Audit toàn bộ class có `display` dùng chung `[hidden]`; thêm guard cho 6 class; **bắt được 2 lỗi cùng họ còn sống** (banner hoàn thiện luôn hiện, chữ "Camera chưa bật" đè preview) — đã sửa | ✅ **ĐÃ SỬA (code + test)** — trình duyệt thật chưa kiểm chứng |

**Quyết định diễn giải (ghi lại để chủ dự án đối chiếu):**
- Cài đặt giữ nguyên là một "view" (`showView`) nhưng hiển thị dạng overlay modal —
  không tách thành module overlay riêng — vì mọi wiring Cài đặt dùng ID, không phụ
  thuộc vị trí DOM.
- ~~Chọn linh kiện trong khung 3D thì drawer Thuộc tính **tự mở** (trừ khi đang trình
  chiếu/demo)~~ — **ĐÃ ĐỔI Ở PHASE 12:** chủ dự án xác nhận thấy phiền (ảnh chụp
  08/12: drawer "Toa giữa" tự mở che khung 3D) nên drawer **không bao giờ tự mở**
  khi chọn/kéo (kể cả cử chỉ trỏ/kéo); chỉ mở khi bấm nút **"Chi tiết"**, **nhấn đúp**,
  chọn trong Menu, hoặc bấm nút **Cử chỉ**. Xem `TIEN_DO_TRIEN_KHAI.md` §Phase 12.
- Thẻ Dashboard giữ hình SVG minh họa (không phải chữ) + 2 nút mở; chỉ bỏ chữ mô tả,
  huy hiệu, thanh tiến độ, trạng thái lắp — theo đúng yêu cầu "tên + số linh kiện".

**Sự cố trong lúc làm (đã khắc phục, ghi để khỏi lặp lại):** lần đầu sửa nhầm file
`src/modules/Viewer.ts` — đó là bản duplicate do scp nhầm đường dẫn (không file nào
import nó; file thật là `src/viewer/Viewer.ts`, vì `applicationShell.ts` import từ
`../viewer/Viewer`). Bản duplicate còn import `./LabEnvironment` không tồn tại trong
`modules/` nên `tsc --noEmit` lỗi. Đã xóa bản duplicate, áp đúng sửa vào file thật;
build PASS sau đó. Bài học: **trước khi sửa một file, kiểm tra ai import nó**
(`applicationShell.ts` import Viewer từ `../viewer/Viewer`, không phải `./Viewer`).

**Vẫn chưa khắc phục (không đổi so với trước Phase 11):** giọng nói thật (STT/TTS/mic),
cử chỉ thật qua webcam, FPS 45–60, IndexedDB/download thật, console DevTools chưa đọc
trực tiếp, HttpBackend chưa có server thật, parser vẫn khớp từ khóa (chưa hiểu câu tự
do hoàn toàn), xoay linh kiện riêng vẫn tức thời, không va chạm vật lý, `dist/` ~27 MB
do MediaPipe, 2 file thừa ở gốc (`main.ts`, `style.css`). Thêm mới: **chưa kiểm chứng
trình duyệt thật cho toàn bộ Phase 11** (xem `KET_QUA_KIEM_THU.md` §10.2).


---

## 11. Phase 12 — Magnetic auto-snap + pill chế độ + sửa drawer tự mở (08/12/2026 ~12:30, v1.3.0)

| # | Yêu cầu Phase 12 | Đã làm | Trạng thái |
|---|---|---|---|
| 1 | Magnetic auto-snap khi lắp ráp: highlight mọi socket tương thích, guide line tới socket gần nhất, kéo mượt trong bán kính hút, thả trong ngưỡng snap đúng vị trí + xung xác nhận, socket sai thì đỏ + không snap | Module mới `magneticSnap.ts` (PULL_RADIUS 1,0, PULL_STRENGTH 0,35, pulse 450 ms / ×1,18) + Viewer (marker socket, guide line lục/cyan/đỏ, lerp, xung snap qua vòng lặp animate, dọn visual khi thả/đổi mô hình); pull chỉ khi đích gần nhất là đích của chính linh kiện | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2 | Pill chế độ luôn hiển thị ở topbar (tiếng Việt, màu riêng từng chế độ), tiến độ lắp ráp cạnh pill, hint bar đổi theo chế độ, gộp chip rời (chỉ hiện tốc độ khi tàu chạy) | Module mới `modeStatus.ts` (ưu tiên Trình chiếu > Cử chỉ > Đã tách lớp > Lắp ráp > Xem mô hình; 5 màu riêng; hint riêng; "Đã lắp x/13"; tốc độ chỉ khi tàu chạy) + `updateModePill()` ở mọi đường đổi chế độ/tiến độ; bỏ chip tên mô hình trong khung 3D (trùng topbar), `#speed-pill` hidden mặc định | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3 | Chọn/kéo linh kiện KHÔNG BAO GIỜ tự mở drawer; drawer chỉ mở khi bấm "Chi tiết" (disable khi chưa chọn) hoặc nhấn đúp; Esc vẫn đóng | Module mới `drawerPolicy.ts` (chính sách duy nhất) + xóa khối auto-open trong `handleSelect` (bỏ luôn hàm thừa `isDemoRunning`) + nút "Chi tiết" ở topbar + Viewer `dblclick`/`onDoubleClick`; mọi đường chọn/kéo (chuột, danh sách, giọng nói, AI, cử chỉ) chỉ highlight | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |

**Vẫn chưa khắc phục (không đổi so với trước Phase 12):** giọng nói thật (STT/TTS/mic),
cử chỉ thật qua webcam, FPS 45–60, IndexedDB/download thật, console DevTools chưa đọc
trực tiếp, HttpBackend chưa có server thật, parser vẫn khớp từ khóa (chưa hiểu câu tự
do hoàn toàn), xoay linh kiện riêng vẫn tức thời, không va chạm vật lý, `dist/` ~27 MB
do MediaPipe, 2 file thừa ở gốc (`main.ts`, `style.css`). Thêm mới: **chưa kiểm chứng
trình duyệt thật cho toàn bộ Phase 12** (xem `KET_QUA_KIEM_THU.md` §11.2).

---

## 12. Phase 13 — Mic luôn mở + chấm đỏ (08/12/2026 ~15:25, v1.4.0)

| # | Yêu cầu Phase 13 | Đã làm | Trạng thái |
|---|---|---|---|
| 1 | Nút mic luôn mở rõ ràng, dễ thấy: ngay trên topbar cạnh pill chế độ (không giấu trong menu/panel/Cài đặt), gồm biểu tượng mic + chấm đỏ + chữ trạng thái "Đang nghe"/"Mic tắt" đọc được trực tiếp | Nút `#btn-mic-always` trong `.status-group` ngay sau `#mode-pill` (SVG mic + `#mic-dot-top` + `#mic-label-top`); nhìn thấy ngay khi tải trang, không nằm trong menu/drawer/Cài đặt | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2 | Bấm một lần để bật (cấp quyền mic lần đầu trong lần bấm đó), mic nghe liên tục cho tới khi bấm lại để tắt; mic TẮT mặc định khi tải trang | Module mới `continuousVoice.ts` (máy trạng thái off → starting → listening → hearing → error; `continuous=true`; tự mở phiên mới sau `onend`; `enable()` gọi trong click handler) + nút `#ai-mic` trong panel AI bật/tắt cùng chế độ; `dispose()` tắt mic khi đóng app | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3 | Chấm đỏ nhấp nháy khi đang nghe (nhanh + sáng hơn khi đang nhận giọng), xám khi tắt, hổ phách khi lỗi; phản ánh trạng thái mic THẬT, không chỉ vị trí toggle | `micIndicatorForState` + `micDotClassSuffix` (đỏ chậm = listening, đỏ nhanh = hearing, xám = off, hổ phách = starting/error) + CSS `.mic-dot-live/.mic-dot-hearing/.mic-dot-starting/.mic-dot-error` + `mic-pulse`; chấm ở cả topbar (`#mic-dot-top`) và header panel AI (`#mic-dot-panel`), đồng bộ qua `updateMicIndicators` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 4 | Transcript tạm hiện trực tiếp trong panel AI ("Đang nghe: …") | Dòng `#ai-hearing` dưới header panel + `AiAssistantPanel.setHearing()` (kèm guard `.ai-hearing[hidden]{display:none}` theo bài học Phase 11); xóa dòng khi có câu cuối | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 5 | Lỗi: từ chối quyền → báo rõ cách mở quyền, giữ nút TẮT, KHÔNG vòng lặp xin quyền; không hỗ trợ → báo dùng Chrome/Edge; no-speech/network → thử lại tối đa 3 lần (backoff) rồi báo lỗi; tắt giữa backoff hủy ngay | `ContinuousVoice.handleError`: denied/device → error cuối (không retry); retryable → tối đa 3 lần, backoff 800/1600/2400 ms; `disable()` hủy timer thử lại; thông báo lỗi đầy đủ hiện trong panel AI | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 6 | Mọi lệnh đã hiểu vẫn chạy qua mic luôn mở bằng đúng đường `handleText` cũ (liệt kê linh kiện, xoay 360 chậm, chọn, zoom, tách lớp, chạy tàu, hoàn thiện mô hình, dừng) | `onFinal` → `VoiceAssistant.handleText(text, 'voice')` (không đổi `handleText`/`toggleListening` một lần cũ); test dispatch thật: 4 câu cuối → 4 lệnh done trong lịch sử | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |

**Vẫn chưa khắc phục (không đổi so với trước Phase 13):** giọng nói thật (STT/TTS/mic),
cử chỉ thật qua webcam, FPS 45–60, IndexedDB/download thật, console DevTools chưa đọc
trực tiếp, HttpBackend chưa có server thật, parser vẫn khớp từ khóa (chưa hiểu câu tự
do hoàn toàn), xoay linh kiện riêng vẫn tức thời, không va chạm vật lý, `dist/` ~27 MB
do MediaPipe, 2 file thừa ở gốc (`main.ts`, `style.css`). Thêm mới: **chưa kiểm chứng
trình duyệt thật cho toàn bộ Phase 13** (xem `KET_QUA_KIEM_THU.md` §12.2) — đặc biệt
là: bấm nút Mic topbar → quyền micro → chấm đỏ nhấp nháy + "Đang nghe", nói lệnh
liên tiếp không cần bấm lại, chuyển mô hình/chế độ mic vẫn mở, từ chối quyền thì
nút về TẮT + chấm hổ phách.

---

## 13. Phase 14 — Giọng nói fuzzy + hỏi lại khi tin cậy thấp + vùng dwell 2 giây + vuốt xoay (08/12/2026 ~19:35, v1.5.0)

| # | Yêu cầu Phase 14 | Đã làm | Trạng thái |
|---|---|---|---|
| 1a | Luôn hiện đúng câu đã nghe + độ tin cậy trong panel AI ("Bạn vừa nói: …" + %), cả câu tạm | `AiAssistantPanel.setHeard(text, confidence)` — dòng "Bạn vừa nói: …" + "— độ tin cậy N%" với câu cuối; câu tạm hiện không có % (Chrome chưa cho confidence ở interim); confidence đi xuyên `ContinuousVoice.onFinal` → `VoiceAssistant.handleText` (null khi trình duyệt không đưa — chạy như trước) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1b | Khớp mờ: không dấu + sửa lỗi nghe nhầm (edit-distance) + bỏ từ đệm + thêm alias tự nhiên, không đoán mò giữa các lệnh khác nhau | `levenshtein` + `fuzzyCorrectText` (ngưỡng 1/2 theo độ dài từ, không sửa khi hòa 2 ứng viên) + `stripFillerWords` + alias mới (mở to/to lên/phóng lớn, nhỏ lại, chạm vào, quay vòng/xoay vòng, chạy đi); `parseVoiceCommand` khớp chính xác trước, fuzzy chỉ khi thất bại; kết quả kèm `correctedFrom` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1c | Độ tin cậy thấp: KHÔNG thực thi lệnh đoán mò — hỏi "Mình nghe là '…' — bạn có ý nói <gợi ý>?" + nút một chạm thực thi | Ngưỡng `LOW_CONFIDENCE_THRESHOLD = 0,5` trong `VoiceAssistant`; dưới ngưỡng → gợi ý qua `setSuggestion()` + nút xác nhận (`confirmPendingSuggestion`, lật log thành đã thực thi, không ghi đúp); không có gợi ý → báo không hiểu như trước | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1d | Nhật ký giọng nói: 5 câu đã nghe gần nhất + kết quả từng câu (đã thực thi / đã hỏi lại / không hiểu) | Module mới `voiceHeardLog.ts` (`VoiceHeardLog`, tối đa 5) + `#ai-heard-log` trong panel AI, nối qua `onHeardLog` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1e | Mọi lệnh cũ vẫn chạy; docs trung thực: độ chính xác bị giới hạn bởi bộ nhận dạng Chrome | Khớp chính xác chạy trước, fuzzy chỉ là fallback — test hồi quy Phase 4 + Phase 10 không đổi (812 checks PASS); docs §3 + `HUONG_DAN_CHAY_DEMO.md` §8.4 ghi rõ giới hạn | ✅ **ĐÃ LÀM (code + test)** |
| 2a | Vùng kích hoạt hiện rõ trong preview camera VÀ trong khung 3D, nhãn "Đặt tay vào khung 2 giây để kích hoạt" | Khung nét đứt tô màu theo trạng thái (hổ phách/cyan/xanh lá) trong `drawFrame` + `#gesture-dwell-overlay` trong khung 3D (khung + nhãn + thanh tiến độ, đồng bộ preview) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2b | Vòng tiến độ/đếm ngược 0→2 s, tay rời khung reset ngay | `GestureDwellTracker` (`DWELL_MS = 2000`) + vòng tiến độ quanh tâm tay khi đang giữ + đếm ngược `remainingSec`; `update(false)` reset ngay | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2c | Đủ 2 s mới mở khóa cử chỉ ("Đã kích hoạt — cử chỉ sẵn sàng") | Trạng thái unlocked + thông báo qua `onStatus`/`onDisplay`; chỉ khi unlocked controller mới xử lý cử chỉ | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2d | Tay rời khung quá ~1 s grace → khóa lại, dwell bắt đầu lại | `DWELL_GRACE_MS = 1000`; `update` theo dõi thời gian rời khung, quá grace → locked + reset tiến độ | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2e | Khi khóa, bỏ qua MỌI cử chỉ | Dwell gate trong `GestureActionController.handleFrame` (điểm chặn duy nhất): khóa → trả về ngay, dừng kéo, ẩn điểm trỏ, báo nhắc giữ tay | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2f | Tay giả lập tuân thủ dwell HOẶC bypass có ghi chú rõ — quyết định + ghi docs | **Quyết định: tuân thủ như tay thật** (không bypass). Tay giả lập luôn ở giữa khung nên sau ~2 s tự kích hoạt, demo chạy bình thường; ghi trong `HUONG_DAN_CHAY_DEMO.md` §4.8 + `docs/HUONG_DAN_DEMO_CU_CHI.md` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2g | Siết nhận diện: tăng MediaPipe detection/tracking + classifier stable-frames ở mức giảm nhận nhầm mà không làm chậm cử chỉ thật; ưu tiên tay lớn/tin cậy nhất; bỏ tay phần lớn ngoài khung | MediaPipe 0,5/0,5/0,5 → **0,7/0,7/0,6**; classifier 0,6 → **0,65**; `stableFrames` **giữ 4** (tăng lên 5 phá test thoát pinch Phase 5 + làm chậm cử chỉ thật); `selectUsableHands` bỏ tay < 70% khớp trong khung, ưu tiên điểm tin cậy rồi độ xòe; mặc định `settings.gestureConfidence` 0,6 → 0,65 | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3a | Vuốt ngang bàn tay mở xoay mô hình đúng chiều, không xung đột chụm ngón kéo hay xoay cổ tay | `SwipeRotateTracker` (vận tốc NDC/s làm mượt, ngưỡng 0,35 NDC/s, gain 2,0) qua `viewer.rotateModelBy`; vuốt nhanh mới xoay, vuốt chậm vẫn orbit camera; chụm ngón kéo không kích hoạt; xoay cổ tay cần tay đứng yên nên không xung đột | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3b | Tốc độ xoay tỉ lệ với tốc độ vuốt (nhanh = nhanh, chậm = chậm) | Góc xoay = vận tốc × gain × dt; test: vuốt nhanh → góc/vận tốc lớn hơn vuốt chậm | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3c | Trớn: sau khi vuốt xong, xoay chậm dần rồi dừng | `tick()` decay hàm mũ `TAU = 0,45 s`, dừng dưới 0,03; trớn tiếp tục sau khi tay rời khung, bị chặn khi đang kéo | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3d | Gợi ý trên màn hình khi vuốt (mũi tên cong + tốc độ) + thêm vào modal hướng dẫn (nay 9 cử chỉ) + docs | Mũi tên cong + °/s trong `drawFrame` + dòng hành động; mục `swipe-rotate` trong modal (9 mục) + `docs/HUONG_DAN_DEMO_CU_CHI.md` + `HUONG_DAN_CHAY_DEMO.md` §4.8 | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3e | Chỉ khi cử chỉ đã kích hoạt (sau dwell) và mô hình không bị kéo | Guard trong controller: dwell locked → không xử lý vuốt; `dragging` → trớn bị chặn, vuốt không xoay | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |

**Vẫn chưa khắc phục (không đổi so với trước Phase 14):** giọng nói thật (STT/TTS/mic),
cử chỉ thật qua webcam, FPS 45–60, IndexedDB/download thật, console DevTools chưa đọc
trực tiếp, HttpBackend chưa có server thật, parser vẫn khớp từ khóa + khớp mờ (chưa hiểu
câu tự do hoàn toàn), xoay linh kiện riêng vẫn tức thời, không va chạm vật lý, `dist/` ~27 MB
do MediaPipe, 2 file thừa ở gốc (`main.ts`, `style.css`). Thêm mới: **chưa kiểm chứng
trình duyệt thật cho toàn bộ Phase 14** (xem `KET_QUA_KIEM_THU.md` §13.2) — đặc biệt
là: giọng nói không dấu/nghe nhầm có hiểu đúng không, hỏi lại khi tin cậy thấp có bấm
được không, dwell 2 s có quá chậm khi demo trước khán giả không, vuốt xoay + trớn có
mượt không, tay giả lập có kích hoạt đúng sau ~2 s không.
## 14. Phase 15 — Cân bằng lại nhận diện tay + chỉ báo tín hiệu tay (08/12/2026 ~22:50, v1.5.1)

| # | Yêu cầu Phase 15 | Đã làm | Trạng thái |
|---|---|---|---|
| 1a | Hạ ngưỡng MediaPipe detection/presence/tracking về mức tay thật qua được trong ánh sáng phòng bình thường (Phase 14 tăng lên 0,7/0,7/0,6 đã "đói" detection) | MediaPipe 0,7/0,7/0,6 → **0,5/0,5/0,5** (đúng mặc định MediaPipe), hằng số export `MEDIAPIPE_*` để test kiểm tra trực tiếp | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1b | Hạ ngưỡng classifier 0,65 → 0,60 (không giữ 0,65 nếu nó chặn cử chỉ thật) | `DEFAULT_GESTURE_CLASSIFIER_CONFIG.confidenceThreshold` 0,65 → **0,60**; `settings.gestureConfidence` mặc định 0,65 → **0,60**; `stableFrames` giữ 4; tay nửa mở nửa nắm vẫn bị chặn (classifier UNKNOWN, conf 0 — đã đo bằng probe) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 1c | KHÔNG nới lỏng dwell: 2 s, vòng tiến độ, re-lock sau ~1 s grace, khóa chặn mọi cử chỉ giữ nguyên | `DWELL_MS`/`DWELL_GRACE_MS` không đổi; test hồi quy Phase 15 §3 (khóa chặn pinch đã chốt, mở khóa sau 2,1 s, khóa lại sau grace) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2a | Chỉ báo tín hiệu tay trực tiếp trong panel cử chỉ: vạch sóng/% + nhãn 3 trạng thái theo đúng điểm MediaPipe từng frame + gợi ý khắc phục | Module mới `handSignal.ts` (`classifyHandSignal`: none/weak/clear, biên 0,7 + 90% khớp trong khung); engine điền `signal` vào `GestureFrameResult`; `GesturePanel.setHandSignal` (vạch + nhãn + % + gợi ý) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2b | Chỉ báo tín hiệu ở góc khung 3D, đồng bộ với panel | `#gesture-signal-corner` trong `.viewport-overlay` (`AppShell.updateGestureSignalCorner`), ẩn khi tắt camera, luật guard `.gesture-signal-corner[hidden]` trong `src/style.css` | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 2c | Hướng dẫn cạnh chỉ báo: tay 30–60 cm, nền trơn, đủ sáng, giữ cả bàn tay trong khung | Gợi ý trong `handSignal.ts` + `#gesture-signal-hint` trong panel + docs demo (`HUONG_DAN_CHAY_DEMO.md` §4.8 mục 9, `docs/HUONG_DAN_DEMO_CU_CHI.md`) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3a | Kiểm tra tùy chọn MediaPipe (model complexity, delegate, max hands), chọn cấu hình tối ưu cho laptop CPU thường, ghi lại lựa chọn | Delegate GPU trước (WebGL, chung GPU với Three.js; vòng detect thắt 33 ms/frame), fallback CPU đã có sẵn; HandLandmarker (.task) không có tùy chọn model complexity; `numHands` giữ 2 (cần cho zoom 2 tay; 1 tay thì chi phí y như 1) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3b | Tay thứ hai không cướp tay chính (tay chính dính theo handedness frame trước) | `selectUsableHands(hands, preferHandedness)` + `primaryHandedness` trong engine (reset khi tắt camera); test engine: tay trái điểm 0,95 ở xa không làm con trỏ rời tay phải | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3c | Không reintroduce drawer tự mở (Phase 11) hay regression `[hidden]` | Không đụng drawer/drawerPolicy; chỉ thêm phần tử mới `#gesture-signal-corner` với luật guard `[hidden]` tương ứng; toàn bộ test cũ PASS (845 checks) | ✅ **ĐÃ LÀM (code + test)** — trình duyệt thật chưa kiểm chứng |
| 3d | Trước khi sửa file nào, kiểm tra file đó được import thật (bài học Viewer.ts trùng lặp Phase trước) | `src/style.css` là file được `src/main.ts` import (`import './style.css'`); `style.css` ở gốc là bản sao cũ, không sửa | ✅ **ĐÃ LÀM** |

**Lưu ý trung thực (ghi rõ để không ngộ nhận):** Phase 15 chỉ cân bằng lại ngưỡng + thêm chỉ báo chẩn đoán — chưa chứng minh bằng camera thật rằng tay sẽ được phát hiện ổn định trong ánh sáng phòng bình thường. Nếu sau kiểm chứng trình duyệt thật mà tay vẫn yếu, nguyên nhân còn lại nhiều khả năng nhất là: (1) camera tích hợp chất lượng thấp / ánh sáng phòng quá yếu (MediaPipe cần đủ sáng — chỉ báo "Tay mờ" sẽ cho thấy), (2) giới hạn của model HandLandmarker với tay nhỏ/xa hoặc nền phức tạp, (3) GPU delegate rơi về CPU trên máy demo làm detect chậm — khi đó cần đo FPS thực tế rồi mới quyết định có hạ độ phân giải camera (640×480 hiện tại) hay không. **Chưa kiểm chứng trình duyệt thật cho toàn bộ Phase 15** (xem `KET_QUA_KIEM_THU.md` §14.2).