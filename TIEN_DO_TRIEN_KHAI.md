# TIẾN ĐỘ TRIỂN KHAI — SpaceMotion Web Edition

- **Dự án:** SpaceMotion Web Edition (Vite + Three.js), thư mục `D:\NCKH4cham0`
- **Cập nhật lần cuối:** 08/12/2026 ~04:55 (Asia/Saigon) — bởi worker Phase 9
- **Cập nhật Phase 10:** 08/12/2026 ~10:45 (Asia/Saigon) — Presentation polish & AI/gesture upgrade (v1.1.0)
- **Cập nhật Phase 15:** 08/12/2026 ~22:50 (Asia/Saigon) — Cân bằng lại nhận diện tay + chỉ báo tín hiệu tay (v1.5.1)

> **Lưu ý về cấu trúc phase:** bảng dưới đây theo đúng master prompt §32
> (P0 Audit, P1 Architecture & Asset Migration, P2 Core Web Application,
> P3 Assembly Engine, P4 Voice & AI, P5 Gesture Control, P6 Movement & Presentation,
> P7 Backend & Persistence, P8 QA & Optimization, P9 Final Delivery).
> Bảng phase trong file này ở bản Phase 0 đã tự định nghĩa lại sai
> (P4 gesture, P5 voice, P8 deploy, P9 "gửi mail") — đã sửa lại ở Phase 1.
> Worker KHÔNG gửi email bao giờ; báo cáo cuối chương trình gửi cho điều phối viên,
> agent cha sẽ gửi mail cho chủ dự án (trungggtran415@gmail.com).

---

## Trạng thái các phase (theo master prompt §32)

| Phase | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| **Phase 0** | **Audit** (khảo sát, chỉ đọc) | ✅ **DONE** — 08/12/2026 ~01:36 | Xem `BAO_CAO_KHAO_SAT_DU_AN.md` + `DANH_SACH_TAI_NGUYEN_3D.md` |
| **Phase 1** | **Architecture & Asset Migration** — scaffold Vite + TS + Three.js, kiến trúc 18 module, migrate tài nguyên, Model Registry 4 nhóm, viewer tối thiểu | ✅ **DONE** — 08/12/2026 ~02:05 | Xem `KIEN_TRUC_SPACEMOTION_WEB.md` + §Phase 1 bên dưới |
| Phase 2 | **Core Web Application** — hoàn thiện Viewer + Dashboard UI, UnrealBloomPass, chế độ xem thực | ✅ **DONE** — 08/12/2026 ~02:10 | Xem §Phase 2 bên dưới |
| Phase 3 | **Assembly Engine** — kéo/thả lắp ghép, magnetic snap (0,58), animation tách lớp/lắp ráp, ghost wireframe, Validation/Connection dùng khi lắp | ✅ **DONE** — 08/12/2026 ~02:30 | Xem §Phase 3 bên dưới |
| Phase 4 | **Voice & AI** — nhận giọng nói vi-VN, AI Conversation, Voice Command Executor | ✅ **DONE** — 08/12/2026 ~03:10 | Xem §Phase 4 bên dưới |
| Phase 5 | **Gesture Control** — nhận diện cử chỉ tay MediaPipe + Rust WASM | ✅ **DONE** — 08/12/2026 ~03:40 | Xem §Phase 5 bên dưới |
| Phase 6 | **Movement & Presentation** — di chuyển mô hình thật (nút/WASD/kéo chuột/giọng nói), Top View, chế độ thuyết trình 8 bước, Demo Mode | ✅ **DONE** — 08/12/2026 ~03:55 | Xem §Phase 6 bên dưới |
| Phase 7 | **Backend & Persistence** — kho lưu trữ local (IndexedDB), API demo local / HTTP, báo cáo đầy đủ + xuất file, cấu hình đồng bộ | ✅ **DONE** — 08/12/2026 ~04:15 | Xem §Phase 7 bên dưới |
| Phase 8 | **QA & Optimization** — kiểm thử trình duyệt thật, hồi quy, tối ưu hiệu năng, test tự động | ✅ **DONE** — 08/12/2026 ~04:40 | Xem §Phase 8 bên dưới + `KET_QUA_KIEM_THU.md` (real-browser vẫn NOT TESTED — checklist cho agent cha ở §7 của file đó) |
| Phase 9 | **Final Delivery** — nghiệm thu tổng thể + bàn giao | ✅ **DONE** — 08/12/2026 ~04:55 | Xem §Phase 9 bên dưới + `HUONG_DAN_CHAY_DEMO.md` + `NHUNG_HAN_CHE_CON_TON_TAI.md` (real-browser vẫn NOT TESTED — checklist cho agent cha ở `KET_QUA_KIEM_THU.md` §7) |
| Phase 10 | **Presentation polish & AI/gesture upgrade** — giao diện trình chiếu (hero Dashboard, thẻ mô hình SVG, thanh trình chiếu sân khấu), AI hiểu câu tự nhiên (liệt kê linh kiện, xoay 360 chậm, cách nói tự nhiên), hướng dẫn cử chỉ trong app + kịch bản demo | ✅ **DONE** — 08/12/2026 ~10:45 | Xem §Phase 10 ở cuối file + `docs/HUONG_DAN_DEMO_CU_CHI.md`. Version **1.1.0**. `npm test` 526 checks PASS (P3–P8: 463 + P10 mới: 63), `npm run build` PASS, preview 4173 HTTP 200 (PID mới 8116). Real-browser Phase 10 chưa kiểm chứng (agent cha làm sau). |

---

## Phase 0 — DONE (08/12/2026 ~01:36)

**Đã làm:**

1. ✅ Copy file tham khảo `Hologram_t_u_cao_t_c.html` (18.144 B, SHA256 `6995e38a…`) vào `D:\NCKH4cham0\docs\Hologram_tau_cao_toc.html` — hash khớp 2 đầu.
2. ✅ Khảo sát `D:\mergeDuAnDA\kineverse-ai` (69.568.853 B, 154 file): cấu trúc, `unity-build/` (26.076.939 B), `web/` (bộ khung Web Edition có sẵn), tài liệu, git log.
3. ✅ Tìm tài nguyên 3D: 0 file model chuẩn; 0 file `.unity`; 0 thư mục `Assets/`/`ProjectSettings/`; chỉ 2 file C# (`KineverseBridge.cs`, `OmniSpaceWsBridge.cs`).
4. ✅ Kiểm tra các vị trí ứng viên khác: `D:\DoAn1`, `D:\TTNT_Nhom2`, `D:\Project_AI_Research`, `D:\DoAN_V4`, `D:\kineverse-ai-core`, `D:\assets` — không có gì liên quan SpaceMotion/Unity.
5. ✅ Kiểm tra môi trường: Node v24.14.0, npm 11.9.0; **Unity Editor không cài**; ổ `E:\` (đường dẫn gốc trong tài liệu) không tồn tại.
6. ✅ Đọc trực tiếp nội dung: `KineverseBridge.cs`, `README.md` (kineverse-ai), `web/README.md`, `web/index.html`, `web/js/unity-bridge.js`, `web/js/app.js` (chỉ xác nhận tồn tại/độ dài), `web/js/scene-dragon.js` (toàn bộ), `unity-build/index.html` + `core-link.js` + `serve.py` (toàn bộ), file tham khảo tàu (toàn bộ).
7. ✅ Viết 3 file báo cáo vào `D:\NCKH4cham0` (file này + 2 file kèm theo).

**Tóm tắt kết luận Phase 0:**

- Source Unity gốc **không còn trên PC** → không lấy được model Unity thật.
- Web Edition phải dựng hình học thủ tục Three.js (đã có 2 mẫu hoàn chỉnh: Cầu Rồng + tàu cao tốc).
- **Lệch chủ đề:** Unity build là lab lắp ghép **Cầu Rồng**, file tham khảo là **tàu cao tốc** — đã chốt ở Phase 1 theo quyết định D1 (làm đủ 4 nhóm).
- Đã có sẵn bộ khung Web Edition gần hoàn chỉnh trong `kineverse-ai/web/` — các phase sau kế thừa, không viết lại từ đầu.

---

## Phase 1 — DONE (08/12/2026 ~02:05)

**Quyết định D1–D4 đã áp dụng (điều phối viên chốt, xem `KIEN_TRUC_SPACEMOTION_WEB.md` §1):**
D1 làm đủ 4 nhóm (tàu / robot / cầu / PC); D2 không nhúng Unity WebGL build, chỉ COPY code web tái sử dụng được; D3 giữ giọng nói + cử chỉ (stub ở Phase 1, implement Phase 4–5); D4 demo local trên PC (Vite dev + build preview), không hosting/deploy.

**Đã làm:**

1. ✅ Đọc kỹ 3 file Phase 0 + `scene-dragon.js` (toàn bộ, 20.114 B), `unity-bridge.js` (3.567 B), `index.html` gốc, file tham khảo tàu (toàn bộ).
2. ✅ Scaffold Vite 7.3.8 + TypeScript 5.9.3 (strict) + three 0.187.0 qua npm: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/style.css`, `src/main.ts`.
3. ✅ Kiến trúc 18 module theo master prompt §5 trong `src/` (`core/`, `models/`, `viewer/`, `modules/` — 18 file module): nền tảng chạy thật (Shell, Dashboard, Model Library, Viewer, Assembly Engine cơ bản, Component Registry, Connection Engine, Validation Engine, Camera Controller, Holographic Rendering, Progress Manager, Settings); stub ghi rõ TODO Phase 4–7 (voice, AI, gesture, presentation, backend).
4. ✅ Asset migration (COPY, không sửa file gốc): MediaPipe vendor (~19,4 MB: `vision_bundle.mjs` + `wasm/` SIMD/non-SIMD) + `hand_landmarker.task` (7.819.105 B, sha256 `fbc2a30080c3…`) vào `public/vendor/mediapipe/`; logic `scene-dragon.js` chuyển thể thành `src/models/bridge.ts` (giữ nguyên số liệu gốc); hợp đồng lệnh `kineverse-interaction/1.0` giữ nguyên trong `src/core/commandBus.ts`. KHÔNG copy `unity-build/` (26 MB) và không copy code nhúng Unity.
5. ✅ Model Registry thật (35 linh kiện, không mock): tàu 13 (mũi, mũi toa đuôi, toa đầu/giữa/đuôi, 6 bogie, pantograph, ray), cầu rồng 6 (trụ, 2 mặt cầu, đầu/thân/đuôi rồng), robot 7 (đế, thân, vai, khuỷu, cổ tay, bàn kẹp, động cơ), PC 9 (case, mainboard, CPU, RAM, GPU, SSD, PSU, tản nhiệt, quạt) — mỗi linh kiện có id, tên, alias tiếng Việt, vị trí/rotation/scale, vị trí tách lớp, connector, quy tắc tương thích, mô tả; dựng bằng hình học thủ tục Three.js thành mesh riêng chọn được.
6. ✅ Viewer tối thiểu chạy được: mở tàu mặc định, OrbitControls xoay 360° + zoom, raycast chọn linh kiện (chỉ tính Mesh) + highlight hologram (chọn: xanh dương phát sáng + viền cam; còn lại: đen mờ + viền cyan), chuyển đổi 4 mô hình qua tabs, nút Tách lớp / Lắp ráp / Góc nhìn gốc.
7. ✅ Viết `KIEN_TRUC_SPACEMOTION_WEB.md` (kiến trúc, cấu trúc thư mục, luồng dữ liệu, tài nguyên kế thừa + nguồn gốc, quyết định D1–D4).
8. ✅ Sửa lại file này theo đúng cấu trúc phase master prompt §32 (bản Phase 0 tự định nghĩa lại sai) + lưu UTF-8 BOM (bản Phase 0 bị lỗi hiển thị tiếng Việt khi đọc bằng PowerShell 5.1).

**Kiểm thử Phase 1 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm install` trên PC | **PASS** — 23 packages, 33s |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 31 modules, `dist/index.html` 2,73 kB + `dist/assets/index-Dg-vlNvx.js` 631,24 kB (gzip 161,14 kB) + CSS 3,01 kB; hash bundle khớp bản build trên VM (tái lập được) |
| Bundle không chứa CDN | **PASS** — grep `cdn.jsdelivr\|cdnjs\|unpkg` trong bundle: 0 kết quả |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200**, nội dung chứa tên app + `#viewport` + ref bundle; bundle JS chính **200** (631.237 B); `vendor/mediapipe/hand_landmarker.task` **200**; server đã tắt sau kiểm chứng |
| **Real-browser rendering (Chrome/Edge trên PC)** | **NOT TESTED** — worker Phase 1 không có browser task; agent cha kiểm chứng sau (mở trang, xoay/zoom/chọn linh kiện/đổi 4 mô hình, kiểm tra highlight + console không lỗi) |

**Lỗi / giới hạn còn tồn tại sau Phase 1:**

- Tách lớp/Lắp ráp tức thời (không animation, không magnetic snap 0,58, không kéo/thả) — Phase 3.
- Chưa có UnrealBloomPass — Phase 2.
- Ghost wireframe có hàm dựng sẵn nhưng chưa hiển thị mặc định — Phase 3.
- Giọng nói / cử chỉ / thuyết trình / backend là stub (gọi sẽ log/reject rõ ràng) — Phase 4–7.
- Chưa có test tự động — Phase 8.
- Tà vẹt tàu đổi từ line sang hộp mỏng để raycast được (sai khác nhỏ có chủ đích so với bản gốc).
- Bản gốc ghi "4 nhịp mặt cầu" nhưng `PIECE_SPECS` chỉ có 2 mảnh mặt cầu — giữ đúng 2 mảnh theo code gốc.

