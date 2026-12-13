# KẾT QUẢ KIỂM THỬ — SpaceMotion Web Edition (Phase 8: QA & Optimization)

- **Dự án:** SpaceMotion Web Edition (Vite + Three.js), thư mục `D:\NCKH4cham0`
- **Ngày kiểm thử:** 08/12/2026 ~04:40 (Asia/Saigon) — worker Phase 8
- **Cập nhật Phase 10:** 08/12/2026 ~10:45 (Asia/Saigon) — xem §9 (tổng 526 checks PASS)
- **Cập nhật Phase 12:** 08/12/2026 ~12:30 (Asia/Saigon) — xem §11 (tổng 617 checks PASS)
- **Cập nhật Phase 13:** 08/12/2026 ~15:25 (Asia/Saigon) — xem §12 (tổng 706 checks PASS)
- **Cập nhật Phase 14:** 08/12/2026 ~19:35 (Asia/Saigon) — xem §13 (tổng 812 checks PASS)
- **Phạm vi:** master prompt §29 (kiểm thử chức năng), §30 (tối ưu hiệu năng),
  §32 Phase 8 (kiểm thử, sửa lỗi, tối ưu, kiểm tra tương thích, kiểm tra demo)
- **Nguyên tắc báo cáo:** PASS = đã chạy thật trên PC và đạt; FAIL = đã chạy thật
  và hỏng; NOT TESTED = không thể kiểm chứng từ worker này (cần trình duyệt thật)
  — không bịa kết quả, không dùng mock thay implementation thật.

---

## 1. Tóm tắt

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`, một lệnh duy nhất) | **PASS — 812 checks, 0 FAIL** (logic P3–P7: 433 + QA tĩnh P8: 35 + logic P10: 63 + logic P11 mới: 39 + logic P12 mới: 52 + logic P13 mới: 89 + logic P14 mới: 101), exit 0 — xem §9 + §10 + §11 + §12 + §13 |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** — exit 0, vite build (Phase 14, bundle `index-Cqc7qlcJ.js` 936.131 B, CSS `index-CvgJXe3g.css`), 75 modules |
| Preview qua WMI cổng 4173 + `Invoke-WebRequest` | **PASS** — trang chính 200 (39.174 B — đúng index.html v1.5.0), PID mới 6028 qua WMI (Phase 14, relaunch bằng `restart-preview-clean.ps1`); không có server lạ trên 4174 |
| Bundle không CDN / không TODO | **PASS** — 0 tham chiếu CDN, 0 `https://`, 0 `TODO Phase`, 0 `BackendApiStub` |
| Tối ưu hiệu năng (§30) | **PASS (phần kiểm tra được)** — sửa 1 rò GPU thật + 2 điểm dispose; FPS **NOT TESTED** (cần trình duyệt thật) |
| Real-browser (rendering, tương tác chuột/kéo, STT/TTS/mic, camera/cử chỉ, IndexedDB/download, presentation/demo) | **PASS MỘT PHẦN (08/12 ~09:15, trước Phase 10)** — render + tương tác cơ bản PASS (8 mục nav, 4 nhóm/35 linh kiện, bấm toa giữa, Tách lớp, Chạy tàu 0→350 km/h); console DevTools **chưa đọc được trực tiếp**; giọng nói/cử chỉ thật, FPS, persistence **NOT TESTED** — xem §7 + §9 + §10. Giao diện Phase 10 (hero, thẻ SVG, modal cử chỉ, dots trình chiếu, lệnh mới) và Phase 11 (giao diện tối giản, menu/drawer/Cài đặt overlay, thanh lõi, điểm trỏ tay, tách/lắp bằng cử chỉ, Shaka) và Phase 12 (magnetic snap, pill chế độ, drawer không tự mở) và Phase 13 (nút mic luôn mở trên topbar + chấm đỏ + dòng "Đang nghe") và Phase 14 (dòng "Bạn vừa nói" + độ tin cậy, hỏi lại khi tin cậy thấp, nhật ký đã nghe, khung dwell 2 giây + vòng tiến độ, vuốt xoay + trớn) **chưa kiểm chứng trên trình duyệt thật**. |

**Lỗi đã tìm và sửa trong Phase 8:** 4 lỗi thật (1 rò GPU mỗi lần đổi mô hình,
1 thiếu dispose EffectComposer, 1 thiếu báo lỗi khi nạp mô hình hỏng, 1 lỗi
runner gộp do `rootDir` suy luận sai) + dọn 4 comment cũ ghi "stub/TODO Phase 1–2".
Chi tiết ở §5.

---

## 2. Bộ test gộp — `npm test` (một lệnh duy nhất)

**File mới:** `scripts/run-all-logic-tests.ps1` + `package.json` thêm script
`"test": "powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-all-logic-tests.ps1"`.
Runner biên dịch riêng từng file test bằng `tsc` sang thư mục `.tmp-pNtest`
(giữ đúng cờ từng phase đã dùng từ đầu: Phase 3 KHÔNG `--strict`, Phase 4–8
có `--strict`; thêm `--rootDir .` để đường dẫn output thống nhất), chạy bằng
`node`, đối chiếu dòng tổng kết `PASSED (N checks)`, cộng dồn, xóa thư mục tạm
sau mỗi phase; phase nào throw thì dừng luôn, exit 1. Không xóa test để cho pass.

**File mới:** `scripts/phase8-qa-checks.ts` — 30 check QA tĩnh chạy bằng Node
(không cần trình duyệt, không gọi mạng): package.json không BOM + có script test
+ version 0.8.0; không URL `http(s)://` nào trong `src/` + `index.html`;
không TODO/FIXME/stub trong `src/` + `index.html`; MediaPipe nạp lười thật
(dynamic import bundle vendor + kiểm tra file `.task` trước khi nạp +
`import type` từ npm, không value import); Viewer dispose đúng
(`composer.dispose()`, `disposeScanGroupChildren()` trước `clear()`,
`disposeMaterial()` kèm texture); file vendor còn đủ trên đĩa; marker gốc
`index.html`/`main.ts` còn đủ.

**Kết quả chạy thật trên PC (`npm test`, exit 0):**

| Phase | File test | Checks PASS |
|---|---|---|
| Phase 3 — Smart Snap + Validation | `scripts/phase3-logic-test.ts` | 122 |
| Phase 4 — Voice & AI | `scripts/phase4-logic-test.ts` | 79 |
| Phase 5 — Gesture Control | `scripts/phase5-logic-test.ts` | 60 |
| Phase 6 — Movement & Presentation | `scripts/phase6-logic-test.ts` | 93 |
| Phase 7 — Backend & Persistence | `scripts/phase7-logic-test.ts` | 79 |
| Phase 8 — QA tĩnh | `scripts/phase8-qa-checks.ts` | 30 |
| **Tổng** | | **463** |

Không có test nào hỏng do hồi quy — không phải sửa test cũ nào. Lưu ý:
cảnh báo `THREE_CJS_DEPRECATED` (`require("three")` sẽ bị loại bỏ) vẫn xuất
hiện khi chạy test Node bằng CommonJS (đã biết từ Phase 7) — chỉ là cảnh báo
deprecation của test script, không ảnh hưởng kết quả (exit 0). Không còn thư
mục `.tmp-p*test` nào sót lại sau khi chạy.

---

## 3. Kiểm thử chức năng theo checklist master prompt §29

### 3.1 Model Library — mở từng nhóm, tải mô hình, chuyển đổi mô hình, thiếu tài nguyên

| # | Mục kiểm tra | Cách kiểm chứng (không trình duyệt) | Kết quả |
|---|---|---|---|
| 1 | Đủ 4 nhóm mô hình (tàu, robot, cầu đường, PC), 35 linh kiện | Unit test P3: registry có đủ `assemblyOrder` cho 35 linh kiện + ít nhất 1 linh kiện nền/nhóm — PASS (122 checks) | **PASS** |
| 2 | Mở từng nhóm / chuyển đổi mô hình | Đọc code: `ModelLibraryPanel` render 4 nhóm + filter theo `groupLabel`; `AppShell.switchModel` build lại + `viewer.loadModel` + `assembly.attach`; `getDefinition` throw khi id lạ. Lỗi build/load giờ được bắt + báo toast (sửa ở Phase 8, §5). Build pass → code biên dịch được | **PASS (logic)** / render thật **NOT TESTED** |
| 3 | Tải mô hình / thiếu tài nguyên | Mô hình dựng bằng hình học thủ tục, KHÔNG fetch file ngoài: grep `fetch\(|import\(|new URL|Image(|TextureLoader` trong `src/models/*.ts` = 0. Không có tài nguyên ngoài nào để thiếu | **PASS** |
| 4 | Tài nguyên vendor (MediaPipe/WASM) còn đủ | QA tĩnh P8 kiểm tra file trên đĩa + preview HTTP 200 cả 5 file (xem §4) | **PASS** |
| 5 | Mở đúng mô hình khi bấm "Xem trước" / "Bắt đầu lắp ráp" | Đọc code: 2 nút gọi `onPreview`/`onStartAssembly` với đúng `def.id`; `switchModel(mode)` phân biệt preview/assemble (scatter chỉ ở assemble) | **PASS (logic)** / click thật **NOT TESTED** |

