/**
 * Logic thuần trò chơi gian hàng "Bắt cá trong bể hologram" (Phase 18).
 * Không DOM, không Three.js — unit test bằng Node (scripts/phase18-logic-test.ts).
 *
 * Cá bơi trong thể tích 3D thật của bể (x ngang, y dọc, z sâu): cá gần
 * camera to rõ, cá xa nhỏ mờ. Vợt bắt cá di chuyển theo tay ở mặt phẳng
 * gần; chụm ngón chụp bắt — cá trong bán kính vợt VÀ đủ gần mặt phẳng độ
 * sâu của vợt mới bị bắt. Vòng lặp: attract -> playing 10 s -> finished
 * -> tự reset. Không cá trừ điểm, thân thiện khán giả gian hàng.
 */
export type BoothGameState = 'attract' | 'playing' | 'finished';
export type FishKind = 'normal' | 'gold' | 'big' | 'turtle' | 'dolphin' | 'shark' | 'octopus' | 'jellyfish' | 'seahorse' | 'crab' | 'stingray';

export interface BoothFish {
  id: number;
  kind: FishKind;
  x: number;
  y: number;
  z: number;
  /** Hướng bơi trong mặt phẳng ngang/dọc (radian), view dùng để quay đầu cá. */
  heading: number;
  speed: number;
  scale: number;
  phase: number;
}

export interface BoothGameEvent {
  type: 'caught' | 'started' | 'finished' | 'reset';
  fishId?: number;
  kind?: FishKind;
  points?: number;
  x?: number;
  y?: number;
  z?: number;
  score: number;
}

export const BOOTH_GAME_DURATION_SEC = 10;
export const BOOTH_FINISHED_HOLD_SEC = 3.5;
// Phase 18.3 — mở rộng không gian bể (ngang 4.3->6.2, dọc 2.25->3.1,
// sâu -4.6..0.6 -> -7.5..1.0): sinh vật di chuyển xa hơn, gần-xa rõ hơn.
export const TANK_X = 6.2;
export const TANK_Y = 3.1;
export const TANK_Z_MIN = -7.5;
export const TANK_Z_MAX = 1.0;
export const FISH_COUNT = 14;
export const NET_Z = -0.7;
export const CATCH_RADIUS = 2.3; // Phase 18.3: mở rộng vùng bắt (1.7 -> 2.3) theo yêu cầu owner — chụm gần là ăn
export const CATCH_DEPTH_TOLERANCE = 99; // Phase 18.1: bỏ điều kiện độ sâu — cá trong vùng vợt trên màn hình là bắt được
export const CATCH_COOLDOWN_SEC = 0.25;
export const FISH_POINTS: Record<FishKind, number> = {
  normal: 1, gold: 3, big: 2, turtle: 2, dolphin: 3,
  shark: 5, octopus: 3, jellyfish: 2, seahorse: 2, crab: 3, stingray: 3,
};
/** Tên tiếng Việt hiện khi bắt trúng (vd "+5 Cá mập"). */
export const FISH_NAMES_VI: Record<FishKind, string> = {
  normal: 'Cá', gold: 'Cá vàng', big: 'Cá lớn', turtle: 'Rùa', dolphin: 'Cá heo',
  shark: 'Cá mập', octopus: 'Bạch tuộc', jellyfish: 'Sứa',
  seahorse: 'Cá ngựa', crab: 'Cua', stingray: 'Cá đuối',
};
const KIND_SPEED: Record<FishKind, number> = {
  normal: 1.05, gold: 1.7, big: 0.7, turtle: 0.45, dolphin: 1.35,
  shark: 1.9, octopus: 0.8, jellyfish: 0.35, seahorse: 0.5, crab: 0.7, stingray: 1.1,
};
const KIND_SCALE: Record<FishKind, number> = {
  normal: 1, gold: 0.85, big: 1.65, turtle: 1.2, dolphin: 1.3,
  shark: 1.7, octopus: 1.25, jellyfish: 1.0, seahorse: 0.8, crab: 1.0, stingray: 1.4,
};
/** Đàn mở màn cố định: đủ hệ sinh thái ngay từ màn hình chờ hút khách. */
const INITIAL_KINDS: FishKind[] = [
  'shark', 'octopus', 'jellyfish', 'seahorse', 'crab', 'stingray',
  'turtle', 'dolphin', 'gold', 'big',
  'normal', 'normal', 'normal', 'normal',
];

/** Phần của KeyboardEvent cần để quyết định mở game (test được không cần DOM). */
export interface OpenKeyEvent {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  target: unknown;
}

/** Phím G mở game, trừ khi đang gõ chữ hoặc là tổ hợp phím của trình duyệt (Ctrl+G…). */
export function isOpenGameKey(event: OpenKeyEvent): boolean {
  if (event.key.toLowerCase() !== 'g' || event.ctrlKey || event.altKey || event.metaKey) return false;
  const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
  return !target?.isContentEditable && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '');
}

