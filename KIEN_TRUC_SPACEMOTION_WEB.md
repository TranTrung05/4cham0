# KIẾN TRÚC — SpaceMotion Web Edition (Phase 7: Backend & Persistence)

- **Dự án:** SpaceMotion Web Edition — xây lại trải nghiệm Unity SpaceMotion thành app Web độc lập
- **Thư mục:** `D:\NCKH4cham0` (PC Windows của chủ dự án)
- **Ngày:** 08/12/2026 (Asia/Saigon) — worker Phase 7
- **Trạng thái:** Phase 7 DONE (Backend & Persistence — kho lưu trữ local IndexedDB, backend demo local / HTTP, báo cáo đầy đủ + xuất file; xem `TIEN_DO_TRIEN_KHAI.md` §Phase 7)

---

## 1. Quyết định kiến trúc D1–D4 (điều phối viên đã chốt, không hỏi lại)

| # | Quyết định | Nội dung |
|---|---|---|
| D1 | Chủ đề: đủ 4 nhóm (master prompt §8) | A. **Tàu cao tốc** — dựng thủ tục từ file tham khảo `docs/Hologram_tau_cao_toc.html`. B. **Robot** — dựng thủ tục mới. C. **Cầu đường** — kế thừa + chuyển thể scene Cầu Rồng từ `scene-dragon.js`. D. **PC** — dựng thủ tục mới. File tàu là tài liệu tham khảo về phong cách/bố cục, scene rồng là tài nguyên Unity đã có — cả hai đều dùng được, không mâu thuẫn. |
| D2 | Không nhúng Unity WebGL build | Master prompt §2 cấm coi build Unity là chuyển đổi. Chỉ kế thừa code web tái sử dụng được bằng cách **COPY** vào `D:\NCKH4cham0`, tuyệt đối không sửa file gốc trong `D:\mergeDuAnDA\kineverse-ai`. Build `unity-build/` (26.076.939 B) **không copy**. |
| D3 | Giữ cả giọng nói + cử chỉ | Master prompt §§18–23 yêu cầu. Phase 1 chỉ migrate tài nguyên + để stub interface; implement ở Phase 4 (voice) và Phase 5 (gesture). |
| D4 | Demo local trên PC | Vite dev + build preview, không hosting/deploy. |

---

## 2. Stack đã chọn

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Bundler / dev server | **Vite 7.3.8** | Theo master prompt; HMR nhanh, preview tĩnh phục vụ kiểm chứng |
| Ngôn ngữ | **TypeScript 5.9.3** (`strict: true`, `noUnusedLocals/Parameters`) | Interface rõ ràng cho 18 module; build fail khi có lỗi kiểu |
| 3D | **three 0.187.0** qua npm (không CDN trong bundle cuối) | Bản ổn định mới nhất tại thời điểm Phase 1; `OrbitControls` từ `three/addons/` |
| Kiểu three | `@types/three 0.187.0` | three không bundle đủ type cho addons |
| Runtime | Node v24.14.0 / npm 11.9.0 trên PC (đã xác minh Phase 0) | Không cần cài thêm gì ngoài `npm install` |
| Mô hình 3D | **Hình học thủ tục Three.js** (Box/Cylinder/Sphere/Cone/Extrude) | Không còn model Unity gốc (kết luận Phase 0); 0 file .fbx/.glb/.obj trên PC |
| Phong cách render | Hologram: thân cyan mờ + viền cyan, chọn → thân xanh dương phát sáng + viền cam | Đúng file tham khảo tàu (`#5fe3ff` / `#ffb347`, nền xanh đêm `#040a17`) |
| Font | **@fontsource/chakra-petch + @fontsource/be-vietnam-pro** (bundle local, Phase 2) | Chạy offline hoàn toàn, không Google Fonts / CDN |

**Không dùng:** CDN trong bundle cuối (bundle kiểm tra: 0 tham chiếu cdn.jsdelivr/cdnjs/unpkg), Unity WebGL, ảnh 2D giả làm mô hình 3D, mock thay cho implementation.

---

## 3. Cấu trúc thư mục

```
D:\NCKH4cham0\
  package.json / vite.config.ts / tsconfig.json / index.html
  KIEN_TRUC_SPACEMOTION_WEB.md      <- file này
  BAO_CAO_KHAO_SAT_DU_AN.md         <- Phase 0
  DANH_SACH_TAI_NGUYEN_3D.md       <- Phase 0
  TIEN_DO_TRIEN_KHAI.md            <- cập nhật mỗi phase (UTF-8 BOM)
  docs/Hologram_tau_cao_toc.html   <- file tham khảo tàu (Phase 0)
  src/
    main.ts                         <- bootstrap (bắt lỗi khởi động, hiển thị rõ trên trang)
    style.css                       <- theme phòng lab hologram
    core/
      types.ts                      <- kiểu dùng chung: ComponentSpec, ModelDefinition,
                                        InteractionMessage (kineverse-interaction/1.0), ToolMode
      hologram.ts                   <- vật liệu + highlight hologram, khung ghost wireframe
      commandBus.ts                 <- dispatcher lệnh SELECT/GRAB/RELEASE/MOVE/SCALE/...
      settings.ts                   <- SettingsManager (localStorage, không secret)
    models/                         <- Model Library: registry + builder từng nhóm
      registry.ts                   <- MODEL_DEFINITIONS (4 nhóm), ModelLibrary
      train.ts                      <- tàu: 13 linh kiện (port từ file tham khảo)
      bridge.ts                     <- cầu rồng: 6 mảnh (chuyển thể scene-dragon.js, giữ nguyên số liệu)
      robot.ts                      <- robot: 7 linh kiện (dựng mới)
      pc.ts                         <- PC: 9 linh kiện (dựng mới)
    viewer/
      Viewer.ts                     <- renderer, OrbitControls, raycast chọn, đổi model, dispose
      LabEnvironment.ts             <- lưới sàn, bàn thí nghiệm, đèn, khung ghost
    modules/                        <- 18 module theo master prompt §5 (xem §4)
      applicationShell.ts  dashboard.ts        modelLibrary.ts     viewer3d.ts
      assemblyEngine.ts    componentRegistry.ts connectionEngine.ts validationEngine.ts
      voiceRecognition.ts  aiConversation.ts   voiceCommandExecutor.ts
      gestureRecognition.ts cameraController.ts holographicRendering.ts
      presentationMode.ts  progressManager.ts  settings.ts         backendApi.ts
      aiAssistantPanel.ts  settingsPanel.ts    toast.ts            (UI phụ, Phase 2)
      smartSnap.ts         assemblyValidation.ts                    (Phase 3, logic thuần)
      intentParser.ts      toolCalling.ts      voiceAssistant.ts   (Phase 4, voice/AI)
      aiProviders.ts       textToSpeech.ts     gestureActions.ts   (Phase 5, gesture)
      gesturePanel.ts      gestureRecognition.ts                    (Phase 5, engine thật)
      modelMovement.ts     demoMode.ts         presentationPanel.ts (Phase 6, movement/presentation/demo)
      dataStore.ts         reportBuilder.ts    reportPanel.ts       (Phase 7, kho lưu trữ + báo cáo)
      backendApi.ts        (Phase 7, viết lại từ stub: LocalDemoBackend + HttpBackend)
  scripts/
    phase3-logic-test.ts            <- unit test Node cho Smart Snap + Validation (Phase 3)
    phase4-logic-test.ts            <- unit test Node cho Intent Parser + Tool Validation + Conversation + Executor (Phase 4)
    phase5-logic-test.ts            <- unit test Node cho Gesture Classifier + TwoHandWristTracker + GestureActionController (Phase 5)
    phase6-logic-test.ts            <- unit test Node cho Movement Controller + Presentation Runner + Demo Runner (Phase 6)
    phase7-logic-test.ts            <- unit test Node cho DataStore + Migration + Report Builder + Exporters + LocalDemoBackend + HttpBackend (Phase 7)
  public/
    vendor/mediapipe/               <- MediaPipe Tasks Vision local (COPY từ kineverse-ai/web)
      vision_bundle.mjs (139.955 B), wasm/* (SIMD + non-SIMD), hand_landmarker.task (7.819.105 B)
    vendor/kineverse-core/          <- Rust WASM (COPY từ kineverse-ai/web/pkg, Phase 5)
      kineverse_core.js (10.244 B), kineverse_core_bg.wasm (54.117 B), *.d.ts
  dist/                             <- output `npm run build` (không commit tay, build lại được)
```

---

## 4. Bản đồ 18 module (master prompt §5) — trạng thái Phase 1