### 3.2 3D Viewer — xoay/zoom/pan/chọn/reset/di chuyển

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Xoay/zoom/pan (OrbitControls), reset camera, góc nhìn đặt sẵn | Đọc code `Viewer.ts`: OrbitControls + `fitCameraToModel` + preset; logic thuần đã test ở P6 (rotate/tween) | **PASS (logic)** / render + thao tác chuột thật **NOT TESTED** |
| 2 | Chọn linh kiện (raycast), highlight | Logic chọn đã test qua P3/P4 (selectById, executor chọn CPU/GPU); highlight hologram trong code | **PASS (logic)** / click thật **NOT TESTED** |
| 3 | Di chuyển mô hình (kéo chuột/WASD/nút/giọng nói) | Unit test P6: `ModelMovementController` + clamp bounds — PASS (93 checks) | **PASS (logic)** / kéo thật **NOT TESTED** |
| 4 | Đổi mô hình không rò GPU | Đọc code + sửa ở Phase 8 (§5): `disposeModel` dispose geometry/material/texture; `disposeScanGroupChildren` trước `clear()`; `composer.dispose()` | **PASS (code)** / đo VRAM thật **NOT TESTED** |

### 3.3 Assembly — chọn/kéo/snap/đúng-sai/tháo-lắp/hoàn thiện

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Chọn/kéo linh kiện, snap đúng đích | Chạy lại test P3 (`npm test`): snap đúng 35/35 linh kiện tại đích; ghost wireframe theo kết quả | **PASS — 122 checks** |
| 2 | Đánh giá đúng/sai (vị trí, góc, đích, thứ tự, kết nối) | Chạy lại test P3: wrong-orientation, wrong-target, wrong-order, none, validation 100%/thiếu/sai vị trí/sai góc/sai thứ tự/lỗi kết nối | **PASS — 122 checks** |
| 3 | Tháo/lắp, hoàn thiện mô hình | Logic `assemblyEngine` + validation đã test ở P3/P6 (demo robot lắp đủ → valid 100% → hoàn thiện → trình chiếu) | **PASS (logic)** / thao tác thật **NOT TESTED** |

### 3.4 Voice — vi-VN, ý định, đối tượng, thực hiện, câu không hiểu, API lỗi

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Nhận diện vi-VN, phân tích ý định, xác định đối tượng | Chạy lại test P4: normalize tiếng Việt (bỏ dấu, đ→d), parse 40+ mẫu lệnh (xoay/phóng to/chọn/tháo/ẩn/di chuyển/lắp/kiểm tra/hoàn thiện/giải thích), alias linh kiện, phân biệt "mũi tàu"/"mũi toa đuôi", thực thể khác mô hình | **PASS — 79 checks** |
| 2 | Thực hiện lệnh + từ chối lệnh sai | Chạy lại test P4: validate (id không tồn tại, mô hình khác, đã lắp, ẩn, góc > 720°…) + executor (chỉ thực thi khi validation OK, không báo thành công giả) | **PASS — 79 checks** |
| 3 | Câu không hiểu → unknown + gợi ý | Test P4: câu không hiểu → unknown; chọn linh kiện không tồn tại → unknown; "phóng to bộ phận này" khi chưa chọn gì → unknown | **PASS — 79 checks** |
| 4 | API lỗi (provider/AI) | Logic `aiProviders.ts` (LocalAiProvider, không gọi mạng) + `textToSpeech`/`voiceRecognition` báo lỗi rõ (không hỗ trợ / không quyền mic / không nghe thấy / lỗi mạng) — đã đọc code; không có API ngoài để gọi lỗi thật | **PASS (logic)** |
| 5 | STT thật (mic, `lang='vi-VN'`), TTS thật | Cần trình duyệt thật + mic + quyền | **NOT TESTED** |

### 3.5 Gesture — bật camera, nhận diện tay, cử chỉ, tắt camera, không quyền camera

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Phân loại cử chỉ (6 cử chỉ + 2 tay + xoay cổ tay + vùng hiệu chỉnh) | Chạy lại test P5: classifier (ổn định 4 frame, ngưỡng tin cậy, pinch→fist, mất tay), TwoHandWristTracker (zoom 2 tay, xoay cổ tay), vùng hiệu chỉnh, GestureActionController với Viewer giả (chọn/kéo/thả/zoom/xoay/đổi mode) | **PASS — 60 checks** |
| 2 | Bật camera, tắt camera, không quyền camera | Đọc code: `cameraController` + `gestureRecognition.initInner` (trạng thái loading-model → error rõ ràng khi thiếu file model / lỗi GPU → fallback CPU / lỗi WASM → fallback TS); `gesturePanel.setEngineStatus` hiển thị trạng thái + nút Bật/Tắt | **PASS (logic)** / camera thật **NOT TESTED** |
| 3 | MediaPipe nạp lười (chỉ khi bật cử chỉ) | QA tĩnh P8: dynamic import `vision_bundle.mjs` + `hand_landmarker.task` chỉ trong `initInner()` (gọi khi bật camera/demo); `import type` từ npm nên không có code runtime MediaPipe trong bundle chính (chỉ còn chuỗi URL vendor để dynamic import lúc chạy — đúng thiết kế); `https://` trong bundle = 0 | **PASS** |
| 4 | Nhận diện tay thật qua camera | Cần trình duyệt thật + webcam | **NOT TESTED** |

### 3.6 Backend — kết nối, mất kết nối, đồng bộ, lưu dữ liệu, offline/demo

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Kết nối / mất kết nối / đồng bộ outbox | Chạy lại test P7: LocalDemoBackend ping/save/load, offline → ping/save ok=false + outbox 2 mục + sync 0, online lại → sync 2 + báo cáo vào kho; HttpBackend qua server HTTP local thật (ping/save/load/404/server chết → ok=false, không throw) | **PASS — 79 checks** |
| 2 | Lưu dữ liệu (DataStore, migration, báo cáo, xuất file) | Chạy lại test P7: migration 1 lần + bản ghi hỏng bị bỏ qua, backup đủ, báo cáo CRUD, lịch sử 500 FIFO, outbox, settings mirror, reportBuilder (100%/thiếu CPU 78%/sai vị trí/lỗi kết nối), xuất JSON/Markdown/CSV + csvEscape + tên file | **PASS — 79 checks** |
| 3 | IndexedDB thật, download file thật, migration tiến trình cũ trên trình duyệt | Cần trình duyệt thật | **NOT TESTED** |
| 4 | HttpBackend với backend thật | Chưa có backend thật (chỉ test qua server HTTP local trong unit test); hợp đồng API `/api/health`, `/api/progress`, `/api/reports`, `/api/models/:id` đang chờ server thật | **NOT TESTED** |

### 3.7 Presentation / Demo Mode (§28, kiểm tra kèm §29)

| # | Mục kiểm tra | Cách kiểm chứng | Kết quả |
|---|---|---|---|
| 1 | Kịch bản trình chiếu 8 bước (4 mô hình), runner next/previous/auto/pause/stop | Chạy lại test P6: kịch bản đủ 8 bước + highlight theo assemblyOrder + caption; runner start/next/previous/stop/auto/pause/resume; bước complete chỉ phát sáng khi validation đạt | **PASS — 93 checks** |
| 2 | Demo Mode (robot 10 bước §28, pc/train/bridge 6 bước) | Chạy lại test P6: demo robot chạy xong finished, bước 9 mong đợi lỗi validation rồi sửa, dừng giữa chừng, bước voice thất bại → failed + dừng ngay; demo pc/train/bridge hoàn thiện → trình chiếu → tự chạy | **PASS — 93 checks** |
| 3 | Trình chiếu/demo trên trình duyệt thật (toàn màn hình, tự chạy, snapshot/khôi phục) | Cần trình duyệt thật | **NOT TESTED** |

---

## 4. Hiệu năng (§30) + tương thích

### 4.1 Kích thước bundle + thời gian build (đo thật trên PC)

| Chỉ số | Giá trị đo được |
|---|---|
| `npm run build` | **PASS, exit 0** — `tsc --noEmit` (0 lỗi TS) + vite build **7,53 s** (toàn lệnh `npm run build` ~21,3 s tính cả khởi động npm/tsc) |
| `dist/index.html` | 30.646 B (gzip 7,05 kB) |
| `dist/assets/index-Cnv4SxMW.js` | **887.971 B** (gzip 229,26 kB) — tăng 916 B so với Phase 7 (887.055 B) do code Phase 8 (try/catch + dispose helpers) |
| `dist/assets/index-C99utxe7.css` | 35.358 B (gzip 15,42 kB) |
| `dist/` tổng cộng | 28.708.665 B (~27,4 MB): MediaPipe wasm 2 bản (SIMD 9.502.124 B + non-SIMD 9.376.240 B) + `hand_landmarker.task` 7.819.105 B + font 440.236 B + JS/CSS ~0,92 MB |
| Số module vite transform | 68 |
| `npm install` | **Không chạy** (package.json chỉ đổi version + thêm script test, không đổi dependencies) |

### 4.2 Tối ưu đã làm (§30)

1. **Giải phóng GPU khi đổi mô hình — SỬA RÒ THẬT** (`src/viewer/Viewer.ts`,
   `buildScanPlane`): `scanGroup.clear()` chỉ gỡ con khỏi scene, KHÔNG dispose
   geometry/material — mỗi lần đổi mô hình rò 1 BoxGeometry + 1 EdgesGeometry +
   2 material. Đã thêm `disposeScanGroupChildren()` dispose trước khi `clear()`.
2. **`Viewer.dispose()` thêm `this.composer.dispose()`**: EffectComposer giữ 2
   render target full-size; trước đây chỉ dispose renderer → rò khi tạo/hủy Viewer.
3. **`disposeModel` dispose cả texture của material** (helper mới
   `disposeMaterial()`: duyệt các khe `map`, `emissiveMap`, `normalMap`,
   `roughnessMap`, `metalnessMap`, `alphaMap`, `aoMap`, `bumpMap`, `envMap`).
   Hiện mô hình chỉ dùng hình học thủ tục + màu, không có texture nào nên đây là
   phòng ngừa — không rò texture nào đang tồn tại.