**Tuân thủ quy tắc cứng:** chỉ đọc/copy dữ liệu gốc, không sửa/xóa file nào ngoài `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

---

## Phase 2 — DONE (08/12/2026 ~02:10)

**Đã làm:**

1. ✅ Application Shell hoàn chỉnh theo master prompt §7: thanh điều hướng trái 8 mục (Dashboard, Thư viện mô hình, Không gian 3D, Lắp ráp, Kiểm tra kỹ thuật, Trình chiếu, Báo cáo, Cài đặt). Lắp ráp / Trình chiếu là trang placeholder TRUNG THỰC ghi "sẽ có ở Phase 3 / Phase 6"; Kiểm tra kỹ thuật hiện kết quả Validation Engine thật; Báo cáo hiện tóm tắt tiến độ thật (xuất file thuộc Phase 7); Cài đặt là trang thật (xem mục 6).
2. ✅ Dashboard: 4 thẻ thống kê thật từ registry + tiến trình lưu local (4 mô hình, 35 linh kiện, số mô hình đã hoàn thiện, tổng linh kiện đã lắp), danh sách mô hình gần đây (theo lần mở), nút mở nhanh từng mô hình (Xem trước / Bắt đầu lắp ráp). Responsive cơ bản (≤1100px sidebar xuống dưới, ≤900px nav ngang).
3. ✅ Model Library đầy đủ 4 nhóm: mỗi mô hình có tên, mô tả, độ khó (tàu Khó, cầu/trung bình, robot Trung bình, PC Dễ), số linh kiện, trạng thái hoàn thiện/chưa (đọc từ registry + tiến trình local), lọc theo nhóm, nút Xem trước (mở đã lắp xong) và Bắt đầu lắp ráp (mở ở trạng thái tách lớp) — cả hai đều mở đúng mô hình trong viewer.
4. ✅ 3D Viewer đầy đủ (master prompt §10): OrbitControls xoay 360° / zoom / pan; raycast chọn từng linh kiện (bỏ qua linh kiện đang ẩn) + highlight xanh dương phát sáng + viền cam; ẩn/hiện từng linh kiện (nút Ẩn/Hiện từng dòng + nút Ẩn linh kiện đang chọn); reset camera; reset vị trí mô hình; góc nhìn đặt sẵn trước/sau/trái/phải/trên/dưới; tập trung vào linh kiện đang chọn; trục tọa độ + lưới không gian bật/tắt được. Mọi thao tác có cả chuột và nút giao diện.
5. ✅ Holographic Rendering Engine: UnrealBloomPass qua EffectComposer (Render → Bloom → OutputPass) + nút bật/tắt bloom; chế độ xem thực (MeshStandardMaterial, màu phân biệt theo linh kiện, viền ẩn, highlight chọn bằng emissive); hiệu ứng Quét (mặt phẳng chạy qua mô hình trong 2,2 s/lượt, theo file tham khảo); nút Chạy tàu: tàu tăng tốc mô phỏng 0–350 km/h + vệt luồng khí (64 vệt, độ mờ tỉ lệ tốc độ) + đồng hồ tốc độ; mô hình khác chạy trình diễn xoay 360° (turntable) và ghi rõ — không bịa chuyển động. Tách lớp vẫn tức thời (animation mượt + magnetic snap là Phase 3, ghi rõ trong UI).
6. ✅ Thanh công cụ dưới: Chọn / Di chuyển / Xoay (đổi chế độ công cụ thật; kéo/thả là Phase 3, báo rõ trong dòng trạng thái), Phóng to / Thu nhỏ (dolly thật), Exploded View (toggle tách lớp/lắp ráp thật), Connection View (chấm cam tại vị trí từng connector — thật), Reset (vị trí mô hình + camera + bỏ chọn), Hoàn thiện mô hình (lắp ráp + đánh dấu hoàn thiện, lưu local). Khu vực AI Assistant thu gọn/mở rộng được (khung hội thoại + nút micro + trạng thái) — vỏ UI Phase 2, engine thật Phase 4, mọi câu hỏi đều nhận câu trả lời trung thực "chưa có ở Phase 2".
7. ✅ Thanh công cụ phải: danh sách linh kiện (chọn + ẩn/hiện), thuộc tính linh kiện đang chọn (vị trí X/Y/Z, góc xoay, tỉ lệ, trạng thái kết nối liệt kê từ Connection Engine, trạng thái lắp ráp) — chỉ xem ở Phase 2, chỉnh sửa bằng kéo/thả thuộc Phase 3 (ghi rõ trong UI).
8. ✅ Phong cách file tham khảo giữ nguyên: nền #040a17, cyan #5fe3ff, cam #ffb347; font Chakra Petch + Be Vietnam Pro **bundle local qua @fontsource** (chạy offline hoàn toàn, không Google Fonts, không CDN — bundle kiểm tra: 0 tham chiếu cdn/googleapis).
9. ✅ Tiến trình lưu local (localStorage `spacemotion.progress.v1`): trạng thái lắp từng mô hình, lần mở gần đây, thời điểm hoàn thiện — khôi phục khi mở lại mô hình.
10. ✅ File mới: `src/modules/aiAssistantPanel.ts`, `src/modules/settingsPanel.ts`, `src/modules/toast.ts`; sửa lớn: `index.html`, `src/style.css`, `src/viewer/Viewer.ts`, `src/modules/applicationShell.ts`, `src/modules/dashboard.ts`, `src/modules/modelLibrary.ts`, `src/modules/progressManager.ts`, `src/modules/cameraController.ts`, `src/modules/holographicRendering.ts`, `src/modules/assemblyEngine.ts`, `src/core/types.ts`, `src/models/registry.ts`, `src/viewer/LabEnvironment.ts`, `src/main.ts`, `package.json` (thêm @fontsource, version 0.2.0).

**Kiểm thử Phase 2 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm install` trên PC (package.json đổi: thêm 2 package @fontsource) | **PASS** — added 2 packages, exit 0 |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 52 modules, `dist/index.html` 15,11 kB + `dist/assets/index-s0_s_SpT.js` 685,89 kB (gzip 174,86 kB) + CSS 31,76 kB + font woff/woff2 bundle local (cả subset vietnamese); hash bundle khớp bản build trên VM (tái lập được) |
| Bundle/CSS không chứa CDN | **PASS** — grep `cdn`/`googleapis`/`cdnjs`/`jsdelivr`/`unpkg` trong JS + CSS: 0 kết quả |
| Bundle chứa code Phase 2 | **PASS** — `UnrealBloomPass`, `EffectComposer`, `Connection View`, `Exploded View`, `350`, `km/h`, `Chạy tàu`, `Trình diễn` đều có trong bundle (chuỗi tiếng Việt trong index.html kiểm tra qua marker HTTP) |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (15.111 B); marker HTML đều có: `leftnav`, `#viewport`, `bottom-toolbar`, `ai-panel`, `library-grid`, `stat-models`, `speed-readout`, `tool-complete`, `data-view="viewer"`, `view-dashboard`; bundle JS chính **200** (685.894 B); CSS chính **200** (31.755 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| Kiểm tra tĩnh trước build | **PASS** — mọi `getElementById` trong code (68 ID) đều khớp ID trong index.html; `tsc --noEmit` trên VM pass trước khi đưa sang PC |
| **Real-browser rendering + tương tác (Chrome/Edge trên PC)** | **NOT TESTED** — worker Phase 2 không có browser task; agent cha kiểm chứng sau (mở trang, chuyển 8 mục nav, mở 4 mô hình từ Dashboard/Thư viện, xoay/zoom/pan/chọn linh kiện/ẩn-hiện/góc nhìn/tập trung, bật-tắt bloom/vật liệu thực, Quét, Chạy tàu tới 350 km/h, kiểm tra console không lỗi) |

**Lỗi / giới hạn còn tồn tại sau Phase 2:**

- Tách lớp/Lắp ráp vẫn tức thời (không animation, không magnetic snap 0,58, không kéo/thả) — Phase 3.
- Chế độ xem thực dùng màu phân biệt theo linh kiện (không có "màu gốc" trong spec) — ghi rõ trong code/UI.
- Góc nhìn "Dưới" nới giới hạn cực của OrbitControls (maxPolarAngle ~π) để nhìn được từ dưới mặt bàn; Reset góc nhìn khôi phục giới hạn.
- Nút Di chuyển/Xoay chỉ đổi chế độ công cụ (kéo/thả thuộc Phase 3) — báo rõ trong dòng trạng thái, không giả vờ.
- AI Assistant chỉ là vỏ UI (engine Phase 4); micro báo rõ chưa có.
- **Bài học build:** `package.json` KHÔNG được có BOM UTF-8 — Vite đọc package.json làm PostCSS config và JSON.parse lỗi BOM (build fail lần đầu, đã sửa bằng cách gỡ BOM khỏi package.json; các file .ts/.html/.css/.md vẫn giữ BOM).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

---

## Phase 3 — DONE (08/12/2026 ~02:30)

**Đã làm:**

1. ✅ **Assembly Studio hoàn chỉnh:** chọn mô hình → chọn linh kiện (panel phải hoặc click trong viewport) → kéo linh kiện trong không gian 3D (raycast + mặt phẳng kéo vuông góc camera qua điểm cầm, giới hạn theo khung model) → di chuyển/xoay/tỷ lệ bằng cả chuột và nhập số ở panel phải (X/Y/Z, góc xoay theo độ, tỷ lệ 0,5–2× — áp dụng ngay vào mesh; nhập đúng đích thì tính là đã lắp) → đưa tới vị trí kết nối → gắn vào mô hình → tháo ra → lắp lại → kiểm tra kết quả. Mọi thao tác cập nhật đúng trạng thái registry + tiến trình local (`spacemotion.progress.v1`).
2. ✅ **Smart Snap (master prompt §14, `src/modules/smartSnap.ts` — logic thuần, không Three.js/DOM):** nhận diện theo Position + Rotation + Normal/Direction (suy ra từ offset connector, chỉ xét khi offset ≥ 0,3) + Connector Type + Compatibility (2 chiều, cùng quy tắc Connection Engine). **Ngưỡng hút 0,58 — kế thừa nguyên `scene-dragon.js` `_tryMagneticSnap` (`dist < 0.58`)**, tính theo tọa độ cục bộ của root. Ngưỡng hướng 0,7 rad (≈ 40°): đủ rộng để mọi tư thế tách lớp (scatteredRotationY tối đa 0,6) snap được ngay, xoay sai 90° thì bị chặn. Khi đạt ngưỡng: animation hút vào 0,35 s (easeOutBack) + highlight xanh lá + thông báo "lắp đúng". Sai hướng/sai thứ tự: cảnh báo vàng; sai đích/sai loại: cảnh báo đỏ — KHÔNG tự gắn sai. **Phát hiện quan trọng:** bố cục PC/robot rất dày (CPU cách GPU 0,40; tay gắp cách cổ tay 0,20 — đều < 0,58) nên các vùng hút chồng nhau; snap chọn **đích gần nhất** trong tất cả linh kiện cùng mô hình, nếu đích gần nhất là của linh kiện khác → `wrong-target`. Linh kiện chỉ tính là "đã lắp" khi snap đúng connector tương thích.
3. ✅ **Assembly Rules riêng từng mô hình (master prompt §15):** mã hóa thành dữ liệu trong registry — trường mới `assemblyOrder` (0 = nền/khung lắp đầu tiên) cho cả 35 linh kiện + connector type/compatibleWith đã có từ Phase 1, không hard-code rời rạc trong UI. Tàu: ray 0 → bogie 1 → toa 2 → mũi/pantograph 3. Cầu: trụ 0 → mặt cầu 1 → thân rồng 2 → đầu/đuôi rồng 3. Robot: đế 0 → thân 1 → động cơ/vai 2 → khuỷu 3 → cổ tay 4 → bàn kẹp 5. PC: case 0 → mainboard/PSU/quạt 1 → CPU/RAM/GPU/SSD 2 → tản nhiệt 3. Trang Lắp ráp hiển thị thứ tự từng mô hình (đọc từ registry).
4. ✅ **Validation Engine đầy đủ (master prompt §16, `src/modules/assemblyValidation.ts` + `ValidationEngine.validateAssembly`):** kiểm tra linh kiện thiếu, sai vị trí (lệch > 0,05), sai góc xoay (lệch > 0,1 rad), kết nối không hợp lệ (đối tác đã lắp nhưng sai vị trí/góc), sai thứ tự; tính tỷ lệ hoàn thành %; danh sách lỗi cụ thể kèm vị trí cần sửa + hướng dẫn sửa; trạng thái từng linh kiện Đúng/Sai/Thiếu/Chưa kiểm tra. Trang Kiểm tra kỹ thuật hiển thị kết quả thật này (nút "Chạy kiểm tra lắp ráp"); trang Lắp ráp hiển thị kết quả gần nhất.
5. ✅ **Nút HOÀN THIỆN MÔ HÌNH đúng 7 bước (master prompt §17):** (1) chạy Validation Engine; (2) còn lỗi → hiển thị lỗi cụ thể + vị trí cần sửa ở trang Kiểm tra kỹ thuật, KHÔNG hoàn thiện; (3) hợp lệ → animation căn chỉnh về đúng vị trí; (4) `markCompleted` lưu local; (5) toàn mô hình phát sáng xanh dương (emissive/bloom, khôi phục được màu gốc); (6) banner + toast hoàn thành; (7) nút "Mở Trình chiếu" sang trang Trình chiếu (nội dung đầy đủ ở Phase 6). Sau hoàn thiện, animation trình diễn tự chạy: tàu chạy 0–350 km/h + vệt khí (dùng lại Phase 2), robot cử động khớp vai/khuỷu/cổ tay, quạt case PC quay, cầu sáng lần lượt theo `assemblyOrder`. Tháo linh kiện khỏi mô hình đã hoàn thiện → hủy dấu hoàn thiện + tắt phát sáng (trung thực).
6. ✅ **Ghost wireframe + Exploded View animation:** ghost tại vị trí đích khi kéo (màu lục/vàng/đỏ theo kết quả snap, kích thước theo bounding box thật của linh kiện, đã chia scale root — tàu scale 0,55); Tách lớp/Lắp ráp animation mượt (0,7 s/linh kiện, xếp tầng 70 ms theo thứ tự lắp, easeInOutCubic), không còn tức thời.
7. ✅ **TransformControls** (`three/addons`): gizmo Di chuyển/Xoay/Tỷ lệ trên linh kiện đang chọn (thêm nút Tỷ lệ ở thanh công cụ); OrbitControls tự tắt khi kéo gizmo/mesh; nhấn trúng gizmo thì để gizmo xử lý.
8. ✅ **Unit test logic thật** (`scripts/phase3-logic-test.ts`, chạy bằng Node, không cần test runner): dùng dữ liệu registry thật (35 linh kiện) — xem bảng kiểm thử bên dưới.
9. ✅ File mới: `src/modules/smartSnap.ts`, `src/modules/assemblyValidation.ts`, `scripts/phase3-logic-test.ts`; sửa lớn: `src/viewer/Viewer.ts` (kéo/thả, gizmo, ghost, phát sáng hoàn thiện, trình diễn sau hoàn thiện), `src/modules/assemblyEngine.ts` (animation + `update(dt)` qua tick Viewer), `src/modules/validationEngine.ts` (`validateAssembly`), `src/modules/applicationShell.ts` (nối snap/validation/hoàn thiện 7 bước), `src/modules/dashboard.ts` (nhập số thuộc tính, nút Tháo ra/Lắp vào vị trí, trang Kiểm tra + Lắp ráp thật), `src/core/types.ts` (`assemblyOrder`), `src/core/hologram.ts` (`applySnapHighlight`), `src/models/{train,bridge,robot,pc}.ts` (`assemblyOrder` 35 linh kiện), `src/modules/progressManager.ts` (`clearCompleted`), `index.html` (nút Tỷ lệ, nút Tháo/Lắp, banner hoàn thiện, trang Lắp ráp/Kiểm tra thật), `src/style.css` (ô nhập số, danh sách validation, banner), `src/main.ts`, `package.json` (version 0.3.0, vẫn không BOM).

**Kiểm thử Phase 3 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, `dist/index.html` 16,68 kB + `dist/assets/index-P_Ij5XNJ.js` 745,52 kB (gzip 190,22 kB) + CSS 32,99 kB; build lại sau sửa validation vẫn exit 0 (5,73 s) |
| Unit test logic Node (`scripts/phase3-logic-test.ts`, biên dịch `tsc` commonjs sang `.tmp-p3test`, chạy `node`, xóa thư mục tạm) | **PASS — 122 checks**: SNAP_DISTANCE = 0,58; `assemblyOrder` đủ 35 linh kiện + nền order 0 đủ 4 mô hình; snap đúng tại đích cho cả 35 linh kiện; wrong-order cho mọi linh kiện có điều kiện tiên quyết (29 trường hợp); wrong-orientation (CPU xoay 90°); wrong-target (CPU→đích GPU; tay gắp→đích cổ tay cách 0,20); none khi ở xa; validation 100% cả 4 mô hình; thiếu panto → missing + 92% (12/13); sai vị trí 0,30 → WRONG_POSITION; sai góc tản nhiệt → WRONG_ROTATION; mũi tàu thiếu toa đầu → WRONG_ORDER; toa đầu đúng nhưng toa giữa lệch → INVALID_CONNECTION. Trong lúc làm phát hiện và sửa 2 bug thật nhờ test: (a) trạng thái Đúng/Sai không chốt do dùng status khởi tạo `unchecked` để lọc; (b) lượt kiểm tra kết nối bỏ qua mọi linh kiện đã lắp vì cùng lý do |
| Kiểm tra tĩnh trước build | **PASS** — mọi `getElementById`/`el()` trong code (83 ID) đều khớp ID trong index.html; `tsc --noEmit` trên PC pass |
| Bundle chứa code Phase 3 | **PASS** — `Smart Snap`, `TransformControls`, `assemblyOrder`, `wrong-order`, `wrong-target`, `wrong-orientation`, `ghost`, `0,58` có trong bundle JS; chuỗi tiếng Việt `Hoàn thiện`, `Kiểm tra lắp ráp`, `Chạy kiểm tra`, `Đúng`, `Sai`, `Thiếu`, `Chưa kiểm tra`, `Lắp đúng`, `sai thứ tự` có trong bundle (kiểm tra lại bằng script có BOM — lần đầu False là do file `.ps1` không BOM nên PowerShell 5.1 đọc sai encoding, không phải do bundle thiếu); `Tháo ra` / `Lắp vào vị trí` là nhãn tĩnh trong `dist/index.html` (đã xác nhận có), không nằm trong bundle JS — đúng như thiết kế |
| Bundle không chứa CDN | **PASS** — grep `cdn.jsdelivr`/`cdnjs`/`unpkg`/`googleapis` trong JS: 0 kết quả |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (16.678 B); marker HTML đều có: `leftnav`, `#viewport`, `bottom-toolbar`, `tool-scale`, `btn-detach-component`, `btn-attach-component`, `btn-run-validation`, `btn-assembly-complete`, `assembly-rules`, `completion-banner`, `data-view="assembly"`, `data-view="inspection"`, `Phase 3`; bundle JS chính **200** (745.517 B); CSS chính **200** (32.985 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| **Real-browser interaction (kéo/thả, snap, validation UI, TransformControls, hoàn thiện)** | **NOT TESTED** — worker Phase 3 không có browser task; agent cha kiểm chứng sau (mở trang, Bắt đầu lắp ráp → kéo từng linh kiện về đích, kiểm tra ghost xanh lá + snap + toast "lắp đúng", kéo sai vị trí kiểm tra cảnh báo đỏ, nhập số ở panel Thuộc tính, Tách lớp/Lắp ráp animation, Kiểm tra lắp ráp, Hoàn thiện mô hình → phát sáng xanh + banner + trình diễn, kiểm tra console không lỗi) |

**Lỗi / giới hạn còn tồn tại sau Phase 3:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên) — đặc biệt: raycast trúng gizmo TransformControls (đã chắn bằng raycast helper nhưng chưa chạy thật), kéo/thả trên màn hình cảm ứng, hiệu năng animation khi kéo nhanh.
- Hướng connector (Normal) suy ra từ offset connector, chỉ kết luận khi offset ≥ 0,3 — connector offset quá ngắn (chân CPU, chân RAM) thì bỏ qua kiểm tra hướng, chỉ còn kiểm tra góc xoay tổng thể.
- Validation chưa kiểm tra va chạm vật lý giữa các mesh (chỉ kiểm tra vị trí/góc/kết nối/thứ tự theo registry) — va chạm thuộc Phase 8 nếu cần.
- Nút "Mở Trình chiếu" sau hoàn thiện mở trang placeholder Phase 6 (ghi rõ trạng thái, không giả vờ có nội dung trình chiếu).
- `npm install` không chạy ở Phase 3 (package.json chỉ đổi version, không đổi dependencies).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p3-test, p3-verify, p3-strings + log).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

## Phase 4 — DONE (08/12/2026 ~03:10)

**Đã làm:**

1. ✅ **Speech-to-Text thật (Web Speech API, `src/modules/voiceRecognition.ts` — class `WebSpeechRecognition`, thay stub Phase 1):** `SpeechRecognition`/`webkitSpeechRecognition`, `lang='vi-VN'`, kết quả cuối + interim (hiển thị "Đang nghe: …"). Lỗi báo đúng trạng thái, không giả vờ nghe được: trình duyệt không hỗ trợ (Firefox/Safari) → gợi ý dùng Chrome/Edge; chưa cấp quyền micro (`not-allowed`) → hướng dẫn cấp quyền; không nghe thấy giọng nói (`no-speech`); mất mạng (`network` — Chrome gửi âm thanh lên máy chủ Google); không tìm thấy micro (`audio-capture`).
2. ✅ **Text-to-Speech thật (`src/modules/textToSpeech.ts`, class `TextToSpeech`):** `speechSynthesis`, ưu tiên voice `vi-VN` (fallback voice mặc định + ghi log rõ khi máy không có voice Việt), chờ `voiceschanged` tối đa 1 s. Bật/tắt trong Cài đặt (`speakResponses`, mặc định bật; checkbox mới `set-speak-responses`).
3. ✅ **Voice Command Engine — chế độ lệnh local, KHÔNG cần API key (`src/modules/intentParser.ts` — logic thuần, không DOM/Three.js/mạng):** chuẩn hóa dấu tiếng Việt (NFD + `đ→d`), khớp từ khóa + thực thể bằng tên + alias trong registry (cụm dài nhất thắng, ưu tiên mô hình hiện tại, "bộ phận này / linh kiện này" → linh kiện đang chọn). Đủ cả 4 nhóm lệnh mẫu master prompt §19: tổng thể (phóng to/thu nhỏ, xoay 360°, xoay trái/phải 45°, về vị trí ban đầu, di chuyển, dừng lại), linh kiện (chọn CPU, phóng to bộ phận này, xoay linh kiện, tháo, lắp vào vị trí, ẩn), lắp ráp (hướng dẫn linh kiện tiếp theo, kiểm tra lắp ráp, còn thiếu linh kiện nào, lắp đúng chưa, hoàn thiện), hỏi đáp (chức năng, kết nối, cấu tạo, hướng dẫn từ đầu). Câu không hiểu → trả lời rõ + gợi ý câu mẫu, không bịa hành động.
4. ✅ **Structured Tool Calling (master prompt §20, `src/modules/toolCalling.ts` + `src/modules/voiceCommandExecutor.ts`):** đúng 19 công cụ cho phép (`select_component`, `zoom_model`, `zoom_component`, `rotate_model`, `rotate_component`, `move_model`, `move_component`, `reset_model`, `show_component`, `hide_component`, `start_assembly`, `snap_component`, `remove_component`, `validate_assembly`, `complete_assembly`, `start_animation`, `stop_animation`, `explain_component`, `get_assembly_status`). `validateToolCall` kiểm tra trước khi thực thi: tên công cụ, tham số (góc ≤ 720°, hướng hợp lệ), target ID tồn tại, linh kiện thuộc mô hình đang mở (khác mô hình → từ chối + nêu tên mô hình đúng), trạng thái cho phép (snap linh kiện đã lắp / tháo linh kiện chưa lắp / ẩn linh kiện đang ẩn / zoom linh kiện đang ẩn / chạy khi đang chạy / dừng khi không có gì chạy đều bị từ chối + giải thích). Executor chỉ chạy sau validation OK; lệnh animation (snap/remove/start_assembly/complete) await tới khi animation kết thúc rồi mới trả kết quả — không báo thành công sớm.
5. ✅ **AI Conversation Engine hiểu ngữ cảnh (`src/modules/aiConversation.ts`, class `AiConversationEngine`, thay stub):** trả lời theo dữ liệu thật — mô hình hiện tại, linh kiện đang chọn, tóm tắt lắp ráp (đã lắp/tổng, %, thiếu, linh kiện tiếp theo theo `assemblyOrder`), báo cáo Validation Engine thật ("lắp đúng chưa"), thao tác gần đây (tối đa 20, AppShell ghi khi chọn/lắp/tháo/kiểm tra/hoàn thiện). Giải thích linh kiện: description + connector (loại + đối tác) + compatibleWith + trạng thái lắp/ẩn + thứ tự lắp. Dữ liệu không có → nói rõ chưa có thông tin, KHÔNG bịa thông số. Câu là lệnh điều khiển thì `answerQuestion()` trả `null` để chuyển cho executor.
6. ✅ **AI Provider abstraction (master prompt §22, `src/modules/aiProviders.ts`):** interface `AiProvider` + `AiProviderRegistry` (active mặc định `'local'`). `LocalAiProvider` trả lời bằng Conversation Engine. Gemini (chính) / Groq (dự phòng) ở trạng thái `UnconfiguredCloudProvider`: `ask()` reject rõ ràng, KHÔNG gọi mạng, KHÔNG tốn chi phí; `setActive` từ chối chuyển sang provider chưa cấu hình (fail closed). **Không key thật, không key trong frontend/repo.** Hiển thị trong Settings (`#settings-ai-status`) + panel AI: "AI API chưa cấu hình — đang chạy chế độ lệnh local".
7. ✅ **Phản hồi trực quan (master prompt §21, `src/modules/voiceAssistant.ts` điều phối):** "Phóng to CPU" → hiển thị câu đã nhận diện → xác định CPU → highlight CPU xanh dương (select) → hiển thị "Đang phóng to CPU" → khi hoàn tất "Đã phóng to CPU". "Cho tàu di chuyển về phía trước" → `start_animation` (tàu chạy) → dừng được bằng "Dừng lại" (`stop_animation`: dừng tàu + hủy mọi animation lắp ráp). "Hoàn thiện mô hình" → chạy validation thật (dùng chung `finalizeCompletion` với nút Hoàn thiện ở UI), chưa đạt thì chỉ ra lỗi, không tự bỏ qua lỗi. Mọi lệnh để lại dấu vết trong lịch sử lệnh của panel AI (`#ai-commands`: giờ, lệnh, đích, Xong/Từ chối/Không hiểu, tooltip là câu trả lời đầy đủ).
8. ✅ **Nối vào AppShell + Viewer + Settings:** `applicationShell.ts` thay 3 stub bằng engine thật (context live qua getter — không chụp trạng thái lúc khởi tạo; `completeAssemblyForVoice`; `recordAction`; `computeAssemblyReport` dùng chung UI + giọng nói); Viewer thêm `rotateModelBy`/`rotateComponentBy`/`moveModelBy`/`moveComponentBy`/`scaleComponentBy`/`focusComponent` + `resetModelPosition` nay reset cả `root.position`; AssemblyEngine thêm `stopAllAnimations`; Settings thêm `speakResponses` + `aiProvider: 'local'`; panel AI thêm lịch sử lệnh + trạng thái micro + câu mẫu; `index.html` thêm `#ai-commands`, gợi ý lệnh, checkbox đọc phản hồi, dòng trạng thái AI; `src/style.css` thêm style lịch sử lệnh; `package.json` version 0.4.0 (không BOM); `src/main.ts` ghi Phase 4.

**Kiểm thử Phase 4 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 60 modules, `dist/index.html` 17,30 kB + `dist/assets/index-DUpCL3Bj.js` 787,91 kB (gzip 201,42 kB) + CSS 33,39 kB; build trong 6,97 s |
| Unit test logic Node (`scripts/phase4-logic-test.ts`, biên dịch `tsc` commonjs + `--strict` sang `.tmp-p4test`, chạy `node`, xóa thư mục tạm) | **PASS — 79 checks**: chuẩn hóa tiếng Việt; cả 4 nhóm lệnh mẫu §19; alias ("bộ xử lý"→CPU, "tay gắp", "đầu rồng", "mũi tàu"/"mũi toa đuôi"); ngữ cảnh "bộ phận này"; "cho tàu di chuyển" = chạy tàu; "tôi đã lắp đúng chưa" = validate (không phải dừng); câu không hiểu; thực thể khác mô hình; validation (sai đích, snap/tháo/ẩn/zoom/chạy/dừng sai trạng thái, xoay 800°, zoom thiếu hướng); Conversation Engine (giải thích/thiếu/tiếp theo/hướng dẫn/validation thật trên registry, tàu thiếu cần lấy điện); Executor với context giả (từ chối thì KHÔNG thực thi, snap đổi trạng thái, hoàn thiện chỉ khi đủ). Trong lúc làm phát hiện và sửa 2 bug thật nhờ test: (a) `has('chon')` khớp cả đuôi "đang CHỌN" trong "tháo linh kiện đang chọn" → lệnh tháo bị nhận thành lệnh chọn (sửa: động từ hành động chỉ khớp khi đứng đầu câu — `startsVerb`); (b) fake context của test chỉ tra cứu spec PC nên `train-nose` bị từ chối ở bước "không tồn tại" thay vì bước "khác mô hình" (sửa: tra cứu toàn cục như ComponentRegistry thật). Lưu ý: biên dịch test cần `--strict` (khớp tsconfig) để narrowing của discriminated union hoạt động; lần đầu thiếu `--strict` nên `tsc` báo lỗi `TS2339` ở `intentParser.ts` — không phải lỗi logic |
| Regression: unit test Phase 3 (`scripts/phase3-logic-test.ts`) | **PASS — 122 checks** (không đổi so với Phase 3) |
| Bundle chứa code Phase 4 | **PASS** — `SpeechRecognition`, `vi-VN`, `select_component`, `zoom_component`, `rotate_model`, `complete_assembly`, `validate_assembly`, `get_assembly_status`, `explain_component`, `start_animation`, `stop_animation`, `AI API`, `lệnh local`, `TextToSpeech`, `speechSynthesis` đều có trong bundle JS; chuỗi stub cũ `TODO Phase 4` và `chưa có ở Phase 2` đã hết trong bundle |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200**; marker HTML đều có: `leftnav`, `#viewport`, `bottom-toolbar`, `tool-scale`, `btn-detach-component`, `btn-attach-component`, `btn-run-validation`, `btn-assembly-complete`, `assembly-rules`, `completion-banner`, `ai-panel`, `ai-log`, `ai-commands`, `ai-input`, `ai-mic`, `ai-send`, `set-speak-responses`, `settings-ai-status`, `Phase 4`; bundle JS chính **200** (787.912 B); CSS chính **200** (33.389 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| **Real-browser voice (STT/TTS/mic) + tương tác AI trong trình duyệt thật** | **NOT TESTED** — worker Phase 4 không có browser task; agent cha kiểm chứng sau (mở trang bằng Chrome/Edge, bấm Micro → cho phép quyền → nói "Phóng to CPU" → kiểm tra transcript + highlight xanh + "Đang/Đã phóng to CPU"; nói "Còn thiếu linh kiện nào?" → kiểm tra câu trả lời theo trạng thái thật; nói "Hoàn thiện mô hình" khi thiếu linh kiện → kiểm tra chỉ ra lỗi, không hoàn thiện; thử trình duyệt không hỗ trợ / từ chối quyền micro → kiểm tra thông báo đúng; kiểm tra TTS đọc phản hồi + tắt trong Cài đặt) |

**Lỗi / giới hạn còn tồn tại sau Phase 4:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên) — đặc biệt: Web Speech API trên Chrome/Edge thật (quyền micro, transcript vi-VN, interim), voice vi-VN của `speechSynthesis` trên máy chủ (có/không có voice Việt), độ trễ STT.
- Intent Parser khớp từ khóa, chưa hiểu câu diễn đạt tự do ngoài mẫu (vd: "làm ơn cho tôi xem cái CPU được không") → trả unknown + gợi ý mẫu; cải thiện thuộc Phase 8 nếu cần.
- "Xoay mô hình 360 độ" xoay tức thời 2π (về đúng góc cũ về mặt hình ảnh) — chưa có animation xoay dần; "xoay sang trái/phải" = 45° tức thời.
- Di chuyển mô hình mỗi bước 0,5 đơn vị, chưa có giới hạn khung di chuyển (có thể dời mô hình ra khỏi tầm nhìn — bấm Reset để về vị trí ban đầu).
- Xoay/di chuyển linh kiện bằng giọng nói thì `markDetached` (tính là chưa lắp) — đúng trạng thái, nhưng người dùng xoay nhẹ linh kiện đã lắp cũng mất dấu "đã lắp" (phải lắp lại vào vị trí).
- STT của Chrome gửi âm thanh lên máy chủ Google (cần mạng) — đã ghi rõ trong thông báo lỗi `network`; chưa có STT offline.
- `npm install` không chạy ở Phase 4 (package.json chỉ đổi version, không đổi dependencies).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p4-verify, p4-preview + log).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API (không gọi Gemini/Groq); không thay đổi quyết định D1–D4. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

## Phase 5 — DONE (08/12/2026 ~03:40)

**Đã làm:**