| # | Module | File | Trạng thái Phase 1 |
|---|---|---|---|
| 1 | Application Shell | `modules/applicationShell.ts` | **Chạy thật** — nối 18 module + nav 8 mục, bottom toolbar, view controls, AI/Settings panel (Phase 2) |
| 2 | Dashboard | `modules/dashboard.ts` | **Chạy thật** — thống kê thật + gần đây + mở nhanh, danh sách linh kiện, panel thông tin + thuộc tính, trang Kiểm tra/Báo cáo (Phase 2) |
| 3 | Model Library | `models/registry.ts` + `modules/modelLibrary.ts` | **Chạy thật** — 4 nhóm, 42 linh kiện, độ khó, lọc nhóm, Xem trước / Bắt đầu lắp ráp mở đúng model (Phase 2) |
| 4 | 3D Viewer | `viewer/Viewer.ts` + `modules/viewer3d.ts` | **Chạy thật** — tàu mặc định, OrbitControls 360°, zoom, pan, raycast + highlight, đổi 4 mô hình, ẩn/hiện, preset views, focus, bloom/quét/chạy (Phase 2) |
| 5 | Assembly Engine | `modules/assemblyEngine.ts` | **Chạy thật (Phase 3)** — animation tách/lắp xếp tầng theo `assemblyOrder` (0,7 s/linh kiện, trễ 70 ms, easeInOutCubic), animation hút vào đích 0,35 s (easeOutBack), `update(dt)` chạy qua tick của Viewer; `markDetached` đổi trạng thái khi bắt đầu kéo |
| 6 | Component Registry | `modules/componentRegistry.ts` | **Chạy thật** — tra cứu theo id/tên, kiểm tra trùng id khi khởi tạo |
| 7 | Connection & Constraint Engine | `modules/connectionEngine.ts` | **Chạy thật** — `canConnect` (tương thích 2 chiều + cùng loại connector), `findConnection`, `listConnections` |
| 8 | Validation Engine | `modules/validationEngine.ts` + `modules/assemblyValidation.ts` | **Chạy thật (Phase 3)** — registry lúc khởi động (trùng id, tham chiếu, tọa độ) + validation lắp ráp đầy đủ: thiếu / sai vị trí / sai góc / sai thứ tự / kết nối không hợp lệ, % hoàn thành, trạng thái Đúng/Sai/Thiếu/Chưa kiểm tra từng linh kiện + hướng dẫn sửa |
| 9 | Voice Recognition | `modules/voiceRecognition.ts` | **Chạy thật (Phase 4)** — Web Speech API vi-VN (`SpeechRecognition`/`webkitSpeechRecognition`), transcript cuối + interim, lỗi quyền/không hỗ trợ/mất mạng báo rõ, không giả vờ nghe được |
| 10 | AI Conversation | `modules/aiConversation.ts` | **Chạy thật (Phase 4)** — trả lời theo dữ liệu thật (registry + trạng thái lắp + validation + thao tác gần đây), không bịa; câu lệnh điều khiển trả null để chuyển cho executor |
| 11 | Voice Command Executor | `modules/voiceCommandExecutor.ts` | **Chạy thật (Phase 4)** — Structured Tool Calling: đúng 19 công cụ, validate trước khi thực thi, await animation xong mới báo thành công; điều phối bởi `modules/voiceAssistant.ts` (Intent Parser local `modules/intentParser.ts` + validate `modules/toolCalling.ts`) |
| 12 | Gesture Recognition | `modules/gestureRecognition.ts` | **Chạy thật (Phase 5)** — MediaPipe `HandLandmarker` local (lazy load, GPU→CPU), classifier port 1:1 `JsFallbackPipeline` + Rust WASM thử trước/fallback TS, `TwoHandWristTracker` (zoom 2 tay + xoay cổ tay), ánh xạ §23 qua `modules/gestureActions.ts`, panel preview + landmark `modules/gesturePanel.ts` |
| 13 | Camera & Movement Controller | `modules/cameraController.ts` | **Chạy thật** — reset view, tự xoay, xoay trái/phải, góc nhìn đặt sẵn, tập trung, zoom nút (Phase 2). WASD + Top View + di chuyển mô hình thật: Phase 6 (`modules/modelMovement.ts` + Viewer API) |
| 14 | Holographic Rendering | `modules/holographicRendering.ts` + `core/hologram.ts` | **Chạy thật** — vật liệu + highlight hologram, UnrealBloomPass, chế độ xem thực, quét, chạy tàu/vệt khí (Phase 2) |
| 15 | Presentation Mode | `modules/presentationMode.ts` + `modules/presentationPanel.ts` | **Chạy thật (Phase 6)** — kịch bản 8 bước (tổng thể → xoay → tách → highlight từng linh kiện → kết nối → lắp lại → hoàn thiện → animation), tự chạy/tạm dừng/dừng, thoát khôi phục trạng thái; Demo Mode (`modules/demoMode.ts`: robot 10 bước, PC/tàu/cầu 6 bước) |
| 16 | Progress & Report Manager | `modules/progressManager.ts` | **Chạy thật** — theo dõi tiến độ lắp ráp, lịch sử thay đổi, tóm tắt + lưu local (Phase 2) |
| 17 | Settings & Configuration | `core/settings.ts` + `modules/settings.ts` | **Chạy thật** — model mặc định, tự xoay, lưới, màu nhấn (localStorage) + trang Cài đặt áp dụng ngay (Phase 2) |
| 18 | Backend/API Integration | `modules/backendApi.ts` | **Chạy thật (Phase 7)** — `LocalDemoBackend` (demo local qua DataStore, giả lập độ trễ + offline + outbox) / `HttpBackend` (fetch tới `backendUrl` trong Settings, mặc định TẮT, không có URL mặc định); xem §14 |

Quy tắc: stub nào cũng ghi rõ `TODO Phase N` + lý do trong code và log rõ khi được gọi — **không giả vờ đã xong**.

---

## 5. Luồng dữ liệu

```
Người dùng (chuột / UI)
    │ click linh kiện / nút / tab mô hình
    ▼
Dashboard ──────────────┐
    │                   ▼
    │            Application Shell (AppShell)
    │                   │  khởi tạo + điều phối
    ├──────────► CommandBus ──► Viewer.selectById / AssemblyEngine / CameraController
    │                   │  (hợp đồng kineverse-interaction/1.0, giữ nguyên từ KineverseBridge.cs)
    ▼                   ▼
Model Library ──► Viewer (Three.js scene)
(registry/spec)    │  raycast → componentId → highlight hologram
    │              ▼
    └─────► AssemblyEngine ──► ProgressManager ──► Dashboard (pill tiến độ + danh sách)
              (scatter/assemble animation, tool mode, snap)
    │              ▲
    │              │ kéo/thả + Smart Snap (Viewer.onDragMove → evaluateSnap →
    │              │ ghost wireframe + highlight lục/vàng/đỏ; thả đúng → attachToTarget)
    │
    └─────► ValidationEngine (chạy lúc khởi động: báo lỗi registry ra panel Trạng thái;
              + validateAssembly khi bấm Kiểm tra / Hoàn thiện → trang Kiểm tra kỹ thuật)
    └─────► ConnectionEngine (canConnect — dùng cho lắp ghép Phase 3)

Phase 4 (DONE): giọng nói/text → VoiceAssistant → Intent Parser (local) → câu hỏi thì
AI Conversation Engine, lệnh thì validate (toolCalling) → VoiceCommandExecutor →
Viewer/AssemblyEngine/ValidationEngine thật. TTS đọc phản hồi nếu bật trong Cài đặt.
Provider: local mặc định; Gemini/Groq chưa cấu hình (không key, không gọi mạng).
Phase 5 (DONE): camera → `GestureRecognition` (MediaPipe `HandLandmarker` local,
lazy load, GPU→CPU; Rust WASM thử trước, lỗi → classifier TS) → `GestureClassifier`
(chốt khi đủ tin cậy + đủ N frame ổn định) + `TwoHandWristTracker` (zoom 2 tay,
xoay cổ tay) → `GestureActionController` (vùng hiệu chỉnh, tay rời khung → thả ngay)
→ Viewer API cử chỉ (`selectAtNormalized` / `beginGestureDrag` / `moveGestureDrag` /
`endGestureDrag` / `orbitCameraVertical`) — dùng chung cơ chế kéo Phase 3, không qua
CommandBus (đường trực tiếp, có phản hồi hiển thị mỗi frame trong `GesturePanel`).
Phase 7 (DONE): DataStore (IndexedDB → localStorage → RAM) ← ProgressManager
(migration bản sao lưu tiến trình cũ) + AppShell (đồng bộ tiến độ debounce 500 ms,
lịch sử thao tác, kết quả kiểm tra, tự tạo báo cáo khi Hoàn thiện) → BackendApi
(LocalDemoBackend mặc định / HttpBackend khi có backendUrl) → ReportPanel
(trang Báo cáo: validation thật + xuất JSON/Markdown/CSV + báo cáo đã lưu).
KHÔNG tạo backend server mới (master prompt §26: demo local, không backend trùng lặp).
```

**Hợp đồng lệnh (giữ nguyên từ Unity gốc):** `SELECT | GRAB | RELEASE | MOVE | SCALE |
SWITCH_MODE | CANCEL | RESET` (+ `MOVE_LEFT | MOVE_RIGHT`), payload
`{dx, dy, delta, hand, gesture, position{x,y,z}, componentId?}`.
Phase 1 implement thật: `SELECT, CANCEL, RESET, SWITCH_MODE, MOVE_LEFT, MOVE_RIGHT`.
`GRAB/RELEASE/MOVE/SCALE` log rõ "chưa implement — Phase 3", không thực hiện giả.

---

## 6. Model Registry — dữ liệu thật (42 linh kiện)

Mỗi linh kiện có: `id, modelId, name, displayName, aliases (tiếng Việt), description,
position, rotation, scale, scatteredPosition, scatteredRotationY, connectors[],
required, compatibleWith[], tags[]` + **`assemblyOrder` (Phase 3)** — thứ tự lắp ráp
trong mô hình (0 = nền/khung lắp đầu tiên; xem §10). Builder dựng mesh đúng theo spec (không mock).

| Nhóm | Linh kiện | Nguồn hình học |
|---|---|---|
| **Tàu cao tốc (13)** | Mũi tàu, mũi toa đuôi, toa đầu, toa giữa, toa đuôi, 6× giá chuyển hướng (bogie), cần lấy điện, đường ray | Port từ `docs/Hologram_tau_cao_toc.html`: thân extrude tiết diện bo tròn, mũi sphere scale, bogie khung + 4 bánh, pantograph zigzag, ray + tà vẹt (tà vẹt đổi từ line sang hộp mỏng để raycast được) |
| **Cầu Rồng (7)** | Trụ cầu (4 trụ), mặt cầu 1, mặt cầu 2, thân rồng, dây treo, đầu rồng, đuôi rồng | Dựng mới bằng `core/partBuilder.ts` theo dáng cầu Rồng Đà Nẵng: thân rồng là ống phủ vảy chạy theo đường cong, chui dưới mặt cầu rồi lên thành vòm; dây treo tính từ chính đường cong đó |
| **Robot (13)** | Bệ đứng, 2 chân, khung chậu, thân, đầu, khối nguồn & động cơ, 2 khớp vai & bắp tay, 2 khớp khuỷu & cẳng tay, 2 bàn tay | Dựng mới: robot hình người mặt hướng +Z, gốc mỗi chi đặt tại khớp; `robotWavePose(t)` tính động học thuận cho màn vẫy chào |
| **PC (9)** | Case hông kính, mainboard, CPU, RAM (2 thanh), GPU, SSD, PSU, tản nhiệt, cụm 3 quạt trước | Dựng mới theo bố cục ATX: hông kính hướng +Z, I/O ở -X, quạt trước ở +X; cánh quạt là nhóm con `userData.rotor` quay riêng |

