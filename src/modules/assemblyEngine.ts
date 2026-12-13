/**
 * Assembly Engine (module 5/18) — trạng thái lắp ráp + animation tách lớp / lắp ráp
 * (Phase 3: chuyển động nội suy theo thời gian, không còn tức thời như Phase 1–2).
 *
 * - scatter()/assemble(): animation tách lớp / lắp ráp toàn bộ, xếp tầng theo thứ tự
 *   lắp ráp ngược/xuôi (mỗi linh kiện trễ 70 ms so với linh kiện trước), easing
 *   easeInOutCubic, 0,7 s/linh kiện.
 * - setAssembled()/attachToTarget(): animation hút vào vị trí đích (0,35 s,
 *   easeOutBack) — dùng khi Smart Snap thành công hoặc bấm "Lắp vào vị trí".
 * - detach(): animation tháo linh kiện về vị trí chờ lắp (scatteredPosition).
 * - markDetached(): chỉ đổi trạng thái assembled=false (khi bắt đầu kéo), không
 *   di chuyển mesh — vị trí do Viewer điều khiển trong lúc kéo.
 * - update(dt): AppShell đăng ký vào vòng lặp animation của Viewer (tick handler);
 *   engine tự nội suy vị trí/góc xoay mỗi khung hình.
 *
 * Linh kiện chỉ được tính là "đã lắp" khi animation hút vào hoàn tất tại đúng vị trí
 * đích (hoặc khi setAssembled(true) tức thời lúc nạp trạng thái đã lưu) — kéo tới
 * gần vị trí mà thả ra ngoài ngưỡng snap thì vẫn là "chờ lắp".
 */
import * as THREE from 'three';
import type { AssemblyProgress, BuiltComponent, BuiltModel, ToolMode } from '../core/types';

export const EXPLODE_DURATION_S = 0.7;
export const EXPLODE_STAGGER_S = 0.07;
export const SNAP_ANIMATION_S = 0.35;

type EaseFn = (t: number) => number;

const easeInOutCubic: EaseFn = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack: EaseFn = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

interface ActiveAnimation {
  comp: BuiltComponent;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromRot: THREE.Euler;
  toRot: THREE.Euler;
  elapsed: number;
  duration: number;
  delay: number;
  ease: EaseFn;
  /** Trạng thái assembled đặt khi animation kết thúc (null = không đổi). */
  markAssembledAtEnd: boolean | null;
  onDone: (() => void) | null;
}

export class AssemblyEngine {
  private model: BuiltModel | null = null;
  private toolMode: ToolMode = 'MOVE';
  private listeners = new Set<(progress: AssemblyProgress) => void>();
  private animations: ActiveAnimation[] = [];

  /**
   * Gắn model vào engine. assembledIds (nếu có) khôi phục trạng thái đã lưu:
   * linh kiện nào không có trong tập sẽ ở vị trí chờ lắp (scattered).
   * Khôi phục là tức thời (không animation) để mở mô hình không bị trễ.
   */
  attach(model: BuiltModel, assembledIds?: Set<string>): void {
    this.model = model;
    this.animations = [];
    for (const comp of model.components) {
      const assembled = assembledIds ? assembledIds.has(comp.spec.id) : true;
      comp.assembled = assembled;
      if (!assembled) {
        comp.group.position.set(
          comp.spec.scatteredPosition[0],
          comp.spec.scatteredPosition[1],
          comp.spec.scatteredPosition[2],
        );
        comp.group.rotation.set(
          comp.spec.rotation[0],
          comp.spec.scatteredRotationY,
          comp.spec.rotation[2],
        );
      } else {
        comp.group.position.set(comp.spec.position[0], comp.spec.position[1], comp.spec.position[2]);
        comp.group.rotation.set(comp.spec.rotation[0], comp.spec.rotation[1], comp.spec.rotation[2]);
      }
    }
    this.emit();
  }

  /** id các linh kiện đang ở trạng thái đã lắp (để Progress Manager lưu local). */
  getAssembledIds(): Set<string> {
    if (!this.model) return new Set();
    return new Set(this.model.components.filter((c) => c.assembled).map((c) => c.spec.id));
  }

  getToolMode(): ToolMode {
    return this.toolMode;
  }