4. **Báo lỗi tải tài nguyên rõ ràng** (`src/modules/applicationShell.ts`,
   `switchModel`): `definition.build()` / `viewer.loadModel()` lỗi thì bắt +
   toast `Không nạp được mô hình <tên>: <lý do>` / `Lỗi hiển thị mô hình <tên>:
   <lý do>` + log console, mô hình cũ còn nguyên trên màn hình (trước đây throw
   ra ngoài làm chết handler click/giọng nói/demo).
5. **Dọn comment cũ:** 4 file còn ghi "(thay stub Phase 1)" / "(không còn là
   TODO Phase 2)" trong comment đầu file (`aiConversation.ts`,
   `voiceCommandExecutor.ts`, `voiceRecognition.ts`, `holographicRendering.ts`)
   → sửa thành "Đã implement thật từ Phase 4/2". Sau dọn: grep
   `TODO|FIXME|stub` trong `src/` + `index.html` = 0 (QA tĩnh P8 kiểm tra mỗi
   lần chạy `npm test`).
6. **Không giảm polygon/texture:** không có chỗ nào quá nặng để giảm — mô hình
   dựng bằng hình học thủ tục, không texture; segment lớn nhất là
   `SphereGeometry(1, 28, 12)` (mái vòm cầu) và `CylinderGeometry(…, 24)` (cổ
   robot); các hình còn lại 10–20 segment. Không đổi số liệu hình học vì sẽ làm
   sai khác mô hình đã duyệt ở các phase trước.

### 4.3 Loading indicator + lazy loading (§30)

| Mục | Trạng thái |
|---|---|
| Lazy loading MediaPipe | **Đã có từ P5, xác minh lại ở P8** — QA tĩnh kiểm tra: dynamic import bundle vendor + model `.task` chỉ trong `initInner()` (khi bật camera/demo); `import type` từ npm nên bundle chính không chứa runtime MediaPipe; bundle chính 888 kB, `https://` = 0 |
| Loading indicator khi tải MediaPipe | **Đã có** — `gestureRecognition` đặt trạng thái `'Đang tải MediaPipe HandLandmarker (local)…'` trước khi nạp + kiểm tra HEAD file `.task` (404 → báo rõ đường dẫn); lỗi GPU → thử CPU; lỗi WASM → dùng bộ phân loại TS; mọi lỗi đều hiện rõ trong `gesturePanel` |
| Loading indicator khi đổi mô hình | **Không thêm spinner — có lý do ghi rõ:** đổi mô hình là build đồng bộ hình học thủ tục (không mạng, không tài nguyên ngoài, không có gì để "tải"); spinner không kịp vẽ trong lúc JS đồng bộ đang chạy. Thay vào đó Phase 8 thêm **báo lỗi rõ ràng** khi build/load thất bại (toast + console, §4.2 mục 4) và giữ nguyên mô hình cũ |
| Thông báo lỗi tải tài nguyên rõ ràng | **Đã có + bổ sung:** MediaPipe (404 model, GPU/CPU fallback, WASM fallback), backend (mọi lỗi mạng trả `{ ok:false, reason }`, không throw), switchModel (mới, §4.2 mục 4) |

### 4.4 FPS 45–60 trên máy demo

**NOT TESTED** — không đo được từ worker này (cần trình duyệt thật + render thật).
Hướng dẫn đo cho agent cha: mở `http://127.0.0.1:4173/` bằng Chrome/Edge →
DevTools (F12) → Rendering → bật **Frame Rendering Stats** (hoặc Performance →
record 10 s khi xoay/zoom/kéo + chạy tàu) → FPS phải giữ 45–60 khi xoay mô hình,
chạy animation tàu 350 km/h, bật bloom; nếu tụt dưới 45 thì tắt bloom trong Cài
đặt rồi đo lại để đối chiếu.

### 4.5 Tương thích + dọn dẹp

| Kiểm tra | Kết quả |
|---|---|
| `npm run build` pass (exit 0, không lỗi TS) | **PASS** (§4.1) |
| Preview WMI cổng 4173: trang chính 200 (30.646 B), đủ 21/21 marker giao diện (`id="viewport"`, `leftnav`, `bottom-toolbar`, `status-backend`, trang Báo cáo, trang Cài đặt, `Phase 7`…) | **PASS** |
| Bundle JS chính 200, đúng kích thước đĩa (887.971 B); CSS chính 200 (35.358 B) | **PASS** |
| Vendor qua HTTP 200: `vision_bundle.mjs` (139.955 B), `hand_landmarker.task` (7.819.105 B), `vision_wasm_internal.wasm` (9.502.124 B), `kineverse_core_bg.wasm` (54.117 B), `kineverse_core.js` (10.244 B) | **PASS** |
| Không tham chiếu CDN trong bundle | **PASS** — `cdn.jsdelivr\|cdnjs\|unpkg\|googleapis` = False; `https://` trong bundle = 0 lượt |
| Không TODO/stub phase 1–7 trong code | **PASS** — grep `TODO\|FIXME\|stub` trong `src/` + `index.html` = 0; `TODO Phase` / `BackendApiStub` trong bundle = False |
| Không lỗi import (kiểm tra tĩnh + build) | **PASS** — `tsc --noEmit` 0 lỗi (mọi import đều resolve); preview phục vụ đủ bundle/CSS/vendor 200 |
| Nhãn xuất file `Tải JSON` / `Tải Markdown` / `Tải CSV` | Có trong `dist/index.html` (đúng thiết kế Phase 7: nhãn tĩnh trong HTML, không nằm trong bundle JS) |
| File tạm trên PC | **Đã dọn** — không còn thư mục `.tmp-p*test`, không còn file `.ps1`/`.log` nào trong thư mục gốc project; file `p8-preview.ps1` tạm ở `C:\Users\LOQ\` đã xóa sau khi chạy; server preview đã tắt (cổng 4173 không còn listen) |
| `package.json` không BOM | **PASS** (QA tĩnh P8 kiểm tra byte đầu mỗi lần chạy `npm test`) |
| Chuỗi tiếng Việt trong bundle | **PASS** — kiểm tra trực tiếp trên đĩa bằng `Select-String -Encoding utf8`: `Không nạp được mô hình`, `Lỗi hiển thị mô hình`, `Chế độ demo local`, `Hoàn thiện mô hình` đều có |

**Ghi chú kiểm tra:** hai "MISSING" xuất hiện trong lần chạy script verify P8 đều
đã xác minh là **lỗi của script verify, không phải lỗi sản phẩm**: (a) `demo local`
báo MISSING vì script dùng `-SimpleMatch` cùng `[regex]::Escape` (dấu cách bị
escape thành `demo\ local` nên không khớp) — kiểm tra lại bằng `Chế độ demo
local` (không escape) thì **có** trong bundle; (b) `Tải JSON` báo MISSING trong
bundle JS là **đúng thiết kế** (nhãn tĩnh trong `dist/index.html`, đã xác nhận
có ở đó).

---

## 5. Lỗi đã tìm và sửa (Phase 8)

| # | Lỗi | Mức độ | Cách phát hiện | Cách sửa | File |
|---|---|---|---|---|---|
| 1 | **Rò GPU mỗi lần đổi mô hình:** `buildScanPlane` gọi `scanGroup.clear()` không dispose con cũ → rò BoxGeometry + EdgesGeometry + 2 material/lần đổi | Trung bình (rò tích lũy theo số lần đổi mô hình) | Đọc code `Viewer.ts` khi audit dispose (§30) | Thêm `disposeScanGroupChildren()` dispose trước `clear()` | `src/viewer/Viewer.ts` |
| 2 | **Thiếu dispose EffectComposer:** `Viewer.dispose()` không gọi `composer.dispose()` → rò 2 render target bloom khi hủy Viewer | Thấp (chỉ khi tạo/hủy Viewer) | Đọc code `Viewer.ts` khi audit dispose | Thêm `this.composer.dispose()` | `src/viewer/Viewer.ts` |
| 3 | **Thiếu báo lỗi khi nạp mô hình hỏng:** `switchModel` để `build()`/`loadModel()` throw ra ngoài → chết handler click/giọng nói/demo, không báo gì cho người dùng | Trung bình (đường lỗi) | Đọc code `applicationShell.ts` khi audit lỗi tải tài nguyên (§30) | try/catch + toast rõ ràng + giữ mô hình cũ; `currentModel` chỉ gán sau khi `loadModel` thành công | `src/modules/applicationShell.ts` |
| 4 | **Runner gộp lỗi `rootDir`:** `tsc` 1 file không import `src/` (phase8-qa-checks.ts) thì output ra `.tmp-p8test/phase8-qa-checks.js` thay vì `.tmp-p8test/scripts/...` → node `MODULE_NOT_FOUND`, `npm test` FAIL lần chạy đầu | Cao (chặn `npm test`) | Chạy `npm test` lần đầu: P3–P7 PASS, P8 FAIL `Cannot find module` | Thêm `--rootDir .` cho mọi phase trong runner (đường dẫn output thống nhất) | `scripts/run-all-logic-tests.ps1` (+ ghi chú `--rootDir .` trong header `phase8-qa-checks.ts`) |
| 5 | Comment cũ còn ghi "stub/TODO Phase 1–2" (4 file) gây nhiễu grep kiểm tra | Thấp (vệ sinh) | Grep `TODO Phase` theo yêu cầu §4 | Sửa wording thành "Đã implement thật từ Phase…" | `aiConversation.ts`, `voiceCommandExecutor.ts`, `voiceRecognition.ts`, `holographicRendering.ts` |

**Không có test nào hỏng do hồi quy** — P3–P7 giữ nguyên 433 checks PASS, không
sửa test cũ nào. `main.ts` cập nhật marker "Phase 6" → "Phase 8" (console log +
comment đầu file). `package.json` version 0.7.0 → 0.8.0 (không đổi dependencies,
không chạy `npm install`).

---

## 6. Lỗi / giới hạn còn tồn tại sau Phase 8

1. **Chưa kiểm chứng bằng trình duyệt thật** (xem NOT TESTED ở §3 + checklist §7)
   — đặc biệt: render/hightlight/bloom, tương tác chuột/kéo, STT/TTS/mic,
   camera/cử chỉ tay thật, IndexedDB thật + download file, presentation/demo
   toàn màn hình, FPS 45–60.
2. **HttpBackend chưa có backend thật** (kế thừa Phase 7 — chỉ test qua server HTTP
   local trong unit test; hợp đồng API `/api/health`, `/api/progress`,
   `/api/reports`, `/api/models/:id` đang chờ server thật).
3. **Thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất** (kế thừa
   Phase 7 — mở chế độ lắp ráp / Tách lớp / cầm kéo linh kiện lần đầu; fallback
   lần mở gần nhất).
4. **Cảnh báo `THREE_CJS_DEPRECATED`** khi chạy unit test Node (kế thừa Phase 7 —
   test script biên dịch CommonJS; chỉ là cảnh báo, exit 0, không ảnh hưởng
   build/test; sửa triệt để cần chuyển test sang ESM/tsx — ngoài phạm vi Phase 8).
5. **`dist/` ~27,4 MB, chủ yếu là MediaPipe** (2 bản wasm SIMD + non-SIMD
   ~18,9 MB + model 7,8 MB — thiết kế có sẵn của MediaPipe FilesetResolver,
   tự chọn bản phù hợp lúc chạy; xóa bản non-SIMD sẽ hỏng máy không hỗ trợ SIMD
   nên Phase 8 không đụng vào). Font local 440.236 B (2 họ font × 3 trọng số ×
   4 subset latin/latin-ext/vietnamese/thai, cả woff + woff2).
6. **Đo VRAM/GPU thật chưa làm** — sửa rò ở §5 mới chỉ kiểm chứng bằng đọc code
   + QA tĩnh (chuỗi dispose có trong bundle); cần DevTools → Performance →
   Memory / `renderer.info` để đo số geometry/material trước–sau khi đổi mô hình
   nhiều lần (xem §7).
7. **Đổi mô hình không có spinner** (quyết định có chủ đích, §4.3) — build đồng bộ
   hình học thủ tục nên spinner không kịp vẽ; đã bù bằng báo lỗi rõ ràng khi lỗi.
8. **Console output `npm test` qua SSH đôi lúc lỗi font tiếng Việt** ở vài dòng
   (hiện tượng truyền tải qua SSH, file log trên đĩa vẫn đúng) — không phải lỗi
   sản phẩm; log từng phase nằm trong file `.tmp-pNtest.log` tạm (đã xóa sau khi
   chạy) — muốn xem lại thì chạy lại `npm test`.

**Tuân thủ quy tắc cứng:** chỉ sửa file trong `D:\NCKH4cham0`; không secret trong
báo cáo/code; không mua dịch vụ; không phát sinh chi phí API; không thay đổi
quyết định kiến trúc D1–D4; không xóa test để cho pass.

---

## 7. Checklist kiểm tra bằng trình duyệt thật (cho agent cha / chủ dự án)

Chạy `npm run preview` (cổng 4173) rồi mở `http://127.0.0.1:4173/` bằng
Chrome/Edge. Mỗi mục: PASS/FAIL + ghi chú.

