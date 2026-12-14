/**
 * Trò chơi gian hàng "Bắt cá trong bể hologram" (Phase 18).
 * Chế độ riêng toàn màn hình, tách khỏi demo lắp ghép: mở bằng nút nổi
 * "Trò chơi gian hàng", phím G, hoặc hash #game; Esc/nút Đóng về demo chính.
 * Điều khiển: vị trí tay (pointer One-Euro từ pipeline cử chỉ sẵn có) di
 * chuyển vòng vợt, chụm ngón = chụp bắt; chuột di chuyển + click là dự
 * phòng khi camera lỗi. Phím M lật gương ngang cho hộp phản xạ mica.
 * Lỗi khởi tạo game chỉ ẩn game, demo chính không bị ảnh hưởng.
 */
import * as THREE from 'three';
import {
  BoothGameLogic,
  NET_Z,
  CATCH_RADIUS,
  TANK_Y,
  FISH_NAMES_VI,
  type BoothFish,
  type BoothGameEvent,
  type FishKind,
} from './boothGameLogic';
import type { GestureFrameResult } from './gestureRecognition';

export interface BoothGameOptions {
  /** Gọi khi mở game để shell bật camera nếu chưa chạy (khách giơ tay là chơi). */
  onOpen?: () => void;
  /** Phase 18.2 — dòng debug độ trễ tay (ms detect + FPS + độ phân giải). */
  getDebugText?: () => string;
  /** Gọi khi đóng game để shell khôi phục ngưỡng nhận diện của demo chính. */
  onClose?: () => void;
}

const HAND_ARM_SEC = 0.35; // Phase 18.1: giơ tay 0.35s là bắt đầu (trước 0.6s)
const FISH_COLORS: Record<FishKind, number> = {
  normal: 0x00e5ff,
  gold: 0xffd34d,
  big: 0xff6ad5,
  lion: 0xffa726,
  bird: 0x4dd0ff,
  turtle: 0x4dff88,
  butterfly: 0xc77dff,
  dolphin: 0x38b6ff,
};
const NORMAL_PALETTE = [0x00e5ff, 0x4dff88, 0xff8a5c, 0x7d9bff, 0x00ffcc, 0xff5c7a];

interface FishMesh {
  group: THREE.Group;
  tail: THREE.Group;
  kind: FishKind;
  /** Cánh (chim/bướm), chân (sư tử), vây chèo (rùa) — hoạt họa theo loài. */
  limbs: THREE.Object3D[];
}

export class BoothGame {
  private logic = new BoothGameLogic();
  private opts: BoothGameOptions;
  private open_ = false;
  private mirrored = false;
  private soundOn = true;