**Connector / tương thích (ví dụ):** tàu `car-coupling` (mũi↔toa), `bogie-mount`, `roof-mount`
(pantograph↔toa giữa), `rail-wheel` (bogie↔ray); cầu `deck-support`, `deck-joint`,
`dragon-joint`, `dragon-mount`; robot `rotary-base`, `shoulder-joint`, `elbow-link`,
`wrist-joint`, `gripper-mount`, `motor-mount`; PC `standoff`, `socket`, `dimm-slot`,
`pcie`, `m2-slot`, `psu-bay`, `fan-mount`, `cpu-mount`. Connection Engine kiểm tra
tương thích 2 chiều + cùng loại connector.

**Viewer Phase 1:** mở model tàu mặc định; OrbitControls xoay 360°, zoom wheel/pinch;
raycast chỉ tính Mesh (bỏ LineSegments viền để tránh chọn nhầm); linh kiện được chọn:
fill xanh dương đậm + viền cam; còn lại fill cyan mờ + viền cyan; đổi được giữa 4 mô hình
qua tabs; nút Tách lớp/Lắp ráp chuyển vị trí linh kiện giữa `scatteredPosition` và
`position` (tức thời ở Phase 1, animation ở Phase 3 — xem §10).

---

## 10. Phase 3 — Assembly Engine (bổ sung kiến trúc, master prompt §§13–17)

### 10.1 Smart Snap (`modules/smartSnap.ts` — logic thuần, không Three.js/DOM)

Nhận diện connector theo 5 tiêu chí: **Position** (khoảng cách tới đích) +
**Rotation** (sai lệch góc so với đích) + **Normal/Direction** (hướng connector) +
**Connector Type** (cặp connector cùng type) + **Compatibility** (compatibleWith 2 chiều).

- **Ngưỡng hút `SNAP_DISTANCE = 0,58`** — kế thừa nguyên `scene-dragon.js`
  `_tryMagneticSnap` (`dist < 0.58`), tính theo tọa độ cục bộ của root model
  (cùng hệ với `spec.position`).
- **Ngưỡng hướng `ORIENTATION_TOLERANCE_RAD = 0,7` (≈ 40°)** — đủ rộng để mọi tư thế
  tách lớp (`scatteredRotationY` tối đa 0,6) đều snap được ngay khi kéo về, nhưng
  xoay sai 90° thì bị chặn (trạng thái `wrong-orientation`, cảnh báo vàng, không snap).
- **Hướng connector (Normal)** suy ra từ vector offset của connector so với tâm linh
  kiện (đã xoay theo rotation hiện tại); chỉ kết luận khi cả hai phía đều có hướng
  rõ ràng (offset ≥ 0,3) — offset quá ngắn (vd: chân CPU lệch 0,05) thì bỏ qua,
  góc xoay tổng thể đã kiểm tra ở trên. Không thêm trường `direction` riêng vào
  registry vì dữ liệu offset đã đủ.
- **Đích gần nhất, không phải "gần đích của mình":** bố cục PC/robot rất dày
  (CPU cách SSD 0,39; bàn tay cách cẳng tay 0,42 — đều < 0,58) nên các vùng hút chồng
  nhau. Snap chọn đích gần nhất trong tất cả linh kiện cùng mô hình; nếu đích gần
  nhất thuộc về linh kiện khác → `wrong-target` (cảnh báo đỏ, KHÔNG gắn sai).
  Linh kiện chỉ được tính là "đã lắp" khi snap đúng connector tương thích của chính nó.
- **Thứ tự:** đối tác nối qua connector có `assemblyOrder` nhỏ hơn mà chưa lắp →
  `wrong-order`, ghi rõ linh kiện còn thiếu.

### 10.2 Assembly Rules — mã hóa trong registry (`assemblyOrder` + connector)

Không hard-code theo tên trong UI; quy tắc suy ra từ dữ liệu:

| Mô hình | Thứ tự (assemblyOrder) |
|---|---|
| Tàu | 0: đường ray · 1: 6 giá chuyển hướng · 2: toa đầu/giữa/đuôi · 3: mũi tàu, mũi toa đuôi, cần lấy điện |
| Cầu Rồng | 0: trụ cầu · 1: mặt cầu 1, 2 · 2: thân rồng · 3: dây treo, đầu rồng, đuôi rồng |
| Robot | 0: bệ đứng · 1: hai chân · 2: khung chậu · 3: thân · 4: đầu, khối nguồn, hai khớp vai · 5: hai cẳng tay · 6: hai bàn tay |
| PC | 0: case · 1: mainboard, PSU, quạt case · 2: CPU, RAM, GPU, SSD · 3: tản nhiệt CPU |

Quy tắc loại connector đã có từ Phase 1 (vd: CPU chỉ vào `socket`, RAM chỉ vào
`dimm-slot`, GPU chỉ vào `pcie`) — Smart Snap + Validation dùng chung dữ liệu này.

### 10.3 Kéo/thả + TransformControls (`viewer/Viewer.ts`)

- Kéo mesh: raycast + **mặt phẳng kéo vuông góc camera qua điểm cầm** (kế thừa ý
  tưởng `_moveEntryToNorm` của scene-dragon.js nhưng không cố định Y theo đích —
  PC xếp chồng theo chiều dọc nên cần kéo tự do 3D), giới hạn theo khung model + biên.
- Chế độ **Di chuyển** kéo vị trí; **Xoay** kéo ngang xoay quanh Y; **Tỷ lệ** kéo dọc
  co/giãn đều (0,5–2×). Chế độ **Chọn**: kéo chuột là xoay camera (không kéo linh kiện).
- **TransformControls** (`three/addons`) gắn vào linh kiện đang chọn theo chế độ
  công cụ; OrbitControls tự tắt trong lúc kéo gizmo hoặc kéo mesh; nhấn trúng gizmo
  thì để gizmo xử lý (raycast kiểm tra helper trước).
- Phân biệt click/chọn với kéo (ngưỡng 5 px). Trong lúc kéo: ghost wireframe tại
  đích (màu lục/vàng/đỏ theo kết quả snap) + highlight snap (xanh lá/vàng/đỏ).
- Panel Thuộc tính: nhập số vị trí (X/Y/Z), góc xoay (độ), tỷ lệ — áp dụng ngay vào
  mesh; nhập đúng đích (sai số ≤ 0,02 / 0,05 rad) thì tính là đã lắp.

### 10.4 Validation lắp ráp (`modules/assemblyValidation.ts` + `validationEngine.validateAssembly`)

Logic thuần trên dữ liệu registry: **Thiếu** (bắt buộc chưa lắp) / **Sai vị trí**
(lệch đích > 0,05) / **Sai góc xoay** (lệch > 0,1 rad ≈ 5,7°) / **Sai thứ tự**
(đối tác `assemblyOrder` nhỏ hơn chưa lắp) / **Kết nối không hợp lệ** (đối tác đã
lắp nhưng bản thân đối tác sai vị trí/góc). Trạng thái từng linh kiện:
Đúng / Sai / Thiếu / Chưa kiểm tra; tỷ lệ % = số Đúng / tổng số. Mỗi lỗi kèm vị trí
cần sửa + hướng dẫn sửa. Trang Kiểm tra kỹ thuật hiển thị kết quả thật này.

### 10.5 Hoàn thiện mô hình — 7 bước (`applicationShell.completeModel`)

(1) Validation Engine → (2) còn lỗi: hiển thị lỗi cụ thể + vị trí cần sửa ở trang
Kiểm tra kỹ thuật, KHÔNG hoàn thiện → (3) hợp lệ: animation căn chỉnh về đúng vị
trí → (4) `ProgressManager.markCompleted` (lưu local) → (5) toàn mô hình phát sáng
xanh dương (emissive/bloom, khôi phục được màu gốc) → (6) banner + toast hoàn thành
→ (7) nút "Mở Trình chiếu" sang trang Trình chiếu (nội dung đầy đủ ở Phase 6).
Sau hoàn thiện, animation trình diễn tự chạy: tàu chạy 0–350 km/h + vệt khí (Phase 2);
robot cử động khớp vai/khuỷu/cổ tay; quạt case PC quay; cầu sáng lần lượt theo
`assemblyOrder`. Tháo linh kiện khỏi mô hình đã hoàn thiện → hủy dấu hoàn thiện +
tắt phát sáng (trạng thái trung thực, không giữ "đã hoàn thiện" giả).

### 10.6 Kiểm thử logic Phase 3 (`scripts/phase3-logic-test.ts`)

Unit test Node (không cần trình duyệt/test runner): biên dịch bằng `tsc` sang
thư mục tạm `.tmp-p3test` (kèm `package.json` `{"type":"commonjs"}` để Node chạy
được CJS trong project `"type": "module"`), chạy `node`, xóa thư mục tạm. Test dùng
**dữ liệu registry thật** (35 linh kiện) + trạng thái giả lập: 122 checks —
snap đúng mọi linh kiện, wrong-order mọi linh kiện có điều kiện tiên quyết,
wrong-orientation, wrong-target (kể cả cặp đích cách 0,20), none, validation 100%
4 mô hình, thiếu/sai vị trí/sai góc/sai thứ tự/kết nối không hợp lệ. Xem kết quả ở
`TIEN_DO_TRIEN_KHAI.md` §Phase 3.