### 7.1 Rendering + Viewer

- [ ] Trang tải lên, không trắng trang, console (F12) không có lỗi đỏ.
- [ ] Đủ 4 nhóm trong Thư viện mô hình; bấm "Xem trước" / "Bắt đầu lắp ráp" từng
      nhóm đều hiện đúng mô hình 3D (tàu / robot / cầu Rồng / PC).
- [ ] Xoay 360° (kéo chuột trái), zoom (lăn chuột), pan (chuột phải) mượt;
      Reset camera về đúng góc nhìn; 6 góc nhìn đặt sẵn (trước/sau/trái/phải/
      trên/dưới) đúng.
- [ ] Click chọn từng linh kiện → highlight xanh dương + viền cam; linh kiện còn
      lại cyan mờ + viền cyan; panel thông tin linh kiện hiện đúng tên/mô tả.
- [ ] Bật/tắt hologram (bloom) + chế độ xem thực (màu thật) đều đổi hình đúng;
      hiệu ứng Quét chạy qua mô hình; chạy tàu lên 350 km/h + vệt luồng khí.
- [ ] Đổi mô hình 10 lần liên tiếp → DevTools → Performance → Memory: số
      geometry/material không tăng vô hạn (kiểm chứng sửa rò §5 mục 1); mở
      `renderer.info` (nếu có) đối chiếu.
- [ ] FPS: DevTools → Rendering → Frame Rendering Stats (hoặc Performance record
      10 s khi xoay + chạy tàu) → giữ **45–60 FPS**; thử tắt bloom rồi đo lại để
      đối chiếu.

### 7.2 Assembly

- [ ] Tách lớp → các linh kiện tách ra theo thứ tự; kéo 1 linh kiện tới đích →
      ghost wireframe hiện đúng màu (lục = đúng, vàng = gần đúng, đỏ = sai);
      thả đúng → linh kiện khớp vào vị trí + cập nhật tiến độ.
- [ ] Lắp sai vị trí/góc/thứ tự → báo lỗi rõ + hướng dẫn sửa; lắp đủ → bấm
      "HOÀN THIỆN MÔ HÌNH" → phát sáng xanh dương + banner hoàn thành + báo cáo
      tự tạo trong trang Báo cáo.
- [ ] Tải lại trang → tiến độ lắp đã lưu còn nguyên (localStorage
      `spacemotion.progress.v1`).

### 7.3 Voice (Chrome, mic + quyền)

- [ ] Bấm mic → nói "Phóng to CPU" / "Xoay mô hình 360 độ" / "Chọn cánh tay
      robot" / "Kiểm tra lắp ráp" → thực hiện đúng; nói câu không hiểu → trả lời
      "không hiểu" + gợi ý mẫu câu (không bịa).
- [ ] Trình duyệt không hỗ trợ / chưa cấp quyền mic → báo lỗi rõ, app vẫn chạy.
- [ ] TTS đọc trả lời AI (nếu bật); hỏi về linh kiện → trả lời từ dữ liệu thật
      (tên, thứ tự lắp, kết nối), không bịa thông số.
- [ ] **Mic luôn mở (Phase 13):** tải trang → nút Mic trên topbar (cạnh pill chế
      độ) hiện rõ "Mic tắt" + chấm xám, không cần mở menu/panel nào; bấm một lần
      → trình duyệt hỏi quyền micro → cho phép → chấm đỏ nhấp nháy + chữ "Đang
      nghe"; nói "Phóng to CPU" rồi ngay sau đó "Xoay 360 chậm" mà KHÔNG bấm
      lại → cả hai lệnh đều chạy; đang nói → chấm đỏ nháy nhanh + dòng "Đang
      nghe: …" hiện transcript tạm trong panel AI.
- [ ] **Mic luôn mở — đổi chế độ/mô hình (Phase 13):** đang nghe thì chuyển mô
      hình (tàu → PC), đổi chế độ xem/lắp ráp, mở/đóng panel AI → mic vẫn mở,
      chấm đỏ vẫn "Đang nghe", nói lệnh vẫn chạy.
- [ ] **Mic luôn mở — tắt + lỗi (Phase 13):** bấm lại nút Mic (topbar hoặc
      trong panel AI) → chấm xám + "Mic tắt", nói tiếp không chạy lệnh nào;
      từ chối quyền micro → panel AI báo rõ cách mở quyền (biểu tượng
      micro/khóa trên thanh địa chỉ → "Cho phép micro"), nút về "Mic tắt" +
      chấm hổ phách, KHÔNG tự bật lại; mất mạng → tự thử lại rồi báo lỗi rõ.
- [ ] **Giọng nói fuzzy + hỏi lại (Phase 14):** nói không dấu "xoay 360 cham" /
      "phong to se pe u" / "lam on xoay mo hinh 360 do" → app hiểu đúng lệnh
      (xoay chậm 360° / phóng to / xoay 360°); nói câu nghe nhầm rõ ràng với độ
      tin cậy thấp → app KHÔNG chạy lệnh đoán mò mà hỏi "Mình nghe là '…' — bạn
      có ý nói <lệnh>?" kèm nút bấm một chạm → bấm nút thì lệnh chạy; panel AI
      luôn hiện "Bạn vừa nói: … — độ tin cậy N%" (cả câu tạm) và nhật ký 5 câu
      đã nghe gần nhất kèm kết quả (đã thực thi / đã hỏi lại / không hiểu).

### 7.4 Gesture (Chrome/Edge, webcam + quyền)

- [ ] Bấm "Bật camera" → dòng trạng thái hiện "Đang tải MediaPipe
      HandLandmarker (local)…" rồi chuyển sang đang chạy; khung preview hiện tay
      + skeleton; từ chối quyền camera → báo lỗi rõ, app vẫn chạy.
- [ ] Bàn tay mở → chọn; chụm ngón → kéo linh kiện theo tay; mở tay → thả;
      nắm tay → giữ; 2 ngón → đổi chế độ công cụ; 2 tay mở rộng/thu hẹp → zoom;
      xoay cổ tay → xoay mô hình.