1. ✅ **Gesture Recognition Engine thật (thay stub Phase 1, `src/modules/gestureRecognition.ts` — class `GestureRecognition`):** `HandLandmarker` từ `@mediapipe/tasks-vision` 1.3.0 (`npm install` trên PC, `package.json` version 0.5.0 — package này chỉ là type/binding, model `.task` đã có local). Model `hand_landmarker.task` + bundle `vision_bundle.mjs` + `wasm/` đều local trong `public/vendor/mediapipe/`, **không CDN**. Nạp model lười (lazy — chỉ khi người dùng bật cử chỉ): HEAD-check file `.task` trước để báo lỗi 404 rõ ràng, dynamic-import bundle vendored, `FilesetResolver.forVisionTasks` trỏ thư mục wasm local, delegate GPU rồi fallback CPU khi lỗi. Lỗi nạp model/thiếu file hiển thị rõ trong panel cử chỉ. Bật/tắt trong Cài đặt; camera tắt được bất cứ lúc nào; **không lưu video, không ghi hình, không gửi frame/landmark đi đâu** (xử lý hoàn toàn local).
2. ✅ **Bộ phân loại cử chỉ TypeScript — port 1:1 `JsFallbackPipeline` của kineverse-ai (`GestureClassifier`, logic thuần, không DOM/Three.js/mạng):** cùng features, ngưỡng, độ trễ ổn định, smoothing con trỏ, sự kiện kéo MOVE. 6 cử chỉ: `open-palm` (ACTIVATE), `point` (SELECT), `pinch` (GRAB), `fist` (HOLD — **không phải CANCEL như README gốc; §23 master prompt chốt fist = giữ/kéo**), `two-fingers` (SWITCH_MODE), `none`. Chỉ chốt khi độ tin cậy trên ngưỡng (mặc định 0,6) **và** ổn định đủ N frame liên tiếp (mặc định 4); dưới ngưỡng → không ra lệnh. Con trỏ = điểm giữa ngón cái–trỏ khi pinch, làm mượt EMA (mặc định 0,72). Mất tay có grace 8 frame rồi mới NO_HAND + RELEASE; tay < 21 landmark → NO_HAND.
3. ✅ **Rust WASM dùng thử (opportunistic, `public/vendor/kineverse-core/` — COPY từ `D:\mergeDuAnDA\kineverse-ai\web\pkg\`):** `kineverse_core.js` + `kineverse_core_bg.wasm` + `.d.ts`, nạp runtime cho phân loại 1 tay (cùng hợp đồng JSON `process_landmarks`/`on_hand_lost`); nạp lỗi hoặc chạy lỗi → fallback vĩnh viễn sang classifier TS, backend đang dùng hiển thị trong panel. **Chưa kiểm chứng Rust WASM trong trình duyệt thật** (xem NOT TESTED).
4. ✅ **Hai tay + cổ tay (`TwoHandWristTracker`, logic thuần):** hai tay mở rộng/thu hẹp → zoom theo tỉ lệ khoảng cách 2 tay (throttle 80 ms, thay đổi tối thiểu 0,015); xoay cổ tay → `WRIST_ROTATE` chỉ khi tay đứng yên (delta > 0,12 rad, kẹp 0,3 rad/sự kiện); tay vừa xoay vừa dịch chuyển hoặc nắm tay → không xoay.
5. ✅ **Ánh xạ cử chỉ → hành động thật (`src/modules/gestureActions.ts` — `GestureActionController`, master prompt §23):** bàn tay mở → bật chế độ điều khiển bằng tay + hiện gợi ý; chụm ngón → raycast chọn linh kiện tại vị trí tay (như click chuột) rồi kéo theo tay bằng **cùng cơ chế kéo Phase 3**; nắm tay → giữ/kéo linh kiện đang chọn (chưa chọn gì → không kéo); di chuyển tay khi không giữ vật → xoay camera theo hướng tay (cùng chiều quy ước kéo chuột: tay sang phải → camera xoay ngược dấu); hai tay → zoom; xoay cổ tay → xoay mô hình; hai ngón → đổi chế độ công cụ (Chọn→Di chuyển→Xoay→Tỷ lệ, bấm đúng nút toolbar). **Vùng hiệu chỉnh (calibration zone, inset mặc định 0,1):** tâm tay ngoài vùng → không ra lệnh. Tay rời khung hình hoặc tắt cử chỉ → thả linh kiện ngay; đổi cử chỉ không qua RELEASE → thả (không "ghost drag"). Mỗi frame đều có phản hồi hiển thị (tên cử chỉ + hành động đang thực hiện).
6. ✅ **Viewer — API cử chỉ (`src/viewer/Viewer.ts`, refactor giữ nguyên hành vi chuột Phase 3):** kéo/thả tách thành `createDragState`/`beginDrag`/`applyDragMove`/`endDrag` dùng chung cho chuột và cử chỉ (kéo cử chỉ luôn dùng ngữ nghĩa MOVE bất kể tool mode); `pickComponentAtNdc`/`rayToPlaneAtNdc`/`pointerEventToNdc` (bản NDC của hàm raycast cũ); API mới `selectAtNormalized(x,y)`, `beginGestureDrag(componentId,x,y)`, `moveGestureDrag(x,y)`, `endGestureDrag()`, `isGestureDragging()`, `orbitCameraVertical(angle)`. Chuột bỏ qua khi đang kéo bằng cử chỉ và ngược lại.
7. ✅ **Camera preview + panel cử chỉ (`src/modules/gesturePanel.ts`, `#gesture-panel` ở rightbar):** preview webcam nhỏ (`<video>` 640×480 lý tưởng, timeout 15 s) + canvas overlay vẽ landmark bàn tay (21 điểm + nối xương) + vùng hiệu chỉnh khi nhận diện được. Trạng thái: đang tìm tay / đã nhận diện 1 tay / 2 tay / không thấy tay / chưa cấp quyền camera / không có camera (mỗi trạng thái có hướng dẫn tiếng Việt + cách bật lại). Nút **Bật camera** / **Tay giả lập** (demo: tay giả lập chu kỳ 9 s qua cùng pipeline, ghi rõ là demo). Hướng dẫn thao tác ngay trong panel + ghi chú cài đặt. Lỗi quyền (`denied`) / không có camera (`no-camera`) / lỗi khác báo riêng, các chức năng khác (chuột, giọng nói, nút bấm) vẫn chạy bình thường.
8. ✅ **Cài đặt cử chỉ (`src/core/settings.ts` + `src/modules/settingsPanel.ts`, 5 mục mới):** `gestureEnabled: false` (camera mặc định TẮT), `gestureConfidence: 0,6`, `gestureSmoothing: 0,72`, `gestureStableFrames: 4`, `gestureCalibrationInset: 0,1` — lưu localStorage `spacemotion.settings.v1`, áp dụng live cho classifier (không cần reload); tắt master switch → dừng camera/demo ngay; đổi mô hình → reset trạng thái hành động cử chỉ.
9. ✅ **Nối vào AppShell + index.html + style:** `applicationShell.ts` khởi tạo engine/panel/controller, `toggleGestureCamera`/`toggleGestureDemo`, `cycleToolModeForGesture` (bấm đúng nút toolbar), `dispose` hủy engine; `index.html` thêm panel cử chỉ (`#gesture-video`/`#gesture-canvas`/`#gesture-status`/`#gesture-name`/`#gesture-hands`/`#gesture-action`/`#btn-gesture-toggle`/`#btn-gesture-demo`/`#gesture-settings-note` + danh sách hướng dẫn) và 5 control Cài đặt, pill topbar "Phase 5"; `src/style.css` thêm `.gesture-preview`, `.gesture-video`, `.gesture-preview-empty`, `.gesture-current`, `.gesture-action`, `.gesture-guide`; `src/main.ts` ghi Phase 5; `src/vite-env.d.ts` mới (tham chiếu `vite/client`).
10. ✅ File mới: `src/modules/gestureActions.ts`, `src/modules/gesturePanel.ts`, `src/vite-env.d.ts`, `scripts/phase5-logic-test.ts`, `public/vendor/kineverse-core/` (5 file WASM); sửa lớn: `src/modules/gestureRecognition.ts` (viết lại thành engine thật), `src/viewer/Viewer.ts` (refactor kéo/thả + API cử chỉ), `src/modules/applicationShell.ts` (nối engine/panel/controller), `src/modules/settingsPanel.ts` + `src/core/settings.ts` (5 cài đặt cử chỉ), `index.html`, `src/style.css`, `src/main.ts`, `package.json` (thêm `@mediapipe/tasks-vision` ^1.3.0, version 0.5.0, vẫn không BOM).

**Kiểm thử Phase 5 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm install` trên PC (package.json đổi: thêm `@mediapipe/tasks-vision` ^1.3.0) | **PASS** — added 1 package in 18s, exit 0 |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 62 modules, `dist/index.html` 21,56 kB + `dist/assets/index-D2LLru53.js` 816.995 B (gzip 211,09 kB) + CSS 34,14 kB; build trong 5,76 s |
| Unit test logic Node (`scripts/phase5-logic-test.ts`, biên dịch `tsc` commonjs sang `.tmp-p5test`, chạy `node`, xóa thư mục tạm) | **PASS — 60 checks**: tay giả lập đủ 21 điểm × 5 tư thế; `HAND_CONNECTIONS` 21 đoạn; nhãn tiếng Việt đủ 6 cử chỉ; bàn tay mở 3 frame chưa chốt, 4 frame → open-palm + ACTIVATE + ACTIVE; chỉ 1 ngón → point + SELECT; chụm ngón → pinch + GRAB + GRABBING + con trỏ là điểm giữa cái–trỏ; nắm tay → fist + HOLD (không phải CANCEL); hai ngón → SWITCH_MODE; kéo bằng pinch → MOVE, dx dương; tay nửa mở nửa nắm → none + không có sự kiện; ngưỡng tin cậy (ngón trỏ duỗi ~67%, conf ≈ 0,8: ngưỡng 0,95 chặn, 0,5 cho qua); pinch→nắm 4 frame vẫn pinch, 8 frame → fist + RELEASE; mất tay 3 frame giữ pinch, 8 frame → NO_HAND + RELEASE tracking_lost; tay 10 điểm → NO_HAND; không có tay → NO_HAND; smoothing EMA (nhảy 0,3→0,9 cho con trỏ ~0,39); hai tay mở rộng ratio > 1, thu hẹp < 1, đứng yên → không zoom, còn 1 tay → reset; xoay cổ tay ~0,2 rad khi đứng yên → WRIST_ROTATE, vừa xoay vừa dịch chuyển → không xoay, nắm tay → không xoay; vùng hiệu chỉnh (trong/ngoài/inset 0); controller với viewer giả (pinch chọn+kéo+thả, pinch ngoài vùng → không ra lệnh, fist có/không có lựa chọn, tay rời khung → thả ngay, tay mở sang phải → xoay camera ngược dấu như kéo chuột, hai tay zoom vào/ra, xoay cổ tay 0,2 rad, hai ngón đổi chế độ, chỉ 1 ngón chọn không kéo, phản hồi hiển thị mỗi frame). **Trong lúc làm phát hiện và sửa 1 bug thật nhờ test:** tay PINCH giả lập ban đầu không qua shape gate (shape ≈ 0,47 < 0,5 — điểm giữa cái–trỏ quá gần lòng bàn tay) → dời đầu ngón cái/trỏ ra xa (shape ≈ 0,92), sai khác có chủ đích so với bản gốc, đã ghi trong code |
| Regression: unit test Phase 4 (`scripts/phase4-logic-test.ts`) | **PASS — 79 checks** (không đổi so với Phase 4) |
| Regression: unit test Phase 3 (`scripts/phase3-logic-test.ts`) | **PASS — 122 checks** (không đổi so với Phase 3) |
| Bundle chứa code Phase 5 | **PASS** — `HandLandmarker`, `GestureRecognition`, `GesturePanel`, `selectAtNormalized`, `beginGestureDrag`, `moveGestureDrag`, `endGestureDrag`, `orbitCameraVertical`, `vision_bundle`, `kineverse_core`, `TWO_HANDS`, `WRIST_ROTATE`, `TAY GIẢ LẬP` đều có trong bundle JS; chuỗi stub cũ `TODO Phase 5` và `GestureRecognitionStub` đã hết trong bundle; `GestureActionController`/`TwoHandWristTracker` không còn dưới dạng tên class (esbuild minify đổi tên class — kiểm chứng bằng chuỗi chức năng + unit test, không phải thiếu code); `gesture-panel` là id trong `dist/index.html`, không nằm trong bundle JS — đúng như thiết kế |
| Bundle không chứa CDN | **PASS** — grep `cdn.jsdelivr`/`cdnjs`/`unpkg`/`googleapis` trong JS: 0 kết quả |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (21.562 B); marker HTML đều có: `leftnav`, `#viewport`, `bottom-toolbar`, `tool-scale`, `btn-detach-component`, `btn-attach-component`, `btn-run-validation`, `btn-assembly-complete`, `assembly-rules`, `completion-banner`, `ai-panel`, `ai-log`, `ai-commands`, `ai-input`, `ai-mic`, `ai-send`, `set-speak-responses`, `settings-ai-status`, `Phase 5`, `gesture-panel`, `gesture-video`, `gesture-canvas`, `gesture-status`, `gesture-name`, `gesture-action`, `btn-gesture-toggle`, `btn-gesture-demo`, `gesture-settings-note`, `gesture-guide`, `set-gesture-enabled`, `set-gesture-confidence`, `set-gesture-smoothing`, `set-gesture-stable-frames`, `set-gesture-calibration`; bundle JS chính **200** (816.995 B = đúng kích thước trên đĩa); CSS chính **200** (34.142 B); vendor **200**: `vision_bundle.mjs` (139.955 B), `hand_landmarker.task` (7.819.105 B), `wasm/vision_wasm_internal.js` (203.839 B), `wasm/vision_wasm_internal.wasm` (9.502.124 B), `kineverse-core/kineverse_core.js` (10.244 B), `kineverse-core/kineverse_core_bg.wasm` (54.117 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| **Real-browser gesture/camera (camera thật + webcam + quyền camera + tay thật)** | **NOT TESTED** — worker Phase 5 không có browser task; agent cha kiểm chứng sau (mở trang bằng Chrome/Edge trên PC có webcam → Cài đặt bật "Điều khiển bằng cử chỉ" → bấm "Bật camera" → cho phép quyền camera → giơ bàn tay mở trước camera → kiểm tra trạng thái "Đã nhận diện 1 tay" + landmark vẽ trên preview + gợi ý hiện ra; chụm ngón tay trỏ–cái → kiểm tra chọn đúng linh kiện tại vị trí tay; giữ chụm + di chuyển tay → kiểm tra linh kiện kéo theo; nắm tay khi đã chọn → kiểm tra kéo linh kiện; tay mở di chuyển → kiểm tra xoay camera; hai tay mở rộng/thu hẹp → kiểm tra zoom; xoay cổ tay khi tay đứng yên → kiểm tra xoay mô hình; hai ngón → kiểm tra đổi chế độ công cụ; tay rời khung hình → kiểm tra thả linh kiện ngay; từ chối quyền camera → kiểm tra thông báo đúng + chuột/giọng nói vẫn dùng được; bấm "Tay giả lập" → kiểm tra demo chạy qua cùng pipeline; kiểm tra console không lỗi) |
| **Rust WASM trong trình duyệt thật + MediaPipe GPU/CPU delegate trên máy thật** | **NOT TESTED** — cùng lý do trên; kiểm tra panel hiển thị backend đang dùng (Rust WASM hay TS fallback) và trạng thái GPU/CPU khi mở camera thật |

**Lỗi / giới hạn còn tồn tại sau Phase 5:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên) — đặc biệt: `HandLandmarker.detectForVideo` trên Chrome/Edge thật (quyền camera, landmark vi-VN, độ trễ khung hình), GPU delegate có chạy được trên máy chủ không (fallback CPU đã có trong code nhưng chưa chạy thật), Rust WASM nạp được trong trình duyệt thật không (fallback TS đã có trong code nhưng chưa chạy thật).
- Classifier port 1:1 từ `JsFallbackPipeline` của kineverse-ai — ngưỡng/shape gate kế thừa nguyên bản gốc (vd: shape gate 0,5 đã làm tay PINCH giả lập ban đầu rớt; tay thật có thể cần hiệu chỉnh ngưỡng — có sẵn cài đặt độ nhạy trong Settings để chỉnh).
- Tay giả lập (demo) đi qua cùng pipeline nhưng là tay tổng hợp — chỉ chứng minh UI/pipeline chạy, không chứng minh nhận diện tay thật.
- Kéo bằng cử chỉ luôn dùng ngữ nghĩa MOVE (di chuyển linh kiện theo mặt phẳng kéo) bất kể tool mode — đúng §23 nhưng khác kéo chuột ở chế độ Xoay/Tỷ lệ (chuột dùng gizmo theo tool mode).
- `npm install` đã chạy ở Phase 5 (thêm `@mediapipe/tasks-vision`).
- Cảnh báo `THREE_CJS_DEPRECATED` (require("three") sẽ bị loại bỏ) xuất hiện khi chạy unit test Phase 3/4 bằng Node — chỉ là cảnh báo deprecation của test script biên dịch commonjs, không ảnh hưởng build/test (đều PASS, exit 0).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p5-verify, p5-preview, p5-bundle-check, p5-assets + log; p5-check-types/p5-check-types2 từ lúc chuẩn bị cũng đã xóa).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API (không gọi Gemini/Groq, không gọi mạng ngoài — MediaPipe/WASM đều local); không thay đổi quyết định D1–D4; không lưu/gửi video người dùng. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

## Phase 6 — DONE (08/12/2026 ~03:55)

**Đã làm:**

1. ✅ **Model Movement Controller (master prompt §24, `src/modules/modelMovement.ts` — logic thuần, không Three.js/DOM):** mô hình di chuyển THẬT trong không gian — phân biệt rõ 3 loại và phản hồi đúng loại đang di chuyển: **camera** (di chuyển quanh mô hình, mô hình đứng yên) / **mô hình** (toàn bộ root dời vị trí, camera đứng yên) / **linh kiện** (một linh kiện dời riêng, mô hình + camera đứng yên). Điều khiển bằng: nút giao diện 6 hướng (Tiến/Lùi/Trái/Phải/Lên/Xuống — giữ nút để di chuyển liên tục, thả ra để dừng) + nút Dừng di chuyển + Đặt lại vị trí; chuột (chế độ "Kéo mô hình bằng chuột": kéo vào mô hình thì dời cả root theo hướng phải/lên của camera, click < 5 px vẫn chọn linh kiện như thường); WASD khi bật chế độ di chuyển mô hình (W/S/A/D tiến/lùi/trái/phải, Q/E lên/xuống); giọng nói (lệnh `move_model`/`move_component` Phase 4 nay đi qua controller này); kịch bản animation. Giới hạn vị trí hợp lý: mô hình kẹp X/Z ±4, Y −1..3; linh kiện kẹp X/Z ±6, Y −1..4 — vượt giới hạn thì kẹp lại + báo `clamped: true`, không dời ra khỏi tầm nhìn. Bước di chuyển 0,5 đơn vị (khớp lệnh giọng nói Phase 4). Dừng được ngay bằng nút Dừng, lệnh thoại "Dừng lại" (nay dừng TẤT CẢ: tàu/trình diễn + animation lắp ráp + di chuyển liên tục + tween camera/xoay + tự chạy trình chiếu), hoặc thả nút giữ.
2. ✅ **Animation sau hoàn thiện — kiểm tra + hoàn thiện (dùng lại engine Phase 2–3, không bịa chuyển động mới):** tàu chạy về phía trước 0–350 km/h + vệt luồng khí (Phase 2); robot cử động cánh tay — khớp vai/khuỷu/cổ tay dao động sin quanh góc đích (Phase 3, đã mượt sẵn); quạt case PC quay `rotateY` (Phase 3); cầu hiển thị trình tự cấu kiện sáng lần lượt theo `assemblyOrder`, 1 s/cấu kiện (Phase 3). Nút `start_animation`/`stop_animation` từ Phase 4 điều khiển đúng các animation này (stop nay dừng cả tween + movement). Lệnh giọng nói "Xoay mô hình 360 độ" nay xoay MƯỢT (nội suy easeInOutCubic, 45° ~ 300 ms, 360° ~ 1200 ms) thay vì xoay tức thời như Phase 4 — executor await tới khi xoay xong mới báo thành công (đổi chữ ký `ToolExecutionContext.rotateModel` sang `Promise<void>`; test giả Phase 4 đã sửa theo).
3. ✅ **Presentation Mode (master prompt §25, `src/modules/presentationMode.ts` viết lại từ stub + `src/modules/presentationPanel.ts` mới):** chế độ trình chiếu toàn màn hình — thêm class `presenting` vào `#app`: ẩn leftnav / rightbar / bottom-toolbar / AI panel / dòng trạng thái / banner hoàn thiện, chỉ giữ khung 3D + thanh trình chiếu nổi (`#presentation-bar`: bước hiện tại + chú thích + Trước/Tiếp theo + Tự động/Tạm dừng + Kéo mô hình + Dừng di chuyển + Thoát). Mô hình ở trung tâm, hiệu ứng hologram giữ nguyên (bloom), xoay mô hình tự động (bật/tắt), phóng to/thu nhỏ (nút + cuộn chuột), hiển thị thông tin linh kiện đang highlight (tên + mô tả trong chú thích), highlight từng bộ phận, Exploded View, Connection View, Top View, kịch bản trình diễn theo từng bước (nút Trước/Tiếp theo + tự chạy). Phím tắt khi trình chiếu: →/← chuyển bước, Space tạm dừng/tiếp tục, Esc thoát. **Thoát trình chiếu khôi phục ĐÚNG trạng thái trước đó** (snapshot: vị trí + tâm nhìn camera, vị trí mô hình, trạng thái lắp ráp từng linh kiện, phát sáng hoàn thiện, chế độ chạy, tự xoay, Connection View, trang đang xem, linh kiện đang chọn).
4. ✅ **Auto-presentation script 8 bước (master prompt §25, `buildPresentationScript` từ registry thật):** (1) hiển thị tổng thể, (2) xoay mô hình, (3) tách linh kiện, (4) highlight từng bộ phận — một bước con mỗi linh kiện theo `assemblyOrder`, kèm tên + mô tả (tàu 20 bước hiển thị, cầu 13, robot 14, PC 16), (5) minh họa các kết nối — Connection View + số connector thật, (6) lắp ráp lại, (7) hoàn thiện — chạy Validation Engine thật, đạt mới phát sáng xanh dương (chưa đạt thì chú thích ghi rõ % + lỗi, KHÔNG giả vờ hoàn thiện), (8) chạy animation phù hợp từng mô hình (mô tả đúng: tàu 350 km/h, robot cử động tay, PC quạt quay, cầu trình tự cấu kiện). Nút "Tự động trình diễn" chạy toàn bộ kịch bản (highlight 3,5 s/bước, bước khác 4 s/bước), tạm dừng/tiếp tục/dừng giữa chừng được; mỗi bước hiển thị chú thích "Bước X/8 — …".
5. ✅ **Demo Mode (master prompt §28, `src/modules/demoMode.ts` mới):** chế độ demo cho buổi thuyết trình — chọn nhanh mô hình, tải nhanh, khởi tạo dữ liệu mẫu (đặt lại trạng thái lắp ráp về mẫu demo: robot đế+thân đã lắp; PC case+mainboard; tàu ray+6 bogie; cầu trụ+mặt cầu 1; còn lại chưa lắp), chạy thao tác mẫu, khởi chạy AI Assistant (mở panel), thử bật micro (không await — `toggleListening` chờ tới khi ngừng nói; lỗi quyền/không hỗ trợ tự báo trong panel AI, demo vẫn chạy) + thử bật gesture (chỉ khi đã bật trong Cài đặt), chạy kịch bản trình chiếu. **Kịch bản mẫu robot đúng 10 bước theo §28** (mở thư viện → chọn robot → xoay/phóng to bằng chuột → nói "Xoay mô hình 360 độ" → nói "Chọn cánh tay robot" → highlight xanh dương khớp vai → nói "Phóng to bộ phận này" → vào Assembly Studio lắp ráp toàn bộ rồi cố tình lắp sai bàn kẹp → kiểm tra báo lỗi vị trí bàn kẹp rồi sửa vào đúng connector → Hoàn thiện mô hình → phát sáng xanh dương + animation + chuyển Presentation Mode tự chạy). Kịch bản PC/tàu/cầu tương tự, 6 bước. Mọi bước chạy thật bằng đúng engine đã có (VoiceAssistant + Intent Parser + Tool Calling / Assembly + Validation Engine / Presentation Runner) — bước validate sau khi lắp sai trả về lỗi là KẾT QUẢ ĐÚNG mong đợi (`expectFailure`), runner vẫn đi tiếp; bước thường thất bại thật thì runner dừng, status `failed`. Lệnh "Chọn cánh tay robot" chạy được nhờ thêm alias `cánh tay` / `cánh tay robot` cho khớp vai trong registry (robot-shoulder).
6. ✅ **Viewer — API Phase 6 (`src/viewer/Viewer.ts`):** `getModelPosition`/`setModelPosition` (kẹp giới hạn), `getModelRotationY`, chế độ kéo mô hình bằng chuột (`setModelMoveMode`, đổi pixel chuột thành mét theo hướng camera tại độ sâu mô hình), tween camera (`animateCameraTo`) + xoay mượt (`rotateModelAnimated`, easeInOutCubic) + tập trung mượt (`focusComponentAnimated`), snapshot/khôi phục camera (`getCameraState`/`setCameraState`), `stopModelMotion` (hủy tween), `isAutoRotate`. `resetModelPosition` nay hủy tween xoay trước khi reset.
7. ✅ File mới: `src/modules/modelMovement.ts`, `src/modules/demoMode.ts`, `src/modules/presentationPanel.ts`, `scripts/phase6-logic-test.ts`; sửa lớn: `src/modules/presentationMode.ts` (viết lại từ stub), `src/viewer/Viewer.ts` (API di chuyển + tween + kéo mô hình), `src/modules/applicationShell.ts` (nối movement/presentation/demo, snapshot thoát trình chiếu, WASD + phím tắt trình chiếu, voice stop dừng tất cả, `rotateModel` mượt, demo port), `src/modules/voiceCommandExecutor.ts` (`rotateModel` await), `src/models/robot.ts` (alias `cánh tay` cho khớp vai), `scripts/phase4-logic-test.ts` (fake context `rotateModel` async theo chữ ký mới), `index.html` (trang Trình chiếu thật + thanh trình chiếu nổi + cụm nút di chuyển + khu vực Demo Mode), `src/style.css` (`.presenting`, `.presentation-bar`, `.pres-caption`, `.move-grid`, `.demo-steps`), `src/main.ts`, `package.json` (version 0.6.0, vẫn không BOM).