---

## 11. Phase 4 — Voice & AI (bổ sung kiến trúc, master prompt §§18–22)

### 11.1 Voice pipeline (`modules/voiceAssistant.ts` điều phối)

```
Người dùng gõ / bấm Micro nói tiếng Việt
    │ text / transcript (STT)
    ▼
VoiceAssistant.handleText(text, source)
    │ parseVoiceCommand (Intent Parser local — §11.2)
    ├─► câu hỏi (explain / get_assembly_status / validate_assembly)
    │       → AiConversationEngine.answerQuestion() → text trả lời (dữ liệu thật)
    └─► lệnh hành động (19 công cụ — §11.3)
            → validateToolCall (toolCalling) → OK mới thực thi
            → VoiceCommandExecutor.execute() → Viewer/AssemblyEngine/ValidationEngine
            → "Đang <hành động>…" rồi mới "Đã <hành động>." khi xong thật
    │ phản hồi hiển thị panel AI + đọc to (TTS vi-VN, nếu bật) + ghi lịch sử lệnh
    ▼
AiAssistantPanel (log chat + #ai-commands: lệnh gì, đích nào, Xong/Từ chối/Không hiểu)
```

### 11.2 Intent Parser (`modules/intentParser.ts` — logic thuần, không DOM/Three.js/mạng)

- Chuẩn hóa tiếng Việt: thường hoá + NFD bỏ dấu + `đ→d`, rồi khớp từ khóa + thực thể.
- Thực thể: tên hiển thị + `name` + `aliases` trong registry; cụm dài nhất thắng
  (vd: "mũi toa đuôi" thắng "mũi tàu"); hòa thì ưu tiên mô hình hiện tại; "bộ phận
  này / linh kiện này / linh kiện đang chọn" → linh kiện đang chọn; động từ hành
  động không nêu tên ("xoay linh kiện sang phải") cũng dùng linh kiện đang chọn.
- Thứ tự khớp: dừng → hoàn thiện → kiểm tra/trạng thái → giải thích → lắp ráp/
  chạy → chọn → zoom → xoay → di chuyển → reset → ẩn/hiện → tháo → lắp vào vị trí
  → "là gì". Bẫy đã xử lý: "lắp đúng chưa" không bị nhận thành "dừng"; "tiến lên"
  là di chuyển về trước, không phải lên trên; "cho tàu di chuyển về phía trước" là
  chạy tàu (`start_animation`), không phải dời root.
- Góc: số độ trong câu (`360 độ` → 2π); "sang trái/phải" = 45° (π/4).
- Câu không hiểu → `kind: 'unknown'` kèm lý do + câu mẫu, KHÔNG bịa hành động.

### 11.3 Structured Tool Calling (`modules/toolCalling.ts` + `modules/voiceCommandExecutor.ts`)

Đúng 19 công cụ cho phép (master prompt §20): `select_component`, `zoom_model`,
`zoom_component`, `rotate_model`, `rotate_component`, `move_model`,
`move_component`, `reset_model`, `show_component`, `hide_component`,
`start_assembly`, `snap_component`, `remove_component`, `validate_assembly`,
`complete_assembly`, `start_animation`, `stop_animation`, `explain_component`,
`get_assembly_status`. Mọi lệnh ngoài danh sách đều bị từ chối.

`validateToolCall` kiểm tra trước khi thực thi: tên công cụ, tham số (góc ≤ 720°,
hướng di chuyển/zoom hợp lệ, mode lắp ráp hợp lệ), target ID tồn tại, linh kiện
thuộc mô hình đang mở (khác mô hình → từ chối + nêu tên mô hình đúng), trạng thái
cho phép hành động (snap linh kiện đã lắp / tháo linh kiện chưa lắp / ẩn linh kiện
đang ẩn / zoom linh kiện đang ẩn / chạy khi đang chạy / dừng khi không có gì chạy
đều bị từ chối + giải thích). Executor chỉ chạy sau khi validation OK; lệnh
animation (`snap`/`remove`/`start_assembly`/`complete_assembly`) await tới khi
animation kết thúc (onDone) rồi mới trả kết quả — không báo thành công sớm.
`complete_assembly` chạy Validation Engine thật: chưa đạt thì chỉ ra lỗi, không tự
bỏ qua lỗi (dùng chung `finalizeCompletion` với nút Hoàn thiện ở UI).

Thực thi nối vào API thật đã có + API mới nhỏ ở Viewer (`rotateModelBy`,
`rotateComponentBy`, `moveModelBy`, `moveComponentBy`, `scaleComponentBy`,
`focusComponent`; `resetModelPosition` nay reset cả `root.position`) và
AssemblyEngine (`stopAllAnimations` cho lệnh "Dừng lại"). Xoay/di chuyển linh kiện
bằng giọng nói thì `markDetached` để trạng thái lắp ráp phản ánh đúng thực tế.
Di chuyển mô hình: mỗi bước 0,5 đơn vị (trước = −Z, sau = +Z, trái/phải = ∓/±X,
lên/xuống = ±Y).

### 11.4 Speech-to-Text / Text-to-Speech

- STT (`modules/voiceRecognition.ts`, class `WebSpeechRecognition`): Web Speech API
  (`SpeechRecognition`/`webkitSpeechRecognition`), `lang='vi-VN'`, `interimResults`
  (hiển thị "Đang nghe: …") + kết quả cuối. Lỗi báo đúng trạng thái: không hỗ trợ
  (Firefox/Safari) → gợi ý dùng Chrome/Edge; `not-allowed` → hướng dẫn cấp quyền
  micro; `no-speech` → nói to/rõ hơn; `network` → nhận dạng cần mạng (Chrome gửi âm
  thanh lên máy chủ Google); `audio-capture` → không tìm thấy micro.
- TTS (`modules/textToSpeech.ts`, class `TextToSpeech`): `speechSynthesis`, ưu tiên
  voice `vi-VN` (fallback voice mặc định + ghi log rõ khi máy không có voice Việt),
  chờ `voiceschanged` tối đa 1 s. Bật/tắt trong Cài đặt (`speakResponses`, mặc định bật).

### 11.5 AI Conversation Engine (`modules/aiConversation.ts`)

`AiConversationEngine.answerQuestion()` trả lời theo dữ liệu thật: mô hình hiện
tại, linh kiện đang chọn, tóm tắt lắp ráp (đã lắp/tổng, %, thiếu, linh kiện tiếp
theo theo `assemblyOrder`), báo cáo Validation Engine thật (cho "lắp đúng chưa"),
thao tác gần đây (tối đa 20, AppShell ghi khi chọn/lắp/tháo/kiểm tra/hoàn thiện).
Giải thích linh kiện: description + connector (loại + đối tác) + compatibleWith +
trạng thái lắp/ẩn + thứ tự lắp. Dữ liệu không có (vd: linh kiện chưa có mô tả) →
nói rõ chưa có thông tin, KHÔNG bịa thông số. Câu là lệnh điều khiển thì
`answerQuestion()` trả `null` để VoiceAssistant chuyển cho executor.

### 11.6 AI Provider abstraction (`modules/aiProviders.ts`, master prompt §22)

Interface `AiProvider` (`getInfo()` + `ask()`) + `AiProviderRegistry` (active mặc
định `'local'`). `LocalAiProvider` trả lời bằng Conversation Engine. `GeminiProvider`
(chính) / `GroqProvider` (dự phòng) ở trạng thái `UnconfiguredCloudProvider`:
`ask()` reject với thông báo rõ ràng, KHÔNG gọi mạng, KHÔNG tốn chi phí; `setActive`
từ chối chuyển sang provider chưa cấu hình (fail closed — luôn có engine trả lời).
**Không key thật, không key trong frontend/repo.** Cấu hình sau này (khi chủ phê
duyệt): key trong biến môi trường của server (backend proxy), không nhập key vào
trình duyệt. Hiển thị trong Settings (`#settings-ai-status`) + panel AI:
"AI API chưa cấu hình — đang chạy chế độ lệnh local".

### 11.7 Kiểm thử logic Phase 4 (`scripts/phase4-logic-test.ts`)

Unit test Node (cùng cách chạy như §10.6, thư mục tạm `.tmp-p4test`): parser (cả 4
nhóm lệnh mẫu master prompt §19, alias tiếng Việt, ngữ cảnh "bộ phận này", câu
không hiểu, thực thể khác mô hình), tool validation (sai đích/không hợp lệ), Conversation
Engine (giải thích/thiếu/tiếp theo/hướng dẫn/validation thật trên dữ liệu registry),
Executor với context giả (từ chối thì KHÔNG thực thi, snap đổi trạng thái, hoàn
thiện chỉ khi đủ). Xem kết quả ở `TIEN_DO_TRIEN_KHAI.md` §Phase 4.
STT/TTS/microphone KHÔNG test được bằng Node — NOT TESTED, kiểm chứng bằng trình
duyệt thật.

---

## 12. Phase 5 — Gesture Control (bổ sung kiến trúc, master prompt §§23, 32)

### 12.1 Gesture pipeline (`modules/gestureRecognition.ts` — class `GestureRecognition`)