- [ ] "Tay giả lập (demo)" chạy được khi không có webcam, có nhãn demo rõ ràng.
- [ ] **Vùng dwell 2 giây (Phase 14):** bật camera → preview + khung 3D hiện
      khung nét đứt hổ phách "Đặt tay vào khung 2 giây để kích hoạt"; giơ tay
      vào khung → vòng tiến độ quanh tâm tay đầy dần 0→2 s (khung chuyển cyan,
      đếm ngược); đủ 2 s → khung xanh lá "Đã kích hoạt — cử chỉ sẵn sàng" rồi
      mới dùng được cử chỉ; trước 2 s, mọi cử chỉ đều bị bỏ qua (vẫy tay ngoài
      khung/không giữ đủ 2 s không làm gì); tay rời khung quá ~1 s → khóa lại,
      phải giữ lại đủ 2 s.
- [ ] **Vuốt xoay (Phase 14):** sau khi đã kích hoạt, bàn tay mở vuốt nhanh
      sang phải → mô hình xoay sang phải, vuốt trái → xoay trái, vuốt càng
      nhanh xoay càng nhanh; dừng tay → mô hình trớn chậm dần rồi dừng (không
      dừng đột ngột); màn hình hiện mũi tên cong + tốc độ °/s khi đang vuốt;
      vuốt chậm vẫn là xoay camera như trước; đang chụm ngón kéo linh kiện
      thì vuốt không xoay mô hình; modal hướng dẫn đủ 9 cử chỉ (có "Vuốt
      ngang (bàn tay mở)").
- [ ] Tắt camera → preview dừng, trạng thái về "Cử chỉ tay đang tắt."

### 7.5 Backend / Báo cáo / Cài đặt

- [ ] Trang Báo cáo: dòng trạng thái kho ghi "IndexedDB" + pill topbar
      "Demo local · IndexedDB"; lắp PC đủ rồi Hoàn thiện → báo cáo tự tạo xuất
      hiện trong "Báo cáo đã lưu".
- [ ] Bấm "Tải JSON" / "Tải Markdown" / "Tải CSV" → file tải về đúng nội dung
      (JSON parse được, Markdown có tên mô hình + 100%, CSV đủ 9 dòng linh kiện
      PC); tải lại trang → báo cáo đã lưu còn nguyên.
- [ ] DevTools → Application → IndexedDB → `spacemotion-db` có dữ liệu.
- [ ] Cài đặt: nhập URL backend sai → "Kiểm tra kết nối" → báo lỗi rõ + app vẫn
      chạy offline; nút "Xóa toàn bộ dữ liệu local" (xác nhận 2 lớp) → tải lại
      trang trắng dữ liệu demo.

### 7.6 Presentation / Demo

- [ ] Chế độ thuyết trình: chạy kịch bản 8 bước tự động (tàu/robot/cầu/PC),
      next/previous/pause/stop đúng; thoát trình chiếu → camera + trạng thái
      khôi phục.
- [ ] Demo Mode: chạy demo robot 10 bước (§28) qua VoiceAssistant thật, bước 9
      lắp sai rồi sửa đúng, bước 10 hoàn thiện → trình chiếu → tự chạy.

---

## 8. File thay đổi trong Phase 8

| File | Thay đổi |
|---|---|
| `scripts/run-all-logic-tests.ps1` | **Mới** — runner gộp P3–P8, chạy bằng `npm test` |
| `scripts/phase8-qa-checks.ts` | **Mới** — 30 check QA tĩnh (P8) |
| `package.json` | version 0.8.0 + script `test` (không đổi dependencies, không BOM) |
| `src/viewer/Viewer.ts` | Sửa rò scanGroup + `composer.dispose()` + `disposeMaterial()` (kèm texture) + ghi chú Phase 8 |
| `src/modules/applicationShell.ts` | `switchModel` try/catch + toast lỗi nạp/hiển thị mô hình |
| `src/modules/aiConversation.ts`, `voiceCommandExecutor.ts`, `voiceRecognition.ts`, `holographicRendering.ts` | Dọn comment cũ "stub/TODO Phase 1–2" |
| `src/main.ts` | Marker "Phase 6" → "Phase 8" |
| `KET_QUA_KIEM_THU.md` | **Mới** — file này |
| `TIEN_DO_TRIEN_KHAI.md` | Thêm §Phase 8 DONE + cập nhật bảng trạng thái + bảng file |
| `KIEN_TRUC_SPACEMOTION_WEB.md` | Thêm §15 Phase 8 (test runner, tối ưu dispose, QA tĩnh) |

---

## 9. Phase 10 — Presentation polish & AI/gesture upgrade (08/12/2026 ~10:45, v1.1.0)

### 9.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 526 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 30, **P10 mới: 63**), exit 0 |
| `npm run build` | **PASS** — exit 0, vite build 6,56 s |
| Preview 4173 (WMI, PID 8116) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 33.532 B |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.0.0 → 1.1.0 trong `phase8-qa-checks.ts` (lỗi duy nhất ở lần chạy đầu là do check cũ còn ghi 1.0.0; đã sửa đúng, không xóa test) |

**Phase 10 test mới (63 checks)** — `scripts/phase10-logic-test.ts`:
parser liệt kê linh kiện 12 cách nói + 2 phân biệt thiếu/liệt kê; parser xoay chậm
8 (360 chậm, chậm một vòng, chậm sang trái, xoay chậm, quay 360, quay chậm một vòng,
dừng xoay/quay, quay lại = reset); cách nói tự nhiên 7 (bấm/nhấn vào, zoom vào/ra,
tách ra, cho tàu chạy đi, làm xong mô hình); rotation timing 6; validation 4
(xoay chậm hợp lệ, dừng khi đang xoay hợp lệ, dừng khi không chạy bị từ chối,
liệt kê khi chưa mở mô hình bị từ chối); executor 4 (xoay chậm gọi đúng context +
báo "chậm", xoay thường không báo "chậm", dừng khi đang xoay, liệt kê trả tên thật);
describeAction 2; gesture guide 10 (đủ 7 mục, ánh xạ đúng 7 cử chỉ/hành vi, không
tay → null); hồi quy Phase 4: 5.

### 9.2 Real-browser — baseline trước Phase 10 (08/12 ~09:15, agent cha thực hiện)

Trang đã mở sẵn bằng Chrome của chủ dự án, kiểm tra trong tab "SpaceMotion Web
Edition — Bàn hologram 3D": **PASS** — trang tải đầy đủ, 8 mục nav, 4 nhóm/35 linh
kiện, bấm toa giữa → panel cập nhật "Toa giữa", Tách lớp 12/13→0/13, Chạy tàu
0→350 km/h kèm vệt luồng khí, lắp lại 13/13. **Console DevTools CHƯA đọc được
trực tiếp** (trình duyệt tự động không mở được DevTools; bằng chứng gián tiếp:
Registry OK, không lỗi tham chiếu, không CDN). Giọng nói thật, cử chỉ thật, FPS,
persistence **vẫn NOT TESTED**.

### 9.3 Chưa kiểm chứng (Phase 10 — cho agent cha)

- [ ] Hero Dashboard + thẻ mô hình SVG + thanh tiến độ hiển thị đúng trên trình
      duyệt thật; 3 nút hero (Bắt đầu trình chiếu / Chạy demo Robot / Hướng dẫn
      cử chỉ) chạy đúng.
- [ ] Modal "Hướng dẫn cử chỉ tay" mở được từ cả 3 nơi (nút ? trên khung 3D,
      panel cử chỉ, Cài đặt); 7 mục đúng nội dung; nút Bật camera + Phóng to
      preview hoạt động; live feedback highlight đúng cử chỉ khi camera bật.
- [ ] Chế độ trình chiếu: chấm tiến độ 8 bước hiển thị đúng; chú thích to hơn khi
      đang trình chiếu.
- [ ] AI bằng mic thật: nói "Có những linh kiện nào trong này?" → trả danh sách
      tên thật; nói "Xoay 360 chậm" → mô hình xoay chậm một vòng (~6 giây);
      nói "Dừng lại" giữa chừng → dừng ngay.
- [ ] Camera thật (laptop tích hợp, đã bật lại ~09:50 ngày 08/12): demo đủ 7 cử
      chỉ theo `docs/HUONG_DAN_DEMO_CU_CHI.md`.

## 10. Phase 11 — Gesture demo upgrade + giao diện tối giản (08/12/2026 ~11:30, v1.2.0)

### 10.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 565 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 30, P10: 63, **P11 mới: 39**), exit 0 |
| `npm run build` | **PASS** — exit 0, vite build 6,76 s, 71 modules (bundle `index-DTxjdkXp.js`, CSS `index-C82fk0Ah.css`) |
| Preview 4173 (WMI, PID 21480) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 35.374 B, đúng bundle mới; không có server lạ trên 4174 |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.1.0 → 1.2.0 trong `phase8-qa-checks.ts` (lỗi duy nhất ở lần chạy đầu là do check cũ còn ghi 1.1.0; đã sửa đúng, không xóa test) |

**Phase 11 test mới (39 checks)** — `scripts/phase11-logic-test.ts`:
Shaka 11 (tay tổng hợp SHAKA đủ 21 điểm, ổn định sau 4 frame → `shaka`/`SHAKA`/conf ≥ 0,6,
2 frame chưa chốt, 5 phủ định — bàn tay mở/nắm tay/chỉ 1 ngón/chụm ngón/hai ngón đều
không nhầm thành Shaka, sự kiện REASSEMBLE đúng 1 lần, giữ tay không lặp, nhãn Việt);
nắm tay → xòe 5 ngón 5 (tách đúng 1 lần, giữ tay mở không tách thêm, đã tách rồi không
tách, chụm ngón → mở tay không tách, nắm tay kéo rồi mở tay → thả + tách 1 lần);
Shaka lắp ráp 3 (đang tách lớp lắp đúng 1 lần, giữ Shaka không lặp, đã lắp xong không
lắp); điểm trỏ 5 (trỏ trúng → raycast + hover + trạng thái hover, trỏ trống → hover null
+ mặc định, không tay → ẩn, ngoài vùng → ẩn, đang kéo → grab không đổi hover);
guide 4 (đủ 8 mục, mục Shaka đúng nội dung Việt, live feedback ánh xạ đúng `shaka`,
nhãn tách toàn bộ ánh xạ đúng `open-palm`); OverlayManager 11 (mở menu, mở drawer tự
đóng menu, mở lại không đổi, đóng cái không mở → false, toggle đóng/mở, Esc, closeAll).

**Hồi quy:** Phase 5 fake viewer thêm `pickComponentAtNormalized`/`setHoverComponent`
(60 checks vẫn PASS); Phase 10 guide 7→8 mục (63 checks vẫn PASS).

**Lỗi tìm được trong lúc làm Phase 11 (đã sửa, có test/bằng chứng):**
- `src/modules/Viewer.ts` là bản duplicate do scp nhầm đường dẫn (không file nào
  import, lại import `./LabEnvironment` không tồn tại trong `modules/`) → `tsc` lỗi
  + `Viewer` thật thiếu 2 method cho điểm trỏ. Đã xóa bản duplicate, áp đúng sửa
  vào `src/viewer/Viewer.ts`; build lại PASS.
- Audit `[hidden]` bắt được 2 lỗi cùng họ còn sống: banner hoàn thiện luôn hiện
  (`.completion-banner{display:flex}` thắng `[hidden]`) và chữ "Camera chưa bật" đè
  lên preview khi camera chạy (`.gesture-preview-empty{display:flex}` thắng
  `[hidden]`). Đã thêm guard `[hidden]{display:none}` cho 6 class
  (`.completion-banner`, `.presentation-bar`, `.ai-panel`,
  `.gesture-preview-empty`, `.stat-grid`, `.recent-list`).
- Lần build đầu còn lỗi `openMenu` thừa (không ai gọi, `noUnusedLocals`) — đã bỏ hàm.

### 10.2 Chưa kiểm chứng (Phase 11 — cho agent cha)

- [ ] Giao diện tối giản trên trình duyệt thật: mở trang → chỉ thấy khung 3D toàn màn
      hình + topbar gọn + thanh lõi 5 nút (không panel phải, không thanh công cụ dài);
      Dashboard chỉ 4 thẻ mô hình (tên + số linh kiện, không badge/mô tả/tiến độ).
- [ ] Menu overlay: bấm ☰ Menu → nav 8 mục + trạng thái + "Chi tiết linh kiện" hiện
      dạng drawer trái; chọn mục → chuyển view + menu tự đóng; bấm ra ngoài / Esc đóng.
- [ ] Drawer phải: bấm **Cử chỉ** trên thanh lõi → drawer mở ở panel cử chỉ; bấm
      **Chi tiết linh kiện** trong menu → drawer mở ở panel Thuộc tính; nhấn vào
      linh kiện trong khung 3D → drawer tự mở ở panel Thuộc tính; đóng bằng nút
      Đóng ✕ / bấm ra ngoài / Esc.
- [ ] Cài đặt overlay: menu → Cài đặt → form hiện dạng modal giữa màn hình; nút Đóng
      / bấm ra ngoài / Esc → quay lại đúng view trước đó; đổi cài đặt vẫn lưu/áp dụng.
- [ ] Thanh lõi: **Tách lớp** ↔ **Lắp ráp** đổi chữ đúng theo trạng thái (kể cả khi
      tách/lắp bằng nút trong drawer, bằng cử chỉ, bằng trình chiếu); **Chạy tàu**
      đổi chữ đúng (Chạy tàu/Dừng tàu); **Trình chiếu** vào đúng Presentation Mode;
      **AI** mở/đóng panel AI; **Cử chỉ** mở drawer ở panel cử chỉ.
- [ ] Điểm trỏ tay (camera thật): bật camera, giơ tay → vòng phát sáng + chấm tròn
      theo tay trong khung 3D; trỏ trúng linh kiện → linh kiện highlight; đang kéo
      (chụm/nắm) → vòng chuyển cam; bỏ tay khỏi khung hình → vòng biến mất.
- [ ] Nắm tay → xòe 5 ngón (camera thật): mô hình đang lắp xong → tách toàn bộ 1 lần;
      giữ tay mở không tách thêm; mô hình đã tách rồi thì không tách nữa.
- [ ] Shaka (camera thật): mô hình đang tách lớp → giơ Shaka (chỉ cái + út) → lắp ráp
      lại toàn bộ 1 lần; mô hình đã lắp xong thì không lắp lại; modal hướng dẫn đủ
      8 mục, mục Shaka đúng nội dung, live feedback highlight đúng mục khi giơ Shaka.
- [ ] Tay giả lập: chu kỳ demo 11 giây (có Shaka ở cuối) chạy đúng — tách rồi lắp lại.
- [ ] Banner hoàn thiện không còn hiện khi chưa hoàn thiện (lỗi `[hidden]` đã sửa);
      chữ "Camera chưa bật" biến mất khi camera chạy.
- [ ] Vào trình chiếu khi menu/drawer đang mở → overlay tự đóng, chỉ còn khung 3D +
      thanh trình chiếu; thoát trình chiếu → quay lại đúng trạng thái trước đó.


---

## 11. Phase 12 — Magnetic auto-snap + pill chế độ + sửa drawer tự mở (08/12/2026 ~12:30, v1.3.0)

### 11.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 617 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 30, P10: 63, P11: 39, **P12 mới: 52**), exit 0 |
| `npm run build` | **PASS** — exit 0 (lần đầu FAIL 1 lỗi tsc `isDemoRunning` thừa sau khi bỏ auto-open drawer — đã bỏ hàm, build lại PASS; bundle `index-D37HTR5e.js` 912.790 B, CSS `index-DPlyj_tz.css`) |
| Preview 4173 (WMI, PID 10656) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 35.712 B, đúng bundle mới; không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: JS chứa mode-pill/snapPulse/guide/dblclick/"Trình chiếu"/"Cử chỉ tay"/"Đã tách lớp"/socket, CSS chứa `.mode-pill` + guard `.speed-pill[hidden]`, HTML chứa `btn-details` |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.2.0 → 1.3.0 trong `phase8-qa-checks.ts` (lỗi duy nhất ở lần chạy đầu là do check cũ còn ghi 1.2.0; đã sửa đúng, không xóa test) |

**Phase 12 test mới (52 checks)** — `scripts/phase12-logic-test.ts` (dữ liệu registry thật):
magnetic socket 3, lực hút 6 (lerp đúng hệ số 0,35 — quãng còn lại 65%), snap đúng vị trí 4,
socket không tương thích 4 (wrong-target → không hút, guide line đỏ), xung xác nhận 3
(1 → 1,18 → 1 trong 450 ms), mode pill 9 (5 nhãn Việt + 5 màu riêng + 5 mức ưu tiên),
tiến độ/hint/tốc độ 9 ("Đã lắp 8/13", hint riêng từng chế độ, tốc độ chỉ hiện khi tàu chạy),
drawer policy 11 (select/drag/gesture-point/gesture-drag không mở; details-button/
double-click/menu-nav/gesture-button mở; nút "Chi tiết" chỉ bật khi có chọn).

**Lỗi tìm được trong lúc làm Phase 12 (đã sửa, có test/bằng chứng):**
- Phase 12 TSC FAIL lần đầu: narrowing của `dragged` (kết quả `.find`) mất khi dùng
  trong closure `findPosFor` — đã sửa bằng biến trung gian `foundDragged` + gán kiểu rõ.
- `npm run build` FAIL lần đầu: `isDemoRunning` thừa sau khi bỏ khối auto-open drawer
  (`noUnusedLocals`) — đã bỏ hàm.
- Relaunch preview lần đầu gọi `start-preview.ps1` trực tiếp (foreground) nên SSH kẹt
  ở `npm run preview` — đã kill session đó và relaunch lại đúng bằng WMI
  (`restart-preview-clean.ps1`).

**Lưu ý hồi quy:** mục checklist §10.2 "nhấn vào linh kiện trong khung 3D → drawer
tự mở ở panel Thuộc tính" nay **hết hiệu lực** (Phase 12 bỏ tự mở theo phản hồi của
chủ dự án) — xem §11.2 thay cho mục đó.