**Kiểm thử Phase 6 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 65 modules, `dist/index.html` 29.128 B + `dist/assets/index-__VTc_5j.js` 858.992 B (gzip 221,23 kB) + CSS 35.358 B; build trong ~6 s |
| Unit test logic Node (`scripts/phase6-logic-test.ts`, biên dịch `tsc` commonjs sang `.tmp-p6test`, chạy `node`, xóa thư mục tạm) | **PASS — 93 checks**: MOVE_STEP = 0,5; di chuyển mô hình 6 hướng (forward/back/left/right/up/down đúng ±0,5); kẹp giới hạn (phải 20 bước → x=4, xuống 20 bước → y=−1, `clamped: true`); reset về (0,0,0); moveComponent CPU sang phải — mô hình đứng yên; linh kiện không tồn tại → null; linh kiện lên 20 bước → kẹp y=4; startContinuous (chạy 1 bước ngay, tick ×2 → z=−1,5), stop dừng ngay, stop lần 2 → false; phân biệt camera/mô hình/linh kiện qua `describeLastMovement` (ghi rõ "MÔ HÌNH"/"LINH KIỆN pc-cpu"/"CAMERA … mô hình đứng yên"); kịch bản 8 bước đúng thứ tự 1→8 cho cả 4 mô hình (tàu 20, cầu 13, robot 14, PC 16 bước hiển thị); highlight đủ linh kiện theo `assemblyOrder`, caption chứa tên + mô tả; mô tả animation 4 mô hình đúng (tàu 350, robot khớp vai, PC quạt, cầu trình tự); runner chạy đúng thứ tự (overview → rotate → explode → highlight đế robot → connections → assemble → complete → run), complete đạt → phát sáng, complete không đạt → KHÔNG phát sáng, stop tắt autorotate/connection/animation, startAuto/pause/resume/stop đúng cờ + trạng thái; demo robot đúng 10 bước §28 (đủ nhãn/ghi chú, đúng thứ tự action), PC/tàu/cầu 6 bước; trạng thái demo (robot đế+thân, tàu ray+6 bogie); demo robot chạy đủ 10 bước với port giả có trạng thái (lắp sai → validate 86% → sửa → hoàn thiện, bước 9 `expectFailure` vẫn ok); demo dừng giữa chừng → `stopped`; bước voice thất bại thật → `failed` + dừng; validation thật trên registry (robot đủ đúng 100% → lắp sai bàn kẹp WRONG_POSITION → sửa lại 100%); mọi demo đều kết thúc bằng hoàn thiện → trình chiếu → tự chạy |
| Regression: unit test Phase 3 / 4 / 5 trên PC | **PASS — 122 + 79 + 60 checks** (không đổi so với các phase trước; Phase 4 cần sửa fake context `rotateModel` sang async theo chữ ký mới — đã sửa trong `scripts/phase4-logic-test.ts`) |
| Bundle chứa code Phase 6 | **PASS** — kiểm tra trực tiếp trên đĩa `dist/assets/index-__VTc_5j.js`: `Tự động trình diễn` ×2, `Bắt đầu trình chiếu` ×2, `Di chuyển mô hình` ×3, `Hoàn thiện mô hình` ×6, `MÔ HÌNH` ×9, `CAMERA` ×41, `presenting` ×2; CSS chứa `presentation-bar`, `move-grid`, `demo-steps`, `presbar-caption`; `TODO Phase 6` = 0; placeholder "sẽ có ở Phase 6" = 0 trong `dist/index.html`. Lưu ý: kiểm tra bundle qua `Invoke-WebRequest` lần đầu báo sai (chuỗi tiếng Việt MISSING) do `.Content` giải mã sai encoding — kiểm tra lại trực tiếp trên đĩa bằng `Select-String -Encoding utf8` thì đủ chuỗi; "Demo Robot" là nhãn tĩnh trong `dist/index.html`, không nằm trong bundle JS — đúng như thiết kế |
| Bundle không chứa CDN | **PASS** — grep `cdn.jsdelivr`/`cdnjs`/`unpkg`/`googleapis` trong JS: 0 kết quả |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (29.128 B); marker HTML đều có (52 marker): `leftnav`, `#viewport`, `bottom-toolbar`, `tool-scale`, `btn-detach-component`, `btn-attach-component`, `btn-run-validation`, `btn-assembly-complete`, `assembly-rules`, `completion-banner`, `ai-panel`, `ai-log`, `ai-commands`, `ai-input`, `ai-mic`, `ai-send`, `set-speak-responses`, `settings-ai-status`, `Phase 6`, `gesture-panel`, `view-presentation`, `pres-caption`, `pres-step`, `pres-model-name`, `pres-component-info`, `pres-enter`, `pres-exit`, `pres-prev`, `pres-next`, `pres-auto`, `pres-pause`, `pres-stop`, `pres-autorotate`, `pres-exploded`, `pres-connections`, `pres-topview`, `pres-move-status`, `pres-stop-move`, `pres-reset-position`, `pres-toggle-model-move`, `presentation-bar`, `presbar-caption`, `presbar-step`, `presbar-prev`, `presbar-next`, `presbar-auto`, `presbar-exit`, `demo-status`, `demo-steps`, `demo-stop`, `data-move-dir`, `data-demo-model`, `data-pres-model`; bundle JS chính **200** (858.992 B = đúng kích thước trên đĩa); CSS chính **200** (35.358 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen). Lưu ý: lần chạy preview đầu regex tên asset trong script bị sai (`\\.` thành `\\\\.`) nên lấy nhầm HTML làm bundle — đã sửa regex, chạy lại thì đúng; file `.ps1` tạm đã xóa |
| **Real-browser presentation/demo (trình chiếu toàn màn hình, kịch bản 8 bước tự chạy, demo robot 10 bước, kéo mô hình bằng chuột, WASD)** | **NOT TESTED** — worker Phase 6 không có browser task; agent cha kiểm chứng sau (mở trang bằng Chrome/Edge, mở Trình chiếu → kiểm tra nav/panel ẩn + chỉ còn thanh trình chiếu + mô hình ở trung tâm; bấm Tự động trình diễn → kiểm tra 8 bước chạy đúng thứ tự + chú thích từng bước + highlight từng linh kiện + hoàn thiện phát sáng; bấm Trước/Tiếp theo, Space tạm dừng, Esc thoát → kiểm tra quay lại đúng trạng thái trước đó (camera + vị trí mô hình + lắp ráp); giữ nút Tiến → kiểm tra mô hình dời + thả ra dừng; bật "Kéo mô hình bằng chuột" → kéo mô hình; bấm WASD; chạy Demo Robot → kiểm tra đủ 10 bước, bước lắp sai báo lỗi rồi sửa, cuối cùng hoàn thiện + trình chiếu tự chạy; kiểm tra console không lỗi) |

**Lỗi / giới hạn còn tồn tại sau Phase 6:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên) — đặc biệt: tween camera/xoay mượt, kéo mô hình bằng chuột (đổi pixel → mét theo hướng camera), snapshot/khôi phục khi thoát trình chiếu, demo robot chạy thật qua VoiceAssistant (micro thật cần quyền), `toggleListening` trong prepareDemo (không await — nếu micro đang nghe sẵn thì bỏ qua, nếu chưa cấp quyền thì lỗi báo trong panel AI).
- Di chuyển mô hình bằng giọng nói vẫn là từng bước 0,5 (không có chế độ giữ để di chuyển liên tục bằng giọng nói).
- Bước Hoàn thiện trong kịch bản trình chiếu ghi nhận `markCompleted` khi validation đạt (như nút Hoàn thiện) nhưng không hiện banner hoàn thành — banner chỉ hiện khi bấm nút/lệnh Hoàn thiện.
- `npm install` không chạy ở Phase 6 (package.json chỉ đổi version, không đổi dependencies).
- Cảnh báo `THREE_CJS_DEPRECATED` (require("three") sẽ bị loại bỏ) xuất hiện khi chạy unit test Phase 3/4 bằng Node — chỉ là cảnh báo deprecation của test script biên dịch commonjs, không ảnh hưởng build/test (đều PASS, exit 0).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p6-verify, p6-preview + log).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

## Phase 7 — DONE (08/12/2026 ~04:15)

**Đã làm:**

1. ✅ **Data Store — kho lưu trữ local (`src/modules/dataStore.ts`, master prompt §26, KHÔNG tạo backend server mới):** IndexedDB (`spacemotion-db`, object store `kv`) cho dữ liệu lớn — báo cáo đã lưu, lịch sử thao tác (tối đa 500, FIFO), kết quả kiểm tra (tối đa 100), hàng chờ đồng bộ outbox (tối đa 200), bản sao lưu tiến trình, bản sao settings. Fallback tự động khi IndexedDB không khả dụng: localStorage (tiền tố `spacemotion.store.v1:`) → bộ nhớ RAM cuối cùng (mất khi tải lại trang); mọi lỗi lưu trữ đều được bắt + báo rõ, không crash app. Trạng thái kho đang dùng hiển thị rõ trong UI: pill topbar (`#status-backend`: "Demo local · IndexedDB"), trang Báo cáo + trang Cài đặt. Tiến trình nhẹ + settings vẫn ở localStorage như cũ (ProgressManager / SettingsManager) — kho mới chỉ giữ bản sao lưu.
2. ✅ **Migration dữ liệu cũ không mất tiến trình:** `parseLegacyProgress` (logic thuần) đọc + kiểm tra `spacemotion.progress.v1`, chép bản sao lưu sang kho mới; bản ghi sai định dạng bị bỏ qua (đếm vào `skipped`) chứ không làm hỏng cả đợt migration; chạy 1 lần duy nhất (cờ trong meta), KHÔNG xóa key cũ, ProgressManager vẫn đọc localStorage như cũ.
3. ✅ **Backend / API Integration (`src/modules/backendApi.ts` — viết lại từ stub Phase 1):** interface `BackendApi` rõ ràng — `ping`, `saveProgress`, `loadProgress`, `saveReport`, `listReports`, `fetchModelConfig`, `setOffline`, `syncOutbox`. `LocalDemoBackend` (MẶC ĐỊNH): lưu/đọc qua DataStore, giả lập độ trễ 80 ms + trạng thái online/offline; offline thì ghi tiến độ/báo cáo xếp vào hàng chờ outbox trong DataStore, `syncOutbox()` đồng bộ lại khi có mạng. `HttpBackend`: fetch tới URL cấu hình được trong Cài đặt (`backendUrl`), timeout 3–5 s (AbortController), mọi lỗi mạng trả `{ ok: false, reason }` rõ ràng, không throw. Factory `createBackendApi`: URL trống → demo local, có URL → HTTP — KHÔNG có URL mặc định trỏ tới server nào. Đồng bộ tiến độ thật: AppShell debounce 500 ms sau mỗi lần tiến độ đổi rồi gọi `saveProgress` (animation lắp ráp phát nhiều lần onChange nên phải debounce).
4. ✅ **Báo cáo kết quả đầy đủ (`src/modules/reportBuilder.ts` + `src/modules/reportPanel.ts`, master prompt §27):** trang Báo cáo chạy Validation Engine thật trên trạng thái hiện tại — tên mô hình, linh kiện đã lắp / còn thiếu, lỗi vị trí / góc xoay / kết nối / thứ tự (kèm thông báo + cách sửa từng lỗi), tỷ lệ hoàn thành % (theo Validation Engine), thời gian thực hiện (mốc bắt đầu lắp ráp: mở ở chế độ lắp ráp, bấm Tách lớp, hoặc cầm kéo linh kiện lần đầu; fallback lần mở gần nhất; không rõ thì ghi rõ "không rõ"), lịch sử thao tác từ kho đã lưu. Xuất file thật (Blob download): JSON + Markdown + CSV (tên `bao-cao-<model>-YYYY-MM-DD-HHMMSS.<ext>`; CSV 1 dòng/linh kiện, escape đúng dấu phẩy/ngoặc kép). Xem lại báo cáo đã lưu (mở lại + xóa có xác nhận). **Mỗi lần Hoàn thiện mô hình tự tạo 1 bản ghi báo cáo** (`source: 'completion'`, qua BackendApi).
5. ✅ **Cấu hình (`src/core/settings.ts` + `src/modules/settingsPanel.ts`):** settings thêm `backendUrl` (trống = demo local); trang Cài đặt có ô nhập URL backend + nút "Kiểm tra kết nối" (gọi `ping()` thật) + dòng trạng thái kho lưu trữ; nút "Xóa toàn bộ dữ liệu local" (xác nhận 2 lớp — chỉ xóa dữ liệu demo trong trình duyệt: kho DataStore + mọi key `spacemotion.*` trong localStorage, rồi tải lại trang; không chạm file gốc trên đĩa). Settings được mirror vào kho làm dự phòng mỗi lần đổi. Nút "Khôi phục mặc định" vẫn có như cũ.
6. ✅ File mới: `src/modules/dataStore.ts`, `src/modules/reportBuilder.ts`, `src/modules/reportPanel.ts`, `scripts/phase7-logic-test.ts`; sửa lớn: `src/modules/backendApi.ts` (viết lại từ stub), `src/modules/applicationShell.ts` (nối DataStore/BackendApi/ReportPanel, đồng bộ tiến độ debounce, mốc bắt đầu lắp ráp, tự tạo báo cáo khi hoàn thiện, lưu kết quả kiểm tra, pill backend, xóa dữ liệu local), `src/modules/dashboard.ts` (bỏ `renderReports` cũ — trang Báo cáo do ReportPanel quản lý), `src/modules/settingsPanel.ts` (backend URL + kiểm tra kết nối + trạng thái kho + xóa dữ liệu), `src/core/settings.ts` (`backendUrl`), `src/modules/progressManager.ts` (export `PROGRESS_STORE_KEY` cho migration), `index.html` (trang Báo cáo mới + ô backend + nút xóa dữ liệu + pill `#status-backend`), `src/style.css` (`.report-list`, `.report-row`), `src/main.ts`, `package.json` (version 0.7.0, **không đổi dependencies — không chạy `npm install`**).

**Kiểm thử Phase 7 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| Unit test logic Node (`scripts/phase7-logic-test.ts`, biên dịch `tsc` commonjs sang `.tmp-p7test`, chạy `node`, xóa thư mục tạm) | **PASS — 79 checks**: migration (null/JSON hỏng/mảng/hợp lệ 2 bản ghi/bản ghi hỏng bị bỏ qua); MemoryBackend (set/get/remove/keys/clear theo tiền tố); DataStore (migration 1 lần + alreadyDone, backup đủ 2 bản ghi, báo cáo lưu/liệt kê/đọc/xóa, lịch sử thao tác giới hạn 500 FIFO, lịch sử kiểm tra, outbox, settings mirror); reportBuilder (formatDuration 4 trường hợp; PC đủ 100% + duration 5 phút; thiếu CPU → missing CPU + percent 78 — tản nhiệt cũng sai thứ tự vì cần CPU trước; sai vị trí GPU → positionErrors; toa đầu đúng + toa giữa lệch → INVALID_CONNECTION; startedAt null → duration null + "không rõ"); xuất file (JSON parse lại đúng, Markdown có tên mô hình + 100% + tên linh kiện, CSV header + 9 dòng dữ liệu + trạng thái Đúng/Thiếu, csvEscape dấu phẩy/ngoặc kép, tên file `bao-cao-pc-*.json`); LocalDemoBackend (ping, save/load tiến độ 5/9, save/list báo cáo, fetchModelConfig 9 spec + id lạ → null, offline → ping/save ok=false + outbox 2 mục + sync 0, online lại → sync 2 + báo cáo vào kho); factory (URL trống → local, có URL → http); **HttpBackend qua server HTTP local thật trên 127.0.0.1** (ping, save/load tiến độ, 404 → null, save/list báo cáo, fetchModelConfig, server chết → ping/save ok=false, không throw). Trong lúc làm phát hiện và sửa 3 bug thật nhờ test: (a) test truyền sai `assembledIds` cho báo cáo thiếu CPU (chỉ có `pc-case` thay vì đủ 8 linh kiện trừ CPU); (b) test dùng sai id toa giữa (`train-middle`, đúng là `train-mid`); (c) `import http from 'node:http'` biên dịch commonjs ra `__importDefault` làm `createServer` undefined (sửa sang `import * as http`). Lưu ý: HttpBackend dùng `globalThis.setTimeout` (không dùng `window.*`) để test Node chạy được |
| Regression: unit test Phase 3 / 4 / 5 / 6 trên PC | **PASS — 122 + 79 + 60 + 93 checks** (không đổi so với các phase trước; Phase 5 cần sửa 1 dòng trong `scripts/phase5-logic-test.ts`: thêm `backendUrl: ''` vào settings giả vì AppSettings có trường mới — đã sửa) |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, `dist/index.html` 30,65 kB + `dist/assets/index-CxDXaJhI.js` 887,06 kB (gzip 229,03 kB) + CSS 35,36 kB; build trong 6,59 s. Trong lúc làm phát hiện và sửa 1 bug thật: `applicationShell.ts` thiếu import type `AssemblyProgress` (TS2304) |
| Bundle chứa code Phase 7 | **PASS** — kiểm tra trực tiếp trên đĩa `dist/assets/index-CxDXaJhI.js`: `IndexedDB`, `spacemotion-db`, `demo local`, `Chế độ demo local`, `syncOutbox`, `report:`, `outbox`, `report-row`, `btn-report-export`, `spacemotion.store.v1`, `api/health`, `api/progress`, `api/reports` đều có; `BackendApiStub`/`TODO Phase 7` = 0; CDN = 0. Lưu ý: tên class `LocalDemoBackend`/`HttpBackend` không còn dưới dạng tên class (esbuild minify đổi tên class — kiểm chứng bằng chuỗi chức năng + unit test, không phải thiếu code; giống tiền lệ Phase 5); `Tải JSON`/`Tải Markdown`/`Tải CSV` là nhãn tĩnh trong `dist/index.html` (đã xác nhận có bằng Select-String UTF-8), không nằm trong bundle JS — đúng như thiết kế |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (30.646 B); marker HTML đều có (21 marker): `leftnav`, `bottom-toolbar`, `status-backend`, `view-reports`, `reports-current`, `reports-saved`, `reports-actions`, `btn-report-export-json`, `btn-report-export-md`, `btn-report-export-csv`, `btn-report-save`, `btn-report-refresh`, `set-backend-url`, `btn-backend-test`, `btn-wipe-data`, `settings-storage-status`, `settings-backend-status`, `Phase 7`, `data-view="reports"`, `data-view="settings"`; bundle JS chính **200** (887.055 B = đúng kích thước trên đĩa); CSS chính **200** (35.358 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen). Lưu ý: marker `#viewport` báo MISSING trong lần kiểm tra đầu là do chuỗi kiểm tra sai (`#viewport` không có trong HTML — đúng phải là `id="viewport"`, đã xác nhận có trên đĩa); kiểm tra `Tải JSON` bằng `Get-Content` lần đầu báo MISSING do PowerShell 5.1 đọc file UTF-8 không BOM thành ANSI — kiểm tra lại bằng `Select-String -Encoding utf8` thì đủ chuỗi |
| **Real-browser persistence/export (IndexedDB thật, xuất file JSON/Markdown/CSV, migration tiến trình cũ, đồng bộ tiến độ)** | **NOT TESTED** — worker Phase 7 không có browser task; agent cha kiểm chứng sau (mở trang bằng Chrome/Edge, mở trang Báo cáo → kiểm tra dòng trạng thái kho ghi "IndexedDB" + pill topbar "Demo local · IndexedDB"; lắp ráp PC rồi bấm Hoàn thiện → kiểm tra báo cáo tự tạo xuất hiện trong "Báo cáo đã lưu"; bấm Tải JSON/Markdown/CSV → kiểm tra file tải về đúng nội dung; tải lại trang → kiểm tra tiến trình + báo cáo đã lưu còn nguyên; mở DevTools → Application → IndexedDB → `spacemotion-db` có dữ liệu; nhập URL backend sai vào Cài đặt → bấm Kiểm tra kết nối → kiểm tra báo lỗi rõ + app vẫn chạy offline) |
| **HttpBackend với backend thật** | **NOT TESTED** — chưa có backend thật (chỉ test qua server HTTP local trong unit test); khi nào có backend thật thì nhập URL vào Cài đặt + bấm Kiểm tra kết nối |

**Lỗi / giới hạn còn tồn tại sau Phase 7:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên) — đặc biệt: IndexedDB thật trên Chrome/Edge (mở DB, ghi/đọc báo cáo, migration tiến trình cũ từ localStorage), download file JSON/Markdown/CSV thật, pill backend + trạng thái kho hiển thị đúng.
- HttpBackend chưa có backend thật để nối (API `/api/health`, `/api/progress`, `/api/reports`, `/api/models/:id` chỉ là hợp đồng — server thật chưa tồn tại, không thuộc phạm vi Phase 7 vì master prompt cấm tạo backend trùng lặp không cần thiết).
- Thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất (mở chế độ lắp ráp / Tách lớp / cầm kéo lần đầu) — nếu người dùng mở mô hình đã lắp sẵn rồi bấm Hoàn thiện ngay thì thời gian tính từ lần mở gần nhất, vẫn là ước lượng trung thực (ghi rõ nguồn trong code).
- `npm install` không chạy ở Phase 7 (package.json chỉ đổi version, không đổi dependencies).
- Cảnh báo `THREE_CJS_DEPRECATED` (require("three") sẽ bị loại bỏ) xuất hiện khi chạy unit test Phase 3/4/5/6/7 bằng Node — chỉ là cảnh báo deprecation của test script biên dịch commonjs, không ảnh hưởng build/test (đều PASS, exit 0).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p7-test, p7-regress-build, p7-build, p7-preview, p7-verify2, p7-verify3 + log).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4; không tạo backend server mới. File `.ps1` tạm trên PC đã xóa sau khi chạy xong.