```
Người dùng bật cử chỉ (Settings gestureEnabled) → bấm "Bật camera"
    │ lazy load (chỉ lúc này mới nạp model)
    ▼
HEAD-check public/vendor/mediapipe/hand_landmarker.task (404 → lỗi rõ trong panel)
    │ dynamic-import vendor/mediapipe/vision_bundle.mjs (local, /* @vite-ignore */)
    ▼
FilesetResolver.forVisionTasks(vendor/mediapipe/wasm/) → HandLandmarker.createFromOptions
    │ delegate GPU, lỗi → CPU; numHands = 2
    ▼
Rust WASM thử trước: dynamic-import vendor/kineverse-core/kineverse_core.js
    │ WasmHandPipeline.process_landmarks(flat_xyz, aspect, hand, hscore, t_sec) → JSON
    │ nạp/chạy lỗi → fallback vĩnh viễn sang classifier TS, backend hiển thị trong panel
    ▼
getUserMedia 640×480 (timeout 15 s) → rAF loop → detectForVideo(video, timestamp)
    │ landmarks 21 điểm/tay (NormalizedLandmark[][]) → classifier (§12.2)
    │ + TwoHandWristTracker (§12.2) → GestureEvent → GestureActionController (§12.3)
    ▼
GesturePanel vẽ landmark + vùng hiệu chỉnh lên canvas overlay, cập nhật trạng thái
```

Video element thuộc về panel (engine chỉ set `srcObject` + `play()`); `stop()` dừng
track + rAF + reset pipeline. Không lưu/gửi video hay landmark — xử lý hoàn toàn local.
`startDemo()` chạy tay giả lập chu kỳ 9 s qua cùng pipeline (ghi rõ là demo trong UI).

### 12.2 Classifier (`GestureClassifier` + `TwoHandWristTracker` — logic thuần)

Port 1:1 `JsFallbackPipeline` của kineverse-ai (cùng features, ngưỡng, độ trễ ổn định,
smoothing con trỏ, sự kiện kéo MOVE): 6 cử chỉ `open-palm` / `point` / `pinch` /
`fist` / `two-fingers` / `none`. Chốt khi độ tin cậy ≥ `gestureConfidence` (mặc định
0,6) **và** ổn định đủ `gestureStableFrames` (mặc định 4) frame liên tiếp; dưới ngưỡng
→ `none`, không ra lệnh. Con trỏ = điểm giữa ngón cái–trỏ khi pinch, làm mượt EMA
`gestureSmoothing` (mặc định 0,72). Mất tay grace 8 frame rồi mới NO_HAND + RELEASE;
tay < 21 landmark → NO_HAND. `TwoHandWristTracker` chạy trên cả 2 backend: tỉ lệ
khoảng cách 2 tay → zoom (throttle 80 ms, thay đổi tối thiểu 0,015); góc cổ tay
(delta > 0,12 rad, kẹp 0,3 rad/sự kiện) chỉ khi tay đứng yên — tay vừa xoay vừa dịch
chuyển hoặc nắm tay → không xoay.

### 12.3 Ánh xạ cử chỉ → hành động (`modules/gestureActions.ts` — `GestureActionController`)

Master prompt §23 (ghi đè README gốc ở fist): open-palm → ACTIVATE (bật điều khiển
bằng tay + hiện gợi ý); point → SELECT (raycast chọn, không kéo); pinch → GRAB +
kéo (cùng cơ chế kéo Phase 3); **fist → HOLD** (giữ/kéo linh kiện đang chọn; README
gốc map fist → CANCEL — Phase 5 không tắt điều khiển); two-fingers → SWITCH_MODE
(đổi chế độ công cụ bằng cách bấm đúng nút toolbar); tay di chuyển khi không giữ vật
→ orbit camera (cùng chiều quy ước kéo chuột); 2 tay → zoom; cổ tay → xoay mô hình.
Controller nhận `GestureViewer` — interface cấu trúc tối thiểu (không import `Viewer`,
để test Node không kéo three.js) — và thực thi: kiểm tra vùng hiệu chỉnh
(`gestureCalibrationInset`, mặc định 0,1 — tâm tay ngoài vùng → không ra lệnh),
tay rời khung / tắt cử chỉ / đổi cử chỉ không qua RELEASE → thả linh kiện ngay
(không "ghost drag"). Phản hồi hiển thị mỗi frame (tên cử chỉ + hành động) qua
`GesturePanel.setStatusText` (tách khỏi `setEngineStatus` quản lý nút/canvas).

### 12.4 Viewer — API cử chỉ (`viewer/Viewer.ts`)

Kéo/thả refactor thành `createDragState` / `beginDrag` / `applyDragMove` / `endDrag`
dùng chung cho chuột và cử chỉ (kéo cử chỉ luôn dùng ngữ nghĩa MOVE bất kể tool mode);
raycast tách bản NDC (`pickComponentAtNdc` / `rayToPlaneAtNdc` / `pointerEventToNdc`).
API mới: `selectAtNormalized(x,y)`, `beginGestureDrag(componentId,x,y)`,
`moveGestureDrag(x,y)`, `endGestureDrag()`, `isGestureDragging()`,
`orbitCameraVertical(angle)`. Chuột bỏ qua khi đang kéo bằng cử chỉ và ngược lại;
hành vi chuột Phase 3 giữ nguyên (đã hồi quy 122 checks PASS).

### 12.5 Cài đặt cử chỉ (`core/settings.ts` + `modules/settingsPanel.ts`)

`gestureEnabled: false` (camera mặc định TẮT), `gestureConfidence: 0,6`,
`gestureSmoothing: 0,72`, `gestureStableFrames: 4`, `gestureCalibrationInset: 0,1` —
lưu localStorage `spacemotion.settings.v1`, áp dụng live cho classifier; tắt master
switch → dừng camera/demo ngay; đổi mô hình → reset trạng thái hành động cử chỉ.
Panel (`modules/gesturePanel.ts`, `#gesture-panel`): preview video + canvas overlay
(landmark + vùng hiệu chỉnh), trạng thái 6 mức (đang tìm / 1 tay / 2 tay / không thấy
tay / chưa cấp quyền / không có camera), nút Bật camera / Tay giả lập, hướng dẫn thao
tác, trạng thái backend (Rust WASM / TS fallback).

### 12.6 Kiểm thử logic Phase 5 (`scripts/phase5-logic-test.ts`)

Unit test Node (cùng cách chạy như §10.6, thư mục tạm `.tmp-p5test`): tay giả lập 5 tư
thế, classifier (ổn định N frame, ngưỡng tin cậy, mất tay grace, landmark thiếu,
smoothing EMA), `TwoHandWristTracker` (zoom xa/gần/đứng yên/1 tay, xoay cổ tay),
vùng hiệu chỉnh, `GestureActionController` với viewer giả (chọn/kéo/thả, fist, tay
rời khung, orbit, zoom, xoay cổ tay, đổi chế độ, phản hồi hiển thị). Xem kết quả ở
`TIEN_DO_TRIEN_KHAI.md` §Phase 5. Camera/nhận diện tay thật KHÔNG test được bằng
Node — NOT TESTED, kiểm chứng bằng trình duyệt thật + webcam.

---

## 13. Phase 6 — Movement & Presentation (bổ sung kiến trúc, master prompt §§24–25, 28)

### 13.1 Model Movement Controller (`modules/modelMovement.ts` — logic thuần)

Phân biệt RÕ 3 loại chuyển động (ghi trong `describeLastMovement`, UI hiển thị đúng loại):
**camera** — camera di chuyển quanh mô hình (OrbitControls / zoom / preset view), mô hình
đứng yên; **model** — toàn bộ root dời vị trí trong không gian, camera đứng yên;
**component** — một linh kiện dời riêng, mô hình + camera đứng yên.

- `ModelMovementController` nhận `MovementPort` (interface cấu trúc tối thiểu —
  Viewer thật hoặc fake trong test): `moveModel(direction, steps)` / `moveComponent(id,
  direction, steps)` / `startContinuous(direction, intervalMs)` (một bước ngay + một
  bước mỗi interval) / `tick()` / `stop()` (dừng ngay) / `reset()` (về 0,0,0).
- Bước di chuyển 0,5 đơn vị (khớp lệnh giọng nói Phase 4); hướng: trước = −Z, sau = +Z,
  trái/phải = ∓/±X, lên/xuống = ±Y. Giới hạn: mô hình X/Z ±4, Y −1..3; linh kiện X/Z ±6,
  Y −1..4 — vượt thì kẹp lại + `clamped: true`, không dời ra khỏi tầm nhìn.
- Điều khiển bằng: nút giao diện 6 hướng (giữ để di chuyển liên tục) + Dừng + Đặt lại vị
  trí; chuột (chế độ "Kéo mô hình bằng chuột" — kéo vào mô hình thì dời cả root theo
  hướng phải/lên của camera, đổi pixel → mét theo độ sâu mô hình); WASD (W/S/A/D, Q/E)
  khi bật chế độ di chuyển mô hình; giọng nói (`move_model`/`move_component` Phase 4
  nay đi qua controller); kịch bản animation. Lệnh "Dừng lại" (`stop_animation`) nay
  dừng TẤT CẢ: tàu/trình diễn + animation lắp ráp + di chuyển liên tục + tween
  camera/xoay + tự chạy trình chiếu.

### 13.2 Viewer — API di chuyển + tween (`viewer/Viewer.ts`)

- `getModelPosition` / `setModelPosition` (kẹp `MODEL_MOVE_BOUNDS`), `getModelRotationY`,
  `setModelMoveMode` (kéo mô hình: `handlePointerDown/Move/Up` xử lý riêng — tắt
  OrbitControls khi kéo, click < 5 px vẫn chọn linh kiện), `getCameraState` /
  `setCameraState` (snapshot/khôi phục khi thoát trình chiếu), `animateCameraTo` /
  `rotateModelAnimated` / `focusComponentAnimated` (tween easeInOutCubic qua vòng lặp
  `animate()`, hủy tween cùng loại trước khi chạy mới), `stopModelMotion` (hủy tween),
  `isAutoRotate`. `resetModelPosition` hủy tween xoay trước khi reset.
- Lệnh giọng nói "Xoay mô hình 360 độ" nay xoay mượt (45° ~ 300 ms, 360° ~ 1200 ms) —
  `ToolExecutionContext.rotateModel` đổi sang `Promise<void>`, executor await tới khi
  xoay xong mới báo thành công (Phase 4 xoay tức thời).