### 11.2 Chưa kiểm chứng (Phase 12 — cho agent cha)

- [ ] Magnetic snap trên trình duyệt thật: kéo linh kiện → marker xanh lá hiện ở mọi
      socket tương thích, socket gần nhất to/sáng hơn; guide line nối tới socket gần
      nhất (lục khi snap được, cyan khi đang hút, đỏ khi gần socket sai); trong bán
      kính hút linh kiện bị kéo mượt về đích (không nhảy); thả trong ngưỡng → khớp
      đúng vị trí + xung xác nhận ngắn; kéo tới gần socket sai → đỏ, không snap.
- [ ] Pill chế độ trên trình duyệt thật: topbar luôn thấy pill chế độ (nhãn + màu
      đúng: Xem mô hình cyan / Lắp ráp cam / Đã tách lớp tím / Trình chiếu lục /
      Cử chỉ tay hồng) + "Đã lắp x/13" cập nhật khi lắp/tháo; hint bar dưới khung 3D
      đổi nội dung theo chế độ; chip "Tốc độ: 0 km/h" không còn hiện khi tàu đứng yên,
      chỉ hiện khi tàu đang chạy.
- [ ] Drawer không tự mở trên trình duyệt thật: nhấn chọn linh kiện (chuột, danh sách,
      cử chỉ trỏ) hoặc kéo linh kiện → chỉ highlight, drawer KHÔNG mở; bấm nút
      **"Chi tiết"** ở topbar (disable khi chưa chọn, bật khi có chọn) → drawer mở ở
      panel Thuộc tính; **nhấn đúp** vào linh kiện → drawer mở; Esc vẫn đóng drawer.
