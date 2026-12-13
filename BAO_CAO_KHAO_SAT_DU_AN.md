# BÁO CÁO KHẢO SÁT DỰ ÁN — SpaceMotion Web Edition (Phase 0: Audit)

- **Dự án:** SpaceMotion Web Edition — xây lại trải nghiệm Unity SpaceMotion thành app Web độc lập (Vite + Three.js)
- **Thư mục làm việc:** `D:\NCKH4cham0` (PC Windows của chủ dự án)
- **Ngày audit:** 08/12/2026, ~01:26–01:36 (Asia/Saigon)
- **Người thực hiện:** Muse — worker Phase 0 (chỉ đọc khảo sát, không code app)
- **Phương pháp:** chỉ đọc (read-only) dữ liệu gốc; không sửa/xóa bất kỳ file nào ngoài `D:\NCKH4cham0`; không cài đặt, không mua dịch vụ. Tìm kiếm giới hạn sâu tối đa ~5–6 cấp. Không giải nén file `.br`, không chạy Unity build, không chạy demo web trong Phase 0.

---

## 1. Tóm tắt kết luận (đọc phần này là đủ)

| # | Phát hiện | Trạng thái |
|---|-----------|------------|
| 1 | **Source Unity gốc KHÔNG tìm thấy trên PC.** Không có file `.unity`, thư mục `Assets/`, `ProjectSettings/` hay `Packages/` ở bất cứ đâu trong phạm vi khảo sát. Project `KINEVERSE-PROJECT-` (tên theo tài liệu) không có trên ổ `D:\`; ổ `E:\` chứa đường dẫn gốc trong tài liệu **không tồn tại** trên PC này. Unity Editor **không được cài** trên PC. | ❌ Không có |
| 2 | **Chỉ còn Unity WebGL build đã biên dịch** tại `D:\mergeDuAnDA\kineverse-ai\unity-build\` (26.076.939 B ≈ 24,9 MiB). Build chạy được qua HTTP server đúng header Brotli, nhưng **không trích xuất được model 3D gốc** từ nó (scene + model đã đóng gói nhị phân trong `.data.br`; các script C# gameplay chỉ tồn tại bên trong build, không có file nguồn). | ⚠️ Chỉ chạy được, không tái sử dụng model |
| 3 | **Kết luận asset: KHÔNG lấy được model Unity thật → Web Edition phải dựng hình học thủ tục bằng Three.js.** Đây là hướng duy nhất khả thi với tài nguyên hiện có. May mắn là đã có sẵn 2 mẫu hình học thủ tục hoàn chỉnh (xem §6). | ✅ Hướng đi rõ ràng |
| 4 | **⚠️ LỆCH CHỦ ĐỀ — quyết định bắt buộc trước Phase 1.** Scene trong Unity build là **phòng lab lắp ghép Cầu Rồng** (Dragon Bridge: trụ cầu, mặt cầu, đầu/thân/đuôi rồng), **KHÔNG có tàu**. File tham khảo bắt buộc lại là **tàu cao tốc hologram**. Hai "SpaceMotion" này khác nhau hoàn toàn về đối tượng 3D. Cần chủ dự án chọn 1 trong 3 hướng (§8, Quyết định D1). | ⛔ Cần quyết định |
| 5 | **Đã có sẵn bộ khung Web Edition gần hoàn chỉnh** tại `D:\mergeDuAnDA\kineverse-ai\web\` (trang `index.html` + `manifest.json` + `unity-bridge.js` + `scene-dragon.js` fallback + MediaPipe local + Rust WASM). Các phase sau nên **kế thừa, không viết lại từ đầu**. | ✅ Tái sử dụng được |
| 6 | **Môi trường sẵn sàng:** Node v24.14.0, npm 11.9.0 đã có; Python có (dùng cho `serve_demo.py`). Unity Editor không có — nhưng Web Edition thuần Three.js thì **không cần Unity**. | ✅ Đủ điều kiện |

---

## 2. File tham khảo (tàu cao tốc hologram)

- **Gốc (VM):** `~/workspace/user/files/Hologram_t_u_cao_t_c.html` — 18.144 B, UTF-8
- **Đã copy tới:** `D:\NCKH4cham0\docs\Hologram_tau_cao_toc.html` — 18.144 B
- **SHA256 (khớp 2 đầu):** `6995e38ae338b7079dede8d28f41f6625dfedd443068fa0dc8e1a320e1c3898a`
- **Nội dung đã xác minh bằng đọc trực tiếp:** single-file HTML, Three.js **r128** qua CDN (`three.js/r128/three.min.js`); tàu cao tốc dựng bằng hình học thủ tục (extrude thân, mũi sphere scale, bogie, pantograph, ray, bàn chiếu); phong cách hologram cyan `#5fe3ff` + cam nhấn `#ffb347`, nền xanh đêm `#040a17`; font Chakra Petch + Be Vietnam Pro; nút Tách lớp (exploded view) / Quét / Chạy tàu (tốc độ mô phỏng 0–350 km/h, vệt luồng khí) / Góc nhìn gốc; chips chọn bộ phận; info panel; orbit kéo + pinch zoom; raycast chọn bộ phận.
- **Lưu ý kỹ thuật:** file dùng Three.js r128 dạng global script (cũ, 2021). Khi đưa vào app Vite hiện đại nên nâng cấp lên three mới qua npm (mẫu `scene-dragon.js` đã dùng three 0.170.0 dạng module) thay vì giữ r128, trừ khi chủ yêu cầu giữ nguyên bản.