export class BoothGameLogic {
  state: BoothGameState = 'attract';
  score = 0;
  caughtCount = 0;
  timeLeftSec = BOOTH_GAME_DURATION_SEC;
  netX = 0;
  netY = 0;
  fish: BoothFish[] = [];

  private stateTimeSec = 0;
  private catchCooldownSec = 0;
  private nextFishId = 1;
  private rng: () => number;
  private elapsedSec = 0;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    for (let i = 0; i < FISH_COUNT; i++) {
      this.fish.push(this.spawnFish(INITIAL_KINDS[i % INITIAL_KINDS.length]));
    }
  }

  private spawnFish(forced?: FishKind): BoothFish {
    const roll = this.rng();
    const kind: FishKind = forced ?? (
      roll < 0.05 ? 'shark' : roll < 0.13 ? 'octopus' : roll < 0.21 ? 'jellyfish'
      : roll < 0.29 ? 'seahorse' : roll < 0.36 ? 'crab' : roll < 0.43 ? 'stingray'
      : roll < 0.51 ? 'turtle' : roll < 0.58 ? 'dolphin'
      : roll < 0.68 ? 'gold' : roll < 0.78 ? 'big' : 'normal'
    );
    // Vùng sống dưới nước theo loài: cua đi đáy, sứa trôi tầng trên,
    // cá ngựa tầng giữa-thấp, cá đuối lượn thấp, còn lại bơi khắp bể.
    const y = kind === 'crab' ? -TANK_Y + 0.55
      : kind === 'jellyfish' ? TANK_Y * (0.3 + this.rng() * 0.5)
      : kind === 'seahorse' ? -TANK_Y * (0.1 + this.rng() * 0.45)
      : kind === 'stingray' ? -TANK_Y * (0.35 + this.rng() * 0.35)
      : (this.rng() * 2 - 1) * TANK_Y * 0.8;
    return {
      id: this.nextFishId++,
      kind,
      x: (this.rng() * 2 - 1) * TANK_X * 0.85,
      y,
      z: TANK_Z_MIN + this.rng() * (TANK_Z_MAX - TANK_Z_MIN),
      heading: this.rng() * Math.PI * 2,
      speed: KIND_SPEED[kind],
      scale: KIND_SCALE[kind],
      phase: this.rng() * Math.PI * 2,
    };
  }

  start(): BoothGameEvent[] {
    this.state = 'playing';
    this.score = 0;
    this.caughtCount = 0;
    this.timeLeftSec = BOOTH_GAME_DURATION_SEC;
    this.stateTimeSec = 0;
    this.catchCooldownSec = 0;
    return [{ type: 'started', score: 0 }];
  }

  resetToAttract(): BoothGameEvent[] {
    this.state = 'attract';
    this.stateTimeSec = 0;
    return [{ type: 'reset', score: this.score }];
  }

  /** Vợt theo tọa độ chuẩn hóa 0..1 (tay/chuột): x trái->phải, y trên->dưới. */
  setNetTargetNormalized(nx: number, ny: number): void {
    // Phase 18.3: khuếch đại tay 1.55x quanh tâm (trước 1.25x) — tay chỉ cần
    // di chuyển trong vùng giữa khung camera (~19%-81%) là vợt phủ hết bể
    // mở rộng, tay mép khung vẫn điều khiển được mọi góc bể.
    const gain = 1.55;
    const cx = Math.max(0, Math.min(1, 0.5 + (nx - 0.5) * gain));
    const cy = Math.max(0, Math.min(1, 0.5 + (ny - 0.5) * gain));
    this.netX = (cx * 2 - 1) * TANK_X;
    this.netY = (1 - cy * 2) * TANK_Y;
  }

  /** Độ khó tăng dần: cuối lượt cá nhanh hơn đầu lượt 60%. */
  speedMultiplier(): number {
    if (this.state !== 'playing') return 0.65;
    const progress = 1 - this.timeLeftSec / BOOTH_GAME_DURATION_SEC;
    // Phase 18.1: đầu lượt chậm (0.85x), cuối lượt mới nhanh dần tới 1.3x.
    return 0.85 + progress * 0.45;
  }

  /**
   * Chụp bắt (chụm ngón / click chuột). Chỉ tính khi đang playing và hết
   * cooldown. Cá bị bắt khi khoảng cách 2D tới tâm vợt <= bán kính bắt và
   * độ sâu đủ gần mặt phẳng vợt. Cá bắt được thay bằng cá mới ở vị trí khác
   * để bể luôn đủ cá.
   */
  catchNow(): BoothGameEvent[] {
    if (this.state !== 'playing' || this.catchCooldownSec > 0) return [];
    this.catchCooldownSec = CATCH_COOLDOWN_SEC;
    const events: BoothGameEvent[] = [];
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      const dist2d = Math.hypot(f.x - this.netX, f.y - this.netY);
      if (dist2d <= CATCH_RADIUS) { // không xét độ sâu nữa (Phase 18.1)
        const points = FISH_POINTS[f.kind];
        this.score += points;
        this.caughtCount++;
        events.push({
          type: 'caught', fishId: f.id, kind: f.kind, points,
          x: f.x, y: f.y, z: f.z, score: this.score,
        });
        this.fish[i] = this.spawnFish();
      }
    }
    return events;
  }

  update(dtSec: number): BoothGameEvent[] {
    const events: BoothGameEvent[] = [];
    if (!(dtSec > 0)) return events;
    const dt = Math.min(dtSec, 0.1);
    this.elapsedSec += dt;
    this.stateTimeSec += dt;
    if (this.catchCooldownSec > 0) this.catchCooldownSec -= dt;

    if (this.state === 'playing') {
      this.timeLeftSec -= dt;
      if (this.timeLeftSec <= 0) {
        this.timeLeftSec = 0;
        this.state = 'finished';
        this.stateTimeSec = 0;
        events.push({ type: 'finished', score: this.score });
      }
    } else if (this.state === 'finished' && this.stateTimeSec >= BOOTH_FINISHED_HOLD_SEC) {
      events.push(...this.resetToAttract());
    }

    const mult = this.speedMultiplier();
    for (const f of this.fish) {
      // Quỹ đạo cong: hướng uốn lượn theo sin, tránh biên bể bằng cách quay đầu.
      // Phase 18.3 — chuyển động đặc trưng từng loài trong không gian 3D.
      const turnRate = f.kind === 'shark' ? 0.3 : f.kind === 'jellyfish' ? 0.25
        : f.kind === 'seahorse' ? 0.8 : 0.55;
      f.heading += Math.sin(this.elapsedSec * 0.9 + f.phase) * turnRate * dt;
      let vx = Math.cos(f.heading) * f.speed * mult;
      let vy = Math.sin(f.heading) * f.speed * 0.45 * mult;
      if (f.kind === 'crab') {
        // Cua đi ngang ở đáy bể, không bơi lên.
        vx = Math.sign(Math.cos(f.heading) || 1) * f.speed * mult;
        vy = 0;
        f.y = -TANK_Y + 0.55;
      } else if (f.kind === 'shark') {
        vy *= 0.35; // cá mập tuần tra nhanh, ít đổi độ cao
      } else if (f.kind === 'octopus') {
        // Bạch tuộc bơi giật theo nhịp co bóp: vọt lên rồi chìm xuống.
        vy = Math.sin(this.elapsedSec * 2.4 + f.phase) * 0.85 * mult;
        vx *= 0.75 + 0.45 * Math.max(0, Math.sin(this.elapsedSec * 2.4 + f.phase));
      } else if (f.kind === 'jellyfish') {
        // Sứa trôi lên xuống nhịp nhàng, trôi ngang rất chậm.
        vx *= 0.35;
        vy = Math.sin(this.elapsedSec * 1.5 + f.phase) * 0.55 * mult;
      } else if (f.kind === 'seahorse') {
        vy = Math.sin(this.elapsedSec * 2.0 + f.phase) * 0.45 * mult; // đứng thẳng, nhấp nhô
      } else if (f.kind === 'stingray') {
        vy = Math.sin(this.elapsedSec * 1.1 + f.phase) * 0.5 * mult; // lượn sóng thấp
      } else if (f.kind === 'dolphin') {
        vy = Math.cos(this.elapsedSec * 1.7 + f.phase) * 1.25 * mult; // nhảy vòng cung
      } else if (f.kind === 'turtle') {
        vy *= 0.5; // rùa bơi chậm, ít đổi độ cao
      }
      const vz = Math.sin(this.elapsedSec * 0.5 + f.phase * 1.7) * 0.35 * mult;
      f.x += vx * dt;
      f.y += vy * dt;
      f.z += vz * dt;
      if (f.kind === 'jellyfish') f.y = Math.max(-0.2, Math.min(TANK_Y - 0.3, f.y));
      if (f.kind === 'stingray') f.y = Math.max(-TANK_Y + 0.5, Math.min(0.4, f.y));
      if (f.x > TANK_X) { f.x = TANK_X; f.heading = Math.PI - f.heading; }
      if (f.x < -TANK_X) { f.x = -TANK_X; f.heading = Math.PI - f.heading; }
      if (f.y > TANK_Y) { f.y = TANK_Y; f.heading = -f.heading; }
      if (f.y < -TANK_Y) { f.y = -TANK_Y; f.heading = -f.heading; }
      f.z = Math.max(TANK_Z_MIN, Math.min(TANK_Z_MAX, f.z));
    }
    return events;
  }

  /** Danh hiệu vui theo điểm cuối lượt. */
  title(): string {
    if (this.score >= 10) return 'Thợ săn cá vàng!';
    if (this.score >= 5) return 'Thợ bắt cá!';
    return 'Tân binh bể cá!';
  }
}