- [ ] Gizmo kéo (TransformControls) cũng hiện marker socket + guide line như kéo chuột.

---

## 12. Phase 13 — Mic luôn mở + chấm đỏ (08/12/2026 ~15:25, v1.4.0)

### 12.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 706 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 30, P10: 63, P11: 39, P12: 52, **P13 mới: 89**), exit 0 |
| `npm run build` | **PASS** — exit 0, `tsc --noEmit && vite build`, 75 modules, bundle `index-DfA3rfNG.js` 920.112 B, CSS `index-Bsbvh1YB.css` 43.106 B |
| Preview 4173 (WMI, PID 11536) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 37.431 B, đúng index.html mới; không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: JS chứa `btn-mic-always`/`mic-dot-hearing`/"Đang nghe"/"Mic tắt"/"Mic lỗi"/"thanh địa chỉ"/`ai-hearing`, CSS chứa `.mic-dot-live` + `.mic-dot-hearing` + guard `.ai-hearing[hidden]`, HTML chứa `btn-mic-always`/`mic-dot-top`/`ai-hearing`/`v1.4.0`/"Mic tắt" |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.3.0 → 1.4.0 trong `phase8-qa-checks.ts` (không xóa test) |

**Phase 13 test mới (89 checks)** — `scripts/phase13-logic-test.ts` (phiên recognition giả, không cần trình duyệt/micro thật):
máy trạng thái 14 (off → starting → listening → off; bật lại không mở phiên mới; onend sau tắt không khởi động lại; tắt lại không lỗi; onend khi bật tự mở phiên mới; phiên cũ bị bỏ qua; onend phiên hiện tại mở phiên thứ 4), interim/hearing 7 (interim → hearing; lặng → listening; final → onFinal + listening; sau final vẫn listening; 3 câu cuối theo thứ tự kể cả sau tự khởi động lại), từ chối quyền 12 (not-allowed + service-not-allowed → error/kind denied/hướng dẫn thanh địa chỉ/mic TẮT/không vòng lặp/bấm lại mở được), không hỗ trợ 4, thử lại 18 (no-speech + network: thử lại 3 lần backoff rồi error retryable + hướng dẫn bấm lại nút Mic; hết lượt không mở thêm phiên), tắt giữa backoff 3, audio-capture 3 (error ngay, kind device, không thử lại), chấm đỏ 21 (5 trạng thái × màu/nhịp/chữ/class + hearing nháy nhanh hơn listening), dispatch thật 8 (xoay 360 chậm → rotateModel; chọn mũi tàu → select; liệt kê linh kiện → get_assembly_status done + trả lời có tên thật "Mũi tàu"; dừng lại → stopAnimation; 4 câu → 4 lệnh trong lịch sử).

**Lỗi tìm được trong lúc làm Phase 13 (đã sửa, có test/bằng chứng):**
- Test lần đầu FAIL 1 check: `emitEnd` lần 2 gọi trên phiên cũ (đã bị thay) — implementation đúng là bỏ qua phiên cũ; đã sửa test (gọi `emitEnd` trên phiên hiện tại + thêm check phiên cũ bị bỏ qua), chạy lại PASS 89/89.
- Lần kiểm tra bundle đầu bằng `Get-Content` mặc định (ANSI) báo sai "không có 'Đang nghe'/'Mic tắt'" — nguyên nhân là đọc file UTF-8 bằng sai encoding; đã đọc lại bằng `[System.IO.File]::ReadAllText(..., UTF8)` → đủ marker.

**Lưu ý hồi quy:** không sửa `VoiceAssistant.handleText`/`toggleListening` (đường lệnh một lần cũ còn nguyên, chỉ không còn nút nào gọi nó — panel AI + demo giờ gọi mic luôn mở); `prepareDemo` nay bật mic luôn mở thay cho one-shot; `dispose()` tắt mic khi đóng app; file thừa ở gốc (`main.ts`, `style.css`) vẫn còn, không đụng tới.

### 12.2 Chưa kiểm chứng (Phase 13 — cho agent cha)

- [ ] Nút mic luôn mở trên trình duyệt thật: tải trang → nút Mic trên topbar hiện rõ ngay cạnh pill chế độ (biểu tượng mic + chấm xám + chữ "Mic tắt"), không cần mở menu/panel/Cài đặt; bấm một lần → trình duyệt hỏi quyền micro → cho phép → chấm đỏ nhấp nháy + chữ "Đang nghe".
- [ ] Nghe liên tục trên trình duyệt thật: nói "Phóng to CPU" rồi ngay sau đó "Xoay 360 chậm" mà KHÔNG bấm lại → cả hai lệnh đều chạy; đang nói → chấm đỏ nháy nhanh + sáng hơn, dòng "Đang nghe: …" hiện transcript tạm trong panel AI; lặng một lúc → chấm về nháy chậm, mic vẫn mở (tự mở phiên mới sau onend).
- [ ] Mic sống qua đổi chế độ/mô hình trên trình duyệt thật: đang nghe thì chuyển mô hình, đổi chế độ xem/lắp ráp, mở/đóng panel AI, chạy demo → mic vẫn mở, nói lệnh vẫn chạy.
- [ ] Tắt + lỗi trên trình duyệt thật: bấm lại nút Mic (topbar hoặc panel AI) → chấm xám + "Mic tắt"; từ chối quyền micro → panel AI báo rõ cách mở quyền, nút về TẮT + chấm hổ phách, không tự bật lại; mất mạng → tự thử lại rồi báo lỗi rõ; trình duyệt không hỗ trợ (Firefox) → báo dùng Chrome/Edge.

---

## 13. Phase 14 — Giọng nói fuzzy + hỏi lại khi tin cậy thấp + vùng dwell 2 giây + vuốt xoay (08/12/2026 ~19:35, v1.5.0)

### 13.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 812 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 35, P10: 63, P11: 39, P12: 52, P13: 89, **P14 mới: 101**), exit 0 |
| `npm run build` | **PASS** — exit 0, `tsc --noEmit && vite build`, 75 modules, bundle `index-Cqc7qlcJ.js` 936.131 B, CSS `index-CvgJXe3g.css` 44.98 kB |
| Preview 4173 (WMI, PID 6028) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 39.174 B, đúng index.html mới; không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: HTML chứa `index-Cqc7qlcJ.js`/`ai-suggestion`/`gesture-dwell-overlay`/`v1.5.0`, JS chứa `gesture-dwell-overlay`/`swipe-rotate`/"Bạn vừa nói"/"Mình nghe là"/"Đã kích hoạt"/"độ tin cậy"/"Đặt tay vào khung" (đọc UTF-8) |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.4.0 → 1.5.0 trong `phase8-qa-checks.ts`; cập nhật số mục hướng dẫn 8 → 9 trong test Phase 10/11 theo tính năng mới (không xóa test) |

**Phase 14 test mới (101 checks)** — `scripts/phase14-logic-test.ts` (không cần trình duyệt/mic/camera thật):
levenshtein 6 (khoảng cách đúng, "xoai"/"xoay" = 1, chuỗi rỗng); fuzzy 12 (không dấu "xoay 360 cham" → xoay chậm 360°, nghe nhầm "xoai"/"soay" → xoay, từ đệm "lam on"/"giup toi"/"hay" bị bỏ, alias "mo to"/"cham vao"/"quay vong"/"chay di", hòa khoảng cách thì không sửa, "phong to se pe u" không bịa linh kiện — fallback zoom mô hình có sẵn); lệnh cũ 2 (40+ mẫu Phase 4 + 63 checks Phase 10 không đổi); tin cậy thấp 9 (confidence < 0,5 → hỏi thay vì thực thi; bấm xác nhận → thực thi + lật log thành đã thực thi, không ghi đúp; không có gợi ý → không hiểu; confidence cao/null vẫn chạy như trước); nhật ký đã nghe 4 (giữ tối đa 5, ghi đúng kết quả executed/asked/not-understood); plumbing confidence 2 (`ContinuousVoice.onFinal` truyền confidence, `VoiceAssistant.handleText` nhận đúng); dwell 9 (giữ trong khung đủ 2 s → mở khóa; rời khung reset tiến độ; rời sau mở khóa quá grace 1 s → khóa lại; khóa thì mọi cử chỉ bị bỏ qua kể cả chụm ngón kéo); siết nhận diện 4 (ngưỡng MediaPipe 0,7/0,7/0,6 + classifier 0,65, bỏ tay < 70% trong khung, ưu tiên tay tin cậy nhất); vuốt xoay 14 (tracker: phải/trái đúng chiều, nhanh = góc lớn/nhanh, trớn decay theo hàm mũ, dưới ngưỡng không xoay; controller: vuốt nhanh xoay mô hình, vuốt chậm vẫn orbit camera, chụm ngón kéo không xoay, chưa dwell thì không xoay, trớn tiếp tục sau khi tay rời khung).