- Animation sau hoàn thiện dùng lại engine Phase 2–3, không bịa chuyển động mới: tàu
  0–350 km/h + vệt khí; robot khớp vai/khuỷu/cổ tay dao động sin; quạt PC quay; cầu
  sáng lần lượt theo `assemblyOrder` (1 s/cấu kiện).

### 13.3 Presentation Mode (`modules/presentationMode.ts` + `modules/presentationPanel.ts`)

Kịch bản 8 bước (`buildPresentationScript` — từ registry thật, highlight mở rộng
thành một bước con mỗi linh kiện theo `assemblyOrder`): (1) overview → (2) rotate
(autorotate) → (3) explode (scatter) → (4) highlight × N (tên + mô tả từng linh kiện)
→ (5) connections (Connection View + số connector thật) → (6) assemble → (7) complete
(Validation Engine thật — đạt mới phát sáng xanh dương) → (8) run (animation phù hợp
từng mô hình).

`PresentationRunner` (port → Viewer/AssemblyEngine/ValidationEngine thật):
`next()`/`previous()` tay từng bước; `startAuto(stepMs)`/`pauseAuto()`/`resumeAuto()`/
`stop()` — tắt autorotate + connection + animation; mỗi bước đặt caption "Bước X/8 — …"
qua `port.setCaption`; explode/assemble await animation xong mới sang bước sau.

`PresentationPanel` (DOM: trang Trình chiếu + thanh trình chiếu nổi): `#app.presenting`
(CSS) ẩn leftnav/rightbar/bottom-toolbar/AI panel, chỉ giữ khung 3D + `#presentation-bar`
(bước + chú thích + Trước/Tiếp theo + Tự động/Tạm dừng + Kéo mô hình + Dừng di chuyển +
Thoát).

`AppShell.enterPresentation()` chụp snapshot (camera + vị trí mô hình + trạng thái lắp
ráp + phát sáng + chế độ chạy + tự xoay + connection + trang + linh kiện đang chọn);
`exitPresentation()` khôi phục ĐÚNG trạng thái đó. Phím tắt: →/← chuyển bước, Space tạm
dừng/tiếp tục, Esc thoát.

### 13.4 Demo Mode (`modules/demoMode.ts` — logic thuần)

- Kịch bản = danh sách bước, mỗi bước một hoặc nhiều `DemoAction`; `DemoRunner`
  thực thi tuần tự qua `DemoPort` (AppShell nối vào engine thật — VoiceAssistant +
  Intent Parser + Tool Calling, Assembly + Validation Engine, Presentation Runner).
  Bước có `expectFailure` (validate sau khi cố tình lắp sai): kết quả lỗi là ĐÚNG
  kịch bản, runner đi tiếp; bước thường thất bại thật → runner dừng, status `failed`.
  Chạy tự động (mỗi bước cách 700 ms) hoặc tay từng bước; `stop()` dừng giữa chừng.
- Trạng thái demo (`demoAssembledIds`): một vài đã lắp, một vài chưa — robot đế+thân;
  PC case+mainboard; tàu ray+6 bogie; cầu trụ+mặt cầu 1.
- Kịch bản robot đúng 10 bước (§28): mở thư viện → chọn robot → xoay/phóng to bằng
  chuột → nói "Xoay mô hình 360 độ" → nói "Chọn cánh tay robot" (alias `cánh tay` /
  `cánh tay robot` mới thêm cho khớp vai trong registry) → highlight xanh dương khớp
  vai (bước `verify-selected`) → nói "Phóng to bộ phận này" → vào Assembly Studio,
  lắp ráp toàn bộ, cố tình lắp sai bàn tay phải → kiểm tra báo lỗi vị trí bàn tay phải, lắp lại
  vào đúng connector → Hoàn thiện mô hình → phát sáng xanh dương + animation +
  chuyển Presentation Mode tự chạy. PC/tàu/cầu 6 bước tương tự.
- Chuẩn bị demo (`prepare`): mở panel AI, thử bật micro (không await —
  `toggleListening` chờ tới khi ngừng nói; lỗi quyền/không hỗ trợ tự báo trong panel
  AI, demo vẫn chạy), thử bật gesture (chỉ khi đã bật trong Cài đặt).

### 13.5 Kiểm thử logic Phase 6 (`scripts/phase6-logic-test.ts`)

Unit test Node (cùng cách chạy như §10.6, thư mục tạm `.tmp-p6test`): di chuyển 6
hướng + kẹp giới hạn + reset, di chuyển liên tục (start/tick/stop), phân biệt
camera/mô hình/linh kiện, kịch bản 8 bước đúng thứ tự cho cả 4 mô hình (tàu 20,
cầu 13, robot 14, PC 16 bước hiển thị), caption highlight chứa tên + mô tả,
runner chạy đúng thứ tự + complete đạt/không đạt (không đạt thì KHÔNG phát sáng),
auto/pause/resume/stop, demo robot 10 bước (§28, đúng thứ tự action, lắp sai →
validation 86% → sửa → hoàn thiện), demo dừng giữa chừng / bước thất bại thật,
validation thật trên registry (lắp sai bàn kẹp WRONG_POSITION → sửa lại 100%).
Xem kết quả ở `TIEN_DO_TRIEN_KHAI.md` §Phase 6. Trình chiếu/demo trong trình duyệt
thật KHÔNG test được bằng Node — NOT TESTED, kiểm chứng bằng trình duyệt thật.

## 14. Phase 7 — Backend & Persistence (bổ sung kiến trúc, master prompt §§26–27, 32)

### 14.1 Data Store (`modules/dataStore.ts` — kho lưu trữ local, KHÔNG tạo backend server mới)

- `StorageBackend` (interface async `get/set/remove/keys/clear`): `IndexedDbBackend`
  (database `spacemotion-db`, object store `kv`, keyPath `key` — kho chính cho dữ
  liệu lớn) → `LocalStorageBackend` (tiền tố `spacemotion.store.v1:` — fallback khi
  IndexedDB không khả dụng, vd: chế độ riêng tư chặn IndexedDB) → `MemoryBackend`
  (RAM — fallback cuối, mất khi tải lại trang). `DataStore.create()` thử theo thứ
  tự đó, không throw — luôn trả về kho dùng được + `StorageStatus` ghi rõ loại
  backend đang dùng (hiển thị ở pill topbar `#status-backend`, trang Báo cáo,
  trang Cài đặt). Mọi lỗi lưu trữ đều được bắt + log, app vẫn chạy offline.
- Dữ liệu trong kho: báo cáo đã lưu (`report:<id>`), lịch sử thao tác (`actions`,
  tối đa 500, FIFO), kết quả kiểm tra (`validations`, tối đa 100), hàng chờ đồng
  bộ (`outbox`, tối đa 200), bản sao lưu tiến trình (`progress-backup`), tiến
  trình mới nhất đã đồng bộ (`progress-latest:<modelId>`), bản sao settings
  (`settings-mirror`), meta migration (`meta`). Tiến trình nhẹ + settings vẫn ở
  localStorage như cũ (ProgressManager / SettingsManager) — kho mới chỉ giữ bản sao.
- Migration (`parseLegacyProgress` — logic thuần, test Node được): đọc +
  kiểm tra `spacemotion.progress.v1` (export `PROGRESS_STORE_KEY` từ
  `progressManager.ts`), chép bản sao lưu sang kho mới; bản ghi sai định dạng bị
  bỏ qua (đếm `skipped`) chứ không làm hỏng cả đợt; chạy 1 lần duy nhất (cờ trong
  meta), KHÔNG xóa key cũ, KHÔNG đổi nguồn đọc của ProgressManager.

### 14.2 Backend / API Integration (`modules/backendApi.ts` — viết lại từ stub)

Interface `BackendApi`: `getMode()` (`'local' | 'http`), `getLabel()`, `ping()`,
`saveProgress()`, `loadProgress()`, `saveReport()`, `listReports()`,
`fetchModelConfig()`, `setOffline()`, `syncOutbox()`.

- `LocalDemoBackend` (MẶC ĐỊNH): lưu/đọc qua DataStore, giả lập độ trễ mạng 80 ms
  + trạng thái online/offline (`setOffline` — mô phỏng). Offline: ghi tiến độ/báo
  cáo xếp vào outbox trong DataStore (`{ok:false, reason}` rõ ràng, không mất dữ
  liệu); `syncOutbox()` ghi các mục đã xếp hàng vào kho khi có mạng lại.
  `fetchModelConfig` đọc từ registry local (không gọi mạng).
- `HttpBackend`: fetch tới URL cấu hình trong Settings (`backendUrl`), timeout
  3–5 s qua `AbortController` (`globalThis.setTimeout` — chạy được cả trong test
  Node); mọi lỗi mạng trả `{ok:false, reason}`, không throw. Endpoints theo hợp
  đồng: `GET /api/health`, `POST /api/progress`, `GET /api/progress/:id` (404 →
  null), `POST /api/reports`, `GET /api/reports`, `GET /api/models/:id`.
  **Mặc định TẮT — không có URL mặc định trỏ tới server nào.**
- `createBackendApi(settings, store)`: `backendUrl` trống → LocalDemoBackend; có
  URL → HttpBackend. AppShell đổi adapter ngay khi settings đổi + mirror settings
  vào kho. Đồng bộ tiến độ thật: AppShell debounce 500 ms sau mỗi lần tiến độ
  đổi rồi gọi `saveProgress` (animation lắp ráp phát nhiều lần onChange).

### 14.3 Báo cáo kết quả (`modules/reportBuilder.ts` + `modules/reportPanel.ts`)

