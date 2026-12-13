# DANH SÁCH TÀI NGUYÊN 3D — SpaceMotion Web Edition (Phase 0: Audit)

- **Ngày kiểm kê:** 08/12/2026 ~01:36 (Asia/Saigon)
- **Phạm vi:** `D:\mergeDuAnDA\kineverse-ai` (toàn cây), `D:\DoAn1`, `D:\TTNT_Nhom2`, `D:\Project_AI_Research`, `D:\DoAN_V4`, `D:\kineverse-ai-core`, `D:\assets`, toàn ổ `D:\` tìm theo tên (sâu ≤5)
- **Kết quả tổng quát: 0 file model 3D chuẩn (`.fbx` / `.glb` / `.gltf` / `.obj` / `.blend` / `.dae` / `.stl` / `.ply` / `.ma` / `.mb` / `.3ds` / `.usdz` / `.abc`) trong toàn bộ phạm vi khảo sát.**

> "Dùng được cho Web" ở đây nghĩa là: có thể đưa vào app Vite + Three.js mà không cần Unity Editor. File binary Unity đã biên dịch chỉ chạy được nguyên khối qua WebGL, không trích model ra được — ghi rõ trong bảng.

---

## 1. Unity WebGL build (đã biên dịch — dùng được nguyên khối, KHÔNG trích được model)

| Đường dẫn | Loại | Kích thước (B) | Dùng được cho Web? |
|---|---|---|---|
| `D:\mergeDuAnDA\kineverse-ai\unity-build\Build\SpaceMotion-WebGL-temp.data.br` | Unity data (Brotli) — chứa toàn bộ scene Cầu Rồng + assets | 19.588.382 | ⚠️ Chỉ chạy nguyên build qua server có header `Content-Encoding: br`; không trích model |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\Build\SpaceMotion-WebGL-temp.wasm.br` | Unity runtime WASM (Brotli) | 6.371.655 | ⚠️ Như trên (phần runtime của build) |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\Build\SpaceMotion-WebGL-temp.framework.js.br` | Unity framework JS (Brotli) | 66.607 | ⚠️ Như trên |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\Build\SpaceMotion-WebGL-temp.loader.js` | Unity loader JS (không nén) | 27.222 | ✅ Nạp build (cần kèm 3 file `.br` trên) |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\index.html` | Trang host build (template Unity) | 5.883 | ✅ Tham khảo cấu hình (`Lap NCKH` v0.1.0) |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\core-link.js` | Cầu nối WebSocket → Unity `SendMessage` | 1.668 | ✅ Tham khảo (hợp đồng lệnh) |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\serve.py` | HTTP server Python (header Brotli) | 1.610 | ✅ Dùng để chạy thử build |
| `D:\mergeDuAnDA\kineverse-ai\unity-build\TemplateData\` (15 file) | Ảnh/CSS giao diện loader Unity | ~15.000 | ✅ Dùng kèm build |

**Tổng thư mục `unity-build/`:** 26.076.939 B (~24,9 MiB).

---

## 2. Model 3D dạng code (hình học thủ tục Three.js — dùng được trực tiếp, KHÔNG cần Unity)

| Đường dẫn | Loại | Kích thước (B) | Dùng được cho Web? |
|---|---|---|---|
| `D:\mergeDuAnDA\kineverse-ai\web\js\scene-dragon.js` | Three.js module: Cầu Rồng procedural (6 mảnh: trụ cầu, mặt cầu 1/2, thân/đầu/đuôi rồng; Box/Cylinder/Cone; ghost wireframe; magnetic snap; MOVE/ROTATE/SCALE; raycast; OrbitControls; three 0.170.0 qua CDN) | 20.114 | ✅ **Dùng được ngay** — mẫu tham chiếu số 1 (cần đổi CDN → npm khi đưa vào Vite) |
| `D:\NCKH4cham0\docs\Hologram_tau_cao_toc.html` (bản copy của file tham khảo) | Single-file HTML: tàu cao tốc procedural (extrude thân, mũi sphere scale, bogie, pantograph, ray, bàn chiếu); Three.js r128 CDN; hologram cyan `#5fe3ff` + cam `#ffb347`; exploded view, scan, chạy tàu 0–350 km/h | 18.144 | ✅ **Dùng được ngay** — mẫu tham chiếu số 2 (nên nâng cấp r128 → three npm hiện đại khi port sang Vite) |
| `D:\kineverse-ai-core\dashboard\scene3d.js` | Three.js scene của dashboard Python core (chưa đọc nội dung chi tiết trong Phase 0) | 21.310 | ❓ Chưa xác định — cần đọc ở Phase 1 nếu muốn tái sử dụng |

---

## 3. Script Unity (C# — hợp đồng giao tiếp, KHÔNG phải model 3D)