## Phase 8 — DONE (08/12/2026 ~04:40)

**Đã làm:**

1. ✅ **Bộ test gộp chạy bằng MỘT lệnh (`scripts/run-all-logic-tests.ps1` + `package.json` script `test`, master prompt §32):** `npm test` biên dịch riêng từng file test bằng `tsc` sang thư mục `.tmp-pNtest` (giữ đúng cờ từng phase: Phase 3 KHÔNG `--strict`, Phase 4–8 có `--strict`; thêm `--rootDir .` để đường dẫn output thống nhất), chạy bằng `node`, đối chiếu dòng tổng kết `PASSED (N checks)`, cộng dồn, xóa thư mục tạm; phase nào throw thì dừng luôn, exit 1. Không xóa test để cho pass. Trong lúc làm phát hiện và sửa 1 lỗi thật của chính runner: `tsc` 1 file không import `src/` (phase8-qa-checks.ts) thì output ra `.tmp-p8test/phase8-qa-checks.js` thay vì `.tmp-p8test/scripts/...` → node `MODULE_NOT_FOUND`, `npm test` FAIL lần chạy đầu (P3–P7 đã PASS) — sửa bằng `--rootDir .` cho mọi phase.
2. ✅ **Kiểm tra QA tĩnh Phase 8 (`scripts/phase8-qa-checks.ts`, 30 checks):** chạy bằng Node, không cần trình duyệt, không gọi mạng — package.json không BOM + có script test + version 0.8.0; không URL `http(s)://` nào trong `src/` + `index.html` (offline, không CDN); không TODO/FIXME/stub trong `src/` + `index.html`; MediaPipe nạp lười thật (dynamic import bundle vendor + kiểm tra file `.task` trước khi nạp + `import type` từ npm, không value import); Viewer dispose đúng (`composer.dispose()`, `disposeScanGroupChildren()` trước `clear()`, `disposeMaterial()` kèm texture); file vendor còn đủ trên đĩa (`hand_landmarker.task` > 1 MB, `vision_bundle.mjs`, `kineverse_core_bg.wasm`); marker gốc `index.html`/`main.ts` còn đủ.
3. ✅ **Tối ưu hiệu năng — sửa rò GPU thật (`src/viewer/Viewer.ts`, master prompt §30):** (a) `buildScanPlane` gọi `scanGroup.clear()` không dispose con cũ → mỗi lần đổi mô hình rò 1 BoxGeometry + 1 EdgesGeometry + 2 material — đã thêm `disposeScanGroupChildren()` dispose trước `clear()`; (b) `Viewer.dispose()` thêm `this.composer.dispose()` (render target bloom); (c) `disposeModel` dùng helper mới `disposeMaterial()` dispose cả texture của material (map/emissiveMap/normalMap/…) — hiện mô hình không dùng texture nên là phòng ngừa. Không giảm polygon/texture: không có chỗ nào quá nặng (segment lớn nhất `SphereGeometry(1, 28, 12)`, `CylinderGeometry(…, 24)`; mô hình hình học thủ tục, không texture, không fetch ngoài — grep `fetch(|import(|new URL|Image(|TextureLoader` trong `src/models/*.ts` = 0).
4. ✅ **Báo lỗi tải tài nguyên rõ ràng (`src/modules/applicationShell.ts`, `switchModel`):** `definition.build()` / `viewer.loadModel()` lỗi thì bắt + toast `Không nạp được mô hình <tên>: <lý do>` / `Lỗi hiển thị mô hình <tên>: <lý do>` + log console, mô hình cũ còn nguyên (trước đây throw ra ngoài làm chết handler click/giọng nói/demo); `currentModel` chỉ gán sau khi `loadModel` thành công. **Loading indicator khi đổi mô hình: không thêm spinner — có lý do ghi rõ trong `KET_QUA_KIEM_THU.md` §4.3** (build đồng bộ hình học thủ tục, không mạng/tài nguyên ngoài, spinner không kịp vẽ; đã bù bằng báo lỗi rõ ràng). Loading indicator khi tải MediaPipe đã có từ P5 (trạng thái `Đang tải MediaPipe HandLandmarker (local)…` + kiểm tra HEAD file `.task` 404 → báo rõ đường dẫn + fallback GPU→CPU, WASM→TS) — xác minh lại ở P8, không sửa.
5. ✅ **Dọn comment cũ:** 4 file còn ghi "(thay stub Phase 1)" / "(không còn là TODO Phase 2)" (`aiConversation.ts`, `voiceCommandExecutor.ts`, `voiceRecognition.ts`, `holographicRendering.ts`) → "Đã implement thật từ Phase…". Sau dọn: grep `TODO|FIXME|stub` trong `src/` + `index.html` = 0 (QA tĩnh P8 kiểm tra mỗi lần chạy `npm test`).
6. ✅ **Báo cáo kiểm thử đầy đủ (`KET_QUA_KIEM_THU.md`, master prompt §29):** từng hạng mục PASS/FAIL/NOT TESTED, tổng unit test, hiệu năng, tương thích, lỗi đã sửa, lỗi còn tồn tại, checklist trình duyệt thật chi tiết (§7) cho agent cha. `package.json` version 0.7.0 → 0.8.0 (không đổi dependencies — không chạy `npm install`); `src/main.ts` marker "Phase 6" → "Phase 8".

