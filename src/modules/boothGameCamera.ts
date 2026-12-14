/**
 * Vòng đời camera của trò chơi gian hàng: mở game thì bật camera nếu chưa chạy, đóng game
 * thì tắt đúng camera do game bật. Camera người dùng đã bật từ trước được giữ nguyên.
 */
export interface GameCameraEngine {
  isRunning(): boolean;
  isDemo(): boolean;
  startCamera(): Promise<{ ok: boolean; reason: string }>;
  stop(): void;
  setGameMode(on: boolean): void;
}

export interface GameCameraCallbacks {
  onStatus(text: string): void;
  onError(reason: string): void;
  /** Gọi sau khi tắt camera do game bật, để shell dọn trạng thái cử chỉ. */
  onStopped(): void;
}

const READY_TEXT = 'Camera đã chạy — đưa tay vào khung để chơi';

export class GameCameraSession {
  /** Số thứ tự lần mở; tăng khi mở/đóng để nhận ra kết quả bật camera đã lỗi thời. */
  private session = 0;
  private open_ = false;
  private startedByGame = false;

  constructor(
    private readonly engine: GameCameraEngine,
    private readonly callbacks: GameCameraCallbacks,
  ) {}

  async open(): Promise<void> {
    const session = ++this.session;
    this.open_ = true;
    this.engine.setGameMode(true);
    if (this.engine.isRunning() && !this.engine.isDemo()) {
      this.callbacks.onStatus(READY_TEXT);
      return;
    }
    // Tay giả lập cũng tính là đang chạy; dừng trước để startCamera mở webcam thật.
    if (this.engine.isDemo()) this.engine.stop();
    this.startedByGame = true;
    const result = await this.engine.startCamera();
    if (session !== this.session) {
      // Game đã đóng trong lúc nạp model/chờ quyền: camera vừa mở xong phải tắt lại.
      if (!this.open_ && result.ok) this.stopCamera();
      return;
    }
    if (!result.ok) {
      this.startedByGame = false;
      this.callbacks.onError(result.reason);
    }
    this.callbacks.onStatus(result.ok ? READY_TEXT : `Không mở được camera: ${result.reason}`);
  }

  close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.session++;
    this.engine.setGameMode(false);
    if (this.startedByGame) this.stopCamera();
  }

  private stopCamera(): void {
    this.startedByGame = false;
    this.engine.stop();
    this.callbacks.onStopped();
  }
}