---

## 3. Khảo sát `D:\mergeDuAnDA\kineverse-ai`

Tổng: **69.568.853 B (~66,3 MiB), 154 file**. Cấu trúc cấp 1:

| Thư mục | Nội dung chính |
|---|---|
| `control/` | Backend Python, firmware găng ESP32 (`glove_esp32`), relay, `models/` |
| `kineverse-ai-core/` | Python AI core (`backend/kineverse`), `dashboard/`, `docs/`, `firmware/`, `unity-bridge/` (2 file C#), `models/` |
| `rust-kineverse/` | Source Rust (`src/*.rs` + `Cargo.toml`) cho pipeline cử chỉ → WASM |
| `unity-build/` | **Unity WebGL build đã biên dịch (xem §3.1)** |
| `web/` | **Bộ khung Web Edition: `index.html`, `manifest.json`, `package.json`, `styles.css`, `vercel.json`, `js/`, `api/`, `pkg/`, `vendor/`, `models/` (xem §3.2)** |
| `__pycache__/` | Cache Python |
| (file lẻ) | `README.md` (5.910 B — "SpaceMotion Happy Case"), `serve_demo.py`, `start_demo.bat`, `stop_demo.bat`, `voice_ai.py`, `.demo-server.json`, `demo-server.log`, `.gitignore` |
| `.git/` | **Là git repo** — 3 commit gần nhất: `e9b3045` "Thêm điều khiển giọng nói và sửa chọn Parts bằng camera", `2b37d7c` "Tích hợp Kineverse: web + Unity WebGL + điều khiển camera", `f1a3298` "oh shi i forgot to delete something" |

### 3.1 Unity WebGL build (`unity-build/`, tổng 26.076.939 B)

| File | Kích thước (B) | Ghi chú |
|---|---|---|
| `Build/SpaceMotion-WebGL-temp.data.br` | 19.588.382 | Scene + assets đã đóng gói, nén Brotli — **không trích model được** |
| `Build/SpaceMotion-WebGL-temp.wasm.br` | 6.371.655 | Unity runtime WASM, nén Brotli |
| `Build/SpaceMotion-WebGL-temp.framework.js.br` | 66.607 | Framework JS, nén Brotli |
| `Build/SpaceMotion-WebGL-temp.loader.js` | 27.222 | Loader (không nén; **không chứa chuỗi phiên bản Unity**) |
| `index.html` | 5.883 | Template Unity chuẩn; `productName: "Lap NCKH"`, `productVersion: "0.1.0"`, `companyName: "DefaultCompany"`; nhúng `core-link.js` |
| `core-link.js` | 1.668 | Nối WebSocket `ws://127.0.0.1:8766/web` → `unityInstance.SendMessage("KineverseBridge", "OnWebCommand", …)`; xử lý `interaction` + `device_status`, gửi ack |
| `serve.py` | 1.610 | HTTP server Python phục vụ đúng header `Content-Encoding: br` cho file `.br` (mặc định cổng 8000) |
| `TemplateData/` | ~15 file, ~15 KB | favicon, style.css, ảnh loading bar/logo Unity mặc định |

- **Phiên bản Unity:** tài liệu `web/README.md` ghi build xuất từ **Unity 6000.5.6f1 URP**, project `KINEVERSE-PROJECT-`. **Chưa xác minh độc lập** từ file build (3 file chính đều nén Brotli; PowerShell 5.1 trên PC không có `BrotliStream` để giải nén kiểm tra; `loader.js` không chứa chuỗi phiên bản). Coi đây là thông tin theo tài liệu, không phải kết quả đo.
- **Scene bên trong (theo tài liệu + script C#):** phòng lab ảo lắp ghép **Cầu Rồng** — khay Parts, chọn/đặt part vào sân, Top View, căn khung. Không có tàu.
- **Hợp đồng Unity ↔ Web (`KineverseBridge.cs`, 9.444 B):** GameObject `KineverseBridge` nhận `OnWebCommand` (JSON: `type: "interaction"`, `command` ∈ `SELECT | GRAB | RELEASE | MOVE | SCALE | SWITCH_MODE | CANCEL | RESET`, payload `dx/dy/delta/hand/gesture/position{x,y,z}`), `OnWebControlMode(source)` (`mouse | camera | glove`), `OnWebPointer("x,y")`; phía Unity gọi lại JS qua `window.KineverseWebHost.onUnityReady / onUnityState`. Script tham chiếu các class `PlayerInteractor`, `PlayerController`, `HighlightManager` — **chỉ tồn tại trong build, không có file nguồn trên đĩa**.
- **Giới hạn đã ghi trong tài liệu gốc:** "Thử kéo chưa xác nhận được thay đổi vị trí; cần kiểm thử chuột thủ công"; "MediaPipe local khởi tạo được… chưa xác minh webcam stream hoặc nhận dạng tay thật"; "Chưa kiểm thử ngắt mạng thực tế"; "Unity có cảnh báo FSR shader không hỗ trợ trong trình duyệt thử". Tức bản demo Unity chưa được kiểm thử đầy đủ ngay cả ở nguồn.

### 3.2 Bộ khung Web Edition có sẵn (`web/`)

| File / thư mục | Kích thước | Vai trò |
|---|---|---|
| `index.html` (4.447 B) | Trang "SpaceMotion · Happy Case": viewport Unity canvas + sidebar (Chuột/Camera, Parts, Giọng nói vi-VN, Camera MediaPipe); nạp `./js/app.js` dạng module |
| `manifest.json` (475 B) | Trỏ loader/data/framework/wasm tới `/unity-build/Build/SpaceMotion-WebGL-temp.*` |
| `package.json` (74 B) | Chỉ khai báo `"type": "module"` (ES module thuần, **không bundler, không dependency npm**) |
| `styles.css` (7.277 B) | Giao diện dark engineering lab |
| `vercel.json` (1.754 B) | Header Brotli/WASM MIME/cache cho deploy Vercel |
| `js/app.js` (10.686 B) | Điểm vào: khởi tạo WASM, Unity/Three.js, Camera, Glove, HUD, Export log |
| `js/unity-bridge.js` (3.567 B) | **Tự phát hiện Unity**: fetch `./manifest.json` → boot Unity; nếu thất bại → trả `false` để app dùng Three.js fallback |
| `js/scene-dragon.js` (20.114 B) | **Three.js fallback hoàn chỉnh**: Cầu Rồng tải dần 3 tầng (Lab → Cụm Cầu → Cụm Rồng), 6 mảnh (trụ cầu, mặt cầu 1/2, thân/đầu/đuôi rồng), ghost wireframe, magnetic snap (dist < 0,58), MOVE/ROTATE/SCALE, raycast, OrbitControls, three 0.170.0 qua CDN |
| `js/camera-hand.js` (9.422 B) | MediaPipe HandLandmarker + vẽ skeleton + tay giả lập |
| `js/gesture-core.js` (8.863 B) | Nạp Rust WASM + JS fallback 1:1 |
| `js/glove-serial.js` (7.792 B) | Web Serial API đọc găng ESP32 + Glove Mock + sliders |
| `js/voice-control.js` (13.252 B) + `js/voice-nlu.js` (10.966 B) | Giọng nói vi-VN (Web Speech API) + hiểu lệnh tại chỗ (vd: "đặt đầu rồng", "xoay 360 độ") |
| `js/fullscreen.js` (2.464 B), `js/synthetic-mouse.js` (3.293 B) | Phụ trợ |
| `api/models.js` (1.502 B), `api/experiment.js` (1.118 B) | Serverless API nhẹ (Vercel): danh sách model/stage, nhận log thực nghiệm |
| `pkg/` | Rust WASM đã biên dịch: `kineverse_core_bg.wasm` (54.117 B) + glue JS (10.244 B) + `.d.ts` |
| `vendor/mediapipe/` | MediaPipe Tasks Vision **local**: `vision_bundle.mjs` (139.955 B) + WASM SIMD (9.502.124 B) + WASM non-SIMD (9.376.240 B) + glue JS |
| `models/hand_landmarker.task` (7.819.105 B) | Model nhận diện 21 điểm khớp tay (bản sao thứ 3 — còn 2 bản giống hệt ở `control/models/` và `kineverse-ai-core/models/`) |
| `README.md` (25.042 B) | Tài liệu kỹ thuật đầy đủ nhất của toàn dự án (kiến trúc, luồng dữ liệu, bảng cử chỉ, deploy Vercel, cập nhật Rust/Unity) |

**Lưu ý:** `README.md` gốc của `kineverse-ai` mô tả layout `happycase/unity-build` và đường dẫn `E:\0. Study_code\…` — **thư mục `happycase` không tồn tại** trên đĩa, ổ `E:\` không tồn tại. Tài liệu này đã lỗi thời so với trạng thái đĩa hiện tại (bản web thật nằm ở `web/`, build thật nằm ở `unity-build/` cùng cấp). Các phase sau chỉ tin vào trạng thái đĩa đã kiểm chứng, không tin đường dẫn trong tài liệu cũ.

---

## 4. Unity source: đã tìm ở đâu và kết quả

| Phạm vi tìm | Kết quả |
|---|---|
| `D:\mergeDuAnDA\kineverse-ai` — file `*.fbx/.glb/.gltf/.obj/.blend/.dae/.stl/.ply/.ma/.mb/.3ds/.usdz/.abc` (đệ quy toàn cây) | **0 file** |
| Cùng cây — file `*.unity`, thư mục `Assets/`, `ProjectSettings/`, `Packages/` | **0** |
| Cùng cây — file `*.cs` | Chỉ **2 file**: `unity-bridge/KineverseBridge.cs` (9.444 B), `unity-bridge/OmniSpaceWsBridge.cs` (6.136 B). Không có `PlayerInteractor.cs`, `PlayerController.cs`, `HighlightManager.cs`, `AssemblyManager.cs` |
| Toàn ổ `D:\` — tên chứa `SpaceMotion` (sâu ≤5) | Chỉ **4 file build** ở §3.1, không còn gì khác |
| Toàn ổ `D:\` — tên chứa `KINEVERSE-PROJECT` hoặc `kineverse-web` (sâu ≤5) | **Không tìm thấy** |
| `D:\DoAn1` (MSA Đồ án 1), `D:\TTNT_Nhom2` (nghiên cứu PSO/WOA), `D:\Project_AI_Research` (hybridsearch), `D:\DoAN_V4` (LINKA Marketplace AI) — liệt kê cấp 1–2 + tìm tên `SpaceMotion/Unity/Assets` + file 3D (sâu ≤4) | **Không có gì liên quan SpaceMotion/Unity**; các match duy nhất là tên thư mục `node_modules`/`dist/assets` không liên quan. 0 file 3D |
| `D:\kineverse-ai-core` (bản sao độc lập của Python core: backend/dashboard/docs/firmware) + `D:\assets` (trống, chỉ có `images/.gitkeep`) | Không có Unity, không có file 3D. Có thêm `dashboard/scene3d.js` (chưa đọc nội dung chi tiết — xem `DANH_SACH_TAI_NGUYEN_3D.md`) |
| Ổ `E:\` (đường dẫn gốc trong tài liệu) | **Không tồn tại** trên PC này |
| Unity Editor trên PC | **Không cài**: không có thư mục `Unity`/`Unity Hub` trong `Program Files`, `Program Files (x86)`, `AppData\Local`, `AppData\Roaming`; không tìm thấy `Unity.exe` (sâu ≤4); `where.exe Unity.exe` không ra kết quả |

**Kết luận §4:** source Unity đã mất khỏi PC này (hoặc chưa từng nằm ở đây — có thể chỉ nằm trên máy/ổ khác của chủ dự án hoặc repo Git riêng). Không thể "mở lại project Unity" từ những gì còn lại.

---

## 5. Môi trường PC (đã xác minh)

| Mục | Kết quả |
|---|---|
| Node.js | **v24.14.0** |
| npm | **11.9.0** |
| Unity Editor / Unity Hub | **Không cài** (xem §4) |
| Python | Có (dùng cho `serve_demo.py`; phiên bản không kiểm tra trong Phase 0 — không cần cho audit) |
| Git | Có (repo `kineverse-ai` đang ở commit `e9b3045`) |

---

## 6. Tài nguyên tái sử dụng được cho Web Edition (xếp theo giá trị)

1. **`web/js/scene-dragon.js`** — mẫu Three.js procedural hoàn chỉnh nhất: đúng pattern cần cho Web Edition (progressive load, snap, raycast, 3 tool mode, nhận lệnh AI dạng `SELECT/GRAB/MOVE/RELEASE/SWITCH_MODE/CANCEL/RESET`). **Dùng làm khung tham chiếu số 1.**
2. **File tham khảo tàu cao tốc** (`docs/Hologram_tau_cao_toc.html`) — mẫu procedural + hologram style + exploded view + scan + chạy tàu 0–350 km/h. **Khung tham chiếu số 2 (nếu chủ chọn hướng tàu).**
3. **`web/` nguyên bộ** (index.html, app.js, unity-bridge.js, styles.css, manifest.json, vercel.json, api/) — khung app đã chạy được với Unity; có thể port sang Vite, thay Unity bằng scene Three.js thuần.
4. **`KineverseBridge.cs` + `INTEGRATION_CONTRACT.md`** — đặc tả message `kineverse-interaction/1.0` (lệnh, payload, ack). Giữ nguyên format này nếu Web Edition giữ điều khiển cử chỉ/giọng nói, để tương thích với `gesture-core.js`/`camera-hand.js`/`voice-nlu.js`.
5. **MediaPipe local + Rust WASM (`pkg/`, `vendor/`, `models/`)** — pipeline cử chỉ tay chạy 100% client, không cần server AI. Chỉ giữ nếu Phase sau quyết định giữ điều khiển camera; nếu không, bỏ để giảm ~27 MB.
6. **Tài liệu `kineverse-ai-core/docs/`** (`ARCHITECTURE.md` 7.653 B, `INTEGRATION_CONTRACT.md` 9.708 B, `TEST_CASES.md` 4.872 B) — đặc tả kiến trúc + test case của hệ gốc.

---

## 7. Rủi ro & lưu ý cho các phase sau

- **Rủi ro lớn nhất: lệch chủ đề (D1).** Mọi code sau Phase 0 đều phụ thuộc vào việc scene là Cầu Rồng hay Tàu cao tốc. Không code khi chưa có quyết định này.
- **Unity build là hộp đen.** Không sửa được scene/model bên trong; chỉ có thể nhúng nguyên build 26 MB qua `manifest.json` + server đúng header Brotli. Nếu chủ muốn "Web Edition độc lập, nhẹ, không phụ thuộc Unity" thì **không nhúng build này**.
- **Phụ thuộc CDN ở lần tải đầu:** `scene-dragon.js` và `camera-hand.js` import `three@0.170.0` / `@mediapipe/tasks-vision@0.10.18` từ `cdn.jsdelivr.net`; file tham khảo dùng `three r128` CDN. App Vite nên **bundle three qua npm** để chạy offline hoàn toàn (đúng tinh thần "độc lập").
- **Tài liệu gốc có phần lỗi thời** (đường dẫn `E:\…`, thư mục `happycase`, số liệu build ~22 MB trong khi file thực tế 19,6 MB). Chỉ tin vào số liệu đo trực tiếp trong báo cáo này.
- **Build Unity chưa từng được kiểm thử đầy đủ** ngay cả ở nguồn (kéo/thả, webcam thật chưa xác minh). Đừng coi build Unity là "chuẩn vàng" để đối chiếu pixel-perfect; coi nó là tham chiếu hành vi.
- **Không động vào dữ liệu gốc.** `D:\NCKH4cham0` là thư mục độc lập; mọi tài nguyên cần dùng phải **copy** sang đây, không sửa tại chỗ trong `D:\mergeDuAnDA\kineverse-ai` hay `D:\kineverse-ai-core`.
- **Quyền riêng tư camera/mic:** điều khiển Camera AI + giọng nói cần quyền webcam/micro và HTTPS hoặc localhost; nếu Web Edition chỉ demo bằng chuột thì không cần.

---

## 8. Khuyến nghị kiến trúc & kế hoạch các phase sau

### Quyết định cần chủ dự án trả lời trước Phase 1

- **D1 — Chủ đề scene:** (A) **Cầu Rồng** — trung thực với Unity gốc, tái sử dụng `scene-dragon.js` + toàn bộ pipeline cử chỉ/giọng nói có sẵn; (B) **Tàu cao tốc** — theo file tham khảo hologram, xây mới hoàn toàn model tàu (procedural), bỏ pipeline Cầu Rồng; (C) **Cả hai** — 2 scene chuyển đổi được trong cùng app (tốn công nhất, nhưng giữ được cả 2 tài sản). **Khuyến nghị của audit: A nếu ưu tiên "xây lại trải nghiệm Unity"; B nếu ưu tiên file tham khảo chủ đã duyệt; C chỉ khi có thời gian.**
- **D2 — Có giữ Unity WebGL build không?** (A) Thuần Three.js, không nhúng Unity — nhẹ, độc lập, khuyến nghị; (B) Nhúng build Unity làm chế độ "gốc" + Three.js fallback như `web/` hiện tại — nặng (+26 MB) và phụ thuộc server Brotli.
- **D3 — Có giữ điều khiển cử chỉ tay (MediaPipe + Rust WASM) và giọng nói không, hay Phase 1 chỉ làm chuột/bàn phím + cảm ứng?** Giữ thì kế thừa `camera-hand.js`/`gesture-core.js`/`voice-*`; bỏ thì app gọn hơn rất nhiều.
- **D4 — Mục tiêu deploy:** chạy local demo (Vite dev) hay deploy tĩnh (Vercel, như `vercel.json` có sẵn)? Quyết định này ảnh hưởng cấu hình build + header Brotli (chỉ cần nếu giữ Unity build).

### Kiến trúc đề xuất (sau khi có D1–D4)

- **Stack:** Vite + Three.js (npm, bundle local, không CDN) + ES modules; giữ cấu trúc `src/` tách riêng: `scene/` (model procedural), `controls/` (orbit/drag/snap), `ui/` (panel, chips, buttons), `input/` (mouse/touch, tùy chọn gesture/voice).
- **Nền tảng kế thừa:** copy `web/js/scene-dragon.js` làm điểm xuất phát cho scene Cầu Rồng (hướng A), hoặc port logic tương tác của file tham khảo tàu sang module Three.js hiện đại (hướng B: exploded view, scan, chạy tàu 0–350 km/h, raycast chọn bộ phận).
- **Giữ nguyên hợp đồng lệnh** `SELECT/GRAB/RELEASE/MOVE/SCALE/SWITCH_MODE/CANCEL/RESET` + payload `kineverse-interaction/1.0` để mọi nguồn điều khiển (chuột, camera, găng, giọng nói) dùng chung một dispatcher — đúng như `app.js`/`unity-bridge.js` đã làm.
- **Chia phase theo rủi ro tăng dần:** P1 scaffold + scene tĩnh + orbit; P2 tương tác lắp ghép/snap + exploded/scan; P3 chạy mô phỏng + HUD tốc độ; P4 gesture/voice (nếu D3 = giữ); P5 tối ưu + deploy; P6 kiểm thử trình duyệt thật + nghiệm thu. (Chi tiết trong `TIEN_DO_TRIEN_KHAI.md` — trạng thái các phase 1–9 hiện là PENDING.)
- **Quy tắc xuyên suốt:** dữ liệu gốc chỉ đọc; mọi tài nguyên copy vào `D:\NCKH4cham0`; test trên trình duyệt thật sau mỗi phase; không đưa secret vào repo; không mua dịch vụ.

---

## Phụ lục — Phương pháp & giới hạn khảo sát

- Lệnh SSH theo đúng mẫu đã giao; mọi lệnh phức tạp chạy qua file `.ps1` tạm trên PC (đã xóa sau khi chạy xong).
- Đã đọc trực tiếp nội dung: `KineverseBridge.cs`, `README.md` (kineverse-ai), `web/README.md`, `web/index.html`, `web/js/unity-bridge.js`, `web/js/app.js` (chỉ xác nhận tồn tại/độ dài), `web/js/scene-dragon.js` (toàn bộ), `unity-build/index.html` (toàn bộ), `unity-build/core-link.js` (toàn bộ), `unity-build/serve.py` (toàn bộ), file tham khảo tàu (toàn bộ, trên VM).
- **Chưa làm trong Phase 0 (ngoài phạm vi):** không giải nén `.br`; không chạy Unity build hay demo web; không đọc `OmniSpaceWsBridge.cs`, `voice-*.js`, `camera-hand.js`, `gesture-core.js`, `glove-serial.js`, `INTEGRATION_CONTRACT.md`, `ARCHITECTURE.md` chi tiết (chỉ liệt kê); không kiểm tra `D:\kineverse-ai-core\dashboard\scene3d.js` chi tiết; không quét toàn ổ `D:\` ở độ sâu >5 (chỉ tìm theo tên); không kiểm tra ổ khác ngoài `D:\` và `E:\` (E:\ không tồn tại).
- Mọi con số kích thước trong báo cáo này là số byte đo trực tiếp bằng `Get-ChildItem`/`Measure-Object` trên PC, trừ khi ghi rõ "theo tài liệu".

---

*Hết báo cáo Phase 0. File đính kèm: `DANH_SACH_TAI_NGUYEN_3D.md`, `TIEN_DO_TRIEN_KHAI.md`, `docs/Hologram_tau_cao_toc.html`.*
