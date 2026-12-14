/**
 * Application Shell (module 1/18) — điểm nối 18 module (thật, Phase 6).
 * Khởi tạo theo thứ tự: Settings → Model Library → Component Registry → Validation →
 * Command Bus → Viewer (bloom/quét/chạy + kéo/thả/Smart Snap/TransformControls) →
 * Assembly Engine (animation) → Progress Manager (lưu local)
 * → Camera Controller → Holographic Rendering → Dashboard / Library / Settings / AI Panel / Gesture Panel.
 * Điều hướng trái 8 mục: Dashboard, Thư viện, Không gian 3D chạy thật; Lắp ráp (Phase 3 —
 * quy tắc lắp ráp + kiểm tra), Trình chiếu (Phase 6 — Movement & Presentation thật);
 * Kiểm tra kỹ thuật hiện kết quả Validation Engine thật (registry + lắp ráp);
 * Báo cáo đầy đủ thật (Phase 7 — Validation Engine + lịch sử thao tác + xuất
 * file JSON/Markdown/CSV + báo cáo đã lưu); Cài đặt thật.
 * Phase 4: Voice & AI chạy thật — STT vi-VN (Web Speech API), Intent Parser local,
 * Structured Tool Calling (19 công cụ, validate trước khi thực thi), Conversation
 * Engine trả lời theo dữ liệu thật, TTS vi-VN, provider local mặc định (Gemini/Groq
 * chưa cấu hình, không key, không gọi mạng). Phase 5: Gesture Control chạy thật —
 * MediaPipe Hands local (HandLandmarker + bộ phân loại cử chỉ + ánh xạ hành động
 * vào Viewer/Assembly); Phase 6: Movement (mô hình di chuyển thật, phân biệt
 * camera/mô hình/linh kiện) + Presentation Mode (kịch bản 8 bước) + Demo Mode
 * (kịch bản mẫu robot 10 bước + PC/tàu/cầu 6 bước); Phase 7: Backend & Persistence
 * chạy thật — DataStore (IndexedDB, fallback localStorage/RAM) + BackendApi
 * (demo local mặc định, HTTP khi có backendUrl) + báo cáo tự tạo khi hoàn thiện.
 */
import { CommandBus } from '../core/commandBus';
import { SettingsManager, type AppSettings } from '../core/settings';
import type { AssemblyProgress, BuiltModel, ModelId, Vec3, ViewPreset } from '../core/types';
import { ModelLibrary } from '../models/registry';
import { Viewer } from '../viewer/Viewer';
import { AiAssistantPanel } from './aiAssistantPanel';
import { AiConversationEngine, type ConversationContext } from './aiConversation';
import { AiProviderRegistry } from './aiProviders';
import { AssemblyEngine } from './assemblyEngine';
import { createBackendApi, type BackendApi } from './backendApi';
import { CameraController } from './cameraController';
import { ComponentRegistry } from './componentRegistry';
import { ConnectionEngine } from './connectionEngine';
import { Dashboard, type TransformInput } from './dashboard';
import { DataStore, MemoryBackend } from './dataStore';
import { buildDemoScript, demoAssembledIds, DemoRunner, type DemoAction, type DemoActionResult, type DemoStep } from './demoMode';
import { GestureActionController } from './gestureActions';
import type { GestureDwellState } from './gestureDwell';
import { GestureGuideModal } from './gestureGuide';
import { GesturePanel } from './gesturePanel';
import { HAND_SIGNAL_NONE, type HandSignal } from './handSignal';
import { GestureRecognition } from './gestureRecognition';
import { BoothGame } from './boothGame';
import { HolographicRendering } from './holographicRendering';
import { ModelLibraryPanel } from './modelLibrary';
import { ModelMovementController, type MoveDirection } from './modelMovement';
import { OverlayManager } from './overlayPanels';
import { formatAssemblyProgress, getModeMeta, resolveAppMode, shouldShowSpeed } from './modeStatus';
import { isDetailsButtonEnabled, shouldOpenDrawerOn } from './drawerPolicy';
import { PresentationMode } from './presentationMode';
import { PresentationPanel } from './presentationPanel';
import { ProgressManager, assembledIdsToRestore } from './progressManager';
import { buildReport, type ReportRecord } from './reportBuilder';
import { ReportPanel } from './reportPanel';
import { rotationDurationMs } from './rotationTiming';
import { SettingsPanel } from './settingsPanel';
import { TextToSpeech } from './textToSpeech';
import { showToast } from './toast';
import { ValidationEngine, type AssemblyValidationReport, type ValidationResult } from './validationEngine';
import { VoiceAssistant, type LowConfidenceSuggestion } from './voiceAssistant';
import type { VoiceHeardEntry } from './voiceHeardLog';
import { ContinuousVoice, micDotClassSuffix, micIndicatorForState, type ContinuousMicState, type ContinuousMicStateDetail } from './continuousVoice';
import { VoiceCommandExecutor, type ToolExecutionContext } from './voiceCommandExecutor';
import { WebSpeechRecognition, createContinuousRecognitionSession } from './voiceRecognition';
import { distance3, evaluateSnap, rotationError, type SnapEvaluation } from './smartSnap';
import type { ParserContext } from './intentParser';

type ViewId =
  | 'dashboard'
  | 'library'
  | 'viewer'
  | 'assembly'
  | 'inspection'
  | 'presentation'
  | 'reports'
  | 'settings';

const VIEW_TITLES: Record<ViewId, string> = {
  dashboard: 'Dashboard',
  library: 'Thư viện mô hình',
  viewer: 'Không gian 3D',
  assembly: 'Lắp ráp',
  inspection: 'Kiểm tra kỹ thuật',
  presentation: 'Trình chiếu',
  reports: 'Báo cáo',
  settings: 'Cài đặt',
};

function el<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`[AppShell] Không tìm thấy phần tử #${id} trong index.html.`);
  return element as T;
}

export class AppShell {
  private settings = new SettingsManager();
  private library = new ModelLibrary();
  private registry = new ComponentRegistry(this.library);
  private validation = new ValidationEngine();
  private validationResult: ValidationResult | null = null;
  private commandBus = new CommandBus();
  private viewer: Viewer;
  private assembly = new AssemblyEngine();
  private progress: ProgressManager;
  private camera: CameraController;
  private holo: HolographicRendering;
  private dashboard: Dashboard;
  private libraryPanel: ModelLibraryPanel;
  private aiPanel: AiAssistantPanel;
  private connectionEngine = new ConnectionEngine(this.registry);

  // Phase 4 — Voice & AI chạy thật (STT vi-VN, Intent Parser local, Tool Calling,
  // Conversation Engine, TTS vi-VN; provider local mặc định, Gemini/Groq chưa cấu hình).
  private voiceRecognition = new WebSpeechRecognition();
  private tts = new TextToSpeech();
  private aiConversation: AiConversationEngine;
  private voiceExecutor: VoiceCommandExecutor;
  private voiceAssistant: VoiceAssistant;
  private providerRegistry: AiProviderRegistry;
  /** Phase 13 — Mic luôn mở: nghe liên tục, tự khởi động lại sau onend, chấm đỏ topbar + panel AI. */
  private continuousVoice: ContinuousVoice;
  /** Lịch sử thao tác gần đây (cho Conversation Engine hiểu ngữ cảnh, tối đa 20). */
  private recentActions: string[] = [];

  // Phase 5 — Gesture Control chạy thật (MediaPipe local + bộ phân loại cử chỉ +
  // ánh xạ hành động vào Viewer/Assembly). Camera chỉ mở khi người dùng bật.
  private gestureEngine: GestureRecognition;
  private gesturePanel: GesturePanel;
  private gestureActions: GestureActionController;
  /** Phase 18 — trò chơi gian hàng (chế độ riêng, không đụng demo lắp ghép). */
  private boothGame!: BoothGame;
  /** Phase 10 — Modal hướng dẫn cử chỉ tay (mở từ nút ? trong 3D view + Cài đặt). */
  private gestureGuide: GestureGuideModal;
  /** Phase 10 — khung preview cử chỉ đang phóng to (xem skeleton rõ hơn khi demo). */
  private gesturePreviewLarge = false;
  /** Điểm trỏ tay trong khung 3D (Phase 11) — lấy trong constructor. */
  private gesturePointer!: HTMLDivElement;
  /** Khung vùng giữ-tay-2-giây phản chiếu trong khung 3D (Phase 14) — lấy trong constructor. */
  private gestureDwellOverlay!: HTMLDivElement;
  private gestureDwellLabel!: HTMLSpanElement;
  private gestureDwellProgress!: HTMLDivElement;
  /** Phase 15 — chỉ báo tín hiệu tay ở góc khung 3D (đồng bộ với panel). */
  private gestureSignalCorner!: HTMLSpanElement;
  private gestureSignalCornerLabel!: HTMLSpanElement;
  private gestureSignalCornerPct!: HTMLElement;
  private gestureSignalCornerBars!: HTMLSpanElement;

  // Phase 6 — Movement & Presentation chạy thật (kịch bản 8 bước + Demo Mode).
  private presentationMode = new PresentationMode();
  private presentationPanel: PresentationPanel;
  private movement: ModelMovementController;
  private modelMoveMode = false;
  private demoRunner: DemoRunner | null = null;
  /** Trạng thái trước khi vào trình chiếu (camera + vị trí mô hình + lắp ráp + panel). */
  private presentationSnapshot: {
    camera: { position: Vec3; target: Vec3 };
    modelPosition: Vec3;
    assembledIds: Set<string>;
    completedGlow: boolean;
    wasRunning: boolean;
    autoRotate: boolean;
    connections: boolean;
    view: ViewId;
    selectedId: string | null;
  } | null = null;

  // Phase 7 — Backend & Persistence chạy thật: DataStore (IndexedDB, fallback
  // localStorage/RAM) + BackendApi (demo local mặc định, HTTP khi có backendUrl).
  // Khởi tạo kho thật là async (initPersistence) — trước đó dùng MemoryBackend
  // tạm, thao tác ghi vào kho được đệm lại (pendingActions) rồi xả sau.
  private dataStore = new DataStore(new MemoryBackend());
  private backendApi: BackendApi = createBackendApi({ backendUrl: '' }, this.dataStore);
  private reportPanel: ReportPanel;
  private settingsPanel: SettingsPanel;
  private persistenceReady = false;
  /** Thao tác ghi vào kho trước khi DataStore khởi tạo xong (xả sau khi ready). */
  private pendingActions: Array<{
    kind: string;
    modelId: string | null;
    componentId: string | null;
    text: string;
  }> = [];
  /** Lúc bắt đầu lắp ráp mô hình hiện tại (để tính thời gian thực hiện trong báo cáo). */
  private assemblyStartedAt: number | null = null;

  private currentModel: BuiltModel | null = null;
  private currentView: ViewId = 'dashboard';
  /** View trước khi mở Cài đặt (overlay) — nút Đóng quay lại đúng view này. */
  private previousView: ViewId = 'dashboard';
  /** Phase 11 — quản lý lớp phủ modal (menu / drawer): chỉ mở đúng một cái. */
  private overlays = new OverlayManager();
  private activeTool: 'select' | 'move' | 'rotate' | 'scale' = 'select';
  /** Phase 12 — người dùng đang ở ý định lắp ráp (mở chế độ assemble / cầm kéo). */
  private assemblyIntent = false;
  /** Kết quả kiểm tra lắp ráp gần nhất (trang Kiểm tra kỹ thuật + trang Lắp ráp đọc). */
  private lastAssemblyReport: AssemblyValidationReport | null = null;