**Kiểm thử Phase 8 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm test` — bộ test gộp 1 lệnh (runner `scripts/run-all-logic-tests.ps1`) | **PASS — 463 checks, exit 0**: P3 122 + P4 79 + P5 60 + P6 93 + P7 79 (không đổi, không sửa test cũ nào) + QA tĩnh P8 30. Không còn thư mục `.tmp-p*test` sót lại. Lưu ý: cảnh báo `THREE_CJS_DEPRECATED` khi chạy test Node vẫn còn (đã biết từ Phase 7 — chỉ là cảnh báo, exit 0) |
| Kiểm thử chức năng theo checklist §29 | **PASS (phần logic, xem `KET_QUA_KIEM_THU.md` §3):** Model Library (4 nhóm/35 linh kiện, chuyển đổi mô hình, không tài nguyên ngoài); Viewer (xoay/zoom/pan/chọn/reset/di chuyển — logic); Assembly (chạy lại test P3: snap đúng 35/35, đúng/sai vị trí/góc/đích/thứ tự/kết nối); Voice (chạy lại test P4: parse vi-VN + validate + executor + câu không hiểu); Gesture (chạy lại test P5: classifier + 2 tay + xoay cổ tay + vùng hiệu chỉnh + ánh xạ); Backend (chạy lại test P7: kết nối/mất kết nối/đồng bộ/outbox/lưu dữ liệu/xuất file); Presentation/Demo (chạy lại test P6: kịch bản 8 bước + demo robot 10 bước §28). Phần render/tương tác/STT/mic/camera/IndexedDB/download thật: **NOT TESTED** (checklist cho agent cha ở `KET_QUA_KIEM_THU.md` §7) |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 0 lỗi TS, vite build 7,53 s (toàn lệnh ~21,3 s), 68 modules, `dist/index.html` 30.646 B + `dist/assets/index-Cnv4SxMW.js` 887.971 B (gzip 229,26 kB, +916 B so với Phase 7 do code Phase 8) + CSS 35.358 B (gzip 15,42 kB); `dist/` tổng 28.708.665 B (chủ yếu MediaPipe wasm 2 bản ~18,9 MB + model 7,8 MB + font 440.236 B) |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0; `http://127.0.0.1:4173/` trả **200** (30.646 B), đủ 21/21 marker (đã sửa marker `#viewport` sai của Phase 7 thành `id="viewport"`); bundle JS chính **200** (887.971 B = đúng kích thước đĩa); CSS chính **200** (35.358 B); vendor **200** cả 5 file (`vision_bundle.mjs` 139.955 B, `hand_landmarker.task` 7.819.105 B, `vision_wasm_internal.wasm` 9.502.124 B, `kineverse_core_bg.wasm` 54.117 B, `kineverse_core.js` 10.244 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| Bundle chứa code Phase 8 + không CDN/TODO | **PASS** — kiểm tra trực tiếp trên đĩa `dist/assets/index-Cnv4SxMW.js`: `disposeScanGroupChildren`, `disposeMaterial`, `Không nạp được mô hình`, `Lỗi hiển thị mô hình`, `Chế độ demo local`, `Hoàn thiện mô hình` đều có (chuỗi tiếng Việt kiểm bằng `Select-String -Encoding utf8`); `cdn.jsdelivr|cdnjs|unpkg|googleapis` = False, `https://` = 0 lượt, `TODO Phase`/`BackendApiStub` = False; nhãn `Tải JSON`/`Tải Markdown`/`Tải CSV` có trong `dist/index.html` (đúng thiết kế Phase 7, không nằm trong bundle JS). Lưu ý: 2 "MISSING" trong script verify P8 đã xác minh là lỗi của script verify, không phải lỗi sản phẩm (`demo local` MISSING do `-SimpleMatch` + `[regex]::Escape` escape dấu cách; `Tải JSON` MISSING trong bundle JS là đúng thiết kế) |
| FPS 45–60 trên máy demo | **NOT TESTED** — không đo được từ worker này (cần trình duyệt thật); hướng dẫn đo (DevTools → Rendering → Frame Rendering Stats) ở `KET_QUA_KIEM_THU.md` §4.4 |
| Tương thích + dọn dẹp | **PASS** — build pass, preview 200, không CDN, không TODO/stub, không lỗi import (tsc 0 lỗi), không còn file tạm (`.tmp-*`, `.ps1`, `.log` trong thư mục gốc; `p8-preview.ps1` tạm ở `C:\Users\LOQ\` đã xóa) |

**Lỗi / giới hạn còn tồn tại sau Phase 8:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên + checklist `KET_QUA_KIEM_THU.md` §7) — đặc biệt: render/highlight/bloom, tương tác chuột/kéo, STT/TTS/mic, camera/cử chỉ tay thật, IndexedDB thật + download file, presentation/demo toàn màn hình, FPS 45–60, đo VRAM trước–sau khi đổi mô hình nhiều lần (kiểm chứng sửa rò §5).
- HttpBackend chưa có backend thật (kế thừa Phase 7); thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất (kế thừa Phase 7).
- Cảnh báo `THREE_CJS_DEPRECATED` khi chạy unit test Node (kế thừa Phase 7 — sửa triệt để cần chuyển test sang ESM/tsx, ngoài phạm vi Phase 8).
- `dist/` ~27,4 MB chủ yếu là MediaPipe (2 bản wasm SIMD + non-SIMD, tự chọn lúc chạy — không xóa bản non-SIMD vì sẽ hỏng máy không hỗ trợ SIMD); font local 440.236 B.
- Đổi mô hình không có spinner (quyết định có chủ đích — build đồng bộ hình học thủ tục; đã bù bằng báo lỗi rõ ràng).
- `npm install` không chạy ở Phase 8 (package.json chỉ đổi version + thêm script test, không đổi dependencies).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p8-preview + log).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4; không xóa test để cho pass.

## Phase 9 — DONE (08/12/2026 ~04:55)

**Đã làm:**

1. ✅ **Rà soát cuối giao diện (tĩnh, không trình duyệt):** mở được tất cả **8 mục nav**
   (`dashboard`, `library`, `viewer`, `assembly`, `inspection`, `presentation`, `reports`,
   `settings`) — `ViewId` đủ 8 giá trị, `wireNavigation` gắn click cho mọi `[data-view]`,
   `showView` hiện đúng section `view-<tên>` + refresh đúng trang (dashboard/library/
   reports/inspection/assembly). **Không còn trang placeholder hay nút chết:** toàn bộ
   ID trong `index.html` (163 id) khớp code TS — không có id nào code gọi mà HTML thiếu
   (kiểm tra `el()`/`getElementById` + toàn bộ chuỗi id `btn-*`/`tool-*`/`pres*`/
   `presbar*`/`set-*`/`gesture-*`/`demo-*`/`reports-*`/`stat-*`/`info-*`/`prop-*`/
   `view-*`); toàn bộ 60+ nút trong HTML đều có tham chiếu trong TS; grep
   `TODO|FIXME|stub|placeholder|coming soon|sắp có|chưa làm|tạm thời` trong `src/` = 0
   (các dòng "chưa có" còn lại đều là câu thông báo hợp lệ trong code, vd: "AI API chưa
   cấu hình", "chưa có mô tả trong registry" — không phải việc dở dang). Nhãn trạng thái
   trong UI ghi đúng trạng thái thật ở mọi nơi ("Chế độ lệnh local — AI API chưa cấu
   hình", "Cử chỉ tay đang tắt", "Demo local · IndexedDB"). Lưu ý: đây là kiểm chứng
   tĩnh — click/kéo/render thật vẫn NOT TESTED (xem `NHUNG_HAN_CHE_CON_TON_TAI.md` §1).
2. ✅ **Sửa lỗi nhỏ phát hiện khi rà soát (nhãn cũ theo phase):** `index.html` pill
   "Three.js · Vite · Phase 7" → "Three.js · Vite · v1.0.0"; nav-foot "Phase 7: Backend
   & Persistence…" → "Phase 9 — Final Delivery: nghiệm thu tổng thể + bàn giao…";
   panel info bỏ parenthetical lỗi thời "(Phase 3 hoàn thiện hiệu ứng)"; `src/main.ts`
   "Phase 8" → "Phase 9 (Final Delivery, v1.0.0)" (comment + log khởi động). Không sửa
   logic, không đổi kiến trúc.
3. ✅ **Bump version 0.8.0 → 1.0.0 (`package.json`, KHÔNG BOM — đã kiểm tra byte đầu
   không phải EF BB BF):** 1.0.0 = bàn giao lần đầu đầy đủ tính năng theo master prompt
   (10/10 phase DONE, 463 checks PASS, build + preview PASS, đủ 7 file báo cáo §34).
   **Caveat ghi rõ:** 1.0.0 không có nghĩa "đã kiểm chứng trình duyệt thật" — real-browser
   vẫn NOT TESTED (giới hạn lớn nhất, xem `NHUNG_HAN_CHE_CON_TON_TAI.md` §1 + §8);
   nếu điều phối viên yêu cầu bằng chứng trình duyệt trước khi gọi là 1.0.0 thì revert
   về 0.8.0. Vì bump version nên phải cập nhật pin version trong QA tĩnh (mục 4) — nếu
   không `npm test` FAIL (đã gặp thật ở lần chạy đầu Phase 9, xem Kiểm thử bên dưới).
4. ✅ **Cập nhật QA tĩnh theo version mới (`scripts/phase8-qa-checks.ts`, giữ nguyên tên
   file + 30 checks):** pin `package.json version = 1.0.0 (Phase 9)` (từ 0.8.0) và
   `main.ts ghi Phase 9` (từ Phase 8). Không xóa/không nới lỏng check nào — chỉ cập
   nhật giá trị kỳ vọng theo đúng thay đổi có chủ đích của Phase 9.
5. ✅ **Viết 2 tài liệu còn thiếu (master prompt §34):**
   `HUONG_DAN_CHAY_DEMO.md` (yêu cầu hệ thống; `npm install`; `npm run dev` cổng 5173;
   `npm run build` + `npm run preview` cổng 4173; mở Chrome/Edge; cách dùng từng tính
   năng chính: chọn mô hình, lắp ráp, kiểm tra, hoàn thiện, giọng nói, cử chỉ, trình
   chiếu, demo mode, báo cáo; cấu hình AI provider sau này — ghi rõ hiện chưa cấu hình
   key, chạy chế độ lệnh local; khắc phục sự cố) và `NHUNG_HAN_CHE_CON_TON_TAI.md`
   (giới hạn trung thực: real-browser NOT TESTED + checklist, FPS/VRAM chưa đo, STT/TTS/
   mic/camera/IndexedDB/download thật chưa kiểm tra, HttpBackend chưa có server thật,
   voice dời từng bước 0,5, xoay linh kiện riêng tức thời — đính chính: xoay mô hình
   bằng giọng nói đã mượt từ Phase 6, parser khớp từ khóa chưa hiểu câu tự do, không
   kiểm tra va chạm vật lý, màu "xem thực" là màu phân biệt theo linh kiện,
   dist ~27,4 MB do MediaPipe, + các giới hạn khác phát hiện khi rà soát).
6. ✅ **Bảng đối chiếu Definition of Done §33 (20 tiêu chí)** trong
   `NHUNG_HAN_CHE_CON_TON_TAI.md` §8: **16/20 ĐẠT** (6 trong số đó ĐẠT ở mức logic,
   phần trình duyệt thật vẫn chờ kiểm chứng), **2 ĐẠT MỘT PHẦN** (tiêu chí 12 backend/
   IndexedDB thật, 18 tương thích trình duyệt thật), 0 tiêu chí ghi ĐẠT khống.
   **Lưu ý nguồn:** bản text verbatim của §33 không có trong `D:\NCKH4cham0` (đã tìm
   trong toàn bộ file `.md` — không file nào ghi §33) nên bảng đối chiếu theo các yêu
   cầu đã ghi thành văn: checklist §29 + hiệu năng §30 và phạm vi từng phase §32.
7. ✅ **Đủ 7 file báo cáo theo §34 trong `D:\NCKH4cham0`:** `BAO_CAO_KHAO_SAT_DU_AN.md`,
   `KIEN_TRUC_SPACEMOTION_WEB.md`, `DANH_SACH_TAI_NGUYEN_3D.md`, `TIEN_DO_TRIEN_KHAI.md`
   (file này), `KET_QUA_KIEM_THU.md`, `HUONG_DAN_CHAY_DEMO.md` (mới),
   `NHUNG_HAN_CHE_CON_TON_TAI.md` (mới).

**Kiểm thử Phase 9 (trung thực):**

| Kiểm thử | Kết quả |
|---|---|
| `npm test` — bộ test gộp 1 lệnh (runner `scripts/run-all-logic-tests.ps1`) | **PASS — 463 checks, exit 0**: P3 122 + P4 79 + P5 60 + P6 93 + P7 79 (không đổi) + QA tĩnh P8 30 (sau khi cập nhật pin version 1.0.0 / Phase 9). Không còn thư mục `.tmp-p*test` sót lại. **Lần chạy đầu FAIL thật** (đã sửa đúng nguyên nhân, không xóa test): sau khi bump version lên 1.0.0, QA tĩnh báo `FAIL: package.json version = 0.8.0 (Phase 8) — nhận 1.0.0`, runner dừng ở Phase 8 (P3–P7 đã PASS) — sửa bằng cách cập nhật pin version + pin `main.ts ghi Phase 9` trong `scripts/phase8-qa-checks.ts`, chạy lại PASS toàn bộ |
| Rà soát tĩnh giao diện Phase 9 (script Python trên VM, đọc `index.html` + toàn bộ `src/`) | **PASS:** 8/8 mục nav có trong `ViewId` + `wireNavigation`; 163 id trong `index.html`, 0 id code gọi mà HTML thiếu; 60+ nút trong HTML đều có tham chiếu trong TS (0 nút chết); `TODO\|FIXME\|stub` = 0. Các chuỗi id "TS có mà HTML không" đều là class CSS hoặc key DataStore (`model-card`, `recent-row`, `prop-input*`, `demo-step-current/failed`, `assembly-steps`, `settings-mirror`), không phải id phần tử — đã xác minh từng chuỗi |
| `npm run build` (`tsc --noEmit && vite build`) trên PC | **PASS** — exit 0, 0 lỗi TS, 68 modules, vite build 7,48 s, `dist/index.html` 30.631 B + `dist/assets/index-BTQXn_0l.js` 887.982 B (+11 B so với Phase 7/8 do đổi nhãn Phase 9 + log) + CSS 35.358 B (không đổi); `dist/` tổng 28.708.661 B (~27,4 MB) |
| Preview qua WMI (`npm run preview`, cổng 4173) + `Invoke-WebRequest` | **PASS** — WMI return 0 (PID 32120); `http://127.0.0.1:4173/` trả **200** (30.631 B), đủ **28/28 marker** (21 marker cũ + `v1.0.0` + `Phase 9` + 5 `data-view` còn lại: dashboard/library/viewer/assembly/inspection — reports/settings đã có từ trước), **0 marker MISSING**; bundle JS chính **200** (887.982 B = đúng kích thước đĩa); CSS chính **200** (35.358 B); vendor **200** cả 5 file (`vision_bundle.mjs` 139.955 B, `hand_landmarker.task` 7.819.105 B, `vision_wasm_internal.wasm` 9.502.124 B, `kineverse_core_bg.wasm` 54.117 B, `kineverse_core.js` 10.244 B); server đã tắt sau kiểm chứng (cổng 4173 không còn listen) |
| Bundle chứa code Phase 7–8 + không CDN/TODO (kiểm tra trên đĩa `dist/`) | **PASS** — `IndexedDB`, `spacemotion-db`, `syncOutbox`, `report:`, `outbox`, `report-row`, `btn-report-export`, `disposeScanGroupChildren`, `disposeMaterial`, `Không nạp được mô hình`, `Lỗi hiển thị mô hình`, `Chế độ demo local`, `Hoàn thiện mô hình` đều có; `Tải JSON` có trong `dist/index.html` (đúng thiết kế Phase 7); `BackendApiStub\|TODO Phase` = False; `cdn.jsdelivr\|cdnjs\|unpkg\|googleapis` = False; `https://` trong bundle = 0. Lưu ý: `demo local` báo MISSING ở check `-SimpleMatch` + `[regex]::Escape` là **lỗi của script verify đã biết từ Phase 8** (escape dấu cách) — chuỗi "Chế độ demo local" kiểm bằng `-Encoding utf8` vẫn OK, không phải lỗi sản phẩm |
| Real-browser (rendering, tương tác, STT/mic, camera, IndexedDB/download, FPS) | **NOT TESTED** — worker Phase 9 không có browser task; agent cha kiểm chứng sau theo checklist `KET_QUA_KIEM_THU.md` §7 |
| Cây file cuối + dọn dẹp | **PASS** — liệt kê toàn bộ `D:\NCKH4cham0` (tên + kích thước) ở §"File trong `D:\NCKH4cham0` (sau Phase 9)" bên dưới; không còn file `.tmp-*`; file `.ps1` tạm trên PC (`C:\Users\LOQ\p9-test.ps1`, `p9-build.ps1`, `p9-preview.ps1`) đã xóa sau khi chạy xong |

**Tóm tắt cuối chương trình (Phase 0–9):**

- **Phạm vi hoàn thành:** 10/10 phase theo master prompt §32 — Audit, Architecture &
  Asset Migration, Core Web Application, Assembly Engine, Voice & AI, Gesture Control,
  Movement & Presentation, Backend & Persistence, QA & Optimization, Final Delivery.
- **Sản phẩm:** app Web độc lập (Vite + TS strict + Three.js), 18 module chạy thật
  (không stub), 4 nhóm mô hình / 35 linh kiện procedural, Viewer + Dashboard đầy đủ,
  Assembly Engine (Smart Snap 0,58, ghost wireframe, validation, hoàn thiện), Voice & AI
  local (19 tool, parser vi-VN 40+ mẫu, provider Gemini/Groq chưa cấu hình — fail closed),
  Gesture MediaPipe local (6 cử chỉ + 2 tay + xoay cổ tay), Presentation 8 bước + Demo
  robot 10 bước, IndexedDB + báo cáo xuất JSON/Markdown/CSV, offline hoàn toàn (không
  CDN, bundle chứa 0 URL `https://`).
- **Kiểm chứng:** unit test logic **463 checks PASS, 0 FAIL** qua một lệnh `npm test`;
  build luôn pass; preview WMI cổng 4173 luôn 200. **Chưa kiểm chứng bằng trình duyệt
  thật ở bất kỳ phase nào** — đây là bước duy nhất còn lại trước khi coi là nghiệm thu
  đầy đủ (agent cha kiểm chứng theo `KET_QUA_KIEM_THU.md` §7).
- **Version bàn giao: 1.0.0** (xem caveat ở mục 3: 1.0.0 = đầy đủ tính năng, chưa bao
  gồm bằng chứng trình duyệt thật).

**Lỗi / giới hạn còn tồn tại sau Phase 9:**

- Chưa kiểm chứng bằng trình duyệt thật (xem NOT TESTED ở trên + `NHUNG_HAN_CHE_CON_TON_TAI.md` §1) — đặc biệt: render/highlight/bloom, tương tác chuột/kéo, STT/TTS/mic, camera/cử chỉ tay thật, IndexedDB thật + download file, presentation/demo toàn màn hình, FPS 45–60, đo VRAM trước–sau khi đổi mô hình nhiều lần.
- HttpBackend chưa có backend thật (kế thừa Phase 7); thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất (kế thừa Phase 7); cảnh báo `THREE_CJS_DEPRECATED` khi chạy unit test Node (kế thừa Phase 7); `dist/` ~27,4 MB chủ yếu là MediaPipe (kế thừa Phase 8); đổi mô hình không có spinner (quyết định có chủ đích — kế thừa Phase 8).
- `npm install` không chạy ở Phase 9 (package.json chỉ đổi version, không đổi dependencies).
- File `.ps1` tạm trên PC đã xóa sau khi chạy xong (p9-test, p9-build, p9-preview ở `C:\Users\LOQ\`).
- Đính chính 1 ghi chú cũ của chương trình: "xoay 360° tức thời" (ghi trong yêu cầu Phase 9) đã lỗi thời — xoay **mô hình** bằng giọng nói đã mượt từ Phase 6 (tween ~1.200 ms cho 360°); chỉ xoay **linh kiện riêng** vẫn tức thời (xem `NHUNG_HAN_CHE_CON_TON_TAI.md` §3).

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi quyết định D1–D4; không xóa test để cho pass; không gửi email (báo cáo cuối gửi điều phối viên, agent cha gửi mail cho chủ dự án).

## File trong `D:\NCKH4cham0` (sau Phase 9)

| File / thư mục | Nội dung |
|---|---|
| `BAO_CAO_KHAO_SAT_DU_AN.md` | Báo cáo audit Phase 0 đầy đủ |
| `DANH_SACH_TAI_NGUYEN_3D.md` | Bảng kiểm kê tài nguyên 3D (Phase 0) |
| `TIEN_DO_TRIEN_KHAI.md` | File này — trạng thái Phase 0–10 (đã sửa theo master prompt §32) |
| `KIEN_TRUC_SPACEMOTION_WEB.md` | Kiến trúc Phase 1–8: quyết định D1–D4, stack, 18 module, luồng dữ liệu, tài nguyên kế thừa (+ §15 Phase 8: test runner, tối ưu dispose, QA tĩnh) |
| `docs\Hologram_tau_cao_toc.html` | File tham khảo tàu cao tốc (Phase 0) |
| `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html` | Scaffold Vite + TS + Three.js (Phase 1; Phase 7: version 0.7.0, trang Báo cáo đầy đủ + ô backend + nút xóa dữ liệu + pill backend; Phase 8: version 0.8.0 + script `test` → `scripts/run-all-logic-tests.ps1`, không đổi dependencies; Phase 9: version **1.0.0**, pill `v1.0.0`, nav-foot Phase 9, bỏ parenthetical "(Phase 3 hoàn thiện hiệu ứng)" lỗi thời; Phase 10: version **1.1.0**, hero Dashboard, modal hướng dẫn cử chỉ, nút help cử chỉ, dots trình chiếu) |
| `HUONG_DAN_CHAY_DEMO.md` | **Mới (Phase 9)** — hướng dẫn chạy demo: yêu cầu hệ thống, `npm install`, `npm run dev` (5173) / `npm run build` + `npm run preview` (4173), mở Chrome/Edge, cách dùng từng tính năng chính, cấu hình AI provider sau này (chưa cấu hình key, chế độ lệnh local), khắc phục sự cố |
| `NHUNG_HAN_CHE_CON_TON_TAI.md` | **Mới (Phase 9)** — giới hạn trung thực chưa khắc phục + bảng đối chiếu Definition of Done §33 (20 tiêu chí: 16 ĐẠT, 2 ĐẠT MỘT PHẦN) |
| `src\` | Source app: `core/`, `models/` (4 nhóm, 35 linh kiện, thêm `assemblyOrder`; Phase 6: alias `cánh tay` cho khớp vai), `viewer/` (Phase 6: API di chuyển + tween + kéo mô hình; Phase 8: sửa rò scanGroup + `composer.dispose()` + `disposeMaterial()` kèm texture), `modules/` (18 module + `aiAssistantPanel.ts`, `settingsPanel.ts`, `toast.ts` + Phase 3: `smartSnap.ts`, `assemblyValidation.ts` + Phase 4: `intentParser.ts`, `toolCalling.ts`, `voiceAssistant.ts`, `aiProviders.ts`, `textToSpeech.ts`; `voiceRecognition.ts`/`aiConversation.ts`/`voiceCommandExecutor.ts` viết lại thành engine thật + mới Phase 5: `gestureActions.ts`, `gesturePanel.ts`; `gestureRecognition.ts` viết lại thành engine thật + mới Phase 6: `modelMovement.ts`, `demoMode.ts`, `presentationPanel.ts`; `presentationMode.ts` viết lại thành engine thật + mới Phase 7: `dataStore.ts`, `reportBuilder.ts`, `reportPanel.ts`; `backendApi.ts` viết lại thành adapter thật + Phase 8: `applicationShell.ts` `switchModel` try/catch + toast lỗi, dọn comment "stub/TODO Phase 1–2" ở 4 file Phase 4/2) + `src\vite-env.d.ts` (Phase 5) + Phase 9: `src/main.ts` ghi Phase 9 / v1.0.0 |
| `scripts\phase3-logic-test.ts` | Unit test Node cho Smart Snap + Validation (122 checks PASS) |
| `scripts\phase4-logic-test.ts` | Unit test Node cho Intent Parser + Tool Validation + Conversation + Executor (79 checks PASS; Phase 6 sửa fake context `rotateModel` sang async) |
| `scripts\phase5-logic-test.ts` | Unit test Node cho Gesture Classifier + TwoHandWristTracker + GestureActionController (60 checks PASS) |
| `scripts\phase6-logic-test.ts` | Unit test Node cho Movement Controller + Presentation Runner + Demo Runner + Validation thật (93 checks PASS) |
| `scripts\phase7-logic-test.ts` | Unit test Node cho DataStore + Migration + Report Builder + Exporters + LocalDemoBackend + HttpBackend qua server HTTP local thật (79 checks PASS) |
| `scripts\phase10-logic-test.ts` | **Mới (Phase 10)** — Unit test Node cho Intent Parser (liệt kê linh kiện, xoay chậm, cách nói tự nhiên) + Rotation Timing + Executor + Gesture Guide (63 checks PASS) |
| `docs\HUONG_DAN_DEMO_CU_CHI.md` | **Mới (Phase 10)** — kịch bản demo cử chỉ tay từng bước cho người thuyết trình (tiếng Việt, ~1 trang) |
| `scripts\run-all-logic-tests.ps1` | **Mới (Phase 8)** — runner gộp P3–P8, chạy bằng `npm test` (463 checks PASS); **Phase 10:** thêm Phase 10 (526 checks PASS) |
| `scripts\phase8-qa-checks.ts` | **Mới (Phase 8)** — kiểm tra QA tĩnh: package.json không BOM + script test, không CDN/TODO, MediaPipe nạp lười, Viewer dispose đúng, vendor đủ file (30 checks PASS). **Phase 9:** cập nhật pin version 0.8.0 → 1.0.0 và `main.ts ghi Phase 9` (từ Phase 8); giữ nguyên tên file + 30 checks. **Phase 10:** pin version 1.0.0 → 1.1.0 |
| `KET_QUA_KIEM_THU.md` | **Mới (Phase 8)** — kết quả kiểm thử đầy đủ theo §29: PASS/FAIL/NOT TESTED từng hạng mục, hiệu năng, tương thích, lỗi đã sửa/còn tồn tại, checklist trình duyệt thật cho agent cha |
| `public\vendor\mediapipe\` | MediaPipe local + `hand_landmarker.task` (Phase 5 dùng thật) |
| `public\vendor\kineverse-core\` | Rust WASM `kineverse_core.js` + `kineverse_core_bg.wasm` + `.d.ts` (Phase 5, COPY từ `kineverse-ai\web\pkg\`) |
| `dist\` | Output `npm run build` (build lại được, không sửa tay) |
| `node_modules\` | Dependencies npm (cài lại bằng `npm install` khi `package.json` đổi — Phase 2 thêm @fontsource x2) |

---

## Phase 10 — Presentation polish & AI/gesture upgrade (DONE 08/12/2026 ~10:45, v1.1.0)

**Lý do:** chủ dự án thử demo thật lúc ~09:33 ngày 08/12 và phản hồi 3 vấn đề:
(1) giao diện trông đơn giản/tối giản quá, không trình bày được với khán giả;
(2) AI Assistant chỉ thực thi được câu lệnh đơn giản, không làm theo câu tự nhiên
("có những linh kiện nào trong này", "xoay 360 chậm"); (3) không biết demo bằng
camera nhận diện tay thế nào. Phase 10 sửa cả 3, không chạm ngoài `D:\NCKH4cham0`,
không tốn chi phí, không key AI, không gọi mạng.

### 1. Giao diện trình chiếu (Problem 1)

- **Dashboard showcase:** hero banner (tiêu đề + mô tả + 3 nút nhanh: Bắt đầu trình
  chiếu / Chạy demo Robot / Hướng dẫn cử chỉ); thẻ mô hình có hình minh họa hologram
  (SVG line-art riêng từng nhóm: tàu / cầu rồng / robot / PC, không cần asset ngoài),
  badge độ khó, thanh tiến độ lắp ráp; dòng "Mô hình gần đây" cũng có thanh tiến độ.
- **Hiệu ứng:** chuyển trang fade/slide nhẹ (0,35 s), thẻ mô hình hover nổi + viền cyan,
  thẻ thống kê viền trên cyan.
- **Presentation Mode sân khấu:** chú thích bước trình chiếu to hơn khi đang trình
  chiếu (19 px, chữ trắng), chấm tiến độ 8 bước lớn (cam = bước hiện tại, cyan = đã
  qua) trong thanh trình chiếu nổi. Kịch bản 8 bước và mọi tính năng giữ nguyên;
  registry 35 linh kiện và quy tắc lắp ráp không đổi.

### 2. AI hiểu câu tự nhiên + xoay 360 chậm (Problem 2)

- **Liệt kê linh kiện:** "có những linh kiện nào trong này" / "trong này có gì" /
  "liệt kê linh kiện" / "mô hình này gồm những gì" (+ 9 cách nói khác) → trả danh
  sách tên thật của mô hình đang mở từ registry (qua `get_assembly_status`
  detail `structure`, đã có sẵn từ Phase 4 — chỉ thiếu cách nói). "Có những linh
  kiện nào còn thiếu" vẫn trả danh sách thiếu (không nhầm sang liệt kê).
- **Xoay 360 chậm:** "xoay 360 chậm" / "xoay chậm một vòng" / "quay chậm một vòng"
  → xoay mô hình một vòng đầy đủ trong ~6 giây bằng tween mượt sẵn có của Viewer
  (`rotateModelAnimated`); "xoay chậm sang trái" = chậm 45° sang trái. Dừng được
  giữa chừng bằng "Dừng lại" / "dừng xoay" (đã sửa `isAnimating` để tính cả tween
  xoay đang chạy — trước đây lệnh dừng sẽ bị từ chối khi chỉ đang xoay).
- **Cách nói tự nhiên khác:** "bấm vào / nhấn vào + tên linh kiện" (chọn), "zoom
  vào / zoom ra", "tách ra" (tách lớp), "cho tàu chạy đi", "làm xong mô hình"
  (hoàn thiện), "quay mô hình" (= xoay), "quay lại vị trí ban đầu" (= reset),
  "còn thiếu những gì". Vẫn chế độ lệnh local: không key, không gọi mạng.
- **Module mới:** `src/modules/rotationTiming.ts` (thời lượng xoay: chậm 1 vòng
  6.000 ms, tối thiểu 3.000 ms; thường giữ công thức Phase 6). `Viewer.isRotating()`
  mới; `ToolExecutionContext.rotateModel` thêm tham số `slow?`; `StructuredToolCall`
  thêm trường `slow?` (không thêm công cụ mới ngoài 19 công cụ Phase 4).
- **Test mới:** `scripts/phase10-logic-test.ts` — **63 checks PASS** (parser liệt kê
  12 cách nói, parser xoay chậm 8, cách nói tự nhiên 7, timing 6, validation 4,
  executor 4, describeAction 2, gesture guide 10, hồi quy 5, + kiểm tra khác).
  Runner gộp `scripts/run-all-logic-tests.ps1` thêm Phase 10.

### 3. Hướng dẫn cử chỉ trong app + kịch bản demo (Problem 3)

- **Module mới `src/modules/gestureGuide.ts`:** đúng 7 cử chỉ đã implement ở Phase 5
  (bàn tay mở, chỉ 1 ngón, chụm ngón, nắm tay, hai ngón tay + hai tay + xoay cổ tay),
  mỗi mục có tên + cách làm + tác dụng + câu nói mẫu khi demo. Không bịa thêm cử chỉ.
- **Modal "Hướng dẫn cử chỉ tay":** mở từ nút **? Cử chỉ tay** trên khung 3D, từ nút
  trong panel cử chỉ, và từ nút trong **Cài đặt**. Live feedback: dòng trạng thái
  hiển thị trực tiếp cử chỉ đang nhận được + highlight đúng mục ("Đang nhận");
  nút "Bật camera" và "Phóng to preview" (phóng to khung preview lên 420 px,
  canvas 640×480 để xem skeleton rõ hơn).
- **Tài liệu mới `docs/HUONG_DAN_DEMO_CU_CHI.md`:** kịch bản demo cử chỉ ~1 trang
  tiếng Việt (chuẩn bị, 7 bước demo theo thứ tự, xử lý sự cố, ghi chú). Lưu ý:
  camera tích hợp của laptop đã được bật lại lúc ~09:50 ngày 08/12 (trước đó bị
  tắt nên app không tìm thấy camera); dùng camera tích hợp để demo cử chỉ, camera
  Astra Pro vẫn lỗi RGB.
- **File đổi:** `index.html` (hero, modal, nút help, dots trình chiếu, version
  1.1.0), `src/style.css` (hero, thẻ showcase, modal, dots, preview lớn),
  `src/modules/dashboard.ts` (hero + SVG + tiến độ), `src/modules/presentationPanel.ts`
  (chấm 8 bước), `src/modules/gesturePanel.ts` (`setPreviewLarge` + nút mở guide),
  `src/modules/settingsPanel.ts` (nút mở guide), `src/modules/applicationShell.ts`
  (nối modal + live feedback + hero), `src/main.ts` (marker v1.1.0),
  `scripts/phase8-qa-checks.ts` (pin version 1.0.0 → 1.1.0), `package.json` (1.1.0).

### Kết quả kiểm chứng Phase 10

- `npm test`: **PASS — 526 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93,
  P7: 79, P8: 30, P10 mới: 63), exit 0.
- `npm run build`: **PASS** — exit 0 (tsc --noEmit + vite build 6,56 s).
- Preview 4173 khởi động lại qua WMI (PID cũ 676 → PID mới 8116):
  `Invoke-WebRequest http://127.0.0.1:4173/` → **HTTP 200** (33.532 B — đúng
  index.html mới).
- **Chưa kiểm chứng:** render/tương tác Phase 10 trên trình duyệt thật (hero,
  thẻ SVG, modal cử chỉ, dots trình chiếu, câu lệnh mới nói bằng mic thật) —
  agent cha kiểm chứng sau; xem `KET_QUA_KIEM_THU.md` §7.

## Phase 11 — Gesture demo upgrade + giao diện tối giản (DONE 08/12/2026 ~11:30, v1.2.0)

Chủ dự án yêu cầu lúc ~10:22 ngày 08/12 (3 yêu cầu cử chỉ) + bổ sung lúc ~10:37
(giao diện tối giản nhất — hiện tại quá nhiều thông tin). Làm gộp một phase, target v1.2.0.

### 1. Điểm trỏ tay trong khung 3D (Request 1)

- Khi bật điều khiển cử chỉ và camera thấy tay, khung 3D hiện **vòng phát sáng +
  chấm tròn** theo vị trí tay (vị trí từ phép đổi tay→NDC đã có, tôn trọng vùng
  hiệu chỉnh). Trỏ trúng linh kiện thì highlight linh kiện đó đúng kiểu highlight
  khi chọn (`selected`); đang kéo (chụm/nắm) thì vòng chuyển cam đậm (trạng thái
  "grab"); không thấy tay / tay ngoài vùng / tắt cử chỉ thì ẩn.
- Viewer thật (`src/viewer/Viewer.ts`) thêm `pickComponentAtNormalized` (raycast
  không đổi lựa chọn, cùng phép đổi NDC với `selectAtNormalized`) +
  `setHoverComponent` (highlight trỏ, reset khi đổi mô hình, vẽ lại sau
  `selectById` vì `clearHighlight` có thể xóa mất highlight trỏ).
- Controller (`gestureActions.ts`) thêm callback `onPointer` + `hidePointer()`
  (gọi khi không tay / ngoài vùng / reset); AppShell đặt vị trí `#gesture-pointer`
  bằng left/top % + class `hover`/`grab`.

### 2. Nắm tay → xòe 5 ngón = tách toàn bộ (Request 2)

- Chuyển đổi FIST → OPEN_PALM (sự kiện ACTIVATE, `prevGesture === 'fist'`) thì
  tách toàn bộ linh kiện, **đúng 1 lần mỗi lần chuyển đổi** (ACTIVATE chỉ phát
  1 lần mỗi lần đổi cử chỉ nên giữ tay mở không lặp), chỉ khi mô hình chưa tách
  lớp (`isExploded() === false` — fail closed nếu không có callback). Tác dụng
  ACTIVATE cũ (bật chế độ điều khiển + hint) giữ nguyên.
- Guard thêm: không tách khi đang chạy animation; đã tách rồi thì không tách nữa;
  chụm ngón → mở tay (không phải nắm tay) thì không tách.

### 3. Cử chỉ Shaka = lắp ráp lại toàn bộ (Request 3)

- Bộ phân loại thêm lớp `SHAKA` (ngón cái + ngón út thò ra, 3 ngón giữa gập):
  `thumbExt` từ tỉ lệ khoảng cách ngón cái, điều kiện `thumbExt > 0,5 &&
  !up[0] && !up[1] && !up[2] && up[3]`, cùng ngưỡng tin cậy 0,6 + 4 frame ổn định
  như các cử chỉ khác; sự kiện mới `REASSEMBLE` (cooldown 0,6 s như ACTIVATE).
  Tay tổng hợp thêm tư thế `SHAKA`; chu kỳ demo tay giả lập dài 9 s → 11 s, thêm
  Shaka ở 9–11 s (lắp ráp lại sau khi pinch-drag tách linh kiện). Đường WASM:
  khi WASM trả `none` mà có tay, hỏi lại bộ phân loại TS và chỉ nhận kết quả
  `shaka` (không đổi hành vi WASM-path khác).
- Controller thêm case `REASSEMBLE`: lắp ráp lại toàn bộ, đúng 1 lần mỗi lần nhận
  diện, chỉ khi mô hình đang tách lớp (`isExploded() === true`).
- Hướng dẫn cử chỉ trong app lên **8 mục** (thêm Shaka: cách làm + tác dụng + câu
  nói mẫu); `resolveGuideEntryId` ánh xạ đúng qua `GESTURE_LABELS_VI`.

### 4. Giao diện tối giản (yêu cầu bổ sung ~10:37)

- **Mặc định:** khung 3D chiếm toàn màn hình (class `viewer-active` trên #app:
  ẩn tiêu đề trang, content tràn viền, viewport không border/radius); topbar gọn
  (tên mô hình + nút **☰ Menu**); thanh lõi dưới khung 3D chỉ 5 nút:
  **Tách lớp / Lắp ráp** (đổi chữ theo trạng thái), **Chạy tàu**, **Trình chiếu**,
  **AI**, **Cử chỉ**. Không hiện panel phải hay thanh công cụ dài khi mở trang.
- **Menu overlay:** nav 8 mục + trạng thái (tiến độ/backend/engine dời từ topbar
  vào menu) + mục "Chi tiết linh kiện"; chọn mục xong menu tự đóng.
- **Drawer overlay (phải):** chứa toàn bộ rightbar cũ (thanh công cụ đầy đủ,
  tab mô hình, góc nhìn, danh sách linh kiện, panel Thuộc tính, trạng thái,
  panel cử chỉ). Mở bằng nút **Cử chỉ** (cuộn tới panel cử chỉ), mục menu
  "Chi tiết linh kiện", hoặc **nhấn vào linh kiện** trong khung 3D (tự mở ở
  panel Thuộc tính — trừ khi đang trình chiếu/demo). Đóng bằng nút Đóng ✕, bấm
  ra ngoài nền, hoặc **Esc** (Esc đóng theo thứ tự: modal hướng dẫn → menu/drawer
  → Cài đặt; khi trình chiếu thì Esc thoát trình chiếu như cũ).
- **Cài đặt thành overlay modal** (vẫn là `.view` nên `showView` điều khiển như
  cũ; nút Đóng quay lại đúng view trước đó, bấm ra ngoài cũng đóng).
- **Dashboard rút gọn:** chỉ còn 4 thẻ mô hình (hình SVG + tên + số linh kiện +
  2 nút mở); bỏ huy hiệu độ khó, đoạn mô tả, thanh tiến độ, trạng thái lắp;
  hero/thống kê/"Mô hình gần đây" ẩn bằng `[hidden]` (không xóa code).
- **AI panel chuyển sang `[hidden]`** (bỏ class `.collapsed`); thanh trình chiếu
  chuyển sang `[hidden]` (bỏ luật `display:flex` theo class `presenting`).
- **Đồng bộ nhãn tách/lắp:** helper `syncExplodeLabels(exploded)` cập nhật cùng
  lúc nút Exploded View trong drawer, nút lõi, nút trang Trình chiếu; gọi từ mọi
  đường tách/lắp (nút toolbar, nút panel, cử chỉ, trình chiếu, reset, lệnh RESET,
  đổi mô hình, thoát trình chiếu). Nút Chạy tàu lõi đồng bộ chữ với nút trong
  drawer qua `updateRunButton`.
- **Audit `[hidden]` (bắt buộc theo yêu cầu):** mọi class tự đặt `display` mà có
  phần tử dùng chung với `[hidden]` đều có luật guard `[hidden]{display:none}`.
  Audit bắt được **2 lỗi cùng họ còn sống từ các phase trước** (đã sửa):
  banner hoàn thiện (`#completion-banner`, `display:flex` thắng `[hidden]` nên
  banner + 2 nút của nó luôn hiện trên khung 3D) và chữ "Camera chưa bật"
  (`.gesture-preview-empty`, `display:flex` thắng `[hidden]` nên chữ đè lên
  preview khi camera chạy). Guard mới: `.completion-banner`,
  `.presentation-bar`, `.ai-panel`, `.gesture-preview-empty`, `.stat-grid`,
  `.recent-list` (+ `.modal-overlay` và `.gesture-pointer` đã có từ trước).
- **Module mới `src/modules/overlayPanels.ts`:** `OverlayManager` thuần (chỉ mở
  đúng một lớp phủ modal tại một thời điểm, toggle, Esc, đóng hết) — test được
  bằng Node, AppShell áp xuống DOM bằng `[hidden]`.
- **Sự cố trong lúc làm:** lần đầu sửa nhầm file `src/modules/Viewer.ts` (bản
  duplicate do scp nhầm đường dẫn — file này không được import ở đâu, lại import
  `./LabEnvironment` không tồn tại trong `modules/` nên `tsc` lỗi). Đã xóa bản
  duplicate, áp đúng các sửa vào file thật `src/viewer/Viewer.ts`; build PASS sau đó.
- **File đổi:** `index.html` (menu overlay, core toolbar, drawer overlay,
  settings overlay, dashboard ẩn, ai-panel `[hidden]`, version 1.2.0),
  `src/style.css` (section Phase 11 cuối file + guard `[hidden]` +
  presentation-bar `[hidden]` + presenting hide list), `src/main.ts` (marker
  v1.2.0), `src/modules/overlayPanels.ts` (mới), `src/modules/applicationShell.ts`
  (overlay/core toolbar/sync nhãn/auto-open drawer/Esc/trình chiếu),
  `src/modules/dashboard.ts` (thẻ rút gọn), `src/modules/aiAssistantPanel.ts`
  (`[hidden]`), `src/viewer/Viewer.ts` (pick/hover trỏ), `src/modules/gestureRecognition.ts`
  (Shaka + demo 11 s + WASM fallback), `src/modules/gestureActions.ts`
  (pointer + detach + REASSEMBLE), `src/modules/gestureGuide.ts` (mục Shaka),
  `scripts/phase11-logic-test.ts` (mới, §1–§6), `scripts/phase5-logic-test.ts`
  (fake viewer thêm pick/hover), `scripts/phase10-logic-test.ts` (guide 7→8),
  `scripts/phase8-qa-checks.ts` (pin version 1.1.0 → 1.2.0),
  `scripts/run-all-logic-tests.ps1` (thêm phase 11), `package.json` (1.2.0),
  `HUONG_DAN_CHAY_DEMO.md`, `docs/HUONG_DAN_DEMO_CU_CHI.md`, `KET_QUA_KIEM_THU.md`,
  `NHUNG_HAN_CHE_CON_TON_TAI.md`, `TIEN_DO_TRIEN_KHAI.md` (file này).

### Kết quả kiểm chứng Phase 11

- `npm test`: **PASS — 565 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93,
  P7: 79, P8: 30, P10: 63, **P11 mới: 39**), exit 0. Phase 11 mới 39 checks:
  Shaka 11 (nhận diện + 5 phủ định + sự kiện đúng 1 lần + giữ tay không lặp +
  nhãn Việt), fist→open 5, Shaka lắp ráp 3, điểm trỏ 5, guide 4, OverlayManager 11.
  Lần chạy đầu Phase 8 FAIL do check cũ còn pin 1.1.0 — đã cập nhật pin lên 1.2.0
  (không xóa test), chạy lại PASS.