- `buildReport` (logic thuần): từ registry + trạng thái lắp + Validation Engine
  thật + thời gian thực hiện + lịch sử thao tác → `ReportRecord` (id, model,
  assembled/missing, correct/wrong, percent, valid, 4 nhóm lỗi vị trí/góc/kết
  nối/thứ tự kèm message + fix, startedAt/durationMs/durationText, actionHistory,
  source `completion | manual`). Số liệu lấy từ Validation Engine, không tự tính
  lại theo cách khác. Thời gian thực hiện: mốc bắt đầu lắp ráp do AppShell ghi
  (mở chế độ lắp ráp / Tách lớp / cầm kéo linh kiện lần đầu; fallback lần mở gần
  nhất; không rõ thì `durationText` ghi rõ "không rõ").
- Xuất file thật (`downloadTextFile` — Blob + `URL.createObjectURL` + click ẩn):
  JSON (`reportToJson`), Markdown (`reportToMarkdown`), CSV (`reportToCsv` — 1
  dòng/linh kiện, `csvEscape` đúng dấu phẩy/ngoặc kép); tên file
  `bao-cao-<model>-YYYY-MM-DD-HHMMSS.<ext>`.
- `ReportPanel` (trang Báo cáo): báo cáo hiện tại (chạy validation thật lúc mở
  trang) + nút xuất 3 định dạng + nút Lưu + danh sách báo cáo đã lưu (mở lại /
  xóa có xác nhận) + lịch sử thao tác đã lưu (20 gần nhất). **Mỗi lần Hoàn thiện
  mô hình tự tạo 1 bản ghi báo cáo** (`finalizeCompletion` → `saveCompletionReport`
  qua BackendApi, `source: 'completion'`).
- Cài đặt (`core/settings.ts` + `settingsPanel.ts`): thêm `backendUrl: ''`; ô nhập
  URL + nút "Kiểm tra kết nối" (gọi `ping()` thật) + dòng trạng thái kho lưu trữ;
  nút "Xóa toàn bộ dữ liệu local" (confirm 2 lớp — xóa kho DataStore + mọi key
  `spacemotion.*` trong localStorage, rồi reload; chỉ xóa dữ liệu demo trong trình
  duyệt, không chạm file gốc trên đĩa).

### 14.4 Kiểm thử logic Phase 7 (`scripts/phase7-logic-test.ts`)

Unit test Node (cùng cách chạy như §10.6, thư mục tạm `.tmp-p7test`): 79 checks —
migration (null/JSON hỏng/mảng/hợp lệ/bản ghi hỏng), MemoryBackend, DataStore
(migration 1 lần, báo cáo CRUD, lịch sử thao tác giới hạn 500 FIFO, lịch sử kiểm
tra, outbox, settings mirror), reportBuilder (formatDuration, PC đủ 100%, thiếu
CPU → 78% — tản nhiệt sai thứ tự vì cần CPU trước, sai vị trí GPU, lỗi kết nối
toa giữa, startedAt null), xuất file (JSON/Markdown/CSV/csvEscape/tên file),
LocalDemoBackend (ping, save/load tiến độ, save/list báo cáo, fetchModelConfig,
offline → outbox → sync), factory, **HttpBackend qua server HTTP local thật trên
127.0.0.1** (không mock fetch). IndexedDB thật KHÔNG chạy được trong Node —
NOT TESTED, kiểm chứng bằng trình duyệt thật. Xem kết quả ở
`TIEN_DO_TRIEN_KHAI.md` §Phase 7.

## 15. Phase 8 — QA & Optimization (bổ sung kiến trúc, master prompt §§29–30, 32)

### 15.1 Bộ test gộp (`scripts/run-all-logic-tests.ps1` + `package.json` script `test`)

`npm test` chạy toàn bộ test logic bằng một lệnh: biên dịch riêng từng file test
bằng `tsc` sang thư mục `.tmp-pNtest` (giữ đúng cờ từng phase: Phase 3 KHÔNG
`--strict`, Phase 4–8 có `--strict`; thêm `--rootDir .` để đường dẫn output thống
nhất — không có `--rootDir`, file test không import `src/` sẽ biên dịch ra
`.tmp-pNtest/<file>.js` thay vì `.tmp-pNtest/scripts/<file>.js`), chạy bằng
`node`, đối chiếu dòng tổng kết `PASSED (N checks)`, cộng dồn, xóa thư mục tạm;
phase nào throw thì dừng luôn, exit 1. Tổng sau Phase 8: **463 checks**
(P3 122 + P4 79 + P5 60 + P6 93 + P7 79 + P8 30), exit 0, không sửa test cũ nào.

### 15.2 Kiểm tra QA tĩnh Phase 8 (`scripts/phase8-qa-checks.ts`)

30 check chạy bằng Node (không trình duyệt, không mạng) trên mã nguồn tĩnh:
package.json không BOM + có script test + version 0.8.0; không URL `http(s)://`
nào trong `src/` + `index.html`; không TODO/FIXME/stub trong `src/` +
`index.html`; MediaPipe nạp lười thật (dynamic import bundle vendor + kiểm tra
file `.task` trước khi nạp + `import type` từ npm, không value import); Viewer
dispose đúng; file vendor còn đủ trên đĩa; marker gốc `index.html`/`main.ts`
còn đủ. Chạy trong `npm test` như một phase.

### 15.3 Tối ưu dispose GPU (`viewer/Viewer.ts` — sửa rò thật)

- `buildScanPlane`: trước Phase 8 gọi `scanGroup.clear()` không dispose con cũ
  → mỗi lần đổi mô hình rò 1 BoxGeometry + 1 EdgesGeometry + 2 material. Đã thêm
  `disposeScanGroupChildren()` dispose trước `clear()`.
- `dispose()`: thêm `this.composer.dispose()` (render target của EffectComposer
  bloom; trước đây chỉ dispose renderer).
- `disposeModel`: dùng helper mới `disposeMaterial()` — dispose material + mọi
  texture nó giữ (`map`, `emissiveMap`, `normalMap`, `roughnessMap`,
  `metalnessMap`, `alphaMap`, `aoMap`, `bumpMap`, `envMap`). Hiện mô hình chỉ
  dùng hình học thủ tục + màu, không có texture nào nên là phòng ngừa.
- Không giảm polygon/texture: segment lớn nhất `SphereGeometry(1, 28, 12)` và
  `CylinderGeometry(…, 24)`; mô hình không fetch tài nguyên ngoài.

### 15.4 Báo lỗi nạp mô hình rõ ràng (`modules/applicationShell.ts` — `switchModel`)

`definition.build()` / `viewer.loadModel()` lỗi thì bắt + toast
(`Không nạp được mô hình <tên>: <lý do>` / `Lỗi hiển thị mô hình <tên>: <lý do>`)
+ log console, mô hình cũ còn nguyên; `currentModel` chỉ gán sau khi `loadModel`
thành công. Không thêm spinner khi đổi mô hình: build đồng bộ hình học thủ tục
(không mạng/tài nguyên ngoài) nên spinner không kịp vẽ — xem
`KET_QUA_KIEM_THU.md` §4.3. Loading indicator khi tải MediaPipe đã có từ P5
(trạng thái `Đang tải MediaPipe HandLandmarker (local)…` + kiểm tra HEAD file
`.task` + fallback GPU→CPU, WASM→TS).

### 15.5 Kiểm thử logic Phase 8 (`scripts/phase8-qa-checks.ts`)

Xem §15.2 (30 checks, chạy trong `npm test`). Real-browser vẫn NOT TESTED —
checklist kiểm tra bằng trình duyệt thật ở `KET_QUA_KIEM_THU.md` §7 (rendering,
FPS 45–60, tương tác chuột/kéo, STT/TTS/mic, camera/cử chỉ, IndexedDB/download,
presentation/demo). Xem kết quả ở `TIEN_DO_TRIEN_KHAI.md` §Phase 8.

## 7. Tài nguyên kế thừa (COPY — nguồn gốc + trạng thái)