  setToolMode(mode: ToolMode): void {
    this.toolMode = mode;
    this.emit();
  }

  cycleToolMode(): ToolMode {
    const order: ToolMode[] = ['MOVE', 'ROTATE', 'SCALE'];
    const next = order[(order.indexOf(this.toolMode) + 1) % order.length];
    this.setToolMode(next);
    return next;
  }

  /** true khi còn animation tách/lắp đang chạy. */
  isAnimating(): boolean {
    return this.animations.length > 0;
  }

  /**
   * Gọi mỗi khung hình từ Viewer (tick handler). Nội suy mọi animation đang chạy.
   * Trả về true nếu còn animation sau bước này.
   */
  update(dt: number): boolean {
    if (this.animations.length === 0) return false;
    const done: ActiveAnimation[] = [];
    for (const anim of this.animations) {
      anim.elapsed += dt;
      const raw = Math.min(1, Math.max(0, (anim.elapsed - anim.delay) / anim.duration));
      if (raw <= 0) continue;
      const t = anim.ease(raw);
      anim.comp.group.position.lerpVectors(anim.fromPos, anim.toPos, t);
      anim.comp.group.rotation.set(
        anim.fromRot.x + (anim.toRot.x - anim.fromRot.x) * t,
        anim.fromRot.y + (anim.toRot.y - anim.fromRot.y) * t,
        anim.fromRot.z + (anim.toRot.z - anim.fromRot.z) * t,
      );
      if (raw >= 1) done.push(anim);
    }
    if (done.length > 0) {
      this.animations = this.animations.filter((a) => !done.includes(a));
      let changed = false;
      for (const anim of done) {
        anim.comp.group.position.copy(anim.toPos);
        anim.comp.group.rotation.copy(anim.toRot);
        if (anim.markAssembledAtEnd !== null && anim.comp.assembled !== anim.markAssembledAtEnd) {
          anim.comp.assembled = anim.markAssembledAtEnd;
          changed = true;
        }
        anim.onDone?.();
      }
      if (changed) this.emit();
    }
    return this.animations.length > 0;
  }

  /** Hủy animation đang chạy của một linh kiện (vd: người dùng cầm kéo giữa chừng). */
  cancelAnimationFor(componentId: string): void {
    this.animations = this.animations.filter((a) => a.comp.spec.id !== componentId);
  }

  /** Hủy mọi animation đang chạy (lệnh giọng nói "Dừng lại", Phase 4). */
  stopAllAnimations(): void {
    this.animations = [];
  }

  /** Tách lớp (animation): đưa mọi linh kiện về vị trí chờ lắp, xếp tầng theo thứ tự ngược. */
  scatter(onDone?: () => void): void {
    if (!this.model) return;
    const comps = [...this.model.components].sort((a, b) => b.spec.assemblyOrder - a.spec.assemblyOrder);
    let remaining = comps.length;
    const oneDone = (): void => {
      remaining--;
      if (remaining <= 0) onDone?.();
    };
    comps.forEach((comp, index) => {
      this.startAnimation(comp, comp.spec.scatteredPosition, [
        comp.spec.rotation[0],
        comp.spec.scatteredRotationY,
        comp.spec.rotation[2],
      ], {
        duration: EXPLODE_DURATION_S,
        delay: index * EXPLODE_STAGGER_S,
        ease: easeInOutCubic,
        markAssembledAtEnd: false,
        onDone: oneDone,
      });
    });
    this.emit();
  }

  /** Lắp ráp (animation): đưa mọi linh kiện về vị trí đích, xếp tầng theo thứ tự lắp. */
  assemble(onDone?: () => void): void {
    if (!this.model) return;
    const comps = [...this.model.components].sort((a, b) => a.spec.assemblyOrder - b.spec.assemblyOrder);
    let remaining = comps.length;
    const oneDone = (): void => {
      remaining--;
      if (remaining <= 0) onDone?.();
    };
    comps.forEach((comp, index) => {
      this.startAnimation(comp, comp.spec.position, comp.spec.rotation, {
        duration: EXPLODE_DURATION_S,
        delay: index * EXPLODE_STAGGER_S,
        ease: easeInOutCubic,
        markAssembledAtEnd: true,
        onDone: oneDone,
      });
    });
  }