- `npm run build`: **PASS** — exit 0 (tsc --noEmit + vite build 6,76 s, 71 modules).
  Lần build đầu FAIL 3 lỗi tsc (sửa nhầm `src/modules/Viewer.ts` duplicate +
  `openMenu` thừa) — đã sửa đúng (xóa duplicate, áp vào `src/viewer/Viewer.ts`,
  bỏ hàm thừa), build lại PASS. Bundle mới `assets/index-DTxjdkXp.js` (905 kB,
  gzip 234 kB), CSS `assets/index-C82fk0Ah.css`.
- Preview 4173 khởi động lại qua WMI (PID cũ 17084 → PID mới 21480, không có
  server lạ trên 4174): `Invoke-WebRequest http://127.0.0.1:4173/` → **HTTP 200**,
  đúng bundle mới; kiểm tra trực tiếp trên `dist/`: JS chứa SHAKA/REASSEMBLE/
  core-explode/menu-overlay/drawer-overlay/gesture-pointer, CSS chứa đủ guard
  `[hidden]` + drawer + core-toolbar + viewer-active.
- **Chưa kiểm chứng:** render/tương tác Phase 11 trên trình duyệt thật (giao diện
  tối giản, menu/drawer/Cài đặt overlay, thanh lõi, điểm trỏ tay, tách/lắp bằng
  cử chỉ, Shaka, camera thật) — agent cha kiểm chứng sau; xem `KET_QUA_KIEM_THU.md` §10.

## Phase 12 — Magnetic auto-snap + pill chế độ + sửa drawer tự mở (DONE 08/12/2026 ~12:30, v1.3.0)

Chủ dự án yêu cầu lúc ~12:10 ngày 08/12 (sau khi xem trên trình duyệt thật + gửi
ảnh chụp: tàu đang tách lớp, drawer "Toa giữa" tự mở bên phải che khung 3D).
3 yêu cầu, target v1.3.0.

### 1. Magnetic auto-snap (tự hút) khi lắp ráp

- Smart Snap cũ chỉ có ghost + highlight (người dùng thấy khó hiểu/yếu). Phase 12
  làm rõ + mạnh hơn, trên đúng quy tắc tương thích của registry:
  - **Module mới `src/modules/magneticSnap.ts`** (logic thuần, test được bằng Node):
    `listCompatibleSockets` (mọi socket tương thích của linh kiện đang kéo — đối
    tác nối theo `findConnectorPartners`: cùng type connector + `compatibleWith`
    2 chiều), `nearestCompatibleSocket`, `magneticPull` (lerp), `snapPulseScale`,
    `evaluateMagneticDrag` (gói Smart Snap + sockets + lực hút + guide line).
    Hằng số: `PULL_RADIUS = 1,0` (lớn hơn ngưỡng snap 0,58), `PULL_STRENGTH = 0,35`
    (mỗi bước kéo lerp 35% quãng đường còn lại — kéo mượt, không nhảy tức thời),
    `SNAP_PULSE_DURATION_MS = 450`, `SNAP_PULSE_MAX_SCALE = 1,18`.
  - **Viewer (`src/viewer/Viewer.ts`):** khi bắt đầu kéo (chuột hoặc gizmo) hiện
    marker hình cầu xanh lá tại **mọi** socket tương thích (vị trí đích của từng
    đối tác nối); socket gần nhất to hơn (×1,7) + sáng hơn; **guide line** từ linh
    kiện đang kéo tới socket gần nhất (lục = snap được, cyan = đang hút, đỏ = gần
    socket sai); trong bán kính hút thì vị trí kéo được lerp về đích rồi mới đánh
    giá lại; gần socket sai (`wrong-target`) thì **không hút** + marker/guide line
    đỏ; thả trong ngưỡng snap → **xung xác nhận** (scale phồng 1 → 1,18 → 1 trong
    450 ms, chạy qua vòng lặp `animate`). Marker/line dọn sạch khi thả/đổi mô hình.
- **Không hút về đích của linh kiện khác:** pull chỉ áp dụng khi đích gần nhất là
  đích của chính linh kiện (`evaluation.status !== 'wrong-target'`); bố cục dày
  (CPU–GPU 0,40) nên guard này là bắt buộc.

### 2. Pill chế độ luôn hiển thị ở topbar

- **Module mới `src/modules/modeStatus.ts`** (logic thuần): `resolveAppMode` với
  thứ tự ưu tiên Trình chiếu > Cử chỉ tay > Đã tách lớp > Lắp ráp > Xem mô hình;
  `MODE_META` — nhãn tiếng Việt + màu riêng từng chế độ (xem #5fe3ff, lắp ráp
  #ffb347, tách lớp #c084fc, trình chiếu #34d399, cử chỉ #f472b6) + hint riêng
  từng chế độ; `formatAssemblyProgress` ("Đã lắp 8/13"); `shouldShowSpeed`
  (chỉ hiện tốc độ khi tàu đang chạy thật, speed > 0).
- **AppShell `updateModePill()`** (gọi sau mọi thay đổi chế độ/tiến độ/lựa chọn/
  trình chiếu/cử chỉ): pill chế độ + tiến độ lắp ráp ở topbar, hint bar dưới khung
  3D đổi nội dung theo chế độ (chỉ shortcut đúng chế độ hiện tại), tên linh kiện
  đang chọn + trạng thái nút "Chi tiết".
- **Gộp chip rời:** chip tên mô hình trong khung 3D đã bỏ (trùng với pill "Mô hình: …"
  ở topbar); chip "Tốc độ: 0 km/h" đã bỏ — pill tốc độ (`#speed-pill`) nay có
  `hidden` mặc định, chỉ hiện khi tàu đang chạy (speed > 0); chip "? Cử chỉ tay"
  giữ nguyên (nút mở modal hướng dẫn).

### 3. Sửa drawer tự mở (Item 3)

- **Module mới `src/modules/drawerPolicy.ts`** (logic thuần, chính sách duy nhất):
  `shouldOpenDrawerOn` — `select` / `drag` / `gesture-point` / `gesture-drag`
  **không bao giờ** mở drawer; chỉ `details-button` / `double-click` / `menu-nav` /
  `gesture-button` mới mở. `isDetailsButtonEnabled` — nút "Chi tiết" chỉ bật khi
  có linh kiện được chọn.
- **AppShell:** xóa hoàn toàn khối auto-open trong `handleSelect` (kể cả nhánh
  "trừ khi trình chiếu/demo" — nay không mở trong mọi trường hợp); hàm thừa
  `isDemoRunning` (chỉ dùng cho khối đó) đã bỏ. Nút **"Chi tiết"** mới ở topbar
  (cạnh tên linh kiện đang chọn, disable khi chưa chọn) mở drawer cho linh kiện
  đang chọn; **nhấn đúp** vào linh kiện trong khung 3D cũng mở drawer (Viewer thêm
  listener `dblclick` + event `onDoubleClick` — chọn linh kiện rồi mở drawer).
  Mục menu "Chi tiết linh kiện" và nút "Cử chỉ" giữ nguyên (đều là yêu cầu rõ ràng).
  Esc vẫn đóng drawer như cũ. Chọn/kéo (chuột, danh sách, giọng nói, AI, cử chỉ
  trỏ/kéo) chỉ highlight, không mở drawer — kể cả đường cử chỉ (`gestureActions` →
  `Viewer.selectById` → `handleSelect`).
- **Quyết định Phase 11 bị thay thế:** ghi chú "chọn linh kiện thì drawer tự mở"
  trong `NHUNG_HAN_CHE_CON_TON_TAI.md` §10 nay hết hiệu lực — Phase 12 bỏ tự mở
  theo đúng phản hồi của chủ dự án ("thấy phiền khi demo").

### File đổi

- Mới: `src/modules/magneticSnap.ts`, `src/modules/modeStatus.ts`,
  `src/modules/drawerPolicy.ts`, `scripts/phase12-logic-test.ts`.
- Sửa: `src/viewer/Viewer.ts` (marker socket + guide line + lực hút + xung snap +
  dblclick), `src/modules/applicationShell.ts` (mode pill, nút Chi tiết, bỏ
  auto-open drawer, ẩn pill tốc độ khi đứng yên, `updateModePill` ở mọi đường
  đổi chế độ/tiến độ), `index.html` (mode pill + tiến độ + tên linh kiện đang chọn
  + nút Chi tiết ở topbar; bỏ chip tên mô hình trong khung 3D; `#speed-pill`
  hidden mặc định; `#viewport-hint` có id; version 1.3.0), `src/style.css`
  (`.mode-pill` đậm + màu theo chế độ, nút Chi tiết disabled mờ, guard `[hidden]`
  cho `.speed-pill` + `#viewer-selected-name`), `scripts/phase8-qa-checks.ts`
  (pin version 1.2.0 → 1.3.0), `scripts/run-all-logic-tests.ps1` (thêm phase 12),
  `package.json` (1.3.0), `HUONG_DAN_CHAY_DEMO.md`, `docs/HUONG_DAN_DEMO_CU_CHI.md`,
  `KET_QUA_KIEM_THU.md`, `NHUNG_HAN_CHE_CON_TON_TAI.md`, `TIEN_DO_TRIEN_KHAI.md`
  (file này).

### Kết quả kiểm chứng Phase 12

- `npm test`: **PASS — 617 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93,
  P7: 79, P8: 30, P10: 63, P11: 39, **P12 mới: 52**), exit 0. Phase 12 mới 52 checks
  (dùng dữ liệu registry thật — tàu 13 linh kiện): magnetic socket 3 (liệt kê đủ
  socket tương thích, sắp xếp gần→xa, socket gần nhất), lực hút 6 (ngoài snap
  thì none + shouldPull, pullFactor, pullTarget đúng đích, lerp đúng 0,35, guide
  line cyan, ngoài bán kính thì không hút), snap 4 (thả trong ngưỡng → snap đúng
  vị trí đích, guide line lục), socket sai 4 (wrong-target, không hút, guide line
  đỏ), xung xác nhận 3 (1 → 1,18 → 1), mode pill 9 (đủ 5 nhãn Việt, 5 màu riêng,
  5 mức ưu tiên), tiến độ/hint/tốc độ 9 (Đã lắp 8/13, hint riêng từng chế độ,
  tốc độ chỉ hiện khi tàu chạy), drawer policy 11 (4 trigger không mở + 4 trigger
  mở + nút Chi tiết bật/tắt).
  Lần chạy đầu Phase 8 FAIL do check cũ còn pin 1.2.0 — đã cập nhật pin lên 1.3.0
  (không xóa test), chạy lại PASS. Lần chạy đầu Phase 12 TSC FAIL (narrowing
  `dragged` mất trong closure) — đã sửa bằng biến trung gian có kiểu rõ, chạy lại PASS.
- `npm run build`: **PASS** — exit 0 (tsc --noEmit + vite build). Lần build đầu
  FAIL 1 lỗi tsc (`isDemoRunning` thừa sau khi bỏ auto-open drawer, `noUnusedLocals`)
  — đã bỏ hàm, build lại PASS. Bundle mới `assets/index-D37HTR5e.js` (912.790 B),
  CSS `assets/index-DPlyj_tz.css`.
- Preview 4173 khởi động lại qua WMI (`restart-preview-clean.ps1`: kill listener
  4173 cũ → WMI relaunch PID 10656 → HTTP 200): `Invoke-WebRequest
  http://127.0.0.1:4173/` → **HTTP 200** (35.712 B — đúng index.html mới), không có
  server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: JS chứa mode-pill /
  snapPulse / guide / dblclick / "Trình chiếu" / "Cử chỉ tay" / "Đã tách lớp" /
  socket, CSS chứa `.mode-pill` + guard `.speed-pill[hidden]`, HTML chứa
  `btn-details`. Lưu ý: lần relaunch đầu gọi `start-preview.ps1` trực tiếp (foreground)
  nên SSH kẹt — đã kill session đó và relaunch lại đúng bằng WMI launcher.
- **Chưa kiểm chứng:** render/tương tác Phase 12 trên trình duyệt thật (marker
  socket + guide line + lực hút khi kéo, xung xác nhận khi snap, pill chế độ đổi
  màu/nhãn + hint theo chế độ, tốc độ chỉ hiện khi tàu chạy, chọn/kéo không mở
  drawer, nút "Chi tiết" + nhấn đúp mở drawer) — agent cha kiểm chứng sau;
  xem `KET_QUA_KIEM_THU.md` §11.

---

## Phase 13 — Mic luôn mở + chấm đỏ (DONE 08/12/2026 ~15:25, v1.4.0)

Yêu cầu chủ dự án (08/12/2026 ~15:23): "luôn mở mic và có biểu tượng chấm đỏ là đang mở mic" — nhấn mạnh bổ sung ~15:27: **nút mic luôn mở phải rõ ràng, dễ thấy, KHÔNG giấu trong menu hay Cài đặt** (nút topbar gồm biểu tượng mic + chấm đỏ nhấp nháy khi đang nghe + chữ trạng thái "Đang nghe"/"Mic tắt" đọc được trực tiếp; một nút tương ứng trong panel AI đồng bộ trạng thái; bấm một lần để bật, mic nghe liên tục tới khi bấm lại để tắt; trạng thái nút phản ánh trạng thái THẬT của mic).

### 1. Mic luôn mở — máy trạng thái `ContinuousVoice`

- Module mới `src/modules/continuousVoice.ts` (thuần, không chạm `window` ở top-level — phiên recognition tạo qua factory do AppShell truyền vào nên test được bằng Node với phiên giả): máy trạng thái **off → starting → listening → hearing → listening …**, `error` là trạng thái cuối (không tự khởi động lại). Phiên chạy `continuous=true` (`createContinuousRecognitionSession()` mới trong `voiceRecognition.ts`: `lang='vi-VN'`, `interimResults=true`, `continuous=true`); Chrome tự dừng phiên sau khoảng lặng (bắn `onend`) → tự mở phiên mới ngay khi còn bật. Mỗi câu cuối (final) đẩy qua callback `onFinal` vào đúng `VoiceAssistant.handleText(text, 'voice')` cũ (Intent Parser + Executor + Conversation Engine, không đổi); transcript tạm qua `onInterim` → dòng "Đang nghe: …" trong panel AI.
- **Lỗi:** từ chối quyền (`not-allowed`/`service-not-allowed`) → error kind `denied`, mic TẮT, KHÔNG vòng lặp xin quyền, thông báo hướng dẫn mở quyền ở thanh địa chỉ; không hỗ trợ (factory trả null) → error `unsupported`, báo dùng Chrome/Edge; `no-speech`/`network` → thử lại tối đa 3 lần, backoff 800/1600/2400 ms, hết lượt mới error `retryable`; `audio-capture` → error `device` ngay; `aborted` khi còn bật → mở phiên mới như `onend`. Bấm tắt hủy ngay timer thử lại + dừng phiên; sự kiện từ phiên cũ (đã bị thay) bị bỏ qua.
- Mic **TẮT mặc định khi tải trang** (trình duyệt yêu cầu cử chỉ người dùng + quyền micro ở lần bật đầu — `enable()` gọi trong click handler của nút; đây là quy định trình duyệt, không phải lỗi). `dispose()` tắt mic khi đóng app.

### 2. Nút mic topbar + chấm đỏ (yêu cầu bắt buộc của chủ dự án)

- Nút `#btn-mic-always` trong `.status-group` ngay sau `#mode-pill` (không nằm trong menu/drawer/Cài đặt — nhìn vào là thấy ngay khi tải trang): SVG biểu tượng mic + `#mic-dot-top` + `#mic-label-top` ("Đang nghe"/"Mic tắt"/"Đang mở mic…"/"Mic lỗi"). Nút tương ứng trong panel AI (`#ai-mic` + `#mic-dot-panel`/`#mic-label-panel` ở header panel) bật/tắt cùng chế độ, đồng bộ qua `AppShell.updateMicIndicators()` + `AiAssistantPanel.setContinuousMicState()`.
- Chấm đỏ theo trạng thái mic THẬT (`micIndicatorForState` + `micDotClassSuffix`, dùng chung cho topbar và panel): đỏ nhấp nháy chậm = đang nghe, đỏ nhấp nháy nhanh + vầng sáng = đang nhận giọng (`hearing`), xám = tắt, hổ phách = đang mở mic/lỗi. CSS Phase 13 trong `src/style.css`: `.btn-mic-always`, `.mic-dot-live/.mic-dot-hearing/.mic-dot-starting/.mic-dot-error`, `@keyframes mic-pulse`, `.mic-indicator`, `.ai-head-row`, `.ai-hearing` + guard `.ai-hearing[hidden]{display:none}` (bài học Phase 11 — mọi phần tử ẩn/hiện bằng `[hidden]` đều có luật guard).
- `prepareDemo` nay bật mic luôn mở thay cho one-shot cũ (lỗi quyền/không hỗ trợ vẫn báo trong panel AI, demo chạy tiếp). `VoiceAssistant.toggleListening()` một lần cũ giữ nguyên (không còn nút nào gọi nó) — `handleText` không đổi.

### File đổi

- Mới: `src/modules/continuousVoice.ts`, `scripts/phase13-logic-test.ts`.
- Sửa: `src/modules/voiceRecognition.ts` (thêm `createContinuousRecognitionSession()`), `src/modules/aiAssistantPanel.ts` (`setContinuousMicState`, `setHearing`, `#ai-hearing`/`#mic-dot-panel`/`#mic-label-panel`), `src/modules/applicationShell.ts` (nối `ContinuousVoice`, nút topbar, `toggleContinuousMic`, `updateMicIndicators`, `prepareDemo`, `dispose`), `index.html` (nút `#btn-mic-always` topbar, indicator header panel, dòng `#ai-hearing`, version 1.4.0), `src/style.css` (style Phase 13 + `.status-group` căn giữa), `src/main.ts` (dòng log Phase 13 — v1.4.0), `scripts/phase8-qa-checks.ts` (pin version 1.3.0 → 1.4.0), `scripts/run-all-logic-tests.ps1` (thêm phase 13), `package.json` (1.4.0), `HUONG_DAN_CHAY_DEMO.md` (§4.3, §4.7, §8.4, bảng sự cố), `docs/HUONG_DAN_DEMO_CU_CHI.md`, `KET_QUA_KIEM_THU.md` (§12 + §7.3), `NHUNG_HAN_CHE_CON_TON_TAI.md` (§3 + §12), `TIEN_DO_TRIEN_KHAI.md` (file này).

### Kết quả kiểm chứng Phase 13

- `npm test`: **PASS — 706 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 30, P10: 63, P11: 39, P12: 52, **P13 mới: 89**), exit 0. Phase 13 mới 89 checks (phiên giả): máy trạng thái 14, interim/hearing 7, từ chối quyền 12, không hỗ trợ 4, thử lại 18, tắt giữa backoff 3, audio-capture 3, chấm đỏ 21, dispatch thật qua `VoiceAssistant` 8 (xoay 360 chậm, chọn mũi tàu, liệt kê linh kiện, dừng lại → 4 lệnh done). Lần chạy đầu test FAIL 1 check do test gọi `emitEnd` trên phiên cũ — đã sửa test (không sửa implementation), chạy lại PASS.
- `npm run build`: **PASS** — exit 0 (tsc --noEmit + vite build, 75 modules). Bundle mới `assets/index-DfA3rfNG.js` (920.112 B), CSS `assets/index-Bsbvh1YB.css` (43.106 B).
- Preview 4173 khởi động lại qua WMI (`restart-preview-clean.ps1`: kill listener 4173 cũ → WMI relaunch PID 11536 → HTTP 200): `Invoke-WebRequest http://127.0.0.1:4173/` → **HTTP 200** (37.431 B — đúng index.html mới), không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: JS chứa `btn-mic-always`/`mic-dot-hearing`/"Đang nghe"/"Mic tắt"/"Mic lỗi"/"thanh địa chỉ"/`ai-hearing`, CSS chứa `.mic-dot-live` + `.mic-dot-hearing` + guard `.ai-hearing[hidden]`, HTML chứa `btn-mic-always`/`mic-dot-top`/`ai-hearing`/`v1.4.0`. (Lưu ý: lần kiểm tra đầu bằng `Get-Content` mặc định báo sai thiếu chuỗi tiếng Việt do đọc UTF-8 bằng encoding ANSI — đã đọc lại bằng UTF8, đủ marker.)
- **Chưa kiểm chứng:** nút mic topbar + chấm đỏ + nghe liên tục + tắt/lỗi trên trình duyệt thật (mic thật + quyền Chrome) — agent cha kiểm chứng sau; xem `KET_QUA_KIEM_THU.md` §12.2.

---

## Phase 14 — Giọng nói fuzzy + hỏi lại khi tin cậy thấp + vùng dwell 2 giây + vuốt xoay (DONE 08/12/2026 ~19:35, v1.5.0)