  constructor(viewportEl: HTMLElement) {
    const settings = this.settings.get();
    this.viewer = new Viewer(
      viewportEl,
      {
        autoRotate: settings.autoRotate,
        autoRotateSpeed: settings.autoRotateSpeed,
        showGrid: settings.showGrid,
        showAxes: true,
        bloom: true,
      },
      {
        onSelect: (componentId) => this.handleSelect(componentId),
        onModelChanged: () => undefined,
        onSpeed: (kmh, running) => this.handleSpeed(kmh, running),
        onDragStart: (componentId) => this.handleDragStart(componentId),
        onDragMove: (componentId, position, rotation) => this.handleDragMove(componentId, position, rotation),
        onDragEnd: (componentId, evaluation) => this.handleDragEnd(componentId, evaluation),
        onDoubleClick: (componentId) => {
          // Phase 12 — nhấn đúp là yêu cầu rõ ràng: chọn linh kiện rồi mở drawer.
          if (shouldOpenDrawerOn('double-click')) {
            this.viewer.selectById(componentId);
            this.openDrawer('info-panel');
          }
        },
        onTransformChanged: (componentId) => {
          const transform = this.viewer.getComponentTransform(componentId);
          if (transform) this.dashboard.updateTransformReadout(componentId, transform);
        },
      },
    );
    // Assembly Engine chạy animation theo từng khung hình của Viewer.
    this.viewer.onTick((dt) => {
      this.assembly.update(dt);
    });
    this.progress = new ProgressManager(this.assembly);
    this.camera = new CameraController(this.viewer);
    this.holo = new HolographicRendering(this.viewer);
    this.dashboard = new Dashboard({
      onSelectModel: (modelId) => this.switchModel(modelId, 'preview'),
      onSelectComponent: (componentId) => this.viewer.selectById(componentId),
      onScatter: () => this.scatterModel(),
      onAssemble: () => this.assembleModel(),
      onResetView: () => this.camera.resetView(),
      onOpenModel: (modelId, mode) => this.switchModel(modelId, mode),
      onToggleComponentVisibility: (componentId, visible) => {
        this.viewer.setComponentVisible(componentId, visible);
        this.refreshPartsList();
      },
      onFocusComponent: () => {
        if (!this.camera.focusSelected()) {
          showToast('Chưa chọn linh kiện nào để tập trung.', 'warn');
        }
      },
      onHideSelected: () => {
        const id = this.viewer.getSelectedId();
        if (!id) {
          showToast('Chưa chọn linh kiện nào để ẩn.', 'warn');
          return;
        }
        this.viewer.setComponentVisible(id, false);
        this.refreshPartsList();
      },
      onTransformInput: (componentId, transform) => this.handleTransformInput(componentId, transform),
      onDetach: (componentId) => this.detachComponent(componentId),
      onAttach: (componentId) => this.attachComponent(componentId),
      onRunAssemblyValidation: () => this.runAssemblyValidation(),
      onOpenViewer: () => this.showView('viewer'),
      onCompleteModel: () => this.completeModel(),
      // Phase 10 — nút hero trên Dashboard.
      onOpenPresentation: () => {
        void this.enterPresentation();
      },
      onRunDemo: (modelId) => this.startDemo(modelId),
      onOpenGestureGuide: () => this.gestureGuide.open(),
    });
    this.libraryPanel = new ModelLibraryPanel(
      el<HTMLDivElement>('library-grid'),
      el<HTMLDivElement>('library-filters'),
      {
        onPreview: (modelId) => this.switchModel(modelId, 'preview'),
        onStartAssembly: (modelId) => this.switchModel(modelId, 'assemble'),
      },
    );
    // SettingsPanel tự quản lý form + lưu localStorage; giữ tham chiếu để cập nhật
    // dòng trạng thái kho lưu trữ sau khi DataStore khởi tạo xong (Phase 7).
    this.settingsPanel = new SettingsPanel(this.settings, {
      onChange: (next) => this.applySettings(next),
      onTestBackend: async () => this.backendApi.ping(),
      onWipeData: () => this.wipeLocalData(),
      getStorageStatus: () => this.getPersistenceStatusText(),
      onOpenGestureGuide: () => this.gestureGuide.open(),
    });
    // Phase 7 — Báo cáo: panel riêng quản lý trang Báo cáo (báo cáo hiện tại +
    // xuất file + báo cáo đã lưu + lịch sử thao tác).
    this.reportPanel = new ReportPanel({
      onBuildCurrentReport: () => this.buildCurrentReport('manual'),
      onSaveCurrentReport: () => this.saveCurrentReport(),
      onListSavedReports: () => this.dataStore.listReports(),
      onDeleteSavedReport: (id) => this.dataStore.deleteReport(id),
      onGetActionHistory: () => this.dataStore.getActions(100),
    });
    // Phase 4 — Voice & AI: conversation → executor → assistant (phải tạo trước AiAssistantPanel).
    this.aiConversation = new AiConversationEngine(this.buildConversationContext());
    this.voiceExecutor = new VoiceCommandExecutor(this.buildToolContext());
    this.providerRegistry = new AiProviderRegistry((question) => this.aiConversation.ask(question));
    this.voiceAssistant = new VoiceAssistant(
      {
        recognition: this.voiceRecognition,
        tts: this.tts,
        conversation: this.aiConversation,
        executor: this.voiceExecutor,
      },
      {
        onUserText: (text) => this.aiPanel.addMessage('user', text),
        onAssistantText: (text) => this.aiPanel.addMessage('assistant', text),
        onStatus: (text) => this.aiPanel.setStatus(text),
        onCommandLog: (entry) => this.aiPanel.addCommandLog(entry),
        onMicState: (state) => this.aiPanel.setMicState(state),
        onInterimTranscript: (text) => this.aiPanel.setStatus(`Đang nghe: “${text}…”`),
        // Phase 14 — luôn hiện câu vừa nghe + độ tin cậy; nhật ký "đã nghe";
        // gợi ý một chạm khi nghe không chắc.
        onHeardFinal: (text, confidence) => this.aiPanel.setHeard(text, confidence),
        onHeardLog: (entries: VoiceHeardEntry[]) => this.aiPanel.setHeardLog(entries),
        onSuggestion: (suggestion: LowConfidenceSuggestion | null) => this.aiPanel.setSuggestion(suggestion),
        getParserContext: (): ParserContext => ({
          currentModelId: this.currentModel?.id ?? null,
          selectedId: this.viewer.getSelectedId(),
        }),
        isSpeakEnabled: () => this.settings.get().speakResponses,
      },
    );
    this.aiPanel = new AiAssistantPanel(
      el<HTMLDivElement>('ai-panel'),
      el<HTMLButtonElement>('ai-toggle'),
      {
        onSend: (text) => {
          void this.voiceAssistant.handleText(text, 'text');
        },
        onMic: () => {
          // Nút Micro trong panel AI bật/tắt cùng chế độ mic luôn mở (Phase 13).
          this.toggleContinuousMic();
        },
        // Phase 14 — bấm xác nhận gợi ý một chạm thì chạy đúng lệnh đã gợi ý.
        onConfirmSuggestion: () => {
          void this.voiceAssistant.confirmPendingSuggestion();
        },
      },
    );
    // Phase 13 — Mic luôn mở: mỗi câu cuối đẩy qua đúng đường handleText cũ
    // (Intent Parser + Executor); transcript tạm hiện dòng "đang nghe" trong panel;
    // chấm đỏ topbar + panel phản ánh trạng thái mic THẬT. Mic TẮT mặc định khi
    // tải trang (trình duyệt yêu cầu cử chỉ người dùng + quyền micro ở lần bật đầu).
    // Phase 14 — câu cuối kèm độ tin cậy: nghe không chắc thì hỏi lại thay vì thực thi.
    this.continuousVoice = new ContinuousVoice(() => createContinuousRecognitionSession(), {
      onFinal: (text, confidence) => {
        this.aiPanel.setHearing(null);
        void this.voiceAssistant.handleText(text, 'voice', confidence);
      },
      onInterim: (text) => this.aiPanel.setHearing(text),
      onState: (state, detail) => this.updateMicIndicators(state, detail),
      onErrorMessage: (message) => {
        this.aiPanel.addMessage('assistant', message);
      },
    });
    this.updateMicIndicators('off');
    el<HTMLButtonElement>('btn-mic-always').addEventListener('click', () => this.toggleContinuousMic());
    // Phase 5 — Gesture Control: panel (preview + trạng thái) + engine (MediaPipe)
    // + ánh xạ cử chỉ → hành động. Engine nạp model lười khi bật camera/demo.
    this.gesturePanel = new GesturePanel({
      onToggleCamera: () => {
        void this.toggleGestureCamera();
      },
      onToggleDemo: () => {
        this.toggleGestureDemo();
      },
      onOpenGuide: () => this.gestureGuide.open(),
    });
    this.gestureEngine = new GestureRecognition({
      onFrame: (result, hands, isDemo) => {
        const settings = this.settings.get();
        const nowMs = Date.now();
        // Phase 14 — cổng giữ-tay-2-giây nằm trong GestureActionController
        // (AppShell bật dwellEnabled): đang khóa thì handleFrame tự bỏ qua
        // MỌI cử chỉ, không ra lệnh gì. Tay giả lập cũng qua cổng này như tay thật.
        // Phase 18 — game gian hàng đang mở thì frame tay đi vào game,
        // demo lắp ghép không nhận lệnh (tránh khách chơi làm xáo mô hình).
        if (this.boothGame?.isOpen()) {
          this.boothGame.handleGestureFrame(result);
        } else {
          this.gestureActions.handleFrame(result, hands, isDemo, nowMs);
        }
        const dwellSnap = this.gestureActions.getDwellSnapshot(nowMs);
        this.gesturePanel.setDwell(dwellSnap.state, dwellSnap.progress, dwellSnap.remainingSec);
        this.updateDwellOverlay(
          dwellSnap.state,
          dwellSnap.progress,
          dwellSnap.remainingSec,
          settings.gestureCalibrationInset,
        );
        // Phase 15 — chỉ báo tín hiệu tay trực tiếp (panel + góc khung 3D).
        const signal = result.signal ?? HAND_SIGNAL_NONE;
        this.gesturePanel.setHandSignal(signal);
        this.updateGestureSignalCorner(signal);
        this.gesturePanel.drawFrame(
          hands,
          result,
          isDemo,
          settings.gestureCalibrationInset,
          this.gestureActions.getSwipeHint(),
        );
      },
      onStatus: (status, message) => {
        this.gesturePanel.setEngineStatus(status, message);
        this.gestureGuide.setCameraState(status === 'running');
        this.updateModePill();
      },
    });
    this.gestureEngine.setVideoElement(this.gesturePanel.getVideoElement());
    // Phase 11 — điểm trỏ tay trong khung 3D (ẩn mặc định, controller điều khiển).
    this.gesturePointer = el<HTMLDivElement>('gesture-pointer');
    // Phase 14 — khung vùng giữ-tay-2-giây phản chiếu trong khung 3D.
    this.gestureDwellOverlay = el<HTMLDivElement>('gesture-dwell-overlay');
    this.gestureDwellLabel = el<HTMLSpanElement>('gesture-dwell-label');
    this.gestureDwellProgress = el<HTMLDivElement>('gesture-dwell-progress');
    this.gestureSignalCorner = el<HTMLSpanElement>('gesture-signal-corner');
    this.gestureSignalCornerLabel = el<HTMLSpanElement>('gesture-signal-corner-label');
    this.gestureSignalCornerPct = el<HTMLElement>('gesture-signal-corner-pct');
    this.gestureSignalCornerBars = el<HTMLSpanElement>('gesture-signal-corner-bars');
    this.gestureActions = new GestureActionController(
      this.viewer,
      () => this.settings.get(),
      {
        onStatus: (text) => {
          this.gesturePanel.setStatusText(text);
          this.setToolStatus(text);
        },
        onDisplay: (gestureLabel, actionLabel, handCount) => {
          this.gesturePanel.setGesture(gestureLabel, actionLabel, handCount);
          this.gestureGuide.setLiveGesture(gestureLabel, actionLabel, handCount);
        },
        onCycleToolMode: () => this.cycleToolModeForGesture(),
        onRecordAction: (text) => this.recordAction(text),
        // Phase 11 — điểm trỏ tay + tách/lắp toàn bộ bằng cử chỉ.
        onPointer: (visible, x, y, state) => this.setGesturePointer(visible, x, y, state),
        onDetachAll: () => this.detachAllByGesture(),
        onAssembleAll: () => this.assembleAllByGesture(),
        isExploded: () => this.isModelExploded(),
      },
      // Phase 14 — bật cổng giữ-tay-2-giây: tay phải ở trong vùng liên tục 2 s
      // cử chỉ mới mở khóa; tay giả lập cũng qua cổng này như tay thật.
      { dwellEnabled: true },
    );
    // Phase 10 — Modal hướng dẫn cử chỉ: mở từ nút ? trong Không gian 3D,
    // từ panel cử chỉ và từ Cài đặt; live feedback đồng bộ qua onDisplay ở trên.
    this.gestureGuide = new GestureGuideModal({
      onToggleCamera: () => {
        void this.toggleGestureCamera();
      },
      onTogglePreviewLarge: () => this.toggleGesturePreviewLarge(),
    });
    el<HTMLButtonElement>('btn-gesture-help').addEventListener('click', () => this.gestureGuide.open());
    this.gesturePanel.setSettingsNote(this.settings.get());
    // Phase 18 — trò chơi gian hàng: nút nổi + phím G + hash #game.
    // Mở game thì bật camera nếu chưa chạy để khách giơ tay là chơi;
    // chuột vẫn lái được khi camera lỗi/tắt trong Cài đặt.
    this.boothGame = new BoothGame({
      onOpen: () => {
        // Phase 18.1 — mở game là hành động chủ động của người dùng: bật
        // camera trực tiếp, KHÔNG qua cổng settings.gestureEnabled của demo
        // chính (trước đây cử chỉ tắt trong Cài đặt thì game mở mà camera
        // không chạy, toast cảnh báo nằm sau overlay game nên không thấy).
        this.gestureEngine.setGameMode(true);
        if (!this.gestureEngine.isRunning() || this.gestureEngine.isDemo()) {
          void this.gestureEngine.startCamera().then((result) => {
            this.boothGame.setCameraStatus(
              result.ok
                ? 'Camera đã chạy — đưa tay vào khung để chơi'
                : `Không mở được camera: ${result.reason}`,
            );
            if (!result.ok) showToast(result.reason, 'warn');
          });
        } else {
          this.boothGame.setCameraStatus('Camera đã chạy — đưa tay vào khung để chơi');
        }
      },
      onClose: () => {
        // Khôi phục ngưỡng nhận diện của demo lắp ghép chính.
        this.gestureEngine.setGameMode(false);
      },
      // Phase 18.2 — HUD debug độ trễ tay trong game.
      getDebugText: () => {
        const st = this.gestureEngine.getDetectStats();
        if (!st.fps) return '';
        return `Tay: detect ${st.detectMs}ms · ${st.fps}fps · camera ${st.width}x${st.height} · ${this.gestureEngine.getDelegate()}`;
      },
    });
    // Phase 6 — Movement: controller di chuyển mô hình/linh kiện thật (kẹp trong
    // giới hạn, phân biệt camera/mô hình/linh kiện); giọng nói move_model/
    // move_component (Phase 4) sẽ đi qua controller này.
    this.movement = new ModelMovementController({
      getModelPosition: () => this.viewer.getModelPosition() ?? [0, 0, 0],
      setModelPosition: (position) => this.viewer.setModelPosition(position),
      getComponentPosition: (componentId) => {
        const transform = this.viewer.getComponentTransform(componentId);
        return transform ? transform.position : null;
      },
      setComponentPosition: (componentId, position) => {
        const transform = this.viewer.getComponentTransform(componentId);
        if (!transform) return false;
        const scale = typeof transform.scale === 'number' ? transform.scale : transform.scale[0];
        return this.viewer.setComponentTransform(componentId, position, transform.rotation, scale);
      },
      resetModelTransform: () => this.viewer.resetModelPosition(),
    });
    // Phase 6 — Presentation: nối runner vào Viewer/AssemblyEngine/ValidationEngine thật.
    this.presentationMode.setPort({
      showOverview: () => this.camera.resetView(),
      setAutoRotate: (on) => {
        this.viewer.setAutoRotate(on, this.settings.get().autoRotateSpeed);
        this.presentationPanel.setAutoRotatePressed(on);
      },
      explode: () =>
        new Promise<void>((resolve) => {
          this.assembly.scatter(() => resolve());
        }),
      assemble: () =>
        new Promise<void>((resolve) => {
          this.assembly.assemble(() => resolve());
        }),
      highlightComponent: (componentId) => this.viewer.selectById(componentId),
      focusComponent: (componentId) => {
        void this.viewer.focusComponentAnimated(componentId);
      },
      showConnections: (on) => {
        this.viewer.setConnectionMarkersVisible(on);
        this.presentationPanel.setConnectionsPressed(on);
      },
      validateAssembly: () => {
        const report = this.computeAssemblyReport();
        return report
          ? { valid: report.valid, percent: report.percent, wrongCount: report.wrongCount, missingCount: report.missingCount }
          : null;
      },
      setCompletedGlow: (on) => {
        this.viewer.setCompletedGlow(on);
        // Validation đã đạt mới tới đây: ghi nhận hoàn thiện thật (như nút Hoàn thiện).
        if (on && this.currentModel && !this.progress.getRecord(this.currentModel.id)?.completedAt) {
          this.progress.markCompleted(this.currentModel.id);
          this.refreshDashboardStats();
          this.refreshLibrary();
        }
      },
      startAnimation: () => {
        if (this.viewer.isRunning()) return true;
        const running = this.holo.toggleRun();
        this.updateRunButton(running);
        return running;
      },
      stopAnimation: () => {
        // Phase 6: "Dừng lại" dừng TẤT CẢ chuyển động — tàu/trình diễn, animation
        // lắp ráp, di chuyển mô hình liên tục, tween camera/xoay, tự chạy trình chiếu.
        this.viewer.stopRun();
        this.assembly.stopAllAnimations();
        this.movement.stop();
        this.viewer.stopModelMotion();
        this.presentationMode.pauseAuto();
        this.updateRunButton(false);
      },
      setCaption: (text) => this.presentationPanel.setCaption(text),
    });
    this.presentationMode.setOnStepChange((step, index, total) => {
      // Runner đã đặt caption qua port.setCaption; ở đây chỉ cập nhật bước +
      // thông tin linh kiện đang highlight.
      this.presentationPanel.onPresentationStep(step, index, total);
    });
    // Phase 6 — Presentation Panel: trang Trình chiếu + thanh trình chiếu nổi.
    this.presentationPanel = new PresentationPanel({
      onSelectModel: (modelId) => this.switchModel(modelId, 'preview'),
      onEnter: () => {
        void this.enterPresentation();
      },
      onExit: () => this.exitPresentation(),
      onNext: () => {
        void this.presentationMode.next();
      },
      onPrevious: () => {
        void this.presentationMode.previous();
      },
      onAuto: () => {
        this.presentationMode.startAuto();
        this.presentationPanel.setAutoState('running');
      },
      onPauseResume: () => {
        const status = this.presentationMode.getStatus();
        if (status === 'paused') {
          this.presentationMode.resumeAuto();
          this.presentationPanel.setAutoState('running');
        } else {
          this.presentationMode.pauseAuto();
          this.presentationPanel.setAutoState('paused');
        }
      },
      onStop: () => {
        this.presentationMode.stopAuto();
        this.presentationMode.getRunner()?.stop();
        this.presentationPanel.setAutoState('idle');
        this.presentationPanel.setCaption('Đã dừng trình chiếu — bấm “Bắt đầu trình chiếu” để chạy lại từ đầu.');
      },
      onToggleAutoRotate: () => {
        const next = !this.viewer.isAutoRotate();
        this.viewer.setAutoRotate(next, this.settings.get().autoRotateSpeed);
        this.presentationPanel.setAutoRotatePressed(next);
      },
      onToggleExploded: () => {
        const progress = this.assembly.getProgress();
        if (!progress || this.assembly.isAnimating()) return;
        if (progress.assembled === progress.total) {
          this.assembly.scatter();
          this.syncExplodeLabels(true);
        } else {
          this.assembly.assemble();
          this.syncExplodeLabels(false);
        }
      },
      onToggleConnections: () => {
        const next = !this.viewer.isConnectionMarkersVisible();
        this.viewer.setConnectionMarkersVisible(next);
        this.presentationPanel.setConnectionsPressed(next);
      },
      onTopView: () => this.camera.setViewPreset('top'),
      onMoveStart: (direction) => {
        this.movement.startContinuous(direction);
        this.presentationPanel.setMoveStatus(this.movement.describeLastMovement());
      },
      onMoveStop: () => {
        const wasMoving = this.movement.stop();
        this.presentationPanel.setMoveStatus(
          wasMoving ? 'Đã dừng di chuyển mô hình.' : this.movement.describeLastMovement(),
        );
      },
      onResetPosition: () => {
        this.movement.reset();
        this.presentationPanel.setMoveStatus('Đã đặt lại vị trí mô hình về (0, 0, 0).');
      },
      onToggleModelMove: () => this.toggleModelMoveMode(),
      onRunDemo: (modelId) => this.startDemo(modelId),
      onStopDemo: () => {
        this.demoRunner?.stop();
        this.presentationPanel.setDemoStatus('Đã dừng demo giữa chừng.');
      },
    });
    this.wirePresentationKeyboard();
    this.progress.onChange((progress) => {
      this.dashboard.setStatusProgress(progress);
      this.updateModePill();
      this.refreshPartsList();
      this.refreshDashboardStats();
      // Mô hình đã hoàn thiện mà bị tháo linh kiện → không còn hoàn thiện nữa.
      const record = this.progress.getRecord(progress.modelId);
      if (record?.completedAt !== null && progress.assembled < progress.total) {
        this.progress.clearCompleted(progress.modelId);
        this.viewer.setCompletedGlow(false);
        this.hideCompletionBanner();
      }
      // Phase 7: đồng bộ tiến độ lên backend (debounce 500 ms — animation lắp
      // ráp phát nhiều lần onChange; demo local thì ghi vào DataStore).
      this.scheduleProgressSync(progress);
    });
    this.wireCommandBus();
    this.wireNavigation();
    this.wireOverlays();
    this.wireCoreToolbar();
    this.wireBottomToolbar();
    this.wireViewControls();
    this.wireCompletionBanner();
  }

