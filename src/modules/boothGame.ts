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
  turtle: 0x4dff88,
  dolphin: 0x38b6ff,
  shark: 0x9fd8ff,
  octopus: 0xff5c7a,
  jellyfish: 0xff9de2,
  seahorse: 0xffb84d,
  crab: 0xff7043,
  stingray: 0xb388ff,
};
const NORMAL_PALETTE = [0x00e5ff, 0x4dff88, 0xff8a5c, 0x7d9bff, 0x00ffcc, 0xff5c7a];

interface FishMesh {
  group: THREE.Group;
  tail: THREE.Group;
  kind: FishKind;
  /** Phase 18.5 — nhóm thân để uốn sóng khi bơi + trạng thái nghiêng khi rẽ. */
  body: THREE.Group;
  prevHeading: number;
  bank: number;
  /** Tua (bạch tuộc/sứa), càng+chân (cua), cánh (cá đuối), vây chèo (rùa) — hoạt họa theo loài. */
  limbs: THREE.Object3D[];
  /** Phase 18.6 — mắt ngố để đảo con ngươi + trợn khi giật mình. */
  eyes: THREE.Group[];
  startle: number;
}


// ---------- Phase 18.5 — mỹ thuật sinh vật 3D hologram ----------
// Khối bo tròn có bề mặt bán trong suốt phát sáng + viền rim fresnel,
// texture sinh bằng canvas (vảy/vạch/mai/đốm) dùng chung, geometry cache
// dùng chung để không tăng tải GPU/hand-lag.
const GEO_CACHE = new Map<string, THREE.BufferGeometry>();
function cachedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = GEO_CACHE.get(key);
  if (!g) { g = make(); GEO_CACHE.set(key, g); }
  return g;
}
const TEX_CACHE = new Map<string, THREE.Texture>();
function canvasTex(key: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture {
  let t = TEX_CACHE.get(key);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d')!;
  draw(ctx, 256, 128);
  t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  TEX_CACHE.set(key, t);
  return t;
}
function stripesTex(): THREE.Texture {
  return canvasTex('stripes', (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,40,80,0.55)';
    for (let i = 0; i < 6; i++) c.fillRect(18 + i * 42, 0, 15, h);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 6; i++) c.fillRect(36 + i * 42, 0, 5, h);
  });
}
function scalesTex(): THREE.Texture {
  return canvasTex('scales', (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,60,90,0.5)'; c.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 12; col++) {
        c.beginPath();
        c.arc(col * 22 + (row % 2) * 11, row * 16, 12, 0, Math.PI);
        c.stroke();
      }
    }
  });
}
function shellTex(): THREE.Texture {
  return canvasTex('shell', (c, w, h) => {
    c.fillStyle = '#eaffea'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(0,70,30,0.75)'; c.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); }
    for (let i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
    c.fillStyle = 'rgba(0,120,50,0.35)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(i * 64 + 10, j * 64 + 10, 44, 44);
  });
}
function spotsTex(): THREE.Texture {
  return canvasTex('spots', (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 46; i++) {
      c.beginPath();
      c.arc((i * 67) % w, (i * 41) % h, 3 + (i % 4) * 2, 0, Math.PI * 2);
      c.fill();
    }
  });
}
/** Vật liệu hologram khối: phát sáng, bán trong suốt, có chiều sâu ánh sáng. */
function holoMat(color: number, opacity = 0.85, map?: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.5,
    roughness: 0.28, metalness: 0.08,
    transparent: true, opacity, map: map ?? null,
  });
}
const RIM_VERT = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
const RIM_FRAG = 'uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uColor, f * 0.85); }';
function rimShell(geo: THREE.BufferGeometry, color: number, scale = 1.05): THREE.Mesh {
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: RIM_VERT, fragmentShader: RIM_FRAG,
    uniforms: { uColor: { value: new THREE.Color(color) } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  m.scale.setScalar(scale);
  return m;
}
/** Thân cá bo tròn bằng lathe (đầu +X), dùng chung cho cá/mập/heo với tỉ lệ khác. */
function fishBodyGeo(): THREE.BufferGeometry {
  return cachedGeo('fishBody', () => {
    const pts = [
      [0.001, -0.66], [0.09, -0.54], [0.18, -0.34], [0.26, -0.1],
      [0.29, 0.12], [0.25, 0.34], [0.16, 0.52], [0.001, 0.66],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 20);
    g.rotateZ(-Math.PI / 2); // trục lathe Y -> X (đầu +X)
    return g;
  });
}
/** Vây mềm hình giọt nước (mặt phẳng cong nhẹ qua scale), dùng chung. */
function finGeo(): THREE.BufferGeometry {
  return cachedGeo('fin', () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(0.34, 0.1, 0.42, 0.42);
    sh.quadraticCurveTo(0.18, 0.34, 0.02, 0.3);
    sh.quadraticCurveTo(-0.06, 0.14, 0, 0);
    return new THREE.ShapeGeometry(sh, 8);
  });
}
function finMesh(color: number, opacity = 0.75): THREE.Mesh {
  return new THREE.Mesh(finGeo(), new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.65,
    transparent: true, opacity, side: THREE.DoubleSide, roughness: 0.4,
  }));
}
/** Phase 18.6 — mắt ngố hài hước: lòng trắng to, con ngươi lệch hướng
 * (lé/nhìn hai hướng), điểm sáng. lookX/lookY: hướng nhìn -1..1. */