Yêu cầu chủ dự án (08/12/2026 ~18:56, sau khi test thật v1.4.0): (1) nhận dạng giọng nói vẫn rất kém, (2) nhận diện tay rất kém, hay nhận nhầm tay. Triển khai 3 mục dưới đây. **Lưu ý trung thực:** bộ nhận dạng giọng nói là của Chrome, không thể thay trong ngân sách — Phase 14 cải thiện cách app xử lý đầu ra của nó (khớp mờ, hiện đúng câu đã nghe + độ tin cậy, hỏi lại thay vì đoán mò) và chặn nhận nhầm tay bằng vùng dwell; độ chính xác tuyệt đối vẫn bị giới hạn bởi Chrome/MediaPipe.

### 1. Giọng nói — khớp mờ + hỏi lại khi tin cậy thấp + nhật ký đã nghe

- **Khớp mờ (fuzzy) trong `src/modules/intentParser.ts`:** `levenshtein(a, b)` + `fuzzyCorrectText(text)` sửa từng token theo từ vựng = từ của các lệnh + từ tên/alias linh kiện (ngưỡng khoảng cách 1 nếu từ ≤ 6 ký tự, 2 nếu ≥ 7 ký tự; **không sửa khi có 2 ứng viên cùng khoảng cách** — không đoán mò giữa hai lệnh). `stripFillerWords` bỏ từ đệm ("làm ơn", "giúp tôi/mình", "cho tôi/mình", "vui lòng", "tôi muốn", "mình muốn", "bạn ơi", "làm giúp", hậu tố "ơi/nhe/nha", đầu câu "hãy"). `parseVoiceCommand` khớp chính xác trước, không được mới thử lại bằng bản fuzzy; kết quả tool kèm `correctedFrom` khi có sửa. Nhờ `normalizeVietnamese` có sẵn nên câu không dấu vẫn khớp ("xoay 360 cham" → xoay chậm 360°; "xoai" → "xoay"). Alias tự nhiên mới: "mở to"/"to lên"/"phóng lớn" → phóng to, "nhỏ lại" → thu nhỏ, "chạm vào" → chọn, "quay vòng"/"xoay vòng" → 360°, "chạy đi" → chạy tàu. **Mọi lệnh cũ vẫn chạy** (test hồi quy Phase 4 + Phase 10 không đổi).
- **Độ tin cậy đi xuyên suốt:** `voiceRecognition.ts` đã trả `{transcript, confidence}`; `continuousVoice.ts` thêm `ContinuousRecognitionAlternative.confidence?` + `onFinal(text, confidence: number | null)` (null khi trình duyệt không đưa confidence — chạy như trước). `VoiceAssistant.handleText(text, source, confidence=null)`: giọng nói + confidence < **0,5** (`LOW_CONFIDENCE_THRESHOLD`) → **KHÔNG thực thi**, hiển thị "Mình nghe là '…' — bạn có ý nói <mô tả lệnh gần nhất>?" kèm **nút một chạm** thực thi gợi ý (`confirmPendingSuggestion()`; `dismissPendingSuggestion()` để bỏ qua; một câu nghe = một dòng log, bấm xác nhận lật dòng đó thành "đã thực thi", không ghi đúp). Không có gợi ý gần → báo không hiểu như trước.
- **Hiện đúng câu đã nghe + độ tin cậy trong panel AI** (`aiAssistantPanel.ts`: `setHeard(text, confidence)` — dòng "Bạn vừa nói: …" + "— độ tin cậy N%" với câu cuối; câu tạm (interim) hiện không có % vì Chrome chưa cho confidence ở interim). **Nhật ký giọng nói** (`src/modules/voiceHeardLog.ts`, `VoiceHeardLog`, tối đa 5 câu gần nhất): mỗi dòng ghi câu đã nghe + kết quả (đã thực thi / đã hỏi lại / không hiểu), hiển thị trong panel AI (`#ai-heard-log`, `#ai-suggestion` + nút xác nhận). Callback mới `onHeardFinal/onHeardLog/onSuggestion/onConfirmSuggestion` nối `VoiceAssistant` ↔ `AiAssistantPanel` ↔ `ContinuousVoice` trong `applicationShell.ts`.

### 2. Vùng dwell 2 giây — tay phải giữ trong khung mới kích hoạt cử chỉ

- **Máy trạng thái dwell** (`src/modules/gestureDwell.ts`, `GestureDwellTracker`): `DWELL_MS = 2000`, `DWELL_GRACE_MS = 1000`; trạng thái locked → arming (đang giữ trong khung, đếm 0→2 s) → unlocked ("Đã kích hoạt — cử chỉ sẵn sàng"). Tay rời khung → tiến độ reset ngay; đã kích hoạt rồi mà tay rời khung quá ~1 s grace → khóa lại, dwell bắt đầu lại. `snapshot(nowMs)/progressAt/remainingSecAt` cho UI.
- **Vùng hiển thị kép:** (a) trong preview camera (`gesturePanel.ts:drawFrame`): khung nét đứt tô màu theo trạng thái — **hổ phách = chưa kích hoạt**, **cyan = đang giữ (đếm ngược)**, **xanh lá = đã kích hoạt** — kèm nhãn "ĐẶT TAY VÀO KHUNG 2 GIÂY ĐỂ KÍCH HOẠT" / đếm ngược / "ĐÃ KÍCH HOẠT — CỬ CHỈ SẴN SÀNG" và **vòng tiến độ quanh tâm bàn tay** khi đang giữ; (b) **trong khung 3D** (`applicationShell.ts:updateDwellOverlay`, `#gesture-dwell-overlay`): khung nét đứt trùng vùng hiệu chỉnh + nhãn + thanh tiến độ, đồng bộ với preview.
- **Chặn cứng khi khóa:** `GestureActionController` (`gestureActions.ts`, option constructor `dwellEnabled`, mặc định **false** để test cũ Phase 5/11/12 không đổi; AppShell truyền `{dwellEnabled: true}`) — khi khóa, `handleFrame` trả về ngay: **bỏ qua MỌI cử chỉ**, dừng kéo đang dở, ẩn điểm trỏ, báo dòng nhắc giữ tay (qua `onDisplay`). Đây là điểm chặn duy nhất, bao phủ cả tay thật lẫn tay giả lập. **Tay giả lập TUÂN THỦ dwell như tay thật** (nó luôn ở giữa khung nên sau 2 s tự kích hoạt, demo chạy bình thường — quyết định này ghi trong docs demo; không có đường bypass ẩn).
- **Siết nhận diện (giảm nhận nhầm, không làm chậm cử chỉ thật):** MediaPipe `minHandDetectionConfidence` 0,5 → **0,7**, `minHandPresenceConfidence` 0,5 → **0,7**, `minTrackingConfidence` 0,5 → **0,6** (tracking giữ thấp hơn để tay đã khóa không bị rơi khi rung nhẹ); ngưỡng classifier `confidenceThreshold` 0,6 → **0,65**; `stableFrames` **giữ 4** (tăng lên 5 phá test thời gian thoát pinch Phase 5 và làm cử chỉ thật chậm đi). `selectUsableHands`: bỏ tay < 21 landmark hoặc < 70% landmark trong khung hình (`MIN_HAND_IN_FRAME_RATIO = 0,7`), ưu tiên tay có điểm tin cậy cao nhất rồi tới tay có độ xòe lớn nhất (`handSpread`). Mặc định `settings.gestureConfidence` 0,6 → 0,65 (slider Cài đặt mặc định 0,65).

### 3. Vuốt xoay (cử chỉ thứ 9) — vuốt ngang bàn tay mở để xoay mô hình

- **Tracker** (`src/modules/swipeRotate.ts`, `SwipeRotateTracker`): theo dõi x (NDC) của tâm bàn tay trong cửa sổ trượt 0,12 s (`SWIPE_WINDOW_SEC`), vận tốc làm mượt EMA; ngưỡng kích hoạt `SWIPE_MIN_VELOCITY = 0,35` NDC/s; hệ số `SWIPE_GAIN = 2,0` (rad/s trên mỗi NDC/s). Vuốt phải → xoay phải, vuốt trái → xoay trái, vuốt càng nhanh xoay càng nhanh — qua `viewer.rotateModelBy` có sẵn.
- **Không xung đột:** vuốt nhanh ngang mới thành vuốt xoay; di chuyển tay mở **chậm** vẫn là xoay camera như trước; chụm ngón kéo linh kiện (pinch-drag) không kích hoạt vuốt xoay; xoay cổ tay cần tay gần như đứng yên nên không xung đột. **Trớn (momentum):** sau khi vuốt xong, `tick()` decay vận tốc theo hàm mũ `SWIPE_MOMENTUM_TAU_SEC = 0,45`, dừng hẳn dưới `SWIPE_MOMENTUM_STOP = 0,03` — mô hình xoay chậm dần rồi dừng, không dừng đột ngột; trớn bị chặn khi đang kéo linh kiện.
- **Bảo vệ:** chỉ khi cử chỉ đã kích hoạt (sau dwell) và mô hình không bị kéo. **Gợi ý trên màn hình:** mũi tên cong + tốc độ °/s vẽ trong preview (`drawFrame`) và dòng hành động "Vuốt … — …°/s". **Hướng dẫn:** mục thứ 9 `swipe-rotate` ("Vuốt ngang (bàn tay mở)") trong `gestureGuide.ts` + modal hướng dẫn (nay 9 mục) + `docs/HUONG_DAN_DEMO_CU_CHI.md` + `HUONG_DAN_CHAY_DEMO.md` §4.8.

### File đổi

- Mới: `src/modules/voiceHeardLog.ts`, `src/modules/gestureDwell.ts`, `src/modules/swipeRotate.ts`, `scripts/phase14-logic-test.ts`.
- Sửa: `src/modules/intentParser.ts` (levenshtein, fuzzyCorrectText, stripFillerWords, khớp mờ trong `parseVoiceCommand`, alias mới, `correctedFrom`), `src/modules/continuousVoice.ts` (confidence xuyên `onFinal`), `src/modules/voiceAssistant.ts` (ngưỡng 0,5, gợi ý + xác nhận một chạm, log đã nghe), `src/modules/aiAssistantPanel.ts` (`setHeard/setSuggestion/setHeardLog`, `#ai-suggestion`/`#ai-heard-log`), `src/modules/gestureRecognition.ts` (ngưỡng MediaPipe 0,7/0,7/0,6, classifier 0,65, `selectUsableHands`), `src/modules/gestureActions.ts` (dwell gate, vuốt xoay, trớn, `handCenter`), `src/modules/gesturePanel.ts` (`setDwell`, khung màu theo trạng thái, vòng tiến độ, mũi tên vuốt), `src/modules/gestureGuide.ts` (mục thứ 9), `src/modules/applicationShell.ts` (controller `{dwellEnabled: true}`, overlay dwell 3D, nối voice callbacks), `src/core/settings.ts` (mặc định gestureConfidence 0,65), `index.html` (phiên bản 1.5.0, `#ai-suggestion`, `#ai-heard-log`, `#gesture-dwell`, `#gesture-dwell-overlay`, slider mặc định 0,65), `src/style.css` (style dwell/suggestion/log), `src/main.ts` (log v1.5.0), `scripts/phase8-qa-checks.ts` (pin 1.4.0 → 1.5.0, runner mở rộng kiểm tra phase 10–14, 35 checks), `scripts/run-all-logic-tests.ps1` (thêm phase 14), `scripts/phase10-logic-test.ts` + `scripts/phase11-logic-test.ts` (cập nhật số lượng mục hướng dẫn 8 → 9 do thêm cử chỉ vuốt xoay — cập nhật số pin theo tính năng mới, không xóa check), `scripts/phase13-logic-test.ts` (thêm callback `onHeardFinal/onHeardLog/onSuggestion` no-op theo hợp đồng mới), `package.json` (1.5.0), `HUONG_DAN_CHAY_DEMO.md` (§4.7, §4.8, §8.4, bảng sự cố), `docs/HUONG_DAN_DEMO_CU_CHI.md` (9 cử chỉ + bước dwell + vuốt xoay), `KET_QUA_KIEM_THU.md` (§13 + §7.3/§7.4), `NHUNG_HAN_CHE_CON_TON_TAI.md` (§3 + §13), `TIEN_DO_TRIEN_KHAI.md` (file này).

### Kết quả kiểm chứng Phase 14

- `npm test`: **PASS — 812 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 35, P10: 63, P11: 39, P12: 52, P13: 89, **P14 mới: 101**), exit 0. Phase 14 mới 101 checks: levenshtein 6, fuzzy 12 (không dấu, nghe nhầm, từ đệm, alias, không đoán mò khi hòa, không bịa linh kiện), lệnh cũ 2, tin cậy thấp 9 (hỏi thay vì thực thi, bấm xác nhận thực thi + lật log, không có gợi ý, tin cậy cao/null vẫn chạy), nhật ký đã nghe 4 (giữ tối đa 5, ghi đúng kết quả), plumbing confidence 2, dwell 9 (tích đủ 2 s → mở khóa, rời reset, rời sau mở khóa → khóa lại sau grace, khóa thì bỏ qua cử chỉ), siết nhận diện 4 (ngưỡng mới, bỏ tay ngoài khung, ưu tiên tay tin cậy nhất), vuốt xoay 14 (tracker + controller: phải/trái, nhanh = lớn/nhanh, trớn decay, chụm ngón kéo không xoay, vuốt chậm vẫn orbit camera, cần dwell mở khóa). Trong lúc làm: test Phase 10/11 FAIL vì pin 8 mục hướng dẫn (đã cập nhật lên 9 — tính năng mới); test Phase 14 FAIL 3 lần do test viết sai (kỳ vọng "phong to se pe u" → unknown trong khi parser cũ fallback zoom mô hình là đúng; kỳ vọng chuỗi "2 giây" trong khi thông báo arming ghi "2.0 giây"; kỳ vọng góc/trớn giảm theo tick cách không đều) — đã sửa test, không sửa implementation, chạy lại PASS.
- `npm run build`: **PASS** — exit 0 (`tsc --noEmit && vite build`). Bundle mới `assets/index-Cqc7qlcJ.js` (936.131 B), CSS `assets/index-CvgJXe3g.css` (44.98 kB). Trong lúc làm: build FAIL 2 lỗi TS (biến `lastFrameMs` khai mà không đọc — đã xóa; `SwipeHint` import nhầm từ `swipeRotate` thay vì `gestureActions` — đã sửa) → build lại PASS.
- Preview 4173 khởi động lại qua WMI (`restart-preview-clean.ps1`: kill listener 4173 cũ PID 21796 → WMI relaunch PID 6028 → HTTP 200): `Invoke-WebRequest http://127.0.0.1:4173/` → **HTTP 200** (39.174 B — đúng index.html mới), không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: HTML chứa `index-Cqc7qlcJ.js`/`ai-suggestion`/`gesture-dwell-overlay`/`v1.5.0`; JS bundle chứa `gesture-dwell-overlay`/`swipe-rotate`/"Bạn vừa nói"/"Mình nghe là"/"Đã kích hoạt"/"độ tin cậy"/"Đặt tay vào khung" (đọc bằng UTF-8 — lần đọc đầu bằng `Get-Content` mặc định báo sai thiếu chuỗi tiếng Việt do encoding ANSI, bài học cũ Phase 13).
- **Chưa kiểm chứng:** giọng nói fuzzy/hỏi lại/nhật ký đã nghe, dwell 2 s, vuốt xoay + trớn, siết nhận diện — tất cả trên trình duyệt thật (mic/camera thật) — agent cha kiểm chứng sau; xem `KET_QUA_KIEM_THU.md` §13.2.
## Phase 15 — Cân bằng lại nhận diện tay + chỉ báo tín hiệu tay (DONE 08/12/2026 ~22:50, v1.5.1)

Phản hồi owner sau khi test thật v1.5.0 (08/12/2026 ~22:23): "nhận diện tay quá yếu". Nguyên nhân: Phase 14 siết ngưỡng quá tay — MediaPipe detection/presence 0,7 "đói" detection (tay thật trong ánh sáng phòng bình thường thường chỉ đạt ~0,5–0,7 nên không qua nổi cửa phát hiện), classifier 0,65 chặn thêm cử chỉ thật khi tay hơi mờ. Patch này cân bằng lại: detection hào phóng, chống nhận nhầm dồn về vùng dwell 2 giây (đã chứng minh ở Phase 14).

### 1. Ngưỡng MediaPipe + classifier về mức hào phóng

- MediaPipe `minHandDetectionConfidence` 0,7 → **0,5**, `minHandPresenceConfidence` 0,7 → **0,5**, `minTrackingConfidence` 0,6 → **0,5** (đúng mặc định MediaPipe; tracking = detection để tay đã khóa ít rớt khi rung nhẹ). Hằng số export `MEDIAPIPE_DETECTION_CONFIDENCE / MEDIAPIPE_PRESENCE_CONFIDENCE / MEDIAPIPE_TRACKING_CONFIDENCE / MEDIAPIPE_NUM_HANDS` trong `gestureRecognition.ts` để test kiểm tra trực tiếp.
- Classifier `confidenceThreshold` 0,65 → **0,60** (`DEFAULT_GESTURE_CLASSIFIER_CONFIG`); `settings.gestureConfidence` mặc định 0,65 → **0,60** (slider Cài đặt mặc định 0,60). `stableFrames` giữ **4**. Tay nửa mở nửa nắm vẫn bị chặn (classifier trả UNKNOWN, conf 0 — chặn bằng hình dạng, không nhờ ngưỡng; đã đo bằng probe trước khi sửa).
- **Dwell KHÔNG đổi:** `DWELL_MS = 2000`, `DWELL_GRACE_MS = 1000`, khóa chặn mọi cử chỉ, re-lock sau ~1 s grace — đã khóa bằng test hồi quy Phase 15.

### 2. Tay thứ hai không cướp tay chính (giữ numHands = 2)

- `numHands` giữ **2** (không hạ xuống 1): cử chỉ zoom 2 tay + xoay cổ tay cần tay thứ hai; khi chỉ có 1 tay thì chi phí y như numHands = 1 (model landmark chỉ chạy cho mỗi tay phát hiện được). Thay vào đó, tay chính được giữ ổn định: `selectUsableHands(hands, preferHandedness)` ưu tiên tay đã là tay chính ở frame trước (theo handedness) dù tay kia điểm cao hơn; engine lưu `primaryHandedness` và reset khi tắt camera. Test: tay trái điểm 0,95 xuất hiện ở xa không làm con trỏ rời tay phải; tay trái rời đi thì tay phải vẫn là tay chính; cả 2 tay vẫn tới được tracker (handCount 2 — zoom 2 tay còn chạy).
- Delegate: GPU trước (WebGL, chung GPU với Three.js; vòng detect thắt 33 ms/frame), lỗi thì fallback CPU (đã có sẵn). HandLandmarker (.task) không có tùy chọn model complexity như giải pháp Hands cũ — model trong bundle là cố định.

### 3. Chỉ báo tín hiệu tay trực tiếp (mới)

- Module mới `src/modules/handSignal.ts` (`classifyHandSignal`): tay tốt nhất mỗi frame → 3 trạng thái: **none** ("Không thấy tay", 0 vạch, 0%), **weak** ("Tay mờ — lại gần hơn / đủ sáng hơn" khi điểm < 0,7, hoặc "Tay mờ — giữ cả bàn tay trong khung hình" khi < 90% khớp trong khung; 1–2 vạch), **clear** ("Tay rõ", 3 vạch). Điểm dùng là điểm handedness MediaPipe (tay thật đủ sáng thường 0,9+). Chỉ báo CHỈ để hiển thị — không chặn cử chỉ.
- Engine điền `signal` vào `GestureFrameResult` mỗi frame (`processHands` từ tay tốt nhất, `handLost` → none); `GesturePanel.setHandSignal` cập nhật panel cử chỉ (vạch + nhãn + % + gợi ý khắc phục); `AppShell.updateGestureSignalCorner` đồng bộ chỉ báo ở góc khung 3D (`#gesture-signal-corner` trong `.viewport-overlay`, ẩn khi tắt camera, có luật guard `[hidden]`).
- Hướng dẫn cạnh chỉ báo: tay cách camera 30–60 cm, nền trơn, đủ sáng, giữ cả bàn tay trong khung hình.

### File đổi

- Mới: `src/modules/handSignal.ts`, `scripts/phase15-logic-test.ts`.
- Sửa: `src/modules/gestureRecognition.ts` (hằng số ngưỡng, `signal` trong `GestureFrameResult`, `selectUsableHands` + `preferHandedness`, `primaryHandedness`), `src/core/settings.ts` (mặc định 0,60), `src/modules/gesturePanel.ts` (`setHandSignal`), `src/modules/applicationShell.ts` (chỉ báo góc khung 3D, `resetGestureDwell` ẩn chỉ báo), `index.html` (khối `#gesture-signal`, `#gesture-signal-corner`, pill v1.5.1, slider mặc định 0,60), `src/style.css` (style chỉ báo + guard `[hidden]`), `src/main.ts` (log v1.5.1), `scripts/phase8-qa-checks.ts` (pin 1.5.0 → 1.5.1), `scripts/phase14-logic-test.ts` (ngưỡng kỳ vọng 0,65 → 0,60 theo tính năng mới — không xóa check), `scripts/run-all-logic-tests.ps1` (thêm phase 15), `package.json` (1.5.1), `HUONG_DAN_CHAY_DEMO.md` (§4.8 mục 7 + mục 9 mới + bảng sự cố), `docs/HUONG_DAN_DEMO_CU_CHI.md` (khoảng cách 30–60 cm + chỉ báo tín hiệu + sự cố), `KET_QUA_KIEM_THU.md` (§14), `NHUNG_HAN_CHE_CON_TON_TAI.md` (§14), `TIEN_DO_TRIEN_KHAI.md` (file này).

### Kết quả kiểm chứng Phase 15

- `npm test`: **PASS — 845 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 35, P10: 63, P11: 39, P12: 52, P13: 89, P14: 101, **P15 mới: 33**), exit 0. Phase 15 mới 33 checks: ngưỡng 6 (MediaPipe 0,5/0,5/0,5, numHands 2, classifier 0,60, settings 0,60), chốt nhanh 3 (bàn tay mở chốt sau 4 frame, tay nửa mở vẫn chặn, tay điểm 0,55 vẫn tới classifier), dwell 7 (hằng số không đổi, khóa chặn pinch đã chốt, mở khóa sau 2,1 s, pinch có tác dụng sau mở khóa, khóa lại sau grace, pinch lại bị chặn), signal 9 (none/weak/clear + biên 0,7/90% + engine điền signal), sticky-primary 8 (chọn tay theo prefer, con trỏ bám tay chính, handCount 2). Trong lúc làm: test Phase 8 FAIL 1 lần vì script sửa file đã thêm BOM vào `package.json` (QA yêu cầu package.json KHÔNG có BOM) — đã gỡ BOM, chạy lại PASS; test Phase 15 FAIL 1 lần do test viết sai kỳ vọng trạng thái dwell sau frame đầu trong vùng (arming chứ không phải locked) — đã sửa test, không sửa implementation, chạy lại PASS 33/33.
- `npm run build`: **PASS** — exit 0 (`tsc --noEmit && vite build`). Bundle mới `assets/index-YxF5L9VA.js` (938.831 B), CSS `assets/index-B8uouHdV.css` (46.29 kB).
- Preview 4173 khởi động lại qua WMI (`restart-preview-clean.ps1`: kill listener 4173 cũ PID 15428 → WMI relaunch PID 6464 → HTTP 200): `Invoke-WebRequest http://127.0.0.1:4173/` → **HTTP 200** (40.131 B — đúng index.html mới); không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: HTML chứa `index-YxF5L9VA.js`, JS bundle chứa `gesture-signal`/`Tay rõ`/`Không thấy tay`.
- **Chưa kiểm chứng:** nhận diện tay + chỉ báo tín hiệu trên trình duyệt thật (camera thật) — agent cha kiểm chứng sau; xem `KET_QUA_KIEM_THU.md` §14.2.