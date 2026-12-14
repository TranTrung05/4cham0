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
export type FishKind = 'normal' | 'gold' | 'big';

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
export const TANK_X = 4.3;
export const TANK_Y = 2.25;
export const TANK_Z_MIN = -4.6;
export const TANK_Z_MAX = 0.6;
export const FISH_COUNT = 12;
export const NET_Z = -0.7;
export const CATCH_RADIUS = 1.7; // Phase 18.1: vợt to hơn hẳn (1.0 -> 1.7) cho khách lần đầu chơi
export const CATCH_DEPTH_TOLERANCE = 99; // Phase 18.1: bỏ điều kiện độ sâu — cá trong vùng vợt trên màn hình là bắt được
export const CATCH_COOLDOWN_SEC = 0.25;
export const FISH_POINTS: Record<FishKind, number> = { normal: 1, gold: 3, big: 2 };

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
    for (let i = 0; i < FISH_COUNT; i++) this.fish.push(this.spawnFish());
  }

  private spawnFish(): BoothFish {
    const roll = this.rng();
    const kind: FishKind = roll < 0.14 ? 'gold' : roll < 0.3 ? 'big' : 'normal';
    return {
      id: this.nextFishId++,
      kind,
      x: (this.rng() * 2 - 1) * TANK_X * 0.85,
      y: (this.rng() * 2 - 1) * TANK_Y * 0.8,
      z: TANK_Z_MIN + this.rng() * (TANK_Z_MAX - TANK_Z_MIN),
      heading: this.rng() * Math.PI * 2,
      speed: kind === 'gold' ? 1.7 : kind === 'big' ? 0.7 : 1.05, // Phase 18.1: cá chậm hơn (thường 1.45->1.05, vàng 2.3->1.7)
      scale: kind === 'big' ? 1.65 : kind === 'gold' ? 0.85 : 1,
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
    // Phase 18.1: khuếch đại chuyển động tay 1.25x quanh tâm — tay di chuyển
    // ít mà vợt đi hết bể, không phải đưa tay ra mép khung camera.
    const gain = 1.25;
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
      // Quỹ đạo cong: hướng bơi uốn lượn theo sin, tránh biên bể bằng cách quay đầu.
      f.heading += Math.sin(this.elapsedSec * 0.9 + f.phase) * 0.55 * dt;
      const vx = Math.cos(f.heading) * f.speed * mult;
      const vy = Math.sin(f.heading) * f.speed * 0.45 * mult;
      const vz = Math.sin(this.elapsedSec * 0.5 + f.phase * 1.7) * 0.35 * mult;
      f.x += vx * dt;
      f.y += vy * dt;
      f.z += vz * dt;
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