**Lỗi tìm được trong lúc làm Phase 14 (đã sửa, có test/bằng chứng):**
- Test Phase 10/11 FAIL do pin 8 mục hướng dẫn — tính năng mới thêm cử chỉ thứ 9 (vuốt xoay) nên cập nhật số pin lên 9 trong cả hai file test (không xóa check, chỉ đổi số lượng kỳ vọng + thêm id `swipe-rotate` vào danh sách).
- Build FAIL 2 lỗi TS: biến `lastFrameMs` khai mà không đọc (đã xóa biến + các lần gán) và `SwipeHint` import nhầm từ `swipeRotate` thay vì `gestureActions` (đã sửa import) → build lại PASS.
- Test Phase 14 FAIL 3 lần do test viết sai (không phải lỗi implementation): kỳ vọng "phong to se pe u" → unknown trong khi parser cũ fallback zoom mô hình là hành vi đúng (đã sửa kỳ vọng: không bịa linh kiện, chỉ zoom mô hình); kỳ vọng chuỗi "2 giây" trong thông báo arming trong khi implementation ghi "2.0 giây" (đã sửa kỳ vọng thành "kích hoạt"); kỳ vọng góc/trớn giảm theo tick cách không đều (dt tăng làm góc/tick tăng dù vận tốc đã decay — đã sửa test dùng tick cách đều). Sửa test xong PASS 101/101.
- Lần kiểm tra bundle đầu bằng `Get-Content` mặc định báo sai thiếu chuỗi tiếng Việt — nguyên nhân đọc file UTF-8 bằng encoding ANSI (bài học cũ Phase 13); đã đọc lại bằng UTF-8, đủ marker.

**Lưu ý hồi quy:** `parseVoiceCommand` khớp chính xác trước, fuzzy chỉ chạy khi khớp chính xác thất bại — mọi lệnh cũ giữ nguyên hành vi; `handleText(text, source)` cũ vẫn tương thích (confidence mặc định null); dwell gate mặc định TẮT trong constructor controller nên test Phase 5/11/12 không đổi, chỉ AppShell bật; `stableFrames` giữ 4 (không tăng) để không phá thời gian thoát pinch Phase 5; tay giả lập tuân thủ dwell như tay thật (không có đường bypass ẩn).

### 13.2 Chưa kiểm chứng (Phase 14 — cho agent cha)

- [ ] Giọng nói fuzzy trên trình duyệt thật: nói không dấu "xoay 360 cham", "phong to se pe u", "lam on xoay mo hinh 360 do" → app hiểu đúng; panel AI hiện "Bạn vừa nói: … — độ tin cậy N%" cả câu tạm lẫn câu cuối; nhật ký 5 câu đã nghe hiện đúng kết quả.
- [ ] Hỏi lại khi tin cậy thấp trên trình duyệt thật: nói câu nghe nhầm rõ ràng (độ tin cậy < 50%) → app KHÔNG chạy lệnh đoán mò mà hỏi "Mình nghe là '…' — bạn có ý nói <lệnh>?" + nút một chạm → bấm nút thì lệnh chạy, dòng log lật thành đã thực thi.
- [ ] Vùng dwell 2 giây trên trình duyệt thật: khung nét đứt hổ phách trong preview + khung 3D, giữ tay trong khung 2 s (vòng tiến độ + đếm ngược) → khung xanh lá "Đã kích hoạt" rồi mới dùng được cử chỉ; vẫy tay trước 2 s hoặc ngoài khung không làm gì; tay rời khung quá ~1 s → khóa lại.
- [ ] Vuốt xoay + trớn trên trình duyệt thật: sau khi kích hoạt, vuốt nhanh phải/trái → mô hình xoay đúng chiều, nhanh = nhanh; dừng tay → trớn chậm dần rồi dừng; mũi tên cong + °/s hiện khi vuốt; vuốt chậm vẫn là xoay camera; chụm ngón kéo không xoay mô hình.
- [ ] Tay giả lập tuân thủ dwell: bấm "Tay giả lập (demo)" → sau ~2 s mới kích hoạt (không dùng được cử chỉ ngay), demo chạy bình thường sau đó; modal hướng dẫn đủ 9 cử chỉ.
## 14. Phase 15 — Cân bằng lại nhận diện tay + chỉ báo tín hiệu tay (08/12/2026 ~22:50, v1.5.1)

### 14.1 Kết quả

| Hạng mục | Kết quả |
|---|---|
| Unit test logic gộp (`npm test`) | **PASS — 845 checks, 0 FAIL** (P3: 122, P4: 79, P5: 60, P6: 93, P7: 79, P8: 35, P10: 63, P11: 39, P12: 52, P13: 89, P14: 101, **P15 mới: 33**), exit 0 |
| `npm run build` | **PASS** — exit 0, `tsc --noEmit && vite build`, 75 modules, bundle `index-YxF5L9VA.js` 938.831 B, CSS `index-B8uouHdV.css` 46.29 kB |
| Preview 4173 (WMI, PID 6464) | **PASS** — `http://127.0.0.1:4173/` HTTP 200, 40.131 B, đúng index.html mới; không có server lạ trên 4174; kiểm tra trực tiếp trên `dist/`: HTML chứa `index-YxF5L9VA.js`, JS chứa `gesture-signal`/`Tay rõ`/`Không thấy tay` |
| Phase 8 QA tĩnh (pin version) | **PASS** — đã cập nhật pin version 1.5.0 → 1.5.1 trong `phase8-qa-checks.ts`; cập nhật ngưỡng kỳ vọng 0,65 → 0,60 trong test Phase 14 theo tính năng mới (không xóa test) |

**Phase 15 test mới (33 checks)** — `scripts/phase15-logic-test.ts` (không cần trình duyệt/mic/camera thật):
ngưỡng 6 (MediaPipe detection/presence/tracking 0,5/0,5/0,5, numHands 2, classifier 0,60, settings 0,60); chốt nhanh 3 (bàn tay mở chốt open-palm sau đúng 4 frame ở ngưỡng 0,60; tay nửa mở nửa nắm vẫn none vì classifier trả UNKNOWN conf 0; tay điểm 0,55 vẫn qua cửa chọn tay); dwell 7 (DWELL_MS 2000 + DWELL_GRACE_MS 1000 không đổi; đang khóa thì pinch đã chốt vẫn bị bỏ qua — không select/beginDrag; giữ tay trong vùng 2,1 s → mở khóa; sau mở khóa pinch chọn + kéo được; rời vùng > 1 s ân hạn → khóa lại, pinch lại bị chặn); signal 9 (null → none 0 vạch "Không thấy tay"; 0,98 → clear 3 vạch "Tay rõ"; 0,69 → weak 2 vạch gợi ý lại gần/đủ sáng; 0,4 → weak 1 vạch; điểm 0,98 nhưng < 90% khớp trong khung → weak gợi ý giữ cả bàn tay; biên 0,7 → clear; biên 90% → clear; engine: frame có tay → signal clear 0,98, frame mất tay → signal none); sticky-primary 8 (không prefer → điểm cao nhất làm tay chính; prefer tay trái → tay trái 0,6 vẫn làm tay chính dù tay phải 0,9; tay prefer rời đi → tay còn lại làm tay chính; engine: tay trái điểm 0,95 ở xa không cướp tay chính — con trỏ vẫn ~0,42 trên tay phải; handCount 2 — zoom 2 tay còn chạy).

**Lỗi tìm được trong lúc làm Phase 15 (đã sửa, có test/bằng chứng):**
- Script sửa file đã thêm BOM vào `package.json` (QA Phase 8 yêu cầu package.json KHÔNG có BOM) → test Phase 8 FAIL; đã gỡ BOM khỏi `package.json`, chạy lại PASS. Bài học: script ghi file của dự án này phải giữ nguyên trạng thái BOM từng file (package.json không BOM, .ts/.html/.css/.md giữ BOM).
- Test Phase 15 FAIL 1 lần do test viết sai kỳ vọng: sau frame đầu tay trong vùng, dwell ở trạng thái arming (đang đếm 2 s) chứ không phải locked — đã sửa kỳ vọng trong test, không sửa implementation, chạy lại PASS 33/33.
- Probe trước khi sửa (script tạm, đã xóa): tay nửa mở nửa nắm cho classifier conf = 0, raw = UNKNOWN ở cả ngưỡng 0,65 lẫn 0,60 — chứng minh tay mơ hồ bị chặn bằng hình dạng chứ không nhờ ngưỡng, nên hạ ngưỡng xuống 0,60 là an toàn.

**Lưu ý hồi quy:** `stableFrames` giữ 4 (không tăng) để không phá thời gian thoát pinch Phase 5; dwell gate mặc định tắt trong constructor controller nên test Phase 5/11/12 không đổi, chỉ AppShell bật; `numHands` giữ 2 nên zoom 2 tay + xoay cổ tay không đổi; chỉ báo tín hiệu chỉ hiển thị, không chặn cử chỉ.

### 14.2 Chưa kiểm chứng (Phase 15 — cho agent cha)

- [ ] Nhận diện tay trên trình duyệt thật (camera tích hợp laptop): giơ tay trước camera trong ánh sáng phòng bình thường → chỉ báo hiện "Tay rõ" (3 vạch, % cao) trong vòng ~1 s; tay phải chốt cử chỉ sau dwell 2 s; so với v1.5.0 (tay hay không được phát hiện).
- [ ] Chỉ báo tín hiệu trên trình duyệt thật: che camera → "Không thấy tay" (0 vạch); tay ở xa (> 60 cm) hoặc thiếu sáng → "Tay mờ" (1–2 vạch) kèm gợi ý; tay đủ sáng 30–60 cm → "Tay rõ"; chỉ báo ở góc khung 3D đồng bộ với panel; tắt camera thì cả hai đều ẩn.
- [ ] Tay thứ hai không cướp tay chính trên trình duyệt thật: đang kéo bằng pinch một tay, đưa tay thứ hai vào khung → linh kiện vẫn theo tay thứ nhất, không nhảy sang tay thứ hai; zoom 2 tay vẫn hoạt động.