| Đường dẫn | Loại | Kích thước (B) | Dùng được cho Web? |
|---|---|---|---|
| `D:\mergeDuAnDA\kineverse-ai\kineverse-ai-core\unity-bridge\KineverseBridge.cs` | C# MonoBehaviour: nhận `OnWebCommand` / `OnWebControlMode` / `OnWebPointer`, lệnh `SELECT/GRAB/RELEASE/MOVE/SCALE/SWITCH_MODE/CANCEL/RESET` | 9.444 | ✅ Tham khảo — đặc tả giao tiếp (không chạy được trên Web, cần port logic sang JS) |
| `D:\mergeDuAnDA\kineverse-ai\kineverse-ai-core\unity-bridge\OmniSpaceWsBridge.cs` | C# bridge WebSocket (chưa đọc chi tiết) | 6.136 | ✅ Tham khảo |

*Đây là 2 file `.cs` duy nhất trong toàn cây `kineverse-ai`. Các script gameplay (`PlayerInteractor`, `PlayerController`, `HighlightManager`, `AssemblyManager`) không có file nguồn — chỉ tồn tại bên trong build `.data.br`.*

---

## 4. Tài nguyên hỗ trợ (không phải model 3D, nhưng cần cho Web Edition nếu giữ điều khiển cử chỉ/giọng nói)

| Đường dẫn | Loại | Kích thước (B) | Dùng được cho Web? |
|---|---|---|---|
| `D:\mergeDuAnDA\kineverse-ai\web\models\hand_landmarker.task` (+ 2 bản sao giống hệt ở `control\models\` và `kineverse-ai-core\models\`) | Model MediaPipe HandLandmarker (21 điểm khớp tay) | 7.819.105 mỗi bản | ✅ Dùng cho nhận diện tay qua webcam (chạy local, không gửi ảnh ra ngoài) |
| `D:\mergeDuAnDA\kineverse-ai\web\pkg\kineverse_core_bg.wasm` (+ glue JS 10.244 B) | Rust WASM: trích đặc trưng tay, lọc OneEuro3D, máy trạng thái cử chỉ | 54.117 | ✅ Dùng được (kèm source Rust ở `rust-kineverse\src\`) |
| `D:\mergeDuAnDA\kineverse-ai\web\vendor\mediapipe\` | MediaPipe Tasks Vision JS/WASM local (bundle + SIMD + non-SIMD) | ~19.220.000 | ✅ Dùng được (chạy local) |
| `D:\mergeDuAnDA\kineverse-ai\web\js\camera-hand.js`, `gesture-core.js`, `glove-serial.js`, `voice-control.js`, `voice-nlu.js` | Logic điều khiển: camera AI, găng ESP32 (Web Serial), giọng nói vi-VN | 9.422 / 8.863 / 7.792 / 13.252 / 10.966 | ✅ Dùng được (port sang Vite; giọng nói cần Internet cho Web Speech API) |

---

## 5. Không tìm thấy (ghi rõ để tránh tìm lại)

| Loại tài nguyên | Đã tìm ở đâu | Kết quả |
|---|---|---|
| File model 3D chuẩn (`.fbx/.glb/.gltf/.obj/.blend/.dae/.stl/.ply/.ma/.mb/.3ds/.usdz/.abc`) | Toàn cây `kineverse-ai`; `DoAn1`, `TTNT_Nhom2`, `Project_AI_Research`, `DoAN_V4` (sâu ≤4) | **0 file** |
| Scene Unity (`.unity`), thư mục `Assets/`, `ProjectSettings/`, `Packages/` | Toàn cây `kineverse-ai` | **0** |
| Project Unity `KINEVERSE-PROJECT-` | Toàn ổ `D:\` theo tên (sâu ≤5) | **Không có** |
| Bất kỳ tên nào chứa `SpaceMotion` | Toàn ổ `D:\` (sâu ≤5) | Chỉ 4 file build ở §1 |
| Ổ `E:\` (đường dẫn gốc trong tài liệu cũ) | PC này | **Không tồn tại** |
| Unity Editor / Unity Hub | `Program Files`, `Program Files (x86)`, `AppData\Local`, `AppData\Roaming`, PATH | **Không cài** |

---

## 6. Kết luận kiểm kê

- **Model 3D gốc từ Unity: KHÔNG CÓ.** Web Edition bắt buộc dựng lại bằng hình học thủ tục Three.js.
- **Tài sản 3D thực tế còn lại:** 2 mẫu procedural hoàn chỉnh (`scene-dragon.js` — Cầu Rồng; `Hologram_tau_cao_toc.html` — tàu cao tốc) + 1 Unity build nhị phân chỉ chạy nguyên khối.
- **Khuyến nghị:** chọn chủ đề (Cầu Rồng / Tàu cao tốc / cả hai) trước Phase 1, rồi port mẫu tương ứng sang Vite + three qua npm. Giữ lại MediaPipe + Rust WASM chỉ khi quyết định giữ điều khiển cử chỉ.