  private launchBtn: HTMLButtonElement;
  private overlay: HTMLDivElement;
  private hudScore: HTMLDivElement;
  private hudTime: HTMLDivElement;
  private hudCenter: HTMLDivElement;
  private hudHint: HTMLDivElement;
  private hudStatus: HTMLDivElement;
  private hudDebug: HTMLDivElement;
  private handGuide: HTMLDivElement;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);
  private net = new THREE.Group();
  private netRing: THREE.Mesh | null = null;
  private bubbles: THREE.Points | null = null;
  private seaweed: THREE.Mesh[] = [];
  private fishMeshes = new Map<number, FishMesh>();
  private bursts: Array<{ points: THREE.Points; vel: Float32Array; life: number }> = [];
  private floaters: Array<{ el: HTMLDivElement; life: number }> = [];
  private rafId = 0;
  private lastMs = 0;
  private handArmSec = 0;
  private lastHandMs = 0;
  private openedMs = 0;
  private lastFrameMs = 0; // frame cử chỉ gần nhất (camera có đang chạy không)
  private lastHandSeenMs = 0; // lần cuối thấy tay
  private cameraStatusText = ''; // shell báo kết quả bật camera
  private signalLabel = '';
  private statusShown = '';
  private netSmoothX = 0;
  private netSmoothY = 0;
  private netSnap = 0; // 1 ngay khi chụp bắt, decay về 0 (vợt co lại)
  private audio: AudioContext | null = null;
  private elapsed = 0;

  constructor(opts: BoothGameOptions = {}) {
    this.opts = opts;
    this.launchBtn = document.createElement('button');
    this.launchBtn.type = 'button';
    this.launchBtn.textContent = 'Trò chơi gian hàng';
    this.launchBtn.title = 'Bắt cá trong bể hologram — phím G';
    this.launchBtn.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:900;padding:10px 16px;border-radius:999px;' +
      'border:1px solid rgba(0,229,255,.7);background:rgba(0,0,0,.88);color:#c8fbff;' +
      'font:600 14px "Be Vietnam Pro",sans-serif;cursor:pointer;box-shadow:0 0 18px rgba(0,180,252,.45)';
    this.launchBtn.addEventListener('click', () => this.open());
    document.body.appendChild(this.launchBtn);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText =
      'position:fixed;inset:0;z-index:1000;background:#000000;display:none;overflow:hidden;' +
      'font-family:"Be Vietnam Pro",sans-serif;color:#e8fbff;user-select:none;cursor:none';
    const btn =
      'padding:8px 14px;border-radius:999px;border:1px solid rgba(0,229,255,.7);' +
      'background:rgba(0,0,0,.85);color:#c8fbff;cursor:pointer';
    this.overlay.innerHTML = `
      <div data-hud="score" style="position:absolute;top:18px;left:24px;font-size:36px;font-weight:700;text-shadow:0 0 14px #00b4fc"></div>
      <div data-hud="time" style="position:absolute;top:18px;right:24px;font-size:36px;font-weight:700;text-shadow:0 0 14px #00b4fc"></div>
      <div data-hud="center" style="position:absolute;left:0;right:0;top:12%;text-align:center;font-size:44px;font-weight:700;line-height:1.35;text-shadow:0 0 22px #008dfc;padding:0 24px"></div>
      <div data-hud="hint" style="position:absolute;left:0;right:0;bottom:28px;text-align:center;font-size:21px;opacity:.95;text-shadow:0 0 10px #000"></div>
      <div data-hud="status" style="position:absolute;top:74px;left:50%;transform:translateX(-50%);font-size:19px;font-weight:600;padding:7px 18px;border-radius:999px;background:rgba(0,0,0,.82);border:1px solid rgba(255,211,77,.8);color:#ffe9a8;text-shadow:0 0 8px #000;white-space:nowrap"></div>
      <div data-hud="guide" style="position:absolute;left:6%;right:6%;top:10%;bottom:10%;border:3px dashed rgba(0,229,255,.75);border-radius:28px;pointer-events:none;display:none">
        <div style="position:absolute;left:0;right:0;bottom:-42px;text-align:center;font-size:20px;font-weight:600;color:#c8fbff;text-shadow:0 0 10px #000">Đưa tay vào khung này, cách camera 40-60cm</div>
      </div>
      <div data-hud="debug" style="position:absolute;bottom:16px;left:16px;font-size:14px;opacity:.75;text-shadow:0 0 8px #000;pointer-events:none"></div>
      <div style="position:absolute;bottom:16px;right:16px;display:flex;gap:8px">
        <button type="button" data-act="mirror" style="${btn}">Lật gương (M)</button>
        <button type="button" data-act="sound" style="${btn}">Âm thanh: bật</button>
        <button type="button" data-act="close" style="${btn};border-color:rgba(255,120,120,.8);color:#ffd7d7">Đóng (Esc)</button>
      </div>`;
    document.body.appendChild(this.overlay);
    this.hudScore = this.overlay.querySelector('[data-hud="score"]') as HTMLDivElement;
    this.hudTime = this.overlay.querySelector('[data-hud="time"]') as HTMLDivElement;
    this.hudCenter = this.overlay.querySelector('[data-hud="center"]') as HTMLDivElement;
    this.hudHint = this.overlay.querySelector('[data-hud="hint"]') as HTMLDivElement;
    this.hudStatus = this.overlay.querySelector('[data-hud="status"]') as HTMLDivElement;
    this.handGuide = this.overlay.querySelector('[data-hud="guide"]') as HTMLDivElement;
    this.hudDebug = this.overlay.querySelector('[data-hud="debug"]') as HTMLDivElement;
    this.overlay.querySelector('[data-act="close"]')?.addEventListener('click', () => this.close());
    this.overlay.querySelector('[data-act="mirror"]')?.addEventListener('click', () => this.toggleMirror());
    const soundBtn = this.overlay.querySelector('[data-act="sound"]') as HTMLButtonElement | null;
    soundBtn?.addEventListener('click', () => {
      this.soundOn = !this.soundOn;
      if (soundBtn) soundBtn.textContent = this.soundOn ? 'Âm thanh: bật' : 'Âm thanh: tắt';
    });
    this.overlay.addEventListener('mousemove', (e) => {
      if (!this.open_) return;
      const nx = e.clientX / window.innerWidth;
      this.logic.setNetTargetNormalized(this.mirrored ? 1 - nx : nx, e.clientY / window.innerHeight);
    });
    this.overlay.addEventListener('mousedown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      if (this.logic.state !== 'playing') this.startRound();
      else this.doCatch();
    });
    window.addEventListener('keydown', (e) => {
      if (!this.open_ && (e.key === 'g' || e.key === 'G')) this.open();
      else if (this.open_ && e.key === 'Escape') this.close();
      else if (this.open_ && (e.key === 'm' || e.key === 'M')) this.toggleMirror();
    });
    window.addEventListener('resize', () => this.resize());
    if (window.location.hash === '#game') this.open();
  }

  isOpen(): boolean {
    return this.open_;
  }

  open(): void {
    if (this.open_) return;
    try {
      this.ensureRenderer();
    } catch (error) {
      console.warn('[BoothGame] Không khởi tạo được WebGL, ẩn trò chơi:', error);
      this.launchBtn.style.display = 'none';
      return;
    }
    this.open_ = true;
    this.overlay.style.display = 'block';
    this.launchBtn.style.display = 'none';
    this.logic.resetToAttract();
    this.handArmSec = 0;
    this.lastFrameMs = 0;
    this.lastHandSeenMs = 0;
    this.cameraStatusText = 'Đang mở camera…';
    this.openedMs = performance.now();
    this.resize();
    this.lastMs = performance.now();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this.loop);
    this.opts.onOpen?.();
  }

  close(): void {
    this.open_ = false;
    this.opts.onClose?.();
    this.overlay.style.display = 'none';
    this.launchBtn.style.display = '';
    cancelAnimationFrame(this.rafId);
    this.logic.resetToAttract();
    if (window.location.hash === '#game') history.replaceState(null, '', window.location.pathname);
  }

  dispose(): void {
    this.close();
    this.launchBtn.remove();
    this.overlay.remove();
    this.renderer?.dispose();
    this.renderer = null;
  }

  /** Shell báo kết quả bật camera để hiện ngay trên HUD game (không im lặng). */
  setCameraStatus(text: string): void {
    this.cameraStatusText = text;
  }

  /** Shell chuyển tiếp frame cử chỉ khi game đang mở (demo chính không nhận lệnh). */
  handleGestureFrame(result: GestureFrameResult): void {
    if (!this.open_) return;
    const now = performance.now();
    this.lastFrameMs = now;
    const hasHand = result.handCount > 0 && result.pointer !== null;
    if (hasHand && result.pointer) {
      this.lastHandSeenMs = now;
      this.signalLabel = result.signal
        ? `${result.signal.label} (${Math.round(result.signal.confidence * 100)}%)`
        : '';
      const nx = result.pointer[0];
      this.logic.setNetTargetNormalized(this.mirrored ? 1 - nx : nx, result.pointer[1]);
      if (this.logic.state === 'attract') {
        const dt = this.lastHandMs ? Math.min((now - this.lastHandMs) / 1000, 0.2) : 0;
        this.handArmSec += dt;
        if (this.handArmSec >= HAND_ARM_SEC) {
          this.handArmSec = 0;
          this.startRound();
        }
      } else if (this.logic.state === 'playing') {
        // Phase 18.1 — chụp bắt nhạy tối đa: chụm ổn định, chụm thô (raw),
        // hoặc nắm tay đều chụp; GIỮ chụm/nắm thì tự chụp lặp lại theo
        // cooldown của logic (cá bơi vào vợt là ăn), không cần canh cạnh.
        const pinching =
          result.gesture === 'pinch' || result.gesture === 'fist' ||
          result.raw === 'PINCH' || result.raw === 'FIST';
        if (pinching) this.doCatch();
      }
    } else if (this.lastHandMs) {
      // Mất tay thoáng qua: giảm dần bộ đếm giơ tay thay vì xóa sạch,
      // lượt đang chơi không bị hủy, vợt giữ nguyên vị trí cuối.
      const dt = Math.min((now - this.lastHandMs) / 1000, 0.2);
      this.handArmSec = Math.max(0, this.handArmSec - dt * 0.5);
    }
    this.lastHandMs = now;
  }

  private startRound(): void {
    this.handleEvents(this.logic.start());
    this.pop(520, 0.1);
  }

  private doCatch(): void {
    this.netSnap = 1;
    this.handleEvents(this.logic.catchNow());
  }

  private toggleMirror(): void {
    this.mirrored = !this.mirrored;
    if (this.renderer) {
      this.renderer.domElement.style.transform = this.mirrored ? 'scaleX(-1)' : '';
    }
  }

  private ensureRenderer(): void {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setClearColor(0x000000, 1); // Phase 18.3: den tuyet doi cho hop phan xa/kim tu thap hologram
    this.renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    this.overlay.insertBefore(this.renderer.domElement, this.overlay.firstChild);
    this.buildScene();
  }

  private buildScene(): void {
    this.scene.fog = new THREE.Fog(0x000000, 10, 26); // suong den: vat xa mo dan vao den, khong lo nen xanh
    this.camera.position.set(0, 0.2, 10.6); // Phase 18.3: camera lui xa cho be mo rong, van thay toan canh
    this.camera.lookAt(0, 0, -2.6);

    // Phase 18.3 — nền đen tuyệt đối: không mặt nước/tia sáng/sàn xanh,
    // chỉ vật phát sáng hiện lơ lửng trong hộp phản xạ. Một vòng sáng mờ
    // ở đáy làm "mặt đất" cho sư tử đi, san hô/rong giữ dạng phát sáng.
    const groundRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.6, 0.035, 8, 80),
      new THREE.MeshBasicMaterial({ color: 0x1de9b6, transparent: true, opacity: 0.5 }),
    );
    groundRing.rotation.x = Math.PI / 2;
    groundRing.position.set(0, -TANK_Y - 0.05, -2.6);
    groundRing.scale.set(1, 0.55, 1);
    this.scene.add(groundRing);
    const coralColors = [0xff6ad5, 0xff8a5c, 0x4dff88, 0xffd34d, 0x00ffcc];
    for (let i = 0; i < 26; i++) {
      const isCoral = i % 2 === 0;
      const h = 0.5 + Math.random() * 1.1;
      const mesh = new THREE.Mesh(
        isCoral ? new THREE.ConeGeometry(0.16, h, 6) : new THREE.PlaneGeometry(0.14, h, 1, 4),
        new THREE.MeshBasicMaterial({
          color: coralColors[i % coralColors.length],
          wireframe: isCoral, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
        }),
      );
      mesh.position.set(
        (Math.random() * 2 - 1) * 7.4,
        -TANK_Y - 0.55 + h / 2,
        -7.4 + Math.random() * 7.6,
      );
      this.scene.add(mesh);
      if (!isCoral) this.seaweed.push(mesh);
    }

    // Bong bóng nhỏ bay lên khắp bể.
    const bubbleCount = 220;
    const pos = new Float32Array(bubbleCount * 3);
    for (let i = 0; i < bubbleCount; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * 7.6;
      pos[i * 3 + 1] = (Math.random() * 2 - 1) * (TANK_Y + 0.4);
      pos[i * 3 + 2] = -7.8 + Math.random() * 9.2;
    }
    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.bubbles = new THREE.Points(
      bubbleGeo,
      new THREE.PointsMaterial({ color: 0xbffbff, size: 0.055, transparent: true, opacity: 0.75 }),
    );
    this.scene.add(this.bubbles);

    // Vòng vợt bắt cá: vành sáng + màng bong bóng trong suốt + cán.
    this.netRing = new THREE.Mesh(
      new THREE.TorusGeometry(CATCH_RADIUS, 0.045, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }),
    );
    this.net.add(this.netRing);
    const membrane = new THREE.Mesh(
      new THREE.CircleGeometry(CATCH_RADIUS, 40),
      new THREE.MeshBasicMaterial({
        color: 0x9beaff, transparent: true, opacity: 0.1,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this.net.add(membrane);
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8),
      new THREE.MeshBasicMaterial({ color: 0xc8fbff }),
    );
    handle.position.set(0.55, -CATCH_RADIUS - 0.55, 0);
    handle.rotation.z = 0.7;
    this.net.add(handle);
    this.net.position.z = NET_Z;
    this.scene.add(this.net);
  }

  private makeFish(fish: BoothFish): FishMesh {
    const color =
      fish.kind === 'normal'
        ? NORMAL_PALETTE[fish.id % NORMAL_PALETTE.length]
        : FISH_COLORS[fish.kind];
    const group = new THREE.Group();
    const wire = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.95 });
    const glow = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22 });
    // Thân thuôn: cầu kéo dài theo trục X (đầu +X).
    const bodyGeo = new THREE.SphereGeometry(0.34, 12, 9);
    const body = new THREE.Mesh(bodyGeo, wire);
    body.scale.set(1.7, 0.85, 0.55);
    group.add(body);
    const inner = new THREE.Mesh(bodyGeo, glow);
    inner.scale.copy(body.scale);
    group.add(inner);
    // Đuôi: nón dẹt gắn ở khớp sau thân để vẫy qua lại.
    const tail = new THREE.Group();
    tail.position.set(-0.52, 0, 0);
    const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4), wire);
    tailFin.scale.set(1, 1, 0.18);
    tailFin.rotation.z = Math.PI / 2;
    tailFin.position.x = -0.26;
    tail.add(tailFin);
    group.add(tail);
    // Vây lưng + vây ngực.
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), wire);
    dorsal.scale.set(1.4, 1, 0.2);
    dorsal.position.set(-0.05, 0.34, 0);
    group.add(dorsal);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 4), wire);
      fin.scale.set(1, 1, 0.2);
      fin.position.set(0.12, -0.14, side * 0.2);
      fin.rotation.x = side * 0.9;
      group.add(fin);
    }
    // Mắt hai bên đầu.
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      eye.position.set(0.38, 0.1, side * 0.16);
      group.add(eye);
    }
    group.scale.setScalar(fish.scale * 1.18);
    return { group, tail, kind: fish.kind, limbs: [] };
  }


  /** Phase 18.3 — dựng sinh vật đa dạng hệ sinh thái, wireframe phát sáng. */
  private makeCreature(fish: BoothFish): FishMesh {
    if (fish.kind === 'normal' || fish.kind === 'gold' || fish.kind === 'big') {
      return this.makeFish(fish);
    }
    const color = FISH_COLORS[fish.kind];
    const wire = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.95 });
    const glow = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2 });
    const solid = (c: number) => new THREE.MeshBasicMaterial({ color: c });
    const group = new THREE.Group();
    const tail = new THREE.Group();
    const limbs: THREE.Object3D[] = [];
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number,
      sx = 1, sy = 1, sz = 1, mat: THREE.Material = wire): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      group.add(m);
      return m;
    };

    if (fish.kind === 'lion') {
      // Thân ngang + đầu + bờm xù (khối đa diện lớn quanh đầu) + mõm + tai.
      add(new THREE.SphereGeometry(0.42, 12, 9), 0, 0.12, 0, 1.6, 0.95, 0.8);
      add(new THREE.SphereGeometry(0.42, 12, 9), 0, 0.12, 0, 1.6, 0.95, 0.8, glow);
      const mane = add(new THREE.IcosahedronGeometry(0.46, 1), 0.72, 0.34, 0);
      mane.material = new THREE.MeshBasicMaterial({ color: 0xff7043, wireframe: true, transparent: true, opacity: 0.95 });
      add(new THREE.SphereGeometry(0.27, 12, 9), 0.78, 0.34, 0);
      add(new THREE.BoxGeometry(0.26, 0.18, 0.24), 1.04, 0.24, 0); // mõm
      for (const side of [-1, 1]) {
        add(new THREE.ConeGeometry(0.09, 0.18, 5), 0.66, 0.62, side * 0.2); // tai
        const eye = add(new THREE.SphereGeometry(0.045, 8, 8), 0.98, 0.42, side * 0.13, 1, 1, 1, solid(0xffffff));
        void eye;
      }
      // 4 chân trụ, hoạt họa chạy nước kiệu.
      for (const [lx, lz] of [[0.42, 0.22], [0.42, -0.22], [-0.45, 0.22], [-0.45, -0.22]] as const) {
        const leg = new THREE.Group();
        leg.position.set(lx, -0.05, lz);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.62, 7), wire);
        shin.position.y = -0.31;
        leg.add(shin);
        group.add(leg);
        limbs.push(leg);
      }
      // Đuôi cong lên + chùm lông đầu đuôi.
      tail.position.set(-0.66, 0.3, 0);
      const tailRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), wire);
      tailRod.position.set(-0.2, 0.22, 0);
      tailRod.rotation.z = 0.9;
      tail.add(tailRod);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 6),
        new THREE.MeshBasicMaterial({ color: 0xff7043, wireframe: true }));
      tuft.position.set(-0.48, 0.52, 0);
      tail.add(tuft);
      group.add(tail);
    } else if (fish.kind === 'bird') {
      add(new THREE.SphereGeometry(0.3, 12, 9), 0, 0, 0, 1.5, 0.9, 0.8); // thân
      add(new THREE.SphereGeometry(0.3, 12, 9), 0, 0, 0, 1.5, 0.9, 0.8, glow);
      add(new THREE.SphereGeometry(0.19, 10, 8), 0.48, 0.16, 0); // đầu
      const beak = add(new THREE.ConeGeometry(0.09, 0.34, 6), 0.74, 0.13, 0,
        1, 1, 1, solid(0xffd34d));
      beak.rotation.z = -Math.PI / 2;
      for (const side of [-1, 1]) {
        add(new THREE.SphereGeometry(0.04, 8, 8), 0.56, 0.24, side * 0.12, 1, 1, 1, solid(0xffffff));
        // Cánh vỗ: mặt phẳng tam giác-ish gắn khớp vai.
        const wing = new THREE.Group();
        wing.position.set(-0.02, 0.14, side * 0.18);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 4), wire);
        blade.scale.set(1, 1, 0.14);
        blade.rotation.x = side * Math.PI / 2;
        blade.position.z = side * 0.55;
        wing.add(blade);
        group.add(wing);
        limbs.push(wing);
      }
      tail.position.set(-0.44, 0.02, 0);
      const fan = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4), wire);
      fan.scale.set(1, 1, 0.16);
      fan.rotation.z = Math.PI / 2;
      fan.position.x = -0.26;
      tail.add(fan);
      group.add(tail);
    } else if (fish.kind === 'turtle') {
      // Mai rùa bán cầu + đầu + 4 vây chèo.
      const shell = add(new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        0, -0.05, 0, 1.25, 0.85, 1);
      void shell;
      add(new THREE.SphereGeometry(0.46, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        0, -0.05, 0, 1.25, 0.85, 1, glow);
      add(new THREE.SphereGeometry(0.17, 10, 8), 0.66, 0.02, 0); // đầu
      for (const side of [-1, 1]) {
        add(new THREE.SphereGeometry(0.04, 8, 8), 0.76, 0.1, side * 0.1, 1, 1, 1, solid(0xffffff));
      }
      for (const [lx, lz] of [[0.38, 0.42], [0.38, -0.42], [-0.4, 0.42], [-0.4, -0.42]] as const) {
        const flipper = new THREE.Group();
        flipper.position.set(lx, -0.12, lz);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.55, 4), wire);
        blade.scale.set(1, 1, 0.25);
        blade.rotation.x = (lz > 0 ? 1 : -1) * Math.PI / 2;
        blade.position.z = (lz > 0 ? 1 : -1) * 0.24;
        flipper.add(blade);
        group.add(flipper);
        limbs.push(flipper);
      }
      tail.position.set(-0.58, -0.05, 0);
      group.add(tail);
    } else if (fish.kind === 'butterfly') {
      // Thân mảnh + 4 cánh tròn vỗ nhanh + râu.
      const body = add(new THREE.CylinderGeometry(0.06, 0.045, 0.72, 8), 0, 0, 0);
      body.rotation.z = Math.PI / 2;
      add(new THREE.SphereGeometry(0.11, 10, 8), 0.42, 0.04, 0); // đầu
      for (const side of [-1, 1]) {
        const ant = add(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), 0.55, 0.22, side * 0.09);
        ant.rotation.z = -0.7;
        ant.rotation.x = side * 0.45;
        for (const [wx, wr] of [[0.14, 0.42], [-0.24, 0.32]] as const) {
          const wing = new THREE.Group();
          wing.position.set(wx, 0.05, side * 0.05);
          const blade = new THREE.Mesh(
            new THREE.CircleGeometry(wr, 18),
            new THREE.MeshBasicMaterial({
              color: side > 0 ? 0xff6ad5 : 0xc77dff, wireframe: true,
              transparent: true, opacity: 0.95, side: THREE.DoubleSide,
            }),
          );
          blade.rotation.x = -Math.PI / 2;
          blade.position.z = side * wr * 0.95;
          wing.add(blade);
          group.add(wing);
          limbs.push(wing);
        }
      }
      tail.position.set(-0.4, 0, 0);
      group.add(tail);
    } else {
      // Cá heo: thân dài, mõm nhọn, vây lưng, đuôi ngang nhảy vòng cung.
      add(new THREE.SphereGeometry(0.34, 14, 10), 0, 0, 0, 2.1, 0.85, 0.65);
      add(new THREE.SphereGeometry(0.34, 14, 10), 0, 0, 0, 2.1, 0.85, 0.65, glow);
      const beak = add(new THREE.ConeGeometry(0.11, 0.5, 8), 0.86, -0.05, 0);
      beak.rotation.z = -Math.PI / 2;
      const dorsal = add(new THREE.ConeGeometry(0.15, 0.4, 4), -0.08, 0.36, 0, 1.3, 1, 0.2);
      dorsal.rotation.z = 0.35;
      for (const side of [-1, 1]) {
        add(new THREE.SphereGeometry(0.045, 8, 8), 0.58, 0.1, side * 0.17, 1, 1, 1, solid(0xffffff));
        const fin = add(new THREE.ConeGeometry(0.12, 0.44, 4), 0.22, -0.24, side * 0.26, 1, 1, 0.2);
        fin.rotation.x = side * 1.0;
        limbs.push(fin);
      }
      tail.position.set(-0.68, 0, 0);
      const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.55, 4), wire);
      fluke.scale.set(1, 0.18, 1); // đuôi ngang khác cá thường
      fluke.rotation.z = Math.PI / 2;
      fluke.position.x = -0.26;
      tail.add(fluke);
      group.add(tail);
    }
    group.scale.setScalar(fish.scale * 1.18);
    return { group, tail, kind: fish.kind, limbs };
  }

  private burst(x: number, y: number, z: number, color: number): void {
    const n = 70;
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.8 + Math.random() * 2.2;
      vel[i * 3] = Math.cos(a) * sp;
      vel[i * 3 + 1] = Math.abs(Math.sin(a)) * sp + 0.8; // bong bóng bay lên
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color, size: 0.09, transparent: true, opacity: 1 }),
    );
    this.scene.add(points);
    this.bursts.push({ points, vel, life: 0.9 });
  }

  private floater(text: string, x: number, y: number): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText =
      'position:absolute;font-size:34px;font-weight:700;color:#ffe98a;' +
      'text-shadow:0 0 14px #ffb300;pointer-events:none;transform:translate(-50%,-50%)';
    // Chiếu tọa độ bể sang màn hình gần đúng cho chữ điểm bay lên.
    el.style.left = `${50 + x * 9}%`;
    el.style.top = `${46 - y * 13}%`;
    this.overlay.appendChild(el);
    this.floaters.push({ el, life: 1 });
  }

  private pop(freq: number, durSec: number): void {
    if (!this.soundOn) return;
    try {
      this.audio ??= new AudioContext();
      const osc = this.audio.createOscillator();
      const gain = this.audio.createGain();
      osc.frequency.setValueAtTime(freq, this.audio.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.8, this.audio.currentTime + durSec);
      gain.gain.setValueAtTime(0.14, this.audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audio.currentTime + durSec);
      osc.connect(gain).connect(this.audio.destination);
      osc.start();
      osc.stop(this.audio.currentTime + durSec);
    } catch {
      /* âm thanh là phụ, lỗi thì bỏ qua */
    }
  }

  private handleEvents(events: BoothGameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'caught' && ev.x !== undefined && ev.y !== undefined) {
        this.burst(ev.x, ev.y, ev.z ?? NET_Z, ev.kind ? FISH_COLORS[ev.kind] : 0x00e5ff);
        this.floater(`+${ev.points ?? 1} ${ev.kind ? FISH_NAMES_VI[ev.kind] : ''}`, ev.x, ev.y);
        this.pop(700 + (ev.points ?? 1) * 130, 0.14);
      } else if (ev.type === 'finished') {
        this.burst(0, 0.6, NET_Z, 0xffd34d);
        this.pop(784, 0.16);
        setTimeout(() => this.pop(1046, 0.2), 140);
      }
    }
  }

  private loop = (nowMs: number): void => {
    if (!this.open_ || !this.renderer) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min((nowMs - this.lastMs) / 1000, 0.05);
    this.lastMs = nowMs;
    this.elapsed += dt;
    this.handleEvents(this.logic.update(dt));

    // Vợt trượt mượt theo tay; chụp bắt thì co lại nhanh rồi giãn ra.
    const k = 1 - Math.exp(-dt * 45); // Phase 18.2: vợt gần như bám thẳng tay (pointer đã lọc nhanh ở engine), bỏ lớp lerp gây trễ
    this.netSmoothX += (this.logic.netX - this.netSmoothX) * k;
    this.netSmoothY += (this.logic.netY - this.netSmoothY) * k;
    this.netSnap = Math.max(0, this.netSnap - dt * 4);
    const snapScale = 1 - Math.sin(this.netSnap * Math.PI) * 0.45;
    this.net.position.set(this.netSmoothX, this.netSmoothY, NET_Z);
    this.net.scale.setScalar(snapScale);
    if (this.netRing) {
      (this.netRing.material as THREE.MeshBasicMaterial).color.setHex(
        this.netSnap > 0.4 ? 0xffe98a : 0xffffff,
      );
    }

    // Đồng bộ mesh cá với logic; đuôi vẫy, đầu quay theo hướng bơi.
    const alive = new Set<number>();
    for (const fish of this.logic.fish) {
      alive.add(fish.id);
      let fm = this.fishMeshes.get(fish.id);
      if (!fm || fm.kind !== fish.kind) {
        if (fm) this.scene.remove(fm.group);
        fm = this.makeCreature(fish);
        this.fishMeshes.set(fish.id, fm);
        this.scene.add(fm.group);
      }
      const bob = fish.kind === 'lion' ? Math.abs(Math.sin(this.elapsed * 6 + fish.phase)) * 0.05
        : Math.sin(this.elapsed * 2.2 + fish.phase) * 0.06;
      fm.group.position.set(fish.x, fish.y + bob, fish.z);
      fm.group.rotation.y = -fish.heading;
      fm.group.rotation.z = fish.kind === 'lion' ? 0
        : fish.kind === 'dolphin' ? Math.cos(this.elapsed * 1.7 + fish.phase) * 0.55
        : Math.sin(fish.heading) * 0.25;
      fm.tail.rotation.y = Math.sin(this.elapsed * (fish.kind === 'gold' ? 14 : 9) + fish.phase) * 0.65;
      // Hoạt họa chi theo loài: cánh vỗ, chân chạy, vây chèo.
      fm.limbs.forEach((limb, i) => {
        if (fish.kind === 'bird') {
          limb.rotation.x = Math.sin(this.elapsed * 10 + fish.phase) * 0.75 * (i === 0 ? 1 : -1);
        } else if (fish.kind === 'butterfly') {
          limb.rotation.x = Math.sin(this.elapsed * 18 + fish.phase) * 0.95 * (i % 2 === 0 ? 1 : -1);
        } else if (fish.kind === 'lion') {
          limb.rotation.z = Math.sin(this.elapsed * 7 + fish.phase + (i % 2 === 0 ? 0 : Math.PI)) * 0.55;
        } else if (fish.kind === 'turtle') {
          limb.rotation.y = Math.sin(this.elapsed * 3.5 + fish.phase + (i % 2 === 0 ? 0 : Math.PI)) * 0.5;
        }
      });
    }
    for (const [id, fm] of this.fishMeshes) {
      if (!alive.has(id)) {
        this.scene.remove(fm.group);
        this.fishMeshes.delete(id);
      }
    }

    // Bong bóng bay lên, rong biển đung đưa.
    if (this.bubbles) {
      const attr = this.bubbles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += dt * (0.35 + (i % 5) * 0.08);
        arr[i] += Math.sin(this.elapsed * 2 + i) * dt * 0.08;
        if (arr[i + 1] > TANK_Y + 0.5) arr[i + 1] = -TANK_Y - 0.4;
      }
      attr.needsUpdate = true;
    }
    this.seaweed.forEach((mesh, i) => {
      mesh.rotation.z = Math.sin(this.elapsed * 1.4 + i * 1.3) * 0.16;
    });

    for (const b of this.bursts) {
      b.life -= dt;
      const attr = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i++) arr[i] += b.vel[i] * dt;
      attr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, b.life / 0.9);
      if (b.life <= 0) this.scene.remove(b.points);
    }
    this.bursts = this.bursts.filter((b) => b.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.el.style.marginTop = `${(1 - f.life) * -70}px`;
      f.el.style.opacity = String(Math.max(0, f.life));
      if (f.life <= 0) f.el.remove();
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    this.updateHud();
    this.updateStatus(nowMs);
    this.renderer.render(this.scene, this.camera);
  };

  /** Chỉ báo camera/tay trực tiếp trên HUD — tại gian biết ngay bệnh gì. */
  private updateStatus(nowMs: number): void {
    const frameAge = this.lastFrameMs ? nowMs - this.lastFrameMs : Infinity;
    const handAge = this.lastHandSeenMs ? nowMs - this.lastHandSeenMs : Infinity;
    let text: string;
    let color = '#ffe9a8';
    if (frameAge > 2500 && nowMs - this.openedMs > 2500) {
      text = this.cameraStatusText || 'Camera chưa chạy — kiểm tra quyền camera, mở nắp che camera';
      color = '#ffb3b3';
    } else if (handAge < 600) {
      text = `Đã thấy tay${this.signalLabel ? ' · ' + this.signalLabel : ''}`;
      color = '#a8ffc8';
    } else if (frameAge < 2500) {
      text = 'Camera đang chạy nhưng chưa thấy tay — đưa tay vào khung, cách camera 40-60cm, lòng bàn tay hướng camera';
    } else {
      text = this.cameraStatusText || 'Đang mở camera…';
    }
    if (text !== this.statusShown) {
      this.statusShown = text;
      this.hudStatus.textContent = text;
      this.hudStatus.style.color = color;
    }
    // Khung hướng dẫn vị trí tay: hiện khi chưa thấy tay rõ.
    this.handGuide.style.display = handAge < 600 ? 'none' : 'block';
    const dbg = this.opts.getDebugText?.() ?? '';
    if (dbg !== this.hudDebug.textContent) this.hudDebug.textContent = dbg;
  }

  private updateHud(): void {
    const s = this.logic.state;
    this.hudScore.textContent = s === 'attract' ? '' : `Điểm: ${this.logic.score}`;
    this.hudTime.textContent = s === 'playing' ? `${Math.ceil(this.logic.timeLeftSec)} giây` : '';
    if (s === 'attract') {
      this.hudCenter.innerHTML =
        'Bắt sinh vật hologram<br><span style="font-size:27px">Giơ tay lên để bắt — chụm ngón để chụp!</span>';
      this.hudHint.textContent = 'Cá 1 · Rùa/Bướm 2 · Chim/Cá heo/Cá vàng 3 · Sư tử 5 điểm · Hoặc dùng chuột';
    } else if (s === 'playing') {
      this.hudCenter.textContent = '';
      this.hudHint.textContent = 'Đưa vòng vợt tới sinh vật rồi chụm ngón để chụp bắt!';
    } else {
      this.hudCenter.innerHTML =
        `${this.logic.title()}<br><span style="font-size:32px">Điểm của bạn: ${this.logic.score} · Bắt được ${this.logic.caughtCount} con cá</span>`;
      this.hudHint.textContent = 'Giơ tay lên để chơi lượt nữa';
    }
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); // Phase 18.2: giảm tải GPU tranh với suy luận tay
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