  /**
   * Đặt trạng thái lắp của một linh kiện. Mặc định chạy animation (hút vào đích /
   * tháo về vị trí chờ); `animate: false` để đổi tức thời (dùng khi nạp trạng thái).
   */
  setAssembled(componentId: string, assembled: boolean, options?: { animate?: boolean; onDone?: () => void }): void {
    if (!this.model) return;
    const comp = this.model.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    if (options?.animate === false) {
      this.cancelAnimationFor(componentId);
      if (assembled) {
        comp.group.position.set(comp.spec.position[0], comp.spec.position[1], comp.spec.position[2]);
        comp.group.rotation.set(comp.spec.rotation[0], comp.spec.rotation[1], comp.spec.rotation[2]);
      } else {
        comp.group.position.set(
          comp.spec.scatteredPosition[0],
          comp.spec.scatteredPosition[1],
          comp.spec.scatteredPosition[2],
        );
        comp.group.rotation.set(
          comp.spec.rotation[0],
          comp.spec.scatteredRotationY,
          comp.spec.rotation[2],
        );
      }
      comp.assembled = assembled;
      this.emit();
      options?.onDone?.();
      return;
    }
    if (assembled) this.attachToTarget(componentId, options?.onDone);
    else this.detach(componentId, options?.onDone);
  }

  /** Animation hút linh kiện vào đúng vị trí/góc đích (dùng sau Smart Snap). */
  attachToTarget(componentId: string, onDone?: () => void): void {
    if (!this.model) return;
    const comp = this.model.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    this.startAnimation(comp, comp.spec.position, comp.spec.rotation, {
      duration: SNAP_ANIMATION_S,
      delay: 0,
      ease: easeOutBack,
      markAssembledAtEnd: true,
      onDone: onDone ?? null,
    });
  }

  /** Animation tháo linh kiện về vị trí chờ lắp. */
  detach(componentId: string, onDone?: () => void): void {
    if (!this.model) return;
    const comp = this.model.components.find((c) => c.spec.id === componentId);
    if (!comp) return;
    this.startAnimation(comp, comp.spec.scatteredPosition, [
      comp.spec.rotation[0],
      comp.spec.scatteredRotationY,
      comp.spec.rotation[2],
    ], {
      duration: SNAP_ANIMATION_S,
      delay: 0,
      ease: easeInOutCubic,
      markAssembledAtEnd: false,
      onDone: onDone ?? null,
    });
  }

  /**
   * Chỉ đổi trạng thái assembled=false (khi người dùng bắt đầu cầm kéo linh kiện),
   * không di chuyển mesh — vị trí do Viewer điều khiển trong lúc kéo.
   */
  markDetached(componentId: string): void {
    if (!this.model) return;
    const comp = this.model.components.find((c) => c.spec.id === componentId);
    if (!comp || !comp.assembled) return;
    comp.assembled = false;
    this.emit();
  }

  getProgress(): AssemblyProgress | null {
    if (!this.model) return null;
    const assembled = this.model.components.filter((c) => c.assembled).length;
    return {
      modelId: this.model.id,
      assembled,
      total: this.model.components.length,
      loaded: this.model.components.length,
      selectedId: null,
      toolMode: this.toolMode,
    };
  }

  onProgress(listener: (progress: AssemblyProgress) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private startAnimation(
    comp: BuiltComponent,
    toPos: [number, number, number],
    toRot: [number, number, number],
    options: {
      duration: number;
      delay: number;
      ease: EaseFn;
      markAssembledAtEnd: boolean | null;
      onDone: (() => void) | null;
    },
  ): void {
    this.cancelAnimationFor(comp.spec.id);
    this.animations.push({
      comp,
      fromPos: comp.group.position.clone(),
      toPos: new THREE.Vector3(toPos[0], toPos[1], toPos[2]),
      fromRot: comp.group.rotation.clone(),
      toRot: new THREE.Euler(toRot[0], toRot[1], toRot[2]),
      elapsed: 0,
      duration: options.duration,
      delay: options.delay,
      ease: options.ease,
      markAssembledAtEnd: options.markAssembledAtEnd,
      onDone: options.onDone,
    });
  }

  private emit(): void {
    const progress = this.getProgress();
    if (!progress) return;
    this.listeners.forEach((listener) => listener(progress));
  }
}