| Tài nguyên | Nguồn gốc | Đích trong D:\NCKH4cham0 | Trạng thái |
|---|---|---|---|
| `scene-dragon.js` (20.114 B) | `D:\mergeDuAnDA\kineverse-ai\web\js\` | Chuyển thể thành `src/models/bridge.ts` (logic + số liệu) | Đã chuyển thể, giữ nguyên số liệu |
| `unity-bridge.js` (3.567 B) | `D:\mergeDuAnDA\kineverse-ai\web\js\` | Hợp đồng lệnh → `src/core/commandBus.ts` + `src/core/types.ts` | Đã kế thừa format, không nhúng Unity |
| `index.html` gốc (4.447 B) | `D:\mergeDuAnDA\kineverse-ai\web\` | Bố cục tham khảo cho `index.html` mới (topbar + sidebar + viewport) | Đã tham khảo |
| File tham khảo tàu (18.144 B) | `docs/Hologram_tau_cao_toc.html` | Chuyển thể thành `src/models/train.ts` | Đã port, giữ nguyên kích thước/vị trí/mô tả |
| MediaPipe vendor (~19,4 MB: `vision_bundle.mjs` + `wasm/` SIMD/non-SIMD) | `D:\mergeDuAnDA\kineverse-ai\web\vendor\mediapipe\` | `public/vendor/mediapipe/` | Đã COPY nguyên vẹn, **đang dùng thật ở Phase 5** (HandLandmarker local, không CDN) |
| `hand_landmarker.task` (7.819.105 B, sha256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`) | `D:\mergeDuAnDA\kineverse-ai\web\models\` | `public/vendor/mediapipe/hand_landmarker.task` | Đã COPY, **đang dùng thật ở Phase 5** |
| Unity WebGL build (26.076.939 B) | `D:\mergeDuAnDA\kineverse-ai\unity-build\` | **KHÔNG copy** (quyết định D2) | — |
| Rust WASM `pkg/kineverse_core_bg.wasm` | `D:\mergeDuAnDA\kineverse-ai\web\pkg\` | `public/vendor/kineverse-core/` (Phase 5: `kineverse_core.js` + `kineverse_core_bg.wasm` + `.d.ts`) | Đã COPY + dùng thử ở Phase 5 (fallback TS khi lỗi; chưa kiểm chứng trình duyệt thật) |

**Không sửa file gốc nào** trong `D:\mergeDuAnDA\kineverse-ai` (chỉ đọc + copy).

---

## 8. Kiểm thử Phase 1 (trung thực)

| Kiểm thử | Kết quả |
|---|---|
| `npm install` (VM, kiểm tra trước) | PASS — 22 packages |
| `npm run build` = `tsc --noEmit && vite build` (VM) | **PASS** — exit 0, 31 modules, `dist/index.html` 2,73 kB + `dist/assets/index-*.js` 631,24 kB (gzip 161,14 kB) + CSS 3,01 kB; vendor MediaPipe copy đủ vào `dist/vendor/mediapipe/` |
| Bundle không chứa CDN | PASS — grep `cdn.jsdelivr\|cdnjs\|unpkg` trong bundle: 0 kết quả |
| `npm install` + `npm run build` trên PC | Xem TIEN_DO_TRIEN_KHAI.md §Phase 1 (chạy sau khi copy) |
| Preview qua WMI + `Invoke-WebRequest http://127.0.0.1:4173/` | Xem TIEN_DO_TRIEN_KHAI.md §Phase 1 |
| **Phase 2 trên PC: `npm install` + `npm run build` + preview WMI** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 2 (build exit 0, 52 modules, bundle 685,89 kB; preview 200 + đủ marker giao diện; bundle/CSS 0 tham chiếu CDN) |
| **Phase 3 trên PC: `npm run build` + preview WMI + unit test logic** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 3 (build exit 0, bundle JS 745,52 kB; preview 200 + đủ marker Phase 3; unit test Node 122 checks PASS) |
| **Phase 4 trên PC: `npm run build` + preview WMI + unit test logic** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 4 (build exit 0, 60 modules, bundle JS 787,91 kB; preview 200 + đủ marker Phase 4; unit test Node 79 checks PASS + hồi quy Phase 3 122 PASS) |
| **Phase 5 trên PC: `npm install` + `npm run build` + preview WMI + unit test logic** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 5 (build exit 0, 62 modules, bundle JS 816,995 B; preview 200 + đủ marker Phase 5 + vendor 200; unit test Node 60 checks PASS + hồi quy Phase 4 79 + Phase 3 122 PASS) |
| **Phase 6 trên PC: `npm run build` + preview WMI + unit test logic** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 6 (build exit 0, 65 modules, bundle JS 858,992 B; preview 200 + đủ 52 marker Phase 6; unit test Node 93 checks PASS + hồi quy Phase 5 60 + Phase 4 79 + Phase 3 122 PASS) |
| **Phase 7 trên PC: `npm run build` + preview WMI + unit test logic** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 7 (build exit 0, bundle JS 887,06 kB; preview 200 + đủ 21 marker Phase 7; unit test Node 79 checks PASS + hồi quy Phase 6 93 + Phase 5 60 + Phase 4 79 + Phase 3 122 PASS) |
| **Phase 8 trên PC: `npm test` (gộp) + `npm run build` + preview WMI + kiểm tra QA tĩnh** | **PASS** — xem TIEN_DO_TRIEN_KHAI.md §Phase 8 + KET_QUA_KIEM_THU.md (build exit 0, 68 modules, bundle JS 887.971 B; preview 200 + đủ 21 marker + vendor 200; `npm test` 463 checks PASS: logic P3–P7 433 + QA tĩnh P8 30; bundle 0 CDN, 0 `https://`, 0 TODO Phase) |
| **Real-browser rendering (Chrome/Edge trên PC)** | **NOT TESTED** — worker Phase 1 không có browser task; agent cha kiểm chứng sau (mở trang, xoay/zoom/chọn linh kiện/đổi 4 mô hình, kiểm tra highlight + console không lỗi) |

---

## 9. Giới hạn & rủi ro còn tồn tại (Phase 8)

1. **Chưa test trình duyệt thật** — build pass không đồng nghĩa render đúng; cần kiểm chứng bằng mắt + console trước khi coi viewer là xong.
2. **Tách lớp/Lắp ráp đã có animation mượt (Phase 3)** — Exploded View xếp tầng theo thứ tự lắp, 0,7 s/linh kiện; magnetic snap 0,58 + kéo/thả + ghost wireframe đã xong.
3. **UnrealBloomPass đã xong ở Phase 2** (EffectComposer + bật/tắt bloom + chế độ xem thực + quét + chạy tàu/vệt khí).
4. **Ghost wireframe đã hiển thị khi kéo (Phase 3)** — khung tại vị trí đích, màu theo kết quả Smart Snap (lục/vàng/đỏ); `LabEnvironment.setGhostFrames` vẫn còn nhưng Viewer dùng ghost riêng theo linh kiện đang kéo.
5. **Tà vẹt tàu** đổi từ line sang hộp mỏng để raycast được (sai khác nhỏ so với bản gốc, có chủ đích).
6. **Bản gốc ghi "4 nhịp mặt cầu"** nhưng `PIECE_SPECS` chỉ có 2 mảnh mặt cầu — giữ đúng 2 mảnh theo code gốc.
7. **Thuyết trình đã chạy thật ở Phase 6** (kịch bản 8 bước + Demo Mode). Giọng nói đã chạy thật (Phase 4), cử chỉ đã chạy thật (Phase 5), backend/persistence đã chạy thật ở Phase 7 (xem §14) — không còn stub nào trong 18 module.
8. **Test tự động: đã có bộ test gộp `npm test` (Phase 8)** — 463 checks PASS trên Node (logic Phase 3–7: 122 + 79 + 60 + 93 + 79 + QA tĩnh Phase 8: 30); E2E trình duyệt thật vẫn thuộc Phase 9 kiểm chứng.
9. **package.json KHÔNG được có BOM UTF-8** — Vite đọc package.json làm PostCSS config, JSON.parse lỗi BOM (Phase 2 build fail lần đầu vì lỗi này). Các file .ts/.html/.css/.md vẫn giữ BOM.
10. **Module UI phụ (không nằm trong 18 module):** `modules/aiAssistantPanel.ts` (vỏ UI AI, engine Phase 4), `modules/settingsPanel.ts` (trang Cài đặt), `modules/toast.ts` (thông báo "chưa có ở Phase N"), `modules/reportPanel.ts` (trang Báo cáo, Phase 7).
11. **Góc nhìn "Dưới"** nới giới hạn cực của OrbitControls (maxPolarAngle ~π) để nhìn được từ dưới mặt bàn; Reset góc nhìn khôi phục giới hạn.
12. **TransformControls `visible` không tồn tại trên control** — ẩn/hiện gizmo qua `getHelper().visible` (phát hiện khi build Phase 3 lỗi TS2339, đã sửa).
13. **Gesture Control (Phase 5): camera + nhận diện tay thật chưa kiểm chứng bằng trình duyệt thật** (NOT TESTED — cần Chrome/Edge + webcam + quyền camera); Rust WASM và delegate GPU/CPU của MediaPipe cũng chưa chạy thật trên máy chủ (fallback TS/CPU đã có trong code). Classifier kế thừa ngưỡng/shape gate của `JsFallbackPipeline` gốc — tay thật có thể cần hiệu chỉnh độ nhạy (có sẵn trong Settings). Kéo bằng cử chỉ luôn dùng ngữ nghĩa MOVE, khác kéo chuột ở chế độ Xoay/Tỷ lệ (gizmo theo tool mode).
14. **Movement & Presentation (Phase 6): trình chiếu/demo/kéo mô hình/WASD/tween chưa kiểm chứng bằng trình duyệt thật** (NOT TESTED — cần Chrome/Edge: toàn màn hình, kịch bản 8 bước tự chạy, demo robot 10 bước qua VoiceAssistant thật, snapshot/khôi phục khi thoát trình chiếu, `toggleListening` không await trong prepareDemo). Di chuyển mô hình bằng giọng nói vẫn từng bước 0,5 (không giữ để di chuyển liên tục bằng giọng nói). Bước Hoàn thiện trong kịch bản trình chiếu ghi nhận `markCompleted` khi validation đạt nhưng không hiện banner hoàn thành.
15. **Backend & Persistence (Phase 7): IndexedDB thật + xuất file + migration tiến trình cũ chưa kiểm chứng bằng trình duyệt thật** (NOT TESTED — xem checklist trình duyệt thật ở `KET_QUA_KIEM_THU.md` §7; cần Chrome/Edge: mở trang Báo cáo kiểm tra trạng thái kho "IndexedDB", hoàn thiện mô hình kiểm tra báo cáo tự tạo, tải JSON/Markdown/CSV, tải lại trang kiểm tra dữ liệu còn nguyên, DevTools → IndexedDB `spacemotion-db`). HttpBackend chưa có backend thật (chỉ test qua server HTTP local trong unit test); hợp đồng API `/api/health`, `/api/progress`, `/api/reports`, `/api/models/:id` đang chờ server thật (không thuộc Phase 7 — master prompt cấm tạo backend trùng lặp không cần thiết). Thời gian thực hiện trong báo cáo là mốc bắt đầu lắp ráp gần nhất (mở chế độ lắp ráp / Tách lớp / cầm kéo lần đầu), fallback lần mở gần nhất.
16. **QA & Optimization (Phase 8): sửa rò GPU khi đổi mô hình (`disposeScanGroupChildren` + `composer.dispose()`) và báo lỗi nạp mô hình rõ ràng (toast)** — mới kiểm chứng bằng đọc code + QA tĩnh + bundle (chuỗi dispose có trong bundle); đo VRAM/GPU thật và FPS 45–60 vẫn NOT TESTED, cần trình duyệt thật (DevTools → Performance → Memory, Rendering → Frame Rendering Stats). Đổi mô hình không có spinner (quyết định có chủ đích — build đồng bộ hình học thủ tục; xem `KET_QUA_KIEM_THU.md` §4.3).