  /** Khởi động app: validate registry → nạp mô hình mặc định → render dashboard. */
  init(): void {
    const result = this.validation.validate();
    this.validationResult = result;
    this.dashboard.setValidationStatus(result);
    this.dashboard.renderInspection(result, null);
    if (!result.ok) {
      console.error('[AppShell] Registry validation FAILED:', result.issues);
    } else {
      console.info(
        `[AppShell] Registry OK: ${result.checkedModels} mô hình, ${result.checkedComponents} linh kiện.`,
      );
    }
    this.applySettings(this.settings.get());
    const defaultModel = this.settings.get().defaultModel;
    this.dashboard.renderModelTabs(this.library.listModels(), defaultModel);
    this.switchModel(defaultModel, 'preview');
    this.refreshDashboardStats();
    this.showView('dashboard');

    // Phase 4 — Voice & AI chạy thật; Phase 5 — Gesture Control chạy thật (nạp
    // model lười khi bật camera/demo); Phase 6 — Movement & Presentation chạy thật
    // (di chuyển mô hình, kịch bản 8 bước, Demo Mode); Phase 7 — Backend &
    // Persistence chạy thật (DataStore + BackendApi + báo cáo, khởi tạo async).
    this.aiPanel.setStatus(this.providerRegistry.getStatusText());
    this.updateBackendPill();
    void this.initPersistence();
    console.info(
      '[AppShell] Voice & AI (Phase 4): speechRecognition hỗ trợ=%s, TTS hỗ trợ=%s, provider=%s, lịch sử lệnh=%s. Gesture (Phase 5): engine sẵn sàng=%s, camera đang chạy=%s. Presentation (Phase 6): active=%s. Backend (Phase 7): mode=%s',
      this.voiceRecognition.isSupported(),
      this.tts.isSupported(),
      this.providerRegistry.getActiveId(),
      this.voiceAssistant.getCommandHistory().length,
      this.gestureEngine.isReady(),
      this.gestureEngine.isRunning(),
      this.presentationMode.isActive(),
      this.backendApi.getMode(),
    );
  }

  /**
   * Khởi tạo kho lưu trữ thật (Phase 7, async — không chặn UI khởi động):
   * DataStore.create() thử IndexedDB → localStorage → RAM; migration tiến trình
   * cũ `spacemotion.progress.v1` sang kho mới (không mất dữ liệu, không xóa key
   * cũ); xả thao tác đã đệm; đồng bộ hàng chờ outbox nếu có.
   */
  private async initPersistence(): Promise<void> {
    const store = await DataStore.create();
    this.dataStore = store;
    this.backendApi = createBackendApi(this.settings.get(), store);
    const migration = await store.migrateLegacyProgress();
    for (const entry of this.pendingActions) {
      await store.logAction(entry);
    }
    this.pendingActions = [];
    this.persistenceReady = true;
    this.updateBackendPill();
    this.updatePersistenceStatus();
    if (this.backendApi.getMode() === 'local') {
      const outbox = await store.getOutbox();
      if (outbox.length > 0) {
        const result = await this.backendApi.syncOutbox();
        console.info('[AppShell] Đồng bộ hàng chờ sau khởi động:', result.reason);
      }
    }
    console.info(
      `[AppShell] Persistence (Phase 7): kho=${store.getBackendKind()}, migration tiến trình cũ: ${migration.migrated} bản ghi, bỏ qua ${migration.skipped}${migration.alreadyDone ? ' (đã migration trước đó)' : ''}. Backend: ${this.backendApi.getLabel()}`,
    );
  }

  /** Cập nhật pill backend ở topbar (Demo local · IndexedDB / Backend: URL). */
  private updateBackendPill(): void {
    const pill = document.getElementById('status-backend');
    if (!pill) return;
    if (this.backendApi.getMode() === 'local') {
      const kind = this.dataStore.getBackendKind();
      const storeLabel = kind === 'indexeddb' ? 'IndexedDB' : kind === 'localstorage' ? 'localStorage' : 'RAM';
      pill.textContent = `Demo local · ${storeLabel}`;
    } else {
      pill.textContent = this.backendApi.getLabel();
    }
  }

  /** Dòng trạng thái lưu trữ + backend hiển thị ở trang Cài đặt + trang Báo cáo. */
  private getPersistenceStatusText(): string {
    const status = this.dataStore.getStatus();
    return `Lưu trữ: ${status.detail} Backend: ${this.backendApi.getLabel()}.`;
  }

  /** Đồng bộ dòng trạng thái kho lưu trữ sang Settings Panel + Report Panel. */
  private updatePersistenceStatus(): void {
    const text = this.getPersistenceStatusText();
    this.settingsPanel.setStorageStatus(text);
    this.reportPanel.setStatus(text);
  }