function makeEye(r = 0.055, lookX = 0.4, lookY = 0.3): THREE.Group {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(
    cachedGeo('eyeBall', () => new THREE.SphereGeometry(1, 12, 10)),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, emissive: 0xbfd9e8, emissiveIntensity: 0.55 }),
  );
  sclera.scale.set(r * 1.25, r * 1.45, r * 1.25);
  g.add(sclera);
  const pupil = new THREE.Mesh(
    cachedGeo('eyePupil', () => new THREE.SphereGeometry(1, 10, 8)),
    new THREE.MeshBasicMaterial({ color: 0x0a1420 }),
  );
  pupil.scale.setScalar(r * 0.52);
  pupil.position.set(r * lookX, r * lookY, r * 1.05);
  pupil.userData.baseX = pupil.position.x;
  pupil.userData.baseY = pupil.position.y;
  g.add(pupil);
  const spark = new THREE.Mesh(
    cachedGeo('eyeSpark', () => new THREE.SphereGeometry(1, 8, 6)),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  spark.scale.setScalar(r * 0.3);
  spark.position.set(r * (lookX + 0.35), r * (lookY + 0.55), r * 1.3);
  g.add(spark);
  g.userData.pupil = pupil;
  return g;
}
/** Má hồng ngố hai bên mặt. */
function addCheeks(body: THREE.Group, x: number, y: number, dz: number, r = 0.055): void {
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(
      cachedGeo('cheek', () => new THREE.SphereGeometry(1, 10, 8)),
      new THREE.MeshBasicMaterial({ color: 0xff8fb3, transparent: true, opacity: 0.75 }),
    );
    cheek.scale.set(r * 1.25, r * 0.8, r * 0.4);
    cheek.position.set(x, y, side * dz);
    body.add(cheek);
  }
}
/** Lông mày: thanh mỏng nghiêng — angle âm = nhướng lo lắng, dương = nghiêm. */
function addBrows(body: THREE.Group, x: number, y: number, dz: number, angle: number, color = 0x123a52): void {
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(
      cachedGeo('brow', () => new THREE.BoxGeometry(0.16, 0.028, 0.03)),
      new THREE.MeshBasicMaterial({ color }),
    );
    brow.position.set(x, y, side * dz);
    brow.rotation.z = angle;
    brow.rotation.y = side * 0.35;
    body.add(brow);
  }
}
/** Miệng cười cung hướng +X (mặt trước). */
function addSmile(body: THREE.Group, x: number, y: number, z: number, r = 0.09, wide = 1): void {
  const mouth = new THREE.Mesh(
    cachedGeo('smile', () => new THREE.TorusGeometry(1, 0.16, 6, 20, Math.PI * 0.95)),
    new THREE.MeshBasicMaterial({ color: 0x5c1030 }),
  );
  mouth.scale.set(r * wide, r, r);
  mouth.position.set(x, y, z);
  mouth.rotation.y = Math.PI / 2;
  mouth.rotation.x = Math.PI * 1.02;
  body.add(mouth);
}
/** Hai răng thỏ hô trắng + lưỡi hồng thè — cười ngố hết đáng sợ. */
function addBuckTeeth(body: THREE.Group, x: number, y: number, tongue = true): void {
  for (const side of [-1, 1]) {
    const tooth = new THREE.Mesh(
      cachedGeo('buckTooth', () => new THREE.BoxGeometry(0.035, 0.13, 0.055)),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    tooth.position.set(x, y, side * 0.038);
    tooth.rotation.z = side * 0.06;
    body.add(tooth);
  }
  if (tongue) {
    const t = new THREE.Mesh(
      cachedGeo('tongue', () => new THREE.SphereGeometry(1, 10, 8)),
      new THREE.MeshStandardMaterial({ color: 0xff7d9c, emissive: 0xff5c7a, emissiveIntensity: 0.5, roughness: 0.35 }),
    );
    t.scale.set(0.09, 0.035, 0.07);
    t.position.set(x + 0.03, y - 0.09, 0);
    t.rotation.z = -0.35;
    body.add(t);
  }
}
/** Nơ nhỏ trên đầu. */
function addBow(body: THREE.Group, x: number, y: number, z: number, color = 0xff5c9e): void {
  const bow = new THREE.Group();
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      cachedGeo('bowWing', () => new THREE.ConeGeometry(0.075, 0.16, 8)),
      holoMat(color, 0.92),
    );
    wing.rotation.z = side * Math.PI / 2.3;
    wing.position.set(0, 0, side * 0.085);
    wing.rotation.x = side * 0.5;
    bow.add(wing);
  }
  const knot = new THREE.Mesh(
    cachedGeo('bowKnot', () => new THREE.SphereGeometry(0.045, 10, 8)),
    holoMat(0xffe98a, 0.95),
  );
  bow.add(knot);
  bow.position.set(x, y, z);
  bow.rotation.z = 0.25;
  body.add(bow);
}
/** Kính râm sang chảnh: hai tròng đen che mắt hai bên + gọng nối trên đầu. */
function addSunglasses(body: THREE.Group, x: number, y: number, dz: number): void {
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(
      cachedGeo('lens', () => new THREE.SphereGeometry(1, 12, 10)),
      new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.12, metalness: 0.4, emissive: 0x222222, emissiveIntensity: 0.4 }),
    );
    lens.scale.set(0.1, 0.085, 0.045);
    lens.position.set(x, y, side * dz);
    body.add(lens);
  }
  const strap = new THREE.Mesh(
    cachedGeo('strap', () => new THREE.TorusGeometry(0.24, 0.018, 6, 24, Math.PI)),
    new THREE.MeshBasicMaterial({ color: 0x101418 }),
  );
  strap.position.set(x - 0.04, y + 0.03, 0);
  strap.rotation.y = Math.PI / 2;
  body.add(strap);
}
/** Mũ nhỏ xinh (cá ngựa nghiêm túc / rùa hiền). */
function addTinyHat(body: THREE.Group, x: number, y: number, z: number, color = 0x7d5cff): void {
  const hat = new THREE.Group();
  const brim = new THREE.Mesh(
    cachedGeo('hatBrim', () => new THREE.CylinderGeometry(0.16, 0.17, 0.025, 16)),
    holoMat(color, 0.92),
  );
  hat.add(brim);
  const top = new THREE.Mesh(
    cachedGeo('hatTop', () => new THREE.CylinderGeometry(0.1, 0.115, 0.16, 14)),
    holoMat(color, 0.92),
  );
  top.position.y = 0.09;
  hat.add(top);
  hat.position.set(x, y, z);
  hat.rotation.z = 0.28;
  body.add(hat);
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
    // Phase 18.5 — ánh sáng tạo khối 3D trên nền đen: key sáng trắng-cyan
    // từ trên-trước, fill xanh sâu, rim hồng/tím từ sau cho viền hologram.
    this.scene.add(new THREE.AmbientLight(0x335577, 1.1));
    const key = new THREE.DirectionalLight(0xd8fbff, 2.4);
    key.position.set(4, 7, 8);
    this.scene.add(key);
    const rimLight = new THREE.PointLight(0xff4fd8, 60, 40);
    rimLight.position.set(-7, 3, -9);
    this.scene.add(rimLight);
    const fill = new THREE.PointLight(0x008dfc, 40, 36);
    fill.position.set(7, -4, 5);
    this.scene.add(fill);

    // Phase 18.3 — nền đen tuyệt đối: không mặt nước/tia sáng/sàn xanh,
    // chỉ vật phát sáng hiện lơ lửng trong hộp phản xạ. Một vòng sáng mờ
    // ở đáy làm "mặt đất" cho cua đi, san hô/rong giữ dạng phát sáng.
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
        new THREE.MeshStandardMaterial({
          color: coralColors[i % coralColors.length],
          emissive: coralColors[i % coralColors.length], emissiveIntensity: 0.55,
          roughness: 0.5, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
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

  /** Phase 18.5 — cá khối 3D: thân lathe bo tròn, vảy/vạch texture, bụng
   * sáng, vây mềm, mắt điểm sáng, viền rim hologram. */
  private makeFish(fish: BoothFish): FishMesh {
    const color =
      fish.kind === 'normal'
        ? NORMAL_PALETTE[fish.id % NORMAL_PALETTE.length]
        : FISH_COLORS[fish.kind];
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const tex = fish.kind === 'gold' ? scalesTex() : fish.id % 2 === 0 ? stripesTex() : scalesTex();
    const main = new THREE.Mesh(fishBodyGeo(), holoMat(color, 0.88, tex));
    main.scale.set(1, 1, 0.58);
    body.add(main);
    const rim = rimShell(fishBodyGeo(), color, 1.04);
    rim.scale.z = 0.6;
    body.add(rim);
    // Bụng sáng màu nhạt phía dưới.
    const belly = new THREE.Mesh(fishBodyGeo(), holoMat(0xeafcff, 0.5));
    belly.scale.set(0.92, 0.72, 0.5);
    belly.position.y = -0.1;
    body.add(belly);
    // Mang: vòng cung sẫm sau đầu.
    for (const gx of [0.3, 0.2]) {
      const gill = new THREE.Mesh(
        cachedGeo('gill', () => new THREE.TorusGeometry(0.24, 0.012, 6, 24, Math.PI * 1.15)),
        new THREE.MeshBasicMaterial({ color: 0x06324a, transparent: true, opacity: 0.8 }),
      );
      gill.position.set(gx, 0, 0);
      gill.rotation.y = Math.PI / 2;
      gill.rotation.z = Math.PI * 0.92;
      gill.scale.set(1, 1, 0.6);
      body.add(gill);
    }
    // Đuôi mềm hai thùy gắn khớp sau thân.
    const tail = new THREE.Group();
    tail.position.set(-0.6, 0, 0);
    for (const sgn of [1, -1]) {
      const lobe = finMesh(color, 0.8);
      lobe.scale.set(1.15, sgn * 1.25, 1);
      lobe.rotation.y = Math.PI / 2;
      lobe.rotation.x = sgn * 0.25;
      lobe.position.set(-0.05, sgn * 0.04, 0);
      tail.add(lobe);
    }
    body.add(tail);
    // Vây lưng + vây ngực mềm.
    const dorsal = finMesh(color, 0.7);
    dorsal.scale.set(1.3, 0.85, 1);
    dorsal.position.set(-0.18, 0.24, 0);
    dorsal.rotation.z = -0.5;
    body.add(dorsal);
    const limbs: THREE.Object3D[] = [];
    const eyes: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const fin = finMesh(color, 0.75);
      fin.scale.set(0.85, 0.8, 1);
      fin.position.set(0.16, -0.16, side * 0.15);
      fin.rotation.set(side * 0.7, side * 0.5, -0.9);
      body.add(fin);
      limbs.push(fin);
      // Phase 18.6 — mắt to lệch nhau, lé nhẹ nhìn về mũi cho ngố.
      const eye = makeEye(side > 0 ? 0.075 : 0.055, 0.55, fish.kind === 'gold' ? -0.1 : 0.35);
      eye.position.set(0.42, 0.12, side * 0.15);
      body.add(eye);
      eyes.push(eye);
    }
    // Phase 18.6 — biểu cảm riêng từng loại cá.
    if (fish.kind === 'gold') {
      addSunglasses(body, 0.44, 0.13, 0.17); // cá vàng sang chảnh
      addSmile(body, 0.63, -0.05, 0, 0.07);
    } else if (fish.kind === 'big') {
      addCheeks(body, 0.4, -0.04, 0.17, 0.07);
      addBrows(body, 0.42, 0.27, 0.15, -0.35);
      addSmile(body, 0.63, -0.04, 0, 0.1);
    } else {
      addCheeks(body, 0.4, -0.03, 0.16);
      addBrows(body, 0.42, 0.26, 0.14, -0.45);
      addBuckTeeth(body, 0.63, -0.1);
      if (fish.id % 3 === 0) addBow(body, 0.3, 0.34, 0);
    }
    group.scale.setScalar(fish.scale * 1.18);
    return { group, tail, kind: fish.kind, limbs, body, prevHeading: fish.heading, bank: 0, eyes, startle: 0 };
  }

  /** Phase 18.5 — sinh vật biển khối 3D hologram: bề mặt bo tròn, vật liệu
   * phát sáng bán trong suốt, chi tiết từng loài, mắt điểm sáng. */
  private makeCreature(fish: BoothFish): FishMesh {
    if (fish.kind === 'normal' || fish.kind === 'gold' || fish.kind === 'big') {
      return this.makeFish(fish);
    }
    const color = FISH_COLORS[fish.kind];
    const mat = holoMat(color, 0.86);
    const soft = holoMat(color, 0.55);
    const group = new THREE.Group();
    const body = new THREE.Group();
    group.add(body);
    const tail = new THREE.Group();
    const limbs: THREE.Object3D[] = [];
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number,
      sx = 1, sy = 1, sz = 1, m: THREE.Material = mat): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      body.add(mesh);
      return mesh;
    };
    const sphere = (r: number, w = 18, h = 13): THREE.BufferGeometry =>
      cachedGeo(`sph${r}-${w}-${h}`, () => new THREE.SphereGeometry(r, w, h));
    const eyesList: THREE.Group[] = [];
    const eyes = (x: number, y: number, dz: number, r = 0.05, lookX = 0.4, lookY = 0.3): void => {
      for (const side of [-1, 1]) {
        // Phase 18.6 — hai mắt lệch kích thước cho ngố.
        const eye = makeEye(side > 0 ? r * 1.3 : r * 0.92, lookX, lookY);
        eye.position.set(x, y + (side > 0 ? 0.015 : -0.01), side * dz);
        body.add(eye);
        eyesList.push(eye);
      }
    };

    if (fish.kind === 'shark') {
      // Thân lathe dài, lưng sẫm bụng sáng, mang, răng, vây lưng lớn.
      const main = add(fishBodyGeo(), 0, 0, 0, 1.75, 1.12, 0.72, holoMat(0x7fb6d9, 0.9, scalesTex()));
      void main;
      const rim = rimShell(fishBodyGeo(), color, 1.03);
      rim.scale.set(1.8, 1.16, 0.75);
      body.add(rim);
      add(fishBodyGeo(), 0.05, -0.14, 0, 1.6, 0.8, 0.62, holoMat(0xf2fbff, 0.65)); // bụng sáng
      const snout = add(cachedGeo('cone24', () => new THREE.ConeGeometry(0.24, 0.6, 14)),
        1.28, -0.04, 0, 1, 0.78, 0.72, holoMat(0x7fb6d9, 0.9));
      snout.rotation.z = -Math.PI / 2;
      // Răng trắng hàm dưới.
      for (let i = 0; i < 7; i++) {
        const tooth = add(cachedGeo('tooth', () => new THREE.ConeGeometry(0.022, 0.09, 5)),
          1.42 - Math.abs(i - 3) * 0.035, -0.17, (i - 3) * 0.055, 1, 1, 1,
          new THREE.MeshBasicMaterial({ color: 0xffffff }));
        tooth.rotation.x = Math.PI;
      }
      for (const gx of [0.78, 0.66, 0.54]) {
        const gill = add(cachedGeo('gill', () => new THREE.TorusGeometry(0.24, 0.012, 6, 24, Math.PI * 1.15)),
          gx, 0, 0, 1.25, 1.25, 0.75,
          new THREE.MeshBasicMaterial({ color: 0x0a2e44, transparent: true, opacity: 0.85 }));
        gill.rotation.y = Math.PI / 2;
        gill.rotation.z = Math.PI * 0.92;
      }
      const dorsal = finMesh(0x7fb6d9, 0.85);
      dorsal.scale.set(1.7, 1.9, 1);
      dorsal.position.set(-0.25, 0.34, 0);
      dorsal.rotation.z = -0.45;
      body.add(dorsal);
      eyes(1.02, 0.14, 0.2, 0.055, 0.2, 0.65);
      addBrows(body, 1.0, 0.3, 0.19, -0.55);
      addCheeks(body, 1.05, -0.02, 0.21, 0.06);
      addBuckTeeth(body, 1.52, -0.2); // răng hô cười ngố, hết đáng sợ
      for (const side of [-1, 1]) {
        const fin = finMesh(0x7fb6d9, 0.8);
        fin.scale.set(1.5, 1.15, 1);
        fin.position.set(0.42, -0.34, side * 0.3);
        fin.rotation.set(side * 0.85, side * 0.4, -1.15);
        body.add(fin);
        limbs.push(fin);
      }
      tail.position.set(-1.08, 0, 0);
      for (const [sy, len] of [[1, 1.9], [-1, 1.15]] as const) {
        const lobe = finMesh(0x7fb6d9, 0.85);
        lobe.scale.set(1.15, sy * len, 1);
        lobe.rotation.y = Math.PI / 2;
        lobe.position.set(-0.06, sy * 0.05, 0);
        tail.add(lobe);
      }
      body.add(tail);
    } else if (fish.kind === 'octopus') {
      // Đầu vòm bóng, đốm sáng, 8 tua ống cong có giác hút gợi ý.
      add(sphere(0.44, 22, 16), 0, 0.22, 0, 1, 1.18, 1, holoMat(color, 0.88, spotsTex()));
      const rim = rimShell(sphere(0.44, 22, 16), color, 1.04);
      rim.position.y = 0.22;
      rim.scale.y = 1.22;
      body.add(rim);
      eyes(0.34, 0.3, 0.27, 0.085, 0.1, 0.7);
      addCheeks(body, 0.36, 0.08, 0.3, 0.065);
      addSmile(body, 0.45, 0.02, 0, 0.055);
      addBow(body, -0.08, 0.78, 0.1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tentacle = new THREE.Group();
        tentacle.position.set(Math.cos(a) * 0.3, -0.1, Math.sin(a) * 0.3);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(Math.cos(a) * 0.12, -0.34, Math.sin(a) * 0.12),
          new THREE.Vector3(Math.cos(a) * 0.3, -0.62, Math.sin(a) * 0.3),
          new THREE.Vector3(Math.cos(a) * 0.42, -0.8, Math.sin(a) * 0.42),
        ]);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.055, 7), mat);
        tentacle.add(tube);
        for (let j = 1; j <= 3; j++) {
          const sucker = new THREE.Mesh(sphere(0.028, 8, 6),
            new THREE.MeshBasicMaterial({ color: 0xffe3ec }));
          const pt = curve.getPoint(j / 4);
          sucker.position.copy(pt);
          tentacle.add(sucker);
        }
        body.add(tentacle);
        limbs.push(tentacle);
      }
      tail.position.set(0, -0.2, 0);
      body.add(tail);
    } else if (fish.kind === 'jellyfish') {
      // Chuông trong suốt phát sáng, cơ quan trong, tua mảnh + tay miệng rủ.
      const domeGeo = cachedGeo('jellyDome', () =>
        new THREE.SphereGeometry(0.48, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2));
      const dome = add(domeGeo, 0, 0.12, 0, 1, 0.95, 1,
        new THREE.MeshPhysicalMaterial({
          color, emissive: color, emissiveIntensity: 0.55,
          transparent: true, opacity: 0.42, roughness: 0.12,
          side: THREE.DoubleSide, depthWrite: false,
        }));
      void dome;
      const rim = rimShell(domeGeo, color, 1.03);
      rim.position.y = 0.12;
      body.add(rim);
      add(sphere(0.2, 14, 10), 0, 0.3, 0, 1, 0.8, 1, holoMat(0xffd1f2, 0.8)); // cơ quan phát sáng
      const rimRing = add(cachedGeo('jellyRim', () => new THREE.TorusGeometry(0.48, 0.028, 8, 40)),
        0, 0.12, 0, 1, 1, 1, holoMat(0xffc7ee, 0.9));
      rimRing.rotation.x = Math.PI / 2;
      eyes(0.36, 0.36, 0.2, 0.05, 0.15, -0.55);
      addBrows(body, 0.36, 0.48, 0.19, 0.3);
      addCheeks(body, 0.38, 0.2, 0.24, 0.05);
      addSmile(body, 0.46, 0.16, 0, 0.045);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tentacle = new THREE.Group();
        tentacle.position.set(Math.cos(a) * 0.38, 0.1, Math.sin(a) * 0.38);
        const len = i % 2 === 0 ? 1.05 : 0.78;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.05, -len * 0.4, 0),
          new THREE.Vector3(-0.05, -len * 0.75, 0),
          new THREE.Vector3(0.03, -len, 0),
        ]);
        tentacle.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.016, 5), soft));
        body.add(tentacle);
        limbs.push(tentacle);
      }
      tail.position.set(0, -0.3, 0);
      body.add(tail);
    } else if (fish.kind === 'seahorse') {
      // Thân ống cong theo sống lưng, vòng thân, mào gai, đuôi cuộn.
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.16, 0.68, 0), new THREE.Vector3(0.04, 0.42, 0),
        new THREE.Vector3(-0.04, 0.16, 0), new THREE.Vector3(0.0, -0.12, 0),
        new THREE.Vector3(0.12, -0.38, 0), new THREE.Vector3(0.3, -0.56, 0),
        new THREE.Vector3(0.46, -0.52, 0), new THREE.Vector3(0.44, -0.36, 0),
      ]);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 28, 0.15, 10), holoMat(color, 0.88, stripesTex())));
      for (let i = 1; i <= 6; i++) {
        const pt = spineCurve.getPoint(i / 8);
        const ring = add(cachedGeo('horseRing', () => new THREE.TorusGeometry(0.155, 0.02, 6, 18)),
          pt.x, pt.y, pt.z, 1, 1, 1, holoMat(0xffe0b3, 0.85));
        ring.rotation.x = Math.PI / 2.6;
      }
      add(sphere(0.19, 16, 12), 0.2, 0.78, 0, 1.1, 0.9, 0.75); // đầu
      const snout = add(cachedGeo('horseSnout', () => new THREE.CylinderGeometry(0.04, 0.065, 0.46, 10)),
        0.52, 0.74, 0);
      snout.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) {
        const spike = add(cachedGeo('spike', () => new THREE.ConeGeometry(0.035, 0.18, 6)),
          0.16 - i * 0.09, 0.96 - i * 0.05, 0);
        spike.rotation.z = -0.4 - i * 0.22;
      }
      eyes(0.3, 0.84, 0.12, 0.05, 0.65, 0.05);
      addBrows(body, 0.3, 0.96, 0.11, 0.55); // nghiêm túc quá mức
      addTinyHat(body, 0.12, 1.02, 0);
      const dorsal = finMesh(color, 0.75);
      dorsal.scale.set(0.95, 1.05, 1);
      dorsal.position.set(-0.24, 0.1, 0);
      dorsal.rotation.z = 0.85;
      body.add(dorsal);
      limbs.push(dorsal);
      for (const side of [-1, 1]) {
        const fin = finMesh(color, 0.7);
        fin.scale.set(0.55, 0.55, 1);
        fin.position.set(0.02, 0.62, side * 0.14);
        fin.rotation.set(side * 0.8, 0, 0.6);
        body.add(fin);
        limbs.push(fin);
      }
      tail.position.set(0.3, -0.56, 0);
      body.add(tail);
    } else if (fish.kind === 'crab') {
      // Mai bóng có đốm, mắt cuống, càng lớn, chân khớp rõ.
      add(sphere(0.44, 22, 15), 0, 0.08, 0, 1.4, 0.58, 1.05, holoMat(color, 0.9, spotsTex()));
      const rim = rimShell(sphere(0.44, 22, 15), color, 1.04);
      rim.position.y = 0.08;
      rim.scale.set(1.45, 0.62, 1.1);
      body.add(rim);
      add(sphere(0.3, 16, 11), 0.08, -0.08, 0, 1.3, 0.5, 0.95, holoMat(0xffe8d6, 0.7)); // bụng nhạt
      for (const side of [-1, 1]) {
        const stalk = add(cachedGeo('stalk', () => new THREE.CylinderGeometry(0.028, 0.028, 0.32, 7)),
          0.46, 0.34, side * 0.17);
        stalk.rotation.z = -0.35;
        const eye = makeEye(side > 0 ? 0.085 : 0.062, side * 0.7, side > 0 ? 0.6 : -0.3);
        eye.position.set(0.56, side > 0 ? 0.58 : 0.47, side * 0.17);
        body.add(eye);
        eyesList.push(eye);
        const claw = new THREE.Group();
        claw.position.set(0.5, 0.02, side * 0.44);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.52, 8), mat);
        arm.rotation.z = Math.PI / 2.4;
        arm.rotation.x = side * 0.5;
        arm.position.set(0.16, 0.02, side * 0.1);
        claw.add(arm);
        const palm = new THREE.Mesh(sphere(0.17, 14, 10), mat);
        palm.scale.set(1.25, 0.85, 0.8);
        palm.position.set(0.44, 0.1, side * 0.2);
        claw.add(palm);
        for (const sgn of [1, -1]) {
          const pincer = new THREE.Mesh(cachedGeo('pincer', () => new THREE.ConeGeometry(0.085, 0.42, 8)), mat);
          pincer.rotation.z = -Math.PI / 2 + sgn * 0.38;
          pincer.position.set(0.72, 0.1 + sgn * 0.09, side * 0.2);
          claw.add(pincer);
        }
        body.add(claw);
        limbs.push(claw);
        for (let i = 0; i < 3; i++) {
          const leg = new THREE.Group();
          leg.position.set(0.24 - i * 0.32, -0.08, side * 0.4);
          const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.58, 7), mat);
          upper.rotation.x = side * 1.05;
          upper.position.set(0, 0.06, side * 0.25);
          leg.add(upper);
          const knee = new THREE.Mesh(sphere(0.055, 9, 7), mat);
          knee.position.set(0, 0.16, side * 0.5);
          leg.add(knee);
          const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.016, 0.52, 7), mat);
          lower.rotation.x = side * 0.22;
          lower.position.set(0, -0.12, side * 0.56);
          leg.add(lower);
          body.add(leg);
          limbs.push(leg);
        }
      }
      addCheeks(body, 0.52, 0.05, 0.3, 0.06);
      addSmile(body, 0.62, 0.0, 0, 0.09);
      tail.position.set(-0.6, 0, 0);
      body.add(tail);
    } else if (fish.kind === 'stingray') {
      // Đĩa thoi mềm có đốm sáng, cánh vỗ sóng, đuôi roi.
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        const blade = finMesh(color, 0.82);
        blade.material = holoMat(color, 0.82, spotsTex());
        (blade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
        blade.scale.set(2.6, 2.5, 1);
        blade.rotation.x = -Math.PI / 2;
        blade.rotation.z = side > 0 ? 0.35 : Math.PI - 0.35;
        blade.position.set(0.1, 0, side * 0.18);
        wing.add(blade);
        body.add(wing);
        limbs.push(wing);
      }
      add(sphere(0.36, 18, 12), 0.12, 0.04, 0, 1.55, 0.42, 0.95, holoMat(color, 0.9, spotsTex()));
      add(sphere(0.3, 16, 11), 0.12, -0.06, 0, 1.4, 0.34, 0.85, holoMat(0xf4ecff, 0.65)); // bụng sáng
      eyes(0.55, 0.18, 0.17, 0.052, 0.3, 0.55);
      addCheeks(body, 0.5, 0.02, 0.26, 0.06);
      addSmile(body, 0.66, 0.02, 0, 0.13, 1.5); // cười rộng toe toét
      tail.position.set(-0.48, 0, 0);
      const whipCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.6, 0.05, 0.08),
        new THREE.Vector3(-1.2, -0.02, -0.06), new THREE.Vector3(-1.7, 0.06, 0.05),
      ]);
      tail.add(new THREE.Mesh(new THREE.TubeGeometry(whipCurve, 14, 0.022, 6), mat));
      body.add(tail);
    } else if (fish.kind === 'turtle') {
      // Mai hoa văn ô, viền mai, bụng nhạt, đầu + 4 vây chèo mềm.
      const shellGeo = cachedGeo('turtleShell', () =>
        new THREE.SphereGeometry(0.48, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2));
      add(shellGeo, 0, -0.04, 0, 1.28, 0.9, 1.02, holoMat(color, 0.92, shellTex()));
      const rim = rimShell(shellGeo, color, 1.03);
      rim.position.y = -0.04;
      rim.scale.set(1.32, 0.94, 1.06);
      body.add(rim);
      const shellRim = add(cachedGeo('turtleRim', () => new THREE.TorusGeometry(0.48, 0.045, 8, 36)),
        0, -0.04, 0, 1.28, 1.02, 1, holoMat(0xd8ffd8, 0.85));
      shellRim.rotation.x = Math.PI / 2;
      add(sphere(0.42, 18, 12), 0, -0.14, 0, 1.2, 0.45, 0.95, holoMat(0xeaffd8, 0.75)); // bụng
      add(sphere(0.18, 16, 12), 0.7, 0.02, 0, 1.15, 0.9, 0.85, holoMat(0x7dff9a, 0.9, spotsTex())); // đầu
      eyes(0.82, 0.12, 0.11, 0.05, 0.35, -0.25);
      addCheeks(body, 0.78, -0.02, 0.14, 0.05);
      addSmile(body, 0.9, -0.04, 0, 0.06);
      addBow(body, 0.55, 0.42, 0.12, 0xff8fb3);
      for (const [lx, lz] of [[0.4, 0.44], [0.4, -0.44], [-0.42, 0.44], [-0.42, -0.44]] as const) {
        const flipper = new THREE.Group();
        flipper.position.set(lx, -0.14, lz);
        const blade = finMesh(0x7dff9a, 0.85);
        blade.scale.set(1.15, 1.05, 1);
        blade.rotation.x = (lz > 0 ? 1 : -1) * Math.PI / 2.2;
        blade.position.z = (lz > 0 ? 1 : -1) * 0.1;
        flipper.add(blade);
        body.add(flipper);
        limbs.push(flipper);
      }
      tail.position.set(-0.62, -0.05, 0);
      body.add(tail);
    } else {
      // Cá heo bóng mượt: thân lathe, bụng sáng, mỏ, vây, đuôi ngang.
      add(fishBodyGeo(), 0, 0, 0, 1.65, 1.02, 0.68, holoMat(color, 0.9, scalesTex()));
      const rim = rimShell(fishBodyGeo(), color, 1.03);
      rim.scale.set(1.7, 1.06, 0.71);
      body.add(rim);
      add(fishBodyGeo(), 0.04, -0.13, 0, 1.5, 0.72, 0.58, holoMat(0xeafcff, 0.65)); // bụng sáng
      const beak = add(cachedGeo('beak', () => new THREE.ConeGeometry(0.1, 0.52, 12)),
        1.2, -0.06, 0, 1, 0.8, 0.8, holoMat(color, 0.9));
      beak.rotation.z = -Math.PI / 2;
      const dorsal = finMesh(color, 0.85);
      dorsal.scale.set(1.25, 1.25, 1);
      dorsal.position.set(-0.22, 0.3, 0);
      dorsal.rotation.z = -0.5;
      body.add(dorsal);
      eyes(0.82, 0.14, 0.19, 0.055, 0.5, 0.4);
      addCheeks(body, 0.8, -0.02, 0.21, 0.06);
      addSmile(body, 1.05, -0.08, 0, 0.1, 1.3);
      addBuckTeeth(body, 1.32, -0.16);
      for (const side of [-1, 1]) {
        const fin = finMesh(color, 0.82);
        fin.scale.set(1.15, 0.95, 1);
        fin.position.set(0.34, -0.28, side * 0.26);
        fin.rotation.set(side * 0.85, side * 0.4, -1.1);
        body.add(fin);
        limbs.push(fin);
      }
      tail.position.set(-1.02, 0, 0);
      for (const side of [-1, 1]) {
        const fluke = finMesh(color, 0.85);
        fluke.scale.set(1.05, 1.15, 1);
        fluke.rotation.x = -Math.PI / 2;
        fluke.rotation.z = side > 0 ? 0.3 : Math.PI - 0.3;
        fluke.position.set(-0.08, 0, side * 0.06);
        tail.add(fluke);
      }
      body.add(tail);
    }
    group.scale.setScalar(fish.scale * 1.18);
    return { group, tail, kind: fish.kind, limbs, body, prevHeading: fish.heading, bank: 0, eyes: eyesList, startle: 0 };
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
      const bob = fish.kind === 'crab' ? Math.abs(Math.sin(this.elapsed * 8 + fish.phase)) * 0.03
        : fish.kind === 'jellyfish' ? Math.sin(this.elapsed * 1.5 + fish.phase) * 0.1
        : Math.sin(this.elapsed * 2.2 + fish.phase) * 0.06;
      fm.group.position.set(fish.x, fish.y + bob, fish.z);
      // Loài đứng thẳng (sứa/bạch tuộc/cá ngựa/cua) không quay theo hướng bơi.
      const upright = fish.kind === 'jellyfish' || fish.kind === 'octopus'
        || fish.kind === 'seahorse' || fish.kind === 'crab';
      // Phase 18.5 — nghiêng người khi rẽ (banking theo tốc độ đổi hướng,
      // làm mượt) + thân uốn sóng + đuôi vẫy lệch pha với thân.
      let dh = fish.heading - fm.prevHeading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      fm.prevHeading = fish.heading;
      const turnRate = dt > 0 ? dh / dt : 0;
      const bankTarget = Math.max(-0.65, Math.min(0.65, turnRate * 0.55));
      fm.bank += (bankTarget - fm.bank) * Math.min(1, dt * 5);
      const swimFreq = 5 + fish.speed * 4.5;
      const wave = Math.sin(this.elapsed * swimFreq + fish.phase);
      // Phase 18.6 — giật mình trợn mắt khi vợt tới gần (không đổi tốc độ bắt).
      const netDist = Math.hypot(fish.x - this.netSmoothX, fish.y - this.netSmoothY);
      const startleTarget = this.logic.state === 'playing' && netDist < CATCH_RADIUS * 1.25 ? 1 : 0;
      fm.startle += (startleTarget - fm.startle) * Math.min(1, dt * (startleTarget > fm.startle ? 14 : 3.5));
      fm.group.scale.setScalar(fish.scale * 1.18 * (1 + fm.startle * 0.1));
      fm.eyes.forEach((eye, ei) => {
        eye.scale.setScalar(1 + fm.startle * 0.55);
        const pupil = eye.userData.pupil as THREE.Mesh | undefined;
        if (pupil) {
          // Con ngươi đảo loạn ngố, giật mình thì nhìn chằm chằm vào vợt.
          pupil.position.x = (pupil.userData.baseX as number)
            + Math.sin(this.elapsed * 2.7 + fish.phase + ei * 2.1) * 0.018 * (1 - fm.startle);
          pupil.position.y = (pupil.userData.baseY as number)
            + Math.cos(this.elapsed * 3.4 + fish.phase + ei * 1.7) * 0.018 * (1 - fm.startle)
            + fm.startle * 0.02;
        }
      });
      fm.body.rotation.y = upright ? Math.sin(this.elapsed * 2.1 + fish.phase) * 0.09 : wave * 0.14;
      fm.body.rotation.z = Math.sin(this.elapsed * 3.1 + fish.phase) * 0.07 + fm.startle * Math.sin(this.elapsed * 26) * 0.05;
      fm.body.rotation.x = upright ? Math.sin(this.elapsed * 1.3 + fish.phase) * 0.05 : fm.bank * 0.7;
      fm.group.rotation.y = upright ? Math.sin(this.elapsed * 0.7 + fish.phase) * 0.35 : -fish.heading;
      fm.group.rotation.z = upright ? Math.sin(this.elapsed * 1.6 + fish.phase) * 0.08
        : fish.kind === 'dolphin' ? Math.cos(this.elapsed * 1.7 + fish.phase) * 0.55
        : Math.sin(fish.heading) * 0.3 + fm.bank * 0.35;
      // Đuôi vẫy lệch pha sau thân, tần số theo tốc độ loài; cá heo/đuối vẫy dọc.
      const tailWave = Math.sin(this.elapsed * swimFreq + fish.phase - 0.9);
      if (fish.kind === 'dolphin' || fish.kind === 'stingray') {
        fm.tail.rotation.z = tailWave * 0.4;
        fm.tail.rotation.y = 0;
      } else {
        fm.tail.rotation.y = tailWave * 0.6;
      }
      // Sứa/bạch tuộc co bóp thân theo nhịp bơi.
      if (fish.kind === 'jellyfish' || fish.kind === 'octopus') {
        const pulse = 1 + Math.sin(this.elapsed * (fish.kind === 'jellyfish' ? 3 : 4.8) + fish.phase) * 0.09;
        fm.body.scale.set(pulse, 2 - pulse, pulse);
      }
      // Hoạt họa chi theo loài: cánh vỗ, chân chạy, vây chèo.
      fm.limbs.forEach((limb, i) => {
        if (fish.kind === 'octopus' || fish.kind === 'jellyfish') {
          // Tua uốn lượn so le nhau.
          limb.rotation.x = Math.sin(this.elapsed * 3 + fish.phase + i * 0.9) * 0.28;
          limb.rotation.z = Math.cos(this.elapsed * 2.6 + fish.phase + i * 0.9) * 0.28;
        } else if (fish.kind === 'crab') {
          // Càng giơ vẫy, chân bước so le khi đi ngang.
          limb.rotation.z = Math.sin(this.elapsed * 8 + fish.phase + i * 1.1) * (i < 2 ? 0.18 : 0.3);
        } else if (fish.kind === 'stingray') {
          limb.rotation.x = Math.sin(this.elapsed * 3.2 + fish.phase) * 0.45 * (i === 0 ? 1 : -1);
        } else if (fish.kind === 'seahorse') {
          limb.rotation.y = Math.sin(this.elapsed * 14 + fish.phase) * 0.6; // vây lưng rung nhanh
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
        'Bắt sinh vật biển hologram<br><span style="font-size:27px">Giơ tay lên để bắt — chụm ngón để chụp!</span>';
      this.hudHint.textContent = 'Cá 1 · Rùa/Sứa/Cá ngựa 2 · Cá heo/Bạch tuộc/Cua/Cá đuối/Cá vàng 3 · Cá mập 5 điểm · Hoặc dùng chuột';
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