  /**
   * Xóa TOÀN BỘ dữ liệu local (Phase 7, sau khi SettingsPanel đã hỏi xác nhận):
   * kho DataStore + mọi key `spacemotion.*` trong localStorage (tiến trình +
   * settings + bản sao kho localStorage). Chỉ xóa dữ liệu demo trong trình duyệt
   * — không chạm file gốc trên đĩa. Tải lại trang với trạng thái trống.
   */
  private wipeLocalData(): void {
    void (async () => {
      await this.dataStore.clearAll();
      try {
        const doomed: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('spacemotion.')) doomed.push(key);
        }
        for (const key of doomed) localStorage.removeItem(key);
      } catch (error) {
        console.warn('[AppShell] Không xóa hết được key localStorage:', error);
      }
      showToast('Đã xóa toàn bộ dữ liệu local — tải lại trang với trạng thái trống.');
      window.setTimeout(() => window.location.reload(), 800);
    })();
  }

  switchModel(modelId: ModelId, mode: 'preview' | 'assemble'): void {
    const definition = this.library.getDefinition(modelId);
    // Phase 8 — lỗi nạp mô hình phải báo rõ cho người dùng (toast) thay vì
    // throw ra ngoài làm chết handler click / lệnh giọng nói / demo. build()
    // lỗi thì mô hình cũ còn nguyên trên màn hình (chưa chạm tới viewer).
    let model: BuiltModel;
    try {
      model = definition.build();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[AppShell] Không nạp được mô hình ${definition.displayName}:`, error);
      showToast(`Không nạp được mô hình ${definition.displayName}: ${message}`);
      return;
    }
    // Khôi phục trạng thái lắp đã lưu (nếu có); lần đầu mở thì mặc định lắp xong.
    const stored = this.progress.getRecord(modelId);
    const assembledIds = assembledIdsToRestore(stored, definition.specs.map((spec) => spec.id));
    try {
      this.viewer.loadModel(model);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[AppShell] Lỗi hiển thị mô hình ${definition.displayName}:`, error);
      showToast(`Lỗi hiển thị mô hình ${definition.displayName}: ${message}`);
      return;
    }
    this.currentModel = model;
    this.assembly.attach(model, assembledIds);
    // Đổi mô hình: dừng kéo bằng cử chỉ (nếu đang giữ) — Viewer đã xóa dragState.
    this.gestureActions.reset();
    // Mô hình đã hoàn thiện + lắp đủ thì phát sáng xanh dương trở lại.
    const wasCompleted =
      stored?.completedAt !== null &&
      (stored?.assembledIds.length ?? 0) === model.components.length;
    this.viewer.setCompletedGlow(wasCompleted);
    this.hideCompletionBanner();
    this.lastAssemblyReport = null;
    // Phase 7: mốc bắt đầu lắp ráp — mở ở chế độ lắp ráp thì tính từ lúc mở;
    // mở xem trước thì chưa tính (đặt lại khi Tách lớp / cầm kéo linh kiện).
    this.assemblyIntent = mode === 'assemble';
    this.assemblyStartedAt = mode === 'assemble' ? Date.now() : null;
    if (mode === 'assemble') this.assembly.scatter();
    // Phase 11 — đồng bộ nhãn Tách lớp/Lắp ráp: mở chế độ lắp ráp thì chắc chắn
    // đang tách lớp; mở xem trước thì đọc đúng tiến độ đã lưu (có thể dở dang).
    this.syncExplodeLabels(mode === 'assemble' ? true : this.isModelExploded());
    this.progress.recordOpen(modelId, model.components.length);
    this.dashboard.renderModelTabs(this.library.listModels(), modelId);
    this.dashboard.setStatusModel(definition.displayName);
    this.dashboard.setStatusProgress(this.assembly.getProgress());
    this.dashboard.showComponentInfo(null, this.assembly.getProgress());
    this.refreshPartsList();
    this.refreshDashboardStats();
    this.refreshLibrary();
    this.updateRunButton();
    this.updateModePill();
    console.info(
      `[AppShell] Đã nạp mô hình ${definition.displayName} (${model.components.length} linh kiện, chế độ ${mode}).`,
    );
    if (this.currentView !== 'viewer') this.showView('viewer');
  }

  /** Kiểm tra 2 linh kiện có nối được nhau không (Connection Engine — dùng cho Phase 3). */
  canConnect(aId: string, bId: string): boolean {
    return this.connectionEngine.canConnect(aId, bId);
  }

  // ---------- Phase 4 — Voice & AI: context cho Conversation Engine + Tool Executor ----------

  /** Ghi một thao tác vào lịch sử gần đây (tối đa 20, cho AI hiểu ngữ cảnh) + kho lưu trữ (Phase 7). */
  private recordAction(text: string): void {
    this.recentActions.push(text);
    if (this.recentActions.length > 20) this.recentActions.splice(0, this.recentActions.length - 20);
    void this.logActionToStore('action', text);
  }

  /** Ghi một dòng vào lịch sử thao tác trong DataStore (đệm lại nếu kho chưa sẵn sàng). */
  private async logActionToStore(kind: string, text: string, componentId: string | null = null): Promise<void> {
    const entry = {
      kind,
      modelId: this.currentModel?.id ?? null,
      componentId,
      text,
    };
    if (!this.persistenceReady) {
      this.pendingActions.push(entry);
      return;
    }
    await this.dataStore.logAction(entry);
  }

  private buildConversationContext(): ConversationContext {
    return {
      getCurrentModelId: () => this.currentModel?.id ?? null,
      getCurrentModelName: () =>
        this.currentModel ? this.library.getDefinition(this.currentModel.id).displayName : null,
      getSelectedId: () => this.viewer.getSelectedId(),
      getSelectedSpec: () => {
        const id = this.viewer.getSelectedId();
        return id ? this.registry.get(id) ?? null : null;
      },
      isSelectedAssembled: () => {
        const id = this.viewer.getSelectedId();
        return id ? this.assembly.getAssembledIds().has(id) : null;
      },
      getAssemblySummary: () => this.getAssemblySummary(),
      getValidationReport: () => this.computeAssemblyReport(),
      listComponents: () => {
        if (!this.currentModel) return [];
        const assembled = this.assembly.getAssembledIds();
        return this.currentModel.components.map((c) => ({
          spec: c.spec,
          assembled: assembled.has(c.spec.id),
          visible: this.viewer.isComponentVisible(c.spec.id),
        }));
      },
      getRecentActions: () => [...this.recentActions],
    };
  }

  /** Tóm tắt lắp ráp thật: đã lắp/tổng, %, thiếu, linh kiện tiếp theo theo thứ tự. */
  private getAssemblySummary(): {
    assembled: number;
    total: number;
    percent: number;
    missingNames: string[];
    nextName: string | null;
    nextId: string | null;
  } {
    if (!this.currentModel) {
      return { assembled: 0, total: 0, percent: 0, missingNames: [], nextName: null, nextId: null };
    }
    const assembledIds = this.assembly.getAssembledIds();
    const specs = [...this.currentModel.components.map((c) => c.spec)].sort(
      (a, b) => a.assemblyOrder - b.assemblyOrder,
    );
    const missing = specs.filter((s) => !assembledIds.has(s.id));
    const total = specs.length;
    const assembled = total - missing.length;
    return {
      assembled,
      total,
      percent: total === 0 ? 0 : Math.round((assembled / total) * 100),
      missingNames: missing.map((s) => s.displayName),
      nextName: missing[0]?.displayName ?? null,
      nextId: missing[0]?.id ?? null,
    };
  }

  private buildToolContext(): ToolExecutionContext {
    // Getter trong object literal có `this` là chính object đó — dùng `self` để trỏ AppShell.
    const self = this;
    return {
      // Đọc trạng thái LIVE qua getter (không chụp giá trị lúc khởi tạo — lúc đó chưa mở mô hình).
      get currentModelId(): ModelId | null {
        return self.currentModel?.id ?? null;
      },
      get currentModelName(): string | null {
        return self.currentModel ? self.library.getDefinition(self.currentModel.id).displayName : null;
      },
      get selectedId(): string | null {
        return self.viewer.getSelectedId();
      },
      componentExists: (id) => this.registry.get(id) !== undefined,
      componentModelId: (id) => this.registry.get(id)?.modelId ?? null,
      componentDisplayName: (id) => this.registry.get(id)?.displayName ?? null,
      isAssembled: (id) => this.assembly.getAssembledIds().has(id),
      isVisible: (id) => this.viewer.isComponentVisible(id),
      isRunning: () => this.viewer.isRunning(),
      // Phase 10: tween xoay mô hình cũng tính là "đang chuyển động" — lệnh
      // "Dừng lại" phải dừng được cả khi đang xoay chậm một vòng.
      isAnimating: () => this.assembly.isAnimating() || this.viewer.isRotating(),
      assembledCount: () => this.assembly.getProgress()?.assembled ?? 0,
      totalCount: () => this.assembly.getProgress()?.total ?? 0,
      selectComponent: (id) => {
        if (!this.currentModel?.components.some((c) => c.spec.id === id)) return false;
        this.viewer.selectById(id);
        const spec = this.registry.get(id);
        if (spec) this.recordAction(`Chọn “${spec.displayName}”`);
        return true;
      },
      zoomModel: (direction) => {
        if (direction === 'in') this.camera.zoomIn();
        else this.camera.zoomOut();
      },
      zoomComponent: (id) => this.viewer.focusComponent(id),
      rotateModel: (angleRad, slow) => {
        // Phase 6: xoay mượt (nội suy) thay vì xoay tức thời như Phase 4.
        // Phase 10: "xoay chậm" dùng rotationDurationMs (một vòng ~6 giây).
        const durationMs = rotationDurationMs(angleRad, slow === true);
        return this.viewer.rotateModelAnimated(angleRad, durationMs);
      },
      rotateComponent: (id, angleRad) => {
        const ok = this.viewer.rotateComponentBy(id, 'y', angleRad);
        if (ok) this.assembly.markDetached(id);
        return ok;
      },
      moveModel: (direction) => {
        // Phase 6: đi qua Movement Controller — kẹp trong giới hạn vị trí,
        // ghi rõ loại đang di chuyển là MÔ HÌNH (không phải camera).
        this.movement.moveModel(direction);
      },
      moveComponent: (id, direction) => {
        // Phase 6: đi qua Movement Controller — kẹp trong giới hạn vị trí.
        const result = this.movement.moveComponent(id, direction);
        if (result?.ok) this.assembly.markDetached(id);
        return result?.ok ?? false;
      },
      resetModel: () => {
        this.viewer.resetModelPosition();
        this.assembly.assemble();
        this.camera.resetView();
        this.viewer.selectById(null);
      },
      showComponent: (id, visible) => {
        if (!this.currentModel?.components.some((c) => c.spec.id === id)) return false;
        this.viewer.setComponentVisible(id, visible);
        this.refreshPartsList();
        return true;
      },
      startAssembly: (mode) =>
        new Promise<void>((resolve) => {
          if (mode === 'scatter') this.assembly.scatter(() => resolve());
          else this.assembly.assemble(() => resolve());
        }),
      snapComponent: (id) =>
        new Promise<void>((resolve) => {
          this.assembly.attachToTarget(id, () => {
            this.refreshComponentInfo();
            this.refreshPartsList();
            resolve();
          });
        }),
      removeComponent: (id) =>
        new Promise<void>((resolve) => {
          this.assembly.detach(id, () => {
            this.refreshComponentInfo();
            this.refreshPartsList();
            resolve();
          });
        }),
      validateAssembly: () => this.computeAssemblyReport(),
      completeAssembly: () => this.completeAssemblyForVoice(),
      startAnimation: () => {
        if (this.viewer.isRunning()) return false;
        const running = this.holo.toggleRun();
        this.updateRunButton(running);
        return running;
      },
      stopAnimation: () => {
        // Phase 6: "Dừng lại" dừng TẤT CẢ chuyển động — tàu/trình diễn, animation
        // lắp ráp, di chuyển mô hình liên tục, tween camera/xoay, tự chạy trình chiếu.
        this.viewer.stopRun();
        this.assembly.stopAllAnimations();
        this.movement.stop();
        this.viewer.stopModelMotion();
        this.presentationMode.pauseAuto();
        this.updateRunButton(false);
      },
      explainComponent: (id) => this.aiConversation.explainById(id),
      describeAssemblyStatus: (detail) => this.aiConversation.describeAssemblyStatus(detail),
    };
  }

  /**
   * Hoàn thiện mô hình theo lệnh giọng nói (master prompt §21): chạy validation
   * thật — hợp lệ thì hoàn thiện (animation căn chỉnh + phát sáng + banner), chưa
   * hợp lệ thì chỉ ra lỗi, KHÔNG tự bỏ qua lỗi. Resolve khi hoàn tất / bị từ chối.
   */
  private completeAssemblyForVoice(): Promise<{ ok: boolean; message: string }> {
    if (!this.currentModel) {
      return Promise.resolve({ ok: false, message: 'Chưa mở mô hình nào để hoàn thiện.' });
    }
    if (this.assembly.isAnimating()) {
      return Promise.resolve({
        ok: false,
        message: 'Đang chạy animation — đợi xong rồi nói “Hoàn thiện mô hình” lại.',
      });
    }
    const report = this.computeAssemblyReport();
    if (!report) {
      return Promise.resolve({ ok: false, message: 'Chưa mở mô hình nào để hoàn thiện.' });
    }
    if (!report.valid) {
      if (this.validationResult) {
        this.dashboard.renderInspection(this.validationResult, report);
      }
      const first = report.items
        .filter((i) => i.issues.length > 0)
        .slice(0, 3)
        .map((i) => `${i.displayName}: ${i.issues[0].message}`)
        .join(' ');
      return Promise.resolve({
        ok: false,
        message:
          `Chưa hoàn thiện được: ${report.modelName} ${report.percent}% — ${report.wrongCount} sai · ${report.missingCount} thiếu. ` +
          `${first} Xem chi tiết ở trang Kiểm tra kỹ thuật.`,
      });
    }
    const modelId = this.currentModel.id;
    const modelName = this.library.getDefinition(modelId).displayName;
    return new Promise<{ ok: boolean; message: string }>((resolve) => {
      this.assembly.assemble(() => {
        this.finalizeCompletion(modelId, modelName);
        resolve({
          ok: true,
          message: `Đã hoàn thiện mô hình ${modelName} — 100% linh kiện đúng vị trí.`,
        });
      });
    });
  }

  // ---------- Phase 3 — Kéo/thả + Smart Snap + Transform + Validation + Hoàn thiện ----------

  /** Bắt đầu cầm kéo: hủy animation đang chạy của linh kiện + tháo khỏi trạng thái lắp. */
  private handleDragStart(componentId: string): void {
    this.assembly.cancelAnimationFor(componentId);
    this.assembly.markDetached(componentId);
    this.hideCompletionBanner();
    this.assemblyIntent = true;
    this.updateModePill();
    // Phase 7: bắt đầu thao tác lắp ráp mà chưa có mốc thì tính từ lúc này.
    if (this.assemblyStartedAt === null) this.assemblyStartedAt = Date.now();
  }

  /** Tách lớp (Phase 7: đánh dấu mốc bắt đầu lắp ráp nếu chưa có). */
  private scatterModel(): void {
    if (this.assemblyStartedAt === null) this.assemblyStartedAt = Date.now();
    this.assembly.scatter();
    this.syncExplodeLabels(true);
  }

  /** Lắp ráp lại toàn bộ (đối xứng scatterModel — để đồng bộ nhãn các nút). */
  private assembleModel(): void {
    this.assembly.assemble();
    this.syncExplodeLabels(false);
  }

  /**
   * Đồng bộ trạng thái tách/lắp lên MỌI nút cùng ý nghĩa (Phase 11): nút
   * Exploded View trong drawer, nút Tách lớp/Lắp ráp trên thanh lõi, nút
   * Exploded View trên trang Trình chiếu. exploded=true ⇔ mô hình đang tách lớp.
   */
  private syncExplodeLabels(exploded: boolean): void {
    const toolExploded = el<HTMLButtonElement>('tool-exploded');
    toolExploded.setAttribute('aria-pressed', String(exploded));
    toolExploded.textContent = exploded ? 'Lắp ráp' : 'Tách lớp';
    el<HTMLButtonElement>('core-explode').textContent = exploded ? 'Lắp ráp' : 'Tách lớp';
    this.presentationPanel.setExplodedPressed(exploded);
    this.updateModePill();
  }

  /**
   * Đánh giá Smart Snap cho vị trí/góc đang kéo (Viewer gọi mỗi lần di chuyển chuột,
   * kết quả dùng để hiển thị ghost + highlight). Trả về null khi không có mô hình.
   */
  private handleDragMove(
    componentId: string,
    position: [number, number, number],
    rotation: [number, number, number],
  ): SnapEvaluation | null {
    if (!this.currentModel) return null;
    const spec = this.registry.get(componentId);
    if (!spec) return null;
    const specs = this.library.getDefinition(this.currentModel.id).specs;
    return evaluateSnap(spec, position, rotation, specs, this.assembly.getAssembledIds());
  }

  /** Thả linh kiện: snap → animation hút vào đích; không snap → giữ nguyên vị trí thả (chờ lắp). */
  private handleDragEnd(componentId: string, evaluation: SnapEvaluation | null): void {
    const spec = this.registry.get(componentId);
    if (!spec) return;
    if (evaluation?.status === 'snap') {
      this.assembly.attachToTarget(componentId, () => {
        this.refreshComponentInfo();
        this.refreshPartsList();
      });
      this.recordAction(`Lắp “${spec.displayName}” vào vị trí (Smart Snap)`);
      this.setToolStatus(evaluation.reason);
      showToast(evaluation.reason);
    } else {
      // Giữ nguyên vị trí thả, vẫn là "chờ lắp" — không tự gắn sai.
      this.assembly.markDetached(componentId);
      if (evaluation && evaluation.status !== 'none') {
        this.setToolStatus(evaluation.reason);
        showToast(evaluation.reason, 'warn');
      } else {
        this.setToolStatus(`“${spec.displayName}” đang ở vị trí tự do — kéo về gần đích (ghost xanh lá) để lắp.`);
      }
      this.refreshComponentInfo();
      this.refreshPartsList();
    }
  }

  /**
   * Nhập số vị trí/góc/tỷ lệ ở panel Thuộc tính: áp dụng ngay vào mesh. Nhập đúng
   * vị trí + góc đích (sai số ≤ 0,02 / 0,05 rad) và đúng tỷ lệ thì tính là đã lắp.
   */
  private handleTransformInput(componentId: string, transform: TransformInput): void {
    if (!this.currentModel) return;
    const spec = this.registry.get(componentId);
    if (!spec) return;
    this.assembly.cancelAnimationFor(componentId);
    this.viewer.setComponentTransform(componentId, transform.position, transform.rotation, transform.scale);
    const specScale = typeof spec.scale === 'number' ? spec.scale : spec.scale[0];
    const atTarget =
      distance3(transform.position, spec.position) <= 0.02 &&
      rotationError(transform.rotation, spec.rotation) <= 0.05 &&
      Math.abs(transform.scale - specScale) < 0.01;
    if (atTarget) {
      this.assembly.setAssembled(componentId, true, { animate: false });
      showToast(`“${spec.displayName}” đã ở đúng vị trí đích — tính là đã lắp.`);
    } else {
      this.assembly.markDetached(componentId);
    }
    this.refreshComponentInfo();
    this.refreshPartsList();
  }

  /** Tháo linh kiện đang chọn về vị trí chờ lắp (animation). */
  private detachComponent(componentId: string): void {
    const spec = this.registry.get(componentId);
    if (!spec) return;
    this.assembly.detach(componentId, () => {
      this.refreshComponentInfo();
      this.refreshPartsList();
    });
    this.setToolStatus(`Đang tháo “${spec.displayName}” về vị trí chờ lắp.`);
  }

  /** Lắp linh kiện đang chọn vào đúng vị trí đích (animation hút vào). */
  private attachComponent(componentId: string): void {
    const spec = this.registry.get(componentId);
    if (!spec) return;
    this.assembly.attachToTarget(componentId, () => {
      this.refreshComponentInfo();
      this.refreshPartsList();
    });
    this.setToolStatus(`Đang lắp “${spec.displayName}” vào vị trí đích.`);
  }

  /** Chạy Validation Engine lắp ráp cho mô hình đang mở, hiển thị kết quả thật. */
  private runAssemblyValidation(): void {
    if (!this.currentModel || !this.validationResult) {
      showToast('Chưa mở mô hình nào để kiểm tra.', 'warn');
      return;
    }
    const report = this.computeAssemblyReport();
    if (!report) return;
    this.recordAction(`Kiểm tra lắp ráp: ${report.percent}%`);
    // Phase 7: lưu kết quả kiểm tra vào kho (lịch sử kiểm tra, tối đa 100 mục).
    void this.dataStore.saveValidation({
      at: Date.now(),
      modelId: report.modelId,
      modelName: report.modelName,
      percent: report.percent,
      valid: report.valid,
      correctCount: report.correctCount,
      wrongCount: report.wrongCount,
      missingCount: report.missingCount,
      total: report.total,
    });
    this.dashboard.renderInspection(this.validationResult, report);
    if (this.currentView === 'assembly') {
      this.dashboard.renderAssemblyPage(this.library.listModels(), report);
    }
    showToast(
      report.valid
        ? `Kiểm tra lắp ráp: ĐẠT — ${report.modelName} ${report.percent}% (${report.correctCount}/${report.total} linh kiện đúng).`
        : `Kiểm tra lắp ráp: ${report.modelName} ${report.percent}% — ${report.wrongCount} sai · ${report.missingCount} thiếu. Xem chi tiết ở Kiểm tra kỹ thuật.`,
      report.valid ? 'info' : 'warn',
    );
    if (this.currentView !== 'inspection' && this.currentView !== 'assembly') {
      this.showView('inspection');
    }
  }

  /** Chạy validation lắp ráp thật, lưu kết quả gần nhất (dùng chung cho UI + giọng nói). */
  private computeAssemblyReport(): AssemblyValidationReport | null {
    if (!this.currentModel) return null;
    this.lastAssemblyReport = this.validation.validateAssembly(this.currentModel);
    return this.lastAssemblyReport;
  }

  /**
   * Hoàn thiện mô hình — đúng 7 bước (master prompt §17):
   * (1) chạy Validation Engine; (2) còn lỗi → hiển thị lỗi cụ thể + vị trí cần sửa,
   * KHÔNG hoàn thiện; (3) hợp lệ → animation căn chỉnh về đúng vị trí; (4) chuyển
   * sang trạng thái hoàn thiện, lưu local; (5) toàn mô hình phát sáng xanh dương;
   * (6) hiển thị hiệu ứng hoàn thành (banner + toast); (7) cho phép chuyển sang
   * Trình chiếu (mở trang Trình chiếu — nội dung đầy đủ ở Phase 6: kịch bản 8 bước
   * + Demo Mode).
   */
  private completeModel(): void {
    if (!this.currentModel) return;
    if (this.assembly.isAnimating()) {
      showToast('Đang chạy animation — đợi xong rồi bấm Hoàn thiện.', 'warn');
      return;
    }
    const modelId = this.currentModel.id;
    const definition = this.library.getDefinition(modelId);
    // (1) Validation Engine.
    const report = this.validation.validateAssembly(this.currentModel);
    this.lastAssemblyReport = report;
    // (2) Còn lỗi → hiển thị lỗi cụ thể + vị trí cần sửa, KHÔNG hoàn thiện.
    if (!report.valid) {
      if (this.validationResult) {
        this.dashboard.renderInspection(this.validationResult, report);
      }
      this.setToolStatus(
        `Chưa hoàn thiện được: ${report.wrongCount} sai · ${report.missingCount} thiếu — xem lỗi cụ thể ở Kiểm tra kỹ thuật.`,
      );
      showToast(
        `Chưa hoàn thiện được: ${report.percent}% — còn ${report.wrongCount + report.missingCount} linh kiện cần sửa.`,
        'warn',
      );
      this.showView('inspection');
      return;
    }
    // (3) Animation căn chỉnh các linh kiện về đúng vị trí.
    this.setToolStatus('Kiểm tra đạt — đang căn chỉnh các linh kiện về đúng vị trí…');
    this.assembly.assemble(() => {
      // (4–6) Trạng thái hoàn thiện + phát sáng + banner (dùng chung với lệnh giọng nói).
      this.finalizeCompletion(modelId, definition.displayName);
      this.setToolStatus(
        `Đã hoàn thiện ${definition.displayName} — bấm “Chạy tàu / Trình diễn” để xem animation trình diễn, hoặc mở Trình chiếu từ banner.`,
      );
      // Animation trình diễn sau hoàn thiện (tàu chạy / robot cử động / quạt quay / cầu theo trình tự).
      if (!this.viewer.isRunning()) {
        const running = this.holo.toggleRun();
        this.updateRunButton(running);
      }
    });
  }

  /**
   * Các bước (4–6) của Hoàn thiện mô hình (master prompt §17), dùng chung cho nút
   * Hoàn thiện và lệnh giọng nói "Hoàn thiện mô hình": lưu local, phát sáng xanh
   * dương toàn mô hình, banner + toast hoàn thành, đồng bộ Dashboard/Library.
   */
  private finalizeCompletion(modelId: ModelId, modelName: string): void {
    this.progress.markCompleted(modelId);
    this.viewer.setCompletedGlow(true);
    this.showCompletionBanner(modelName);
    showToast(`Đã hoàn thiện mô hình ${modelName} — 100% linh kiện đúng vị trí.`);
    this.recordAction(`Hoàn thiện mô hình ${modelName}`);
    // Phase 7: mỗi lần Hoàn thiện mô hình tự tạo 1 bản ghi báo cáo trong kho.
    void this.saveCompletionReport();
    this.refreshDashboardStats();
    this.refreshLibrary();
    this.refreshPartsList();
    this.refreshComponentInfo();
  }

  // ---------- Phase 7 — Backend & Persistence: báo cáo ----------

  /** Đồng bộ tiến độ lên backend (debounce 500 ms). */
  private progressSyncTimer: ReturnType<typeof setTimeout> | null = null;

  private scheduleProgressSync(progress: AssemblyProgress): void {
    if (this.progressSyncTimer) clearTimeout(this.progressSyncTimer);
    this.progressSyncTimer = setTimeout(() => {
      this.progressSyncTimer = null;
      void this.backendApi.saveProgress({
        modelId: progress.modelId,
        assembled: progress.assembled,
        total: progress.total,
        at: Date.now(),
      });
    }, 500);
  }

  /**
   * Tạo báo cáo hiện tại từ trạng thái thật: registry + trạng thái lắp +
   * Validation Engine thật + thời gian thực hiện (từ mốc bắt đầu lắp ráp, fallback
   * lần mở gần nhất) + lịch sử thao tác gần đây. null = chưa mở mô hình.
   */
  private buildCurrentReport(source: 'completion' | 'manual'): ReportRecord | null {
    if (!this.currentModel) return null;
    const definition = this.library.getDefinition(this.currentModel.id);
    const report = this.computeAssemblyReport();
    if (!report) return null;
    const record = this.progress.getRecord(this.currentModel.id);
    const startedAt = this.assemblyStartedAt ?? record?.lastOpenedAt ?? null;
    return buildReport({
      modelId: this.currentModel.id,
      modelName: definition.displayName,
      specs: definition.specs,
      assembledIds: this.assembly.getAssembledIds(),
      validation: report,
      startedAt,
      completedAt: Date.now(),
      actionHistory: [...this.recentActions],
      source,
    });
  }

  /** Lưu báo cáo hiện tại vào kho qua BackendApi (nút "Lưu báo cáo này"). */
  private async saveCurrentReport(): Promise<ReportRecord | null> {
    const report = this.buildCurrentReport('manual');
    if (!report) {
      showToast('Chưa mở mô hình nào để lưu báo cáo.', 'warn');
      return null;
    }
    const result = await this.backendApi.saveReport(report);
    showToast(result.reason, result.ok ? 'info' : 'warn');
    if (result.ok) this.recordAction(`Lưu báo cáo ${report.modelName} (${report.percent}%)`);
    return report;
  }

  /** Tự tạo + lưu 1 bản ghi báo cáo khi Hoàn thiện mô hình (master prompt §27). */
  private async saveCompletionReport(): Promise<void> {
    const report = this.buildCurrentReport('completion');
    if (!report) return;
    const result = await this.backendApi.saveReport(report);
    if (!result.ok) {
      showToast(`Hoàn thiện đã lưu, nhưng chưa lưu được báo cáo: ${result.reason}`, 'warn');
    }
    this.assemblyStartedAt = null;
  }

  // ---------- Phase 6 — Movement & Presentation ----------

  /** Bật/tắt chế độ "kéo mô hình bằng chuột" (kéo vào mô hình thì dời cả root). */
  private toggleModelMoveMode(): void {
    this.modelMoveMode = !this.modelMoveMode;
    this.viewer.setModelMoveMode(this.modelMoveMode);
    this.presentationPanel.setModelMovePressed(this.modelMoveMode);
    showToast(
      this.modelMoveMode
        ? 'Chế độ Di chuyển mô hình: kéo vào mô hình trong khung 3D để dời cả mô hình (kẹp trong giới hạn ±4). Bấm lại để tắt, hoặc dùng WASD (W/S/A/D tiến/lùi/trái/phải, Q/E lên/xuống).'
        : 'Đã tắt chế độ Di chuyển mô hình — kéo chuột lại là kéo linh kiện / xoay camera như thường.',
    );
  }

  /**
   * Vào chế độ trình chiếu (master prompt §25): chụp nhanh trạng thái hiện tại
   * (camera + vị trí mô hình + trạng thái lắp ráp + phát sáng + panel), chuyển
   * sang Không gian 3D, ẩn nav/panel (class `presenting`), chỉ giữ thanh trình
   * chiếu, rồi chạy kịch bản 8 bước từ bước 1.
   */
  private async enterPresentation(): Promise<void> {
    if (!this.currentModel) {
      showToast('Chưa mở mô hình nào để trình chiếu — hãy mở một mô hình trong Thư viện trước.', 'warn');
      return;
    }
    if (this.presentationMode.isActive()) return;
    const definition = this.library.getDefinition(this.currentModel.id);
    const cameraState = this.viewer.getCameraState();
    this.presentationSnapshot = {
      camera: cameraState ?? { position: [0, 3.6, 6.2], target: [0, 0.8, 0] },
      modelPosition: this.viewer.getModelPosition() ?? [0, 0, 0],
      assembledIds: this.assembly.getAssembledIds(),
      completedGlow: this.viewer.isCompletedGlowOn(),
      wasRunning: this.viewer.isRunning(),
      autoRotate: this.viewer.isAutoRotate(),
      connections: this.viewer.isConnectionMarkersVisible(),
      view: this.currentView,
      selectedId: this.viewer.getSelectedId(),
    };
    this.showView('viewer');
    // Phase 11 — vào trình chiếu thì đóng hết lớp phủ (menu/drawer) để khung 3D
    // sạch hoàn toàn; thanh trình chiếu hiện bằng [hidden] (không dùng class).
    this.closeAllOverlays();
    document.getElementById('app')?.classList.add('presenting');
    el<HTMLDivElement>('presentation-bar').hidden = false;
    this.presentationPanel.setModelName(definition.displayName);
    this.presentationPanel.setAutoState('idle');
    this.presentationPanel.setCaption(`Đang trình chiếu ${definition.displayName} — bấm “Tự động trình diễn” để chạy toàn bộ kịch bản 8 bước, hoặc dùng Trước/Tiếp theo.`);
    await this.presentationMode.enter(definition);
    this.updateModePill();
    this.setToolStatus(`Đang trình chiếu ${definition.displayName} — Esc để thoát, ←/→ để chuyển bước, Space để tạm dừng/tiếp tục tự chạy.`);
  }

  /**
   * Thoát trình chiếu: dừng runner (tắt xoay/connection/animation) rồi khôi phục
   * ĐÚNG trạng thái trước đó — panel + camera + vị trí mô hình + trạng thái lắp
   * ráp + phát sáng hoàn thiện + chế độ chạy.
   */
  private exitPresentation(): void {
    if (!this.presentationMode.isActive()) return;
    this.presentationMode.exit();
    document.getElementById('app')?.classList.remove('presenting');
    el<HTMLDivElement>('presentation-bar').hidden = true;
    const snapshot = this.presentationSnapshot;
    this.presentationSnapshot = null;
    if (snapshot && this.currentModel) {
      this.viewer.setCameraState(snapshot.camera);
      this.viewer.setModelPosition(snapshot.modelPosition);
      for (const comp of this.currentModel.components) {
        this.assembly.setAssembled(comp.spec.id, snapshot.assembledIds.has(comp.spec.id), { animate: false });
      }
      // Phase 11 — khôi phục xong thì đồng bộ lại nhãn Tách lớp/Lắp ráp.
      this.syncExplodeLabels(this.isModelExploded());
      this.viewer.setCompletedGlow(snapshot.completedGlow);
      this.viewer.setAutoRotate(snapshot.autoRotate, this.settings.get().autoRotateSpeed);
      this.viewer.setConnectionMarkersVisible(snapshot.connections);
      if (snapshot.wasRunning && !this.viewer.isRunning()) {
        const running = this.holo.toggleRun();
        this.updateRunButton(running);
      }
      this.viewer.selectById(snapshot.selectedId);
      this.showView(snapshot.view);
    }
    this.presentationPanel.setAutoState('idle');
    this.presentationPanel.setCaption('Đã thoát trình chiếu — quay lại đúng trạng thái trước đó.');
    this.updateModePill();
    this.setToolStatus('Đã thoát trình chiếu — quay lại đúng trạng thái trước đó.');
  }

  /** Phím tắt trình chiếu + WASD di chuyển mô hình (không bắt phím khi đang gõ). */
  private wirePresentationKeyboard(): void {
    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (this.presentationMode.isActive()) {
        if (event.key === 'Escape') {
          this.exitPresentation();
          event.preventDefault();
          return;
        }
        if (event.key === 'ArrowRight') {
          void this.presentationMode.next();
          event.preventDefault();
          return;
        }
        if (event.key === 'ArrowLeft') {
          void this.presentationMode.previous();
          event.preventDefault();
          return;
        }
        if (event.key === ' ') {
          const status = this.presentationMode.getStatus();
          if (status === 'paused') {
            this.presentationMode.resumeAuto();
            this.presentationPanel.setAutoState('running');
          } else if (status === 'running') {
            this.presentationMode.pauseAuto();
            this.presentationPanel.setAutoState('paused');
          }
          event.preventDefault();
          return;
        }
      }
      // Phase 11 — Esc đóng lớp phủ theo thứ tự trên cùng trước: modal hướng
      // dẫn cử chỉ → menu/drawer → Cài đặt. (Trình chiếu đã xử lý ở trên.)
      if (event.key === 'Escape') {
        if (this.gestureGuide.isOpen()) {
          this.gestureGuide.close();
          event.preventDefault();
          return;
        }
        const closedOverlay = this.overlays.closeOpen();
        if (closedOverlay) {
          this.applyOverlayVisibility();
          event.preventDefault();
          return;
        }
        if (this.currentView === 'settings') {
          this.closeSettings();
          event.preventDefault();
          return;
        }
      }
      // WASD di chuyển MÔ HÌNH (chỉ khi đang bật chế độ di chuyển mô hình).
      if (this.modelMoveMode) {
        const dirMap: Record<string, MoveDirection> = {
          KeyW: 'forward',
          KeyS: 'back',
          KeyA: 'left',
          KeyD: 'right',
          KeyQ: 'up',
          KeyE: 'down',
        };
        const direction = dirMap[event.code];
        if (direction) {
          this.movement.moveModel(direction);
          this.presentationPanel.setMoveStatus(this.movement.describeLastMovement());
        }
      }
    });
  }

  // ---------- Phase 6 — Demo Mode (master prompt §28) ----------

  /** Đặt trạng thái demo: một vài linh kiện đã lắp, một vài chưa (để buổi demo có cái để lắp). */
  private applyDemoState(modelId: ModelId): void {
    if (!this.currentModel || this.currentModel.id !== modelId) return;
    const assembled = new Set(demoAssembledIds(modelId));
    for (const comp of this.currentModel.components) {
      this.assembly.setAssembled(comp.spec.id, assembled.has(comp.spec.id), { animate: false });
    }
    // Demo bắt đầu từ trạng thái chưa hoàn thiện (dù trước đó mô hình đã hoàn thiện).
    if (this.progress.getRecord(modelId)?.completedAt) {
      this.progress.clearCompleted(modelId);
    }
    this.viewer.setCompletedGlow(false);
    this.hideCompletionBanner();
    this.refreshPartsList();
    this.refreshComponentInfo();
  }

  /** Chạy kịch bản demo cho một mô hình (robot 10 bước, PC/tàu/cầu 6 bước). */
  private startDemo(modelId: ModelId): void {
    const steps: DemoStep[] = buildDemoScript(modelId);
    const modelName = this.library.getDefinition(modelId).displayName;
    this.demoRunner = new DemoRunner(
      { execute: (action) => this.executeDemoAction(action) },
      (step, index, total, result) => {
        this.presentationPanel.renderDemoSteps(steps, index, this.demoRunner?.getResults() ?? []);
        if (result) {
          this.presentationPanel.setDemoStatus(
            result.ok
              ? `Bước ${index + 1}/${total}: ${step?.label ?? ''} — xong. ${result.messages.join(' ')}`
              : `Bước ${index + 1}/${total}: ${step?.label ?? ''} — THẤT BẠI: ${result.messages.join(' ')}`,
          );
        } else if (step) {
          this.presentationPanel.setDemoStatus(`Đang chạy bước ${index + 1}/${total}: ${step.label}…`);
        }
      },
    );
    this.demoRunner.load(steps);
    this.presentationPanel.renderDemoSteps(steps, -1, []);
    this.presentationPanel.setDemoStatus(
      `Bắt đầu demo ${modelName} — ${steps.length} bước. Chuẩn bị: mở AI Assistant, thử bật micro/cử chỉ (nếu được phép)…`,
    );
    void this.demoRunner.start().then(() => {
      const status = this.demoRunner?.getStatus();
      if (status === 'finished') {
        this.presentationPanel.setDemoStatus(`Demo ${modelName} đã chạy xong ${steps.length} bước — đang ở Presentation Mode tự chạy.`);
      } else if (status === 'failed') {
        this.presentationPanel.setDemoStatus('Demo dừng vì một bước thất bại — xem chi tiết ở danh sách bước (✗).');
      }
    });
  }

  /** Chuẩn bị demo: mở AI Assistant, thử bật micro/cử chỉ (nếu được phép). */
  private async prepareDemo(): Promise<DemoActionResult> {
    const notes: string[] = [];
    // Mở panel AI để khán giả thấy lệnh giọng nói + lịch sử lệnh.
    if (this.aiPanel.isCollapsed()) {
      el<HTMLButtonElement>('ai-toggle').click();
      notes.push('Đã mở AI Assistant.');
    }
    // Bật mic luôn mở nếu chưa bật (Phase 13) — gọi trong chuỗi bấm nút demo;
    // lỗi quyền/không hỗ trợ tự báo trong panel AI, demo vẫn chạy.
    if (!this.continuousVoice.isEnabled()) {
      this.continuousVoice.enable();
      notes.push('Micro luôn mở: đang thử bật (nếu trình duyệt cho phép — lỗi quyền sẽ báo trong panel AI).');
    } else {
      notes.push('Micro luôn mở: đang nghe sẵn.');
    }
    // Bật gesture nếu đã bật trong Cài đặt (camera chỉ mở khi người dùng đã cho phép).
    if (this.settings.get().gestureEnabled) {
      if (!this.gestureEngine.isRunning() && !this.gestureEngine.isDemo()) {
        await this.toggleGestureCamera();
        notes.push('Gesture: đã thử bật camera.');
      } else {
        notes.push('Gesture: camera đang chạy sẵn.');
      }
    } else {
      notes.push('Gesture: đang tắt trong Cài đặt — bỏ qua (bật trong Cài đặt nếu muốn demo cử chỉ).');
    }
    return { ok: true, message: notes.join(' ') };
  }

  /**
   * Thực thi một hành động demo bằng ĐÚNG engine đã có (voice tool calling,
   * Assembly/Validation Engine, Presentation Runner) — không diễn bằng dữ liệu giả.
   */
  private async executeDemoAction(action: DemoAction): Promise<DemoActionResult> {
    switch (action.kind) {
      case 'prepare':
        return this.prepareDemo();
      case 'open-library':
        this.showView('library');
        return { ok: true, message: 'Đã mở Thư viện mô hình.' };
      case 'open-model': {
        this.switchModel(action.modelId, 'preview');
        const name = this.library.getDefinition(action.modelId).displayName;
        return { ok: true, message: `Đã mở mô hình ${name}.` };
      }
      case 'apply-demo-state': {
        this.applyDemoState(action.modelId);
        const name = this.library.getDefinition(action.modelId).displayName;
        return { ok: true, message: `Đã đặt trạng thái demo cho ${name} (một vài linh kiện đã lắp, một vài chưa).` };
      }
      case 'rotate-model': {
        await this.viewer.rotateModelAnimated(action.angleRad);
        return { ok: true, message: `Đã xoay mô hình ${Math.round((action.angleRad * 180) / Math.PI)}° (mô phỏng thao tác chuột).` };
      }
      case 'zoom-model':
        if (action.direction === 'in') this.camera.zoomIn();
        else this.camera.zoomOut();
        return { ok: true, message: action.direction === 'in' ? 'Đã phóng to mô hình (mô phỏng cuộn chuột).' : 'Đã thu nhỏ mô hình (mô phỏng cuộn chuột).' };
      case 'voice': {
        // Chạy qua đúng VoiceAssistant (Intent Parser + validate + Executor, Phase 4).
        const before = this.voiceAssistant.getCommandHistory().length;
        await this.voiceAssistant.handleText(action.text, 'text');
        const history = this.voiceAssistant.getCommandHistory();
        const entry = history[history.length - 1];
        if (history.length > before && entry && entry.text === action.text) {
          return entry.status === 'done'
            ? { ok: true, message: `Đã nói: “${action.text}” — ${entry.message}` }
            : { ok: false, message: `Lệnh giọng nói “${action.text}” không thực hiện được: ${entry.message}` };
        }
        return { ok: true, message: `Đã nói: “${action.text}”.` };
      }
      case 'select': {
        this.viewer.selectById(action.componentId);
        const spec = this.registry.get(action.componentId);
        return { ok: true, message: `Đã chọn “${spec?.displayName ?? action.componentId}” (highlight xanh dương).` };
      }
      case 'focus': {
        const ok = this.viewer.focusComponent(action.componentId);
        const spec = this.registry.get(action.componentId);
        return ok
          ? { ok: true, message: `Đã phóng to “${spec?.displayName ?? action.componentId}”.` }
          : { ok: false, message: `Không phóng to được “${spec?.displayName ?? action.componentId}”.` };
      }
      case 'verify-selected': {
        const selected = this.viewer.getSelectedId();
        const spec = this.registry.get(action.componentId);
        return selected === action.componentId
          ? { ok: true, message: `“${spec?.displayName ?? action.componentId}” đang được chọn — highlight xanh dương + viền cam.` }
          : { ok: false, message: `Đang chọn “${selected ?? 'không có gì'}” thay vì “${spec?.displayName ?? action.componentId}”.` };
      }
      case 'open-assembly':
        this.showView('viewer');
        el<HTMLButtonElement>('tool-move').click();
        return { ok: true, message: 'Đã vào Assembly Studio (Không gian 3D, chế độ Di chuyển).' };
      case 'assemble-all':
        await new Promise<void>((resolve) => {
          this.assembly.assemble(() => resolve());
        });
        return { ok: true, message: 'Đã lắp ráp toàn bộ linh kiện về đúng vị trí.' };
      case 'misplace': {
        const spec = this.registry.get(action.componentId);
        if (!spec) return { ok: false, message: `Không có linh kiện “${action.componentId}”.` };
        this.assembly.cancelAnimationFor(action.componentId);
        const specScale = typeof spec.scale === 'number' ? spec.scale : spec.scale[0];
        this.viewer.setComponentTransform(action.componentId, action.position, spec.rotation, specScale);
        this.assembly.markDetached(action.componentId);
        this.refreshComponentInfo();
        this.refreshPartsList();
        return { ok: true, message: `Đã cố tình đặt “${spec.displayName}” sai vị trí (lệch khỏi đích) để minh họa phát hiện lỗi.` };
      }
      case 'validate': {
        const report = this.computeAssemblyReport();
        if (!report) return { ok: false, message: 'Chưa mở mô hình nào để kiểm tra.' };
        return {
          ok: report.valid,
          message: report.valid
            ? `Kiểm tra lắp ráp: ĐẠT — ${report.modelName} ${report.percent}%.`
            : `Kiểm tra lắp ráp: ${report.modelName} ${report.percent}% — ${report.wrongCount} sai · ${report.missingCount} thiếu (đúng như kịch bản lắp sai).`,
        };
      }
      case 'snap': {
        const spec = this.registry.get(action.componentId);
        await new Promise<void>((resolve) => {
          this.assembly.attachToTarget(action.componentId, () => resolve());
        });
        this.refreshComponentInfo();
        this.refreshPartsList();
        return { ok: true, message: `Đã lắp “${spec?.displayName ?? action.componentId}” vào đúng connector.` };
      }
      case 'complete': {
        const result = await this.completeAssemblyForVoice();
        return { ok: result.ok, message: result.message };
      }
      case 'enter-presentation':
        await this.enterPresentation();
        return this.presentationMode.isActive()
          ? { ok: true, message: 'Đã chuyển sang Presentation Mode.' }
          : { ok: false, message: 'Không vào được Presentation Mode.' };
      case 'start-presentation-auto':
        this.presentationMode.startAuto();
        this.presentationPanel.setAutoState('running');
        return { ok: true, message: 'Đang tự chạy kịch bản trình diễn 8 bước.' };
      default:
        return { ok: false, message: 'Hành động demo chưa được hỗ trợ.' };
    }
  }

  dispose(): void {
    this.continuousVoice.disable();
    this.boothGame?.dispose();
    this.gestureEngine.dispose();
    this.viewer.dispose();
  }

  // ---------- Phase 5 — Gesture Control ----------

  /** Bật/tắt camera nhận diện tay (chỉ khi đã bật cử chỉ trong Cài đặt). */
  private async toggleGestureCamera(): Promise<void> {
    if (this.gestureEngine.isRunning() && !this.gestureEngine.isDemo()) {
      this.gestureEngine.stop();
      this.gestureActions.reset();
      this.resetGestureDwell();
      return;
    }
    if (!this.settings.get().gestureEnabled) {
      showToast(
        'Điều khiển bằng cử chỉ đang tắt trong Cài đặt — bật “Bật điều khiển bằng cử chỉ” trước rồi bấm Bật camera lại.',
        'warn',
      );
      return;
    }
    if (this.gestureEngine.isDemo()) {
      this.gestureEngine.stop();
      this.resetGestureDwell();
    }
    const result = await this.gestureEngine.startCamera();
    if (!result.ok) showToast(result.reason, 'warn');
  }

  /** Phóng to/thu nhỏ khung preview cử chỉ (Phase 10 — xem skeleton tay rõ hơn khi demo). */
  private toggleGesturePreviewLarge(): void {
    this.gesturePreviewLarge = !this.gesturePreviewLarge;
    this.gesturePanel.setPreviewLarge(this.gesturePreviewLarge);
    this.gestureGuide.setPreviewLargeState(this.gesturePreviewLarge);
  }

  // ---------- Phase 11 — điểm trỏ tay + tách/lắp toàn bộ bằng cử chỉ ----------

  /** Vị trí điểm trỏ tay trong khung 3D (vòng + chấm sáng theo tay). */
  private setGesturePointer(
    visible: boolean,
    x: number,
    y: number,
    state: 'default' | 'hover' | 'grab',
  ): void {
    const marker = this.gesturePointer;
    marker.hidden = !visible;
    if (!visible) return;
    marker.style.left = `${(x * 100).toFixed(2)}%`;
    marker.style.top = `${(y * 100).toFixed(2)}%`;
    marker.classList.toggle('hover', state === 'hover');
    marker.classList.toggle('grab', state === 'grab');
  }

  /**
   * Phase 14 (Item 2a/2b) — khung vùng giữ-tay-2-giây phản chiếu trong khung 3D:
   * khung nét đứt trùng lề vùng hiệu chỉnh + nhãn trạng thái + thanh tiến độ
   * 0 → 2 giây. Chỉ hiện khi camera/demo đang chạy; tắt camera thì ẩn hẳn.
   */
  private updateDwellOverlay(
    state: GestureDwellState,
    progress: number,
    remainingSec: number,
    zoneInset: number,
  ): void {
    const overlay = this.gestureDwellOverlay;
    const running = this.gestureEngine.isRunning() || this.gestureEngine.isDemo();
    overlay.hidden = !running;
    if (!running) return;
    const pct = Math.round(zoneInset * 100);
    overlay.style.top = `${pct}%`;
    overlay.style.left = `${pct}%`;
    overlay.style.right = `${pct}%`;
    overlay.style.bottom = `${pct}%`;
    overlay.dataset.dwellState = state;
    this.gestureDwellLabel.textContent =
      state === 'unlocked'
        ? 'Đã kích hoạt — cử chỉ sẵn sàng'
        : state === 'arming'
          ? `Đang giữ tay trong khung… còn ${remainingSec.toFixed(1)} giây`
          : 'Đặt tay vào khung 2 giây để kích hoạt';
    this.gestureDwellProgress.style.width = `${Math.round(progress * 100)}%`;
  }

  /** Phase 14 — tắt camera/demo thì vùng giữ-tay về khóa + ẩn khung phản chiếu. */
  /**
   * Phase 15 — chỉ báo tín hiệu tay ở góc khung 3D (đồng bộ với panel cử
   * chỉ): chỉ hiện khi camera/demo đang chạy; ẩn khi tắt camera.
   */
  private updateGestureSignalCorner(signal: HandSignal): void {
    const corner = this.gestureSignalCorner;
    const running = this.gestureEngine.isRunning() || this.gestureEngine.isDemo();
    corner.hidden = !running;
    if (!running) return;
    corner.dataset.signal = signal.state;
    this.gestureSignalCornerLabel.textContent = signal.label;
    this.gestureSignalCornerPct.textContent = signal.state === 'none' ? '—' : `${Math.round(signal.confidence * 100)}%`;
    const bars = this.gestureSignalCornerBars.querySelectorAll('i');
    bars.forEach((bar, i) => bar.classList.toggle('on', i < signal.bars));
  }

  private resetGestureDwell(): void {
    // Cổng dwell nằm trong controller — reset() của nó đã reset dwell; ở đây
    // chỉ ẩn khung phản chiếu + đưa dòng trạng thái panel về "đang khóa".
    this.gestureDwellOverlay.hidden = true;
    this.gestureSignalCorner.hidden = true;
    this.gesturePanel.setDwell('locked', 0, 0);
    this.gesturePanel.setHandSignal(HAND_SIGNAL_NONE);
  }

  /** Mô hình có đang tách lớp không (dựa trên tiến độ lắp ráp thật). */
  private isModelExploded(): boolean {
    const progress = this.assembly.getProgress();
    return !!progress && progress.assembled < progress.total;
  }

  /** Nắm tay → xòe 5 ngón: tách toàn bộ linh kiện (chỉ khi chưa tách + không animation). */
  private detachAllByGesture(): void {
    if (this.assembly.isAnimating()) return;
    const progress = this.assembly.getProgress();
    if (!progress || progress.assembled !== progress.total) return;
    this.scatterModel();
    this.syncExplodeLabels(true);
  }

  /** Shaka (cái + út): lắp ráp lại toàn bộ (chỉ khi đang tách + không animation). */
  private assembleAllByGesture(): void {
    if (this.assembly.isAnimating()) return;
    const progress = this.assembly.getProgress();
    if (!progress || progress.assembled >= progress.total) return;
    this.assembly.assemble();
    this.syncExplodeLabels(false);
  }

  /** Bật/tắt chế độ tay giả lập (demo, không cần webcam/model). */
  private toggleGestureDemo(): void {
    if (this.gestureEngine.isDemo()) {
      this.gestureEngine.stop();
      this.gestureActions.reset();
      this.resetGestureDwell();
      return;
    }
    if (this.gestureEngine.isRunning()) {
      this.gestureEngine.stop();
      this.resetGestureDwell();
    }
    this.gestureEngine.startDemo();
  }

  /** Hai ngón tay: đổi chế độ công cụ bằng cách bấm nút toolbar tương ứng. */
  private cycleToolModeForGesture(): void {
    const order: Array<'select' | 'move' | 'rotate' | 'scale'> = ['select', 'move', 'rotate', 'scale'];
    const next = order[(order.indexOf(this.activeTool) + 1) % order.length];
    el<HTMLButtonElement>(`tool-${next}`).click();
  }

  // ---------- Điều hướng ----------

  private showView(view: ViewId): void {
    if (view === 'settings') {
      // Cài đặt là overlay: nhớ view trước đó để nút Đóng quay lại đúng chỗ,
      // và đóng menu/drawer (chỉ mở đúng một lớp phủ tại một thời điểm).
      this.previousView = this.currentView;
      this.overlays.closeAll();
      this.applyOverlayVisibility();
    }
    this.currentView = view;
    for (const item of document.querySelectorAll<HTMLElement>('[data-view]')) {
      const id = item.getAttribute('data-view') as ViewId;
      item.setAttribute('aria-current', String(id === view));
    }
    for (const section of document.querySelectorAll<HTMLElement>('.view')) {
      section.hidden = section.id !== `view-${view}`;
    }
    el<HTMLHeadingElement>('view-title').textContent = VIEW_TITLES[view];
    // Phase 11 — giao diện tối giản: view Không gian 3D chiếm toàn màn hình
    // (ẩn tiêu đề trang, content tràn viền qua class viewer-active trên #app).
    document.getElementById('app')?.classList.toggle('viewer-active', view === 'viewer');
    if (view === 'viewer') this.viewer.resize();
    if (view === 'dashboard') this.refreshDashboardStats();
    if (view === 'library') this.refreshLibrary();
    if (view === 'reports') this.refreshReports();
    if (view === 'inspection' && this.validationResult) {
      this.dashboard.renderInspection(this.validationResult, this.lastAssemblyReport);
    }
    if (view === 'assembly') {
      this.dashboard.renderAssemblyPage(this.library.listModels(), this.lastAssemblyReport);
    }
    this.updateModePill();
  }

  private wireNavigation(): void {
    for (const item of document.querySelectorAll<HTMLElement>('[data-view]')) {
      item.addEventListener('click', () => {
        this.showView(item.getAttribute('data-view') as ViewId);
        // Chọn mục xong thì đóng menu (overlay chỉ mở khi cần).
        this.overlays.close('menu');
        this.applyOverlayVisibility();
      });
    }
  }

  // ---------- Phase 11 — Lớp phủ tối giản (menu / drawer / cài đặt) ----------

  /** Áp trạng thái OverlayManager xuống DOM ([hidden] + aria-expanded nút Menu). */
  private applyOverlayVisibility(): void {
    el<HTMLDivElement>('menu-overlay').hidden = !this.overlays.isOpen('menu');
    el<HTMLDivElement>('drawer-overlay').hidden = !this.overlays.isOpen('drawer');
    el<HTMLButtonElement>('btn-menu').setAttribute('aria-expanded', String(this.overlays.isOpen('menu')));
  }

  /** Đóng hết lớp phủ modal (vd: vào trình chiếu, mở Cài đặt). */
  private closeAllOverlays(): void {
    this.overlays.closeAll();
    this.applyOverlayVisibility();
  }

  private closeMenu(): void {
    this.overlays.close('menu');
    this.applyOverlayVisibility();
  }

  /**
   * Mở drawer bảng điều khiển (đóng menu/Cài đặt nếu đang mở); anchorId (nếu
   * có) là panel cần cuộn tới trong drawer (vd: 'info-panel', 'gesture-panel').
   */
  private openDrawer(anchorId?: string): void {
    this.closeSettingsIfOpen();
    this.overlays.open('drawer');
    this.applyOverlayVisibility();
    if (anchorId) {
      document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  private closeDrawer(): void {
    this.overlays.close('drawer');
    this.applyOverlayVisibility();
  }

  /** Đóng overlay Cài đặt (quay lại đúng view trước đó). */
  private closeSettings(): void {
    this.showView(this.previousView);
  }

  /** Nếu Cài đặt đang mở thì đóng nó (để mở menu/drawer thay thế). */
  private closeSettingsIfOpen(): void {
    if (this.currentView === 'settings') this.showView(this.previousView);
  }

  /** Nút Menu + đóng overlay (nút Đóng / bấm ra ngoài nền / Esc — xem wirePresentationKeyboard). */
  private wireOverlays(): void {
    el<HTMLButtonElement>('btn-menu').addEventListener('click', () => {
      this.closeSettingsIfOpen();
      this.overlays.toggle('menu');
      this.applyOverlayVisibility();
    });
    el<HTMLButtonElement>('btn-menu-close').addEventListener('click', () => this.closeMenu());
    el<HTMLDivElement>('menu-overlay').addEventListener('click', (event) => {
      if (event.target === el<HTMLDivElement>('menu-overlay')) this.closeMenu();
    });
    el<HTMLButtonElement>('nav-open-drawer').addEventListener('click', () => {
      this.closeMenu();
      this.openDrawer('info-panel');
    });
    // Phase 12 — Item 3: nút "Chi tiết" ở topbar mở drawer cho linh kiện
    // đang chọn (đã disable khi chưa chọn — xem updateModePill).
    el<HTMLButtonElement>('btn-details').addEventListener('click', () => {
      if (shouldOpenDrawerOn('details-button') && this.viewer.getSelectedId()) {
        this.openDrawer('info-panel');
      }
    });
    el<HTMLButtonElement>('btn-drawer-close').addEventListener('click', () => this.closeDrawer());
    el<HTMLDivElement>('drawer-overlay').addEventListener('click', (event) => {
      if (event.target === el<HTMLDivElement>('drawer-overlay')) this.closeDrawer();
    });
    el<HTMLButtonElement>('btn-settings-close').addEventListener('click', () => this.closeSettings());
    el<HTMLElement>('view-settings').addEventListener('click', (event) => {
      if (event.target === el<HTMLElement>('view-settings')) this.closeSettings();
    });
  }

  /** Thanh công cụ lõi dưới khung 3D: 5 thao tác cốt lõi, đi qua đúng handler cũ. */
  private wireCoreToolbar(): void {
    el<HTMLButtonElement>('core-explode').addEventListener('click', () => {
      el<HTMLButtonElement>('tool-exploded').click();
    });
    el<HTMLButtonElement>('core-run').addEventListener('click', () => {
      el<HTMLButtonElement>('btn-run').click();
    });
    el<HTMLButtonElement>('core-presentation').addEventListener('click', () => {
      void this.enterPresentation();
    });
    el<HTMLButtonElement>('core-ai').addEventListener('click', () => {
      el<HTMLButtonElement>('ai-toggle').click();
    });
    el<HTMLButtonElement>('core-gesture').addEventListener('click', () => {
      this.openDrawer('gesture-panel');
    });
  }

  // ---------- Thanh công cụ dưới (bottom toolbar) ----------

  private wireBottomToolbar(): void {
    const toolStatus = el<HTMLParagraphElement>('tool-status');
    const setTool = (tool: 'select' | 'move' | 'rotate' | 'scale', note: string): void => {
      if (this.activeTool === tool) {
        toolStatus.textContent = note;
        return;
      }
      this.activeTool = tool;
      for (const id of ['tool-select', 'tool-move', 'tool-rotate', 'tool-scale']) {
        el<HTMLButtonElement>(id).setAttribute('aria-pressed', String(`tool-${tool}` === id));
      }
      toolStatus.textContent = note;
    };
    el<HTMLButtonElement>('tool-select').addEventListener('click', () => {
      this.viewer.setToolMode('SELECT');
      setTool('select', 'Chế độ Chọn: nhấn vào linh kiện trong khung 3D hoặc danh sách để chọn.');
    });
    el<HTMLButtonElement>('tool-move').addEventListener('click', () => {
      this.assembly.setToolMode('MOVE');
      this.viewer.setToolMode('MOVE');
      this.assemblyIntent = true;
      this.updateModePill();
      setTool(
        'move',
        'Chế độ Di chuyển: kéo linh kiện trong khung 3D — lăn chuột / Shift+kéo dọc / phím Q (đẩy vào) E (kéo ra) để đổi chiều sâu, tay đưa gần/xa camera cũng đổi chiều sâu; kéo tới gần đích thì Smart Snap hút vào (ghost xanh lá = khớp đúng).',
      );
    });
    el<HTMLButtonElement>('tool-rotate').addEventListener('click', () => {
      this.assembly.setToolMode('ROTATE');
      this.viewer.setToolMode('ROTATE');
      setTool(
        'rotate',
        'Chế độ Xoay: kéo ngang để xoay linh kiện quanh trục Y, hoặc xoay bằng gizmo vòng tròn / nhập góc ở panel Thuộc tính.',
      );
    });
    el<HTMLButtonElement>('tool-scale').addEventListener('click', () => {
      this.assembly.setToolMode('SCALE');
      this.viewer.setToolMode('SCALE');
      setTool(
        'scale',
        'Chế độ Tỷ lệ: kéo dọc để co/giãn linh kiện (0,5–2×), hoặc co/giãn bằng gizmo / nhập tỷ lệ ở panel Thuộc tính.',
      );
    });
    el<HTMLButtonElement>('tool-zoom-in').addEventListener('click', () => this.camera.zoomIn());
    el<HTMLButtonElement>('tool-zoom-out').addEventListener('click', () => this.camera.zoomOut());
    el<HTMLButtonElement>('tool-exploded').addEventListener('click', () => {
      const progress = this.assembly.getProgress();
      if (!progress) return;
      if (this.assembly.isAnimating()) {
        showToast('Đang chạy animation tách/lắp — đợi xong rồi bấm lại.', 'warn');
        return;
      }
      if (progress.assembled === progress.total) {
        this.assembly.scatter();
        this.syncExplodeLabels(true);
        toolStatus.textContent =
          'Exploded View: đang tách lớp (animation mượt, xếp tầng theo thứ tự lắp ngược).';
      } else {
        this.assembly.assemble();
        this.syncExplodeLabels(false);
        toolStatus.textContent = 'Đang lắp ráp lại toàn bộ linh kiện (animation mượt theo thứ tự lắp).';
      }
    });
    el<HTMLButtonElement>('tool-connection').addEventListener('click', () => {
      const next = !this.viewer.isConnectionMarkersVisible();
      this.viewer.setConnectionMarkersVisible(next);
      el<HTMLButtonElement>('tool-connection').setAttribute('aria-pressed', String(next));
      toolStatus.textContent = next
        ? 'Connection View: đang hiện chấm cam tại vị trí từng connector.'
        : 'Connection View: đã ẩn các điểm connector.';
    });
    el<HTMLButtonElement>('tool-reset').addEventListener('click', () => {
      this.viewer.resetModelPosition();
      this.assembleModel();
      this.camera.resetView();
      this.viewer.selectById(null);
      toolStatus.textContent = 'Đã reset: vị trí mô hình + camera về góc nhìn gốc.';
    });
    el<HTMLButtonElement>('tool-complete').addEventListener('click', () => this.completeModel());
  }

  /** Đặt dòng trạng thái dưới thanh công cụ (dùng cho thông báo snap / hoàn thiện). */
  private setToolStatus(text: string): void {
    el<HTMLParagraphElement>('tool-status').textContent = text;
  }

  private wireCompletionBanner(): void {
    el<HTMLButtonElement>('btn-completion-presentation').addEventListener('click', () => {
      this.hideCompletionBanner();
      this.showView('presentation');
    });
    el<HTMLButtonElement>('btn-completion-close').addEventListener('click', () => {
      this.hideCompletionBanner();
    });
  }

  private showCompletionBanner(modelName: string): void {
    el<HTMLSpanElement>('completion-text').textContent =
      `Đã hoàn thiện mô hình ${modelName} — 100% linh kiện đúng vị trí, phát sáng xanh dương. ` +
      `Bấm “Chạy tàu / Trình diễn” để xem animation trình diễn, hoặc mở Trình chiếu (kịch bản 8 bước + Demo Mode, Phase 6).`;
    el<HTMLDivElement>('completion-banner').hidden = false;
  }

  private hideCompletionBanner(): void {
    el<HTMLDivElement>('completion-banner').hidden = true;
  }

  // ---------- Cụm điều khiển chế độ xem (sidebar phải) ----------

  private wireViewControls(): void {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      button.addEventListener('click', () => {
        this.camera.setViewPreset(button.getAttribute('data-preset') as ViewPreset);
      });
    }
    el<HTMLButtonElement>('btn-hologram').addEventListener('click', () => {
      const next = !this.holo.isBloomEnabled();
      this.holo.setBloomEnabled(next);
      this.updateToggleButton('btn-hologram', next, 'Hiệu ứng hologram (bloom)');
    });
    el<HTMLButtonElement>('btn-real-material').addEventListener('click', () => {
      const next = !this.holo.isRealMaterialMode();
      this.holo.setRealMaterialMode(next);
      this.updateToggleButton('btn-real-material', next, 'Chế độ xem thực');
    });
    el<HTMLButtonElement>('btn-scan').addEventListener('click', () => {
      if (!this.holo.triggerScan()) {
        showToast('Đang quét — vui lòng đợi lượt quét hiện tại kết thúc.', 'warn');
      }
    });
    el<HTMLButtonElement>('btn-run').addEventListener('click', () => {
      const running = this.holo.toggleRun();
      this.updateRunButton(running);
    });
    el<HTMLButtonElement>('btn-autorotate').addEventListener('click', () => {
      const next = !this.settings.get().autoRotate;
      this.applySettings(this.settings.update({ autoRotate: next }));
      this.updateToggleButton('btn-autorotate', next, 'Tự xoay');
    });
    el<HTMLButtonElement>('btn-grid').addEventListener('click', () => {
      const next = !this.settings.get().showGrid;
      this.applySettings(this.settings.update({ showGrid: next }));
      this.updateToggleButton('btn-grid', next, 'Lưới không gian');
    });
    el<HTMLButtonElement>('btn-axes').addEventListener('click', () => {
      const next = !el<HTMLButtonElement>('btn-axes').getAttribute('aria-pressed')?.includes('true');
      this.viewer.setShowAxes(next);
      this.updateToggleButton('btn-axes', next, 'Trục tọa độ');
    });
    this.updateToggleButton('btn-hologram', true, 'Hiệu ứng hologram (bloom)');
    this.updateToggleButton('btn-real-material', false, 'Chế độ xem thực');
    this.updateToggleButton('btn-autorotate', this.settings.get().autoRotate, 'Tự xoay');
    this.updateToggleButton('btn-grid', this.settings.get().showGrid, 'Lưới không gian');
    this.updateToggleButton('btn-axes', true, 'Trục tọa độ');
  }

  private updateToggleButton(id: string, on: boolean, label: string): void {
    const button = el<HTMLButtonElement>(id);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = `${label}: ${on ? 'Bật' : 'Tắt'}`;
  }

  private updateRunButton(running?: boolean): void {
    const isRunning = running ?? this.viewer.isRunning();
    const button = el<HTMLButtonElement>('btn-run');
    const mode = this.viewer.getRunMode();
    button.textContent =
      mode === 'train' ? (isRunning ? 'Dừng tàu' : 'Chạy tàu') : isRunning ? 'Dừng trình diễn' : 'Trình diễn';
    button.setAttribute('aria-pressed', String(isRunning));
    // Phase 11 — nút Chạy tàu trên thanh lõi luôn cùng chữ với nút trong drawer.
    el<HTMLButtonElement>('core-run').textContent = button.textContent;
    if (!isRunning) this.setSpeedReadout(0, false);
  }

  private handleSpeed(kmh: number, running: boolean): void {
    this.setSpeedReadout(kmh, running);
    if (!running) this.updateRunButton(false);
  }

  private setSpeedReadout(kmh: number, running: boolean): void {
    // Phase 12 — Item 2: chỉ hiện pill tốc độ khi tàu đang chạy thật
    // (speed > 0); đứng yên hoặc mô hình khác thì ẩn hẳn (không còn chip
    // "Tốc độ: 0 km/h" gây nhiễu).
    const pill = el<HTMLSpanElement>('speed-pill');
    const show = shouldShowSpeed(this.viewer.getRunMode(), kmh, running);
    pill.hidden = !show;
    if (show) el<HTMLSpanElement>('speed-readout').textContent = `${kmh} km/h`;
  }

  // ---------- Cài đặt ----------

  private applySettings(settings: AppSettings): void {
    this.viewer.setAutoRotate(settings.autoRotate, settings.autoRotateSpeed);
    this.viewer.setShowGrid(settings.showGrid);
    document.documentElement.style.setProperty('--cy', settings.accentColor);
    this.updateToggleButton('btn-autorotate', settings.autoRotate, 'Tự xoay');
    this.updateToggleButton('btn-grid', settings.showGrid, 'Lưới không gian');
    // Cử chỉ tay (Phase 5): áp dụng ngưỡng/làm mượt/ổn định ngay; tắt master
    // switch thì dừng camera/demo luôn (không tự mở lại khi bật).
    this.gestureEngine.updateConfig({
      confidenceThreshold: settings.gestureConfidence,
      smoothing: settings.gestureSmoothing,
      stableFrames: settings.gestureStableFrames,
    });
    this.gesturePanel.setSettingsNote(settings);
    if (!settings.gestureEnabled && (this.gestureEngine.isRunning() || this.gestureEngine.isDemo())) {
      this.gestureEngine.stop();
      this.gestureActions.reset();
      this.resetGestureDwell();
    }
    // Phase 7: đổi backendUrl thì đổi adapter ngay (trống = demo local, có URL = HTTP);
    // lưu bản sao settings vào kho làm dự phòng; cập nhật pill + trạng thái lưu trữ.
    this.backendApi = createBackendApi(settings, this.dataStore);
    void this.dataStore.setSettingsMirror(settings);
    this.updateBackendPill();
    this.updatePersistenceStatus();
  }

  // ---------- Đồng bộ Dashboard / Library / Reports ----------

  private refreshDashboardStats(): void {
    const models = this.library.listModels();
    const totalComponents = models.reduce((sum, m) => sum + m.specs.length, 0);
    const records = this.progress.getAllRecords();
    this.dashboard.renderStats(this.progress.getStats(models.length, totalComponents), this.progress.getCurrent());
    this.dashboard.renderRecent(records, models);
    this.dashboard.renderDashboardModels(models, records);
  }

  private refreshLibrary(): void {
    this.libraryPanel.render(this.library.listModels(), this.progress.getAllRecords());
  }

  private refreshReports(): void {
    void this.reportPanel.refresh();
  }

  private handleSelect(_componentId: string | null): void {
    if (_componentId) {
      const spec = this.registry.get(_componentId);
      if (spec) this.recordAction(`Chọn “${spec.displayName}”`);
    }
    this.refreshComponentInfo();
    this.refreshPartsList();
    // Phase 12 — Item 3: chọn linh kiện CHỈ highlight, KHÔNG BAO GIỜ tự mở
    // drawer (kể cả chọn bằng cử chỉ trỏ — xem drawerPolicy.ts). Drawer chỉ
    // mở khi bấm nút "Chi tiết", nhấn đúp, hoặc chọn trong Menu.
    this.updateModePill();
  }

  /**
   * Bật/tắt mic luôn mở (Phase 13) — một lần bấm để bật (lần đầu trình duyệt hỏi
   * quyền micro trong chính lần bấm này), bấm lại để tắt. Hai nút (topbar +
   * panel AI) gọi chung một hàm nên luôn đồng bộ.
   */
  private toggleContinuousMic(): void {
    if (this.continuousVoice.isEnabled()) {
      this.continuousVoice.disable();
    } else {
      this.continuousVoice.enable();
    }
  }

  /**
   * Đồng bộ nút mic topbar + panel AI theo trạng thái mic THẬT (Phase 13):
   * chấm đỏ nhấp nháy khi đang nghe (nhanh hơn khi đang nhận giọng), xám khi
   * tắt, hổ phách khi đang mở mic/lỗi; chữ trạng thái đọc được trực tiếp.
   */
  private updateMicIndicators(state: ContinuousMicState, detail?: ContinuousMicStateDetail): void {
    const indicator = micIndicatorForState(state);
    const topButton = el<HTMLButtonElement>('btn-mic-always');
    const dotTop = el<HTMLSpanElement>('mic-dot-top');
    const labelTop = el<HTMLSpanElement>('mic-label-top');
    topButton.setAttribute('aria-pressed', String(state === 'listening' || state === 'hearing'));
    dotTop.className = `mic-dot${micDotClassSuffix(state)}`;
    labelTop.textContent = indicator.label;
    this.aiPanel.setContinuousMicState(state);
    if (state === 'listening') {
      this.aiPanel.setStatus('Mic luôn mở — đang nghe, cứ nói lệnh tiếng Việt bất cứ lúc nào.');
    } else if (state === 'starting') {
      this.aiPanel.setStatus(detail?.message ?? 'Đang mở mic…');
    } else if (state === 'error') {
      this.aiPanel.setStatus(detail?.message ?? 'Mic lỗi — xem thông báo bên dưới.');
    } else if (state === 'off') {
      this.aiPanel.setStatus('Mic đã tắt — bấm nút Mic trên thanh trên cùng để bật lại.');
      this.aiPanel.setHearing(null);
    }
  }

  /**
   * Phase 12 — Item 2: pill chế độ luôn hiển thị ở topbar (nhãn tiếng Việt +
   * màu riêng từng chế độ) + tiến độ lắp ráp + hint bar theo chế độ + trạng
   * thái nút "Chi tiết" / tên linh kiện đang chọn. Gọi sau mọi thay đổi chế
   * độ, tiến độ, lựa chọn, trình chiếu, cử chỉ.
   */
  private updateModePill(): void {
    const progress = this.assembly.getProgress();
    const mode = resolveAppMode({
      presenting: this.presentationMode.isActive(),
      gestureActive: this.gestureEngine?.isRunning() || this.gestureEngine?.isDemo() || false,
      exploded: !!progress && progress.assembled < progress.total,
      assemblyIntent: this.assemblyIntent,
    });
    const meta = getModeMeta(mode);
    const pill = el<HTMLSpanElement>('mode-pill');
    pill.textContent = meta.label;
    pill.setAttribute('data-mode', mode);
    pill.style.color = meta.color;
    pill.style.borderColor = meta.color;
    el<HTMLSpanElement>('mode-progress').textContent = progress
      ? formatAssemblyProgress(progress.assembled, progress.total)
      : 'Đã lắp —/—';
    el<HTMLDivElement>('viewport-hint').textContent = meta.hints.join(' · ');
    const selectedId = this.viewer.getSelectedId();
    el<HTMLButtonElement>('btn-details').disabled = !isDetailsButtonEnabled(selectedId);
    const selectedName = el<HTMLSpanElement>('viewer-selected-name');
    const spec = selectedId ? this.registry.get(selectedId) : undefined;
    selectedName.textContent = spec ? `Đang chọn: ${spec.displayName}` : '';
    selectedName.hidden = !spec;
  }

  /** Vẽ lại panel Thuộc tính cho linh kiện đang chọn (hoặc hướng dẫn khi chưa chọn). */
  private refreshComponentInfo(): void {
    const componentId = this.viewer.getSelectedId();
    if (!componentId) {
      this.dashboard.showComponentInfo(null, this.assembly.getProgress());
      return;
    }
    const spec = this.registry.get(componentId);
    if (!spec) {
      this.dashboard.showComponentInfo(null, this.assembly.getProgress());
      return;
    }
    this.dashboard.showComponentInfo(
      {
        spec,
        assembled: this.assembly.getAssembledIds().has(componentId),
        transform: this.viewer.getComponentTransform(componentId),
        connections: this.connectionEngine.listConnections(componentId),
      },
      this.assembly.getProgress(),
    );
  }

  private refreshPartsList(): void {
    if (!this.currentModel) return;
    const assembled = this.assembly.getAssembledIds();
    const hidden = new Set(
      this.currentModel.components
        .filter((c) => !this.viewer.isComponentVisible(c.spec.id))
        .map((c) => c.spec.id),
    );
    this.dashboard.renderPartsList(
      this.currentModel.components.map((c) => c.spec),
      this.viewer.getSelectedId(),
      assembled,
      hidden,
    );
  }

  private wireCommandBus(): void {
    this.commandBus.on('SELECT', (message) => {
      const componentId = message.payload.componentId;
      if (componentId) this.viewer.selectById(componentId);
    });
    this.commandBus.on('CANCEL', () => {
      this.viewer.selectById(null);
    });
    this.commandBus.on('RESET', () => {
      this.assembleModel();
      this.viewer.selectById(null);
    });
    this.commandBus.on('SWITCH_MODE', () => {
      const mode = this.assembly.cycleToolMode();
      console.info(`[AppShell] Chế độ công cụ: ${mode}`);
      this.dashboard.setStatusProgress(this.assembly.getProgress());
    });
    this.commandBus.on('MOVE_LEFT', () => this.camera.orbitBy(0.25));
    this.commandBus.on('MOVE_RIGHT', () => this.camera.orbitBy(-0.25));
  }
}
