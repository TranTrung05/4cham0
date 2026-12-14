/**
 * Unit test logic Phase 20 — hồi quy cho 5 lỗi gặp sau Phase 19:
 * 1. Gõ chữ “g” trong ô nhập làm bật trò chơi gian hàng.
 * 2. Đang có gizmo thì chuột không kéo được linh kiện nào khác.
 * 3. Linh kiện vừa tách ra chỉ nhích nhẹ là tự lắp lại.
 * 4. Sinh vật bị bắt không trả bộ nhớ GPU.
 * 5. Đóng trò chơi camera vẫn bật, ngưỡng cử chỉ người dùng chọn bị đặt lại.
 */
declare const process: { exit(code: number): never };
import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { disposeObject, markShared } from '../src/core/disposeObject';
import type { Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { GameCameraSession, type GameCameraEngine } from '../src/modules/boothGameCamera';
import { isOpenGameKey } from '../src/modules/boothGameLogic';
import { GestureRecognition } from '../src/modules/gestureRecognition';
import { evaluateMagneticDrag, releaseSnapEvaluation } from '../src/modules/magneticSnap';
import { evaluateSnap } from '../src/modules/smartSnap';
import { isGizmoHandleActive } from '../src/viewer/gizmoPointer';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function testOpenKey(): void {
  const key = (k: string, target: unknown, extra = {}): boolean =>
    isOpenGameKey({ key: k, ctrlKey: false, altKey: false, metaKey: false, target, ...extra });
  check('phím G/g ngoài ô nhập → mở game', key('g', { tagName: 'BODY' }) && key('G', { tagName: 'CANVAS' }) && key('g', null));
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
    check(`gõ g trong ${tagName} → không mở game`, !key('g', { tagName }));
  }
  check('gõ g trong vùng contenteditable → không mở game', !key('g', { tagName: 'DIV', isContentEditable: true }));
  check('Ctrl+G (tìm tiếp của trình duyệt) → không mở game', !key('g', { tagName: 'BODY' }, { ctrlKey: true }));
  check('phím khác → không mở game', !key('h', { tagName: 'BODY' }));
}

/** TransformControls thật với DOM giả tối thiểu. */
function testGizmo(): void {
  const listeners = new Map<string, (event: unknown) => void>();
  const dom = {
    style: {},
    ownerDocument: { pointerLockElement: null },
    addEventListener: (type: string, fn: (event: unknown) => void) => void listeners.set(type, fn),
    removeEventListener: () => undefined,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    getRootNode: () => dom,
    setPointerCapture: () => undefined,
  };
  const camera = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 100);
  camera.position.set(3, 2.5, 6);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const gizmo = new TransformControls(camera as never, dom as unknown as HTMLElement);
  const scene = new THREE.Scene();
  const part = new THREE.Group();
  scene.add(part, gizmo.getHelper() as unknown as THREE.Object3D);
  gizmo.attach(part as never);
  scene.updateMatrixWorld(true);
  const hover = (x: number, y: number): void =>
    listeners.get('pointermove')?.({ pointerType: 'mouse', clientX: x, clientY: y, button: -1 });

  hover(60, 60);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((60 / 800) * 2 - 1, 1 - (60 / 600) * 2), camera);
  check(
    'gizmo: tia ở góc màn hình vẫn trúng mặt phẳng ẩn (lý do không được raycast vào helper)',
    ray.intersectObject(gizmo.getHelper() as unknown as THREE.Object3D, true).length > 0,
  );
  check('gizmo: chuột ở xa tay nắm → cho kéo linh kiện khác', !isGizmoHandleActive(gizmo));

  // Điểm giữa mũi tên Y của gizmo: vẫn phải nhường chuột cho gizmo.
  let grabbed = false;
  for (let y = 0.2; y < 1.6 && !grabbed; y += 0.05) {
    const p = new THREE.Vector3(0, y, 0).project(camera);
    hover(((p.x + 1) / 2) * 800, ((1 - p.y) / 2) * 600);
    grabbed = isGizmoHandleActive(gizmo);
  }
  check('gizmo: chuột trên tay nắm → gizmo giữ chuột', grabbed);
  gizmo.detach();
  check('gizmo: đã ẩn → không giữ chuột', !isGizmoHandleActive(gizmo));
}

function testScatterReach(): void {
  for (const { id, specs } of MODEL_DEFINITIONS) {
    for (const spec of specs) {
      const travel = Math.hypot(...spec.position.map((v, i) => v - spec.scatteredPosition[i]));
      const ready = new Set(specs.filter((s) => s.assemblyOrder < spec.assemblyOrder).map((s) => s.id));
      const rotation: Vec3 = [...spec.rotation];
      const at = (k: number): Vec3 =>
        spec.position.map((v, i) => v + (spec.scatteredPosition[i] - v) * k) as Vec3;
      if (travel < 0.01) continue; // Phần nền (bệ, đường ray, case) không rời chỗ khi tách lớp.

      // Nhích 10% quãng đường rồi thả: chưa được tự lắp, cũng chưa bị hút.
      const nudged = evaluateMagneticDrag(spec, at(0.9), rotation, specs, ready);
      const released = releaseSnapEvaluation(spec, at(0.9), rotation, specs, ready);
      check(`${id}/${spec.id}: nhích nhẹ rồi thả → không tự lắp`, released.status !== 'snap' && !nudged.shouldPull, `cách đích ${travel.toFixed(2)}`);
      check(
        `${id}/${spec.id}: đưa sát đích → lắp được`,
        evaluateSnap(spec, at(Math.min(0.5, 0.15 / travel)), rotation, specs, ready).status === 'snap',
      );
    }
  }
}

/** Kéo thật: con trỏ đi thẳng từ vị trí tách lớp về đích, thả khi còn cách 25% quãng đường. */
function testStraightDrag(): void {
  for (const { id, specs } of MODEL_DEFINITIONS) {
    for (const spec of specs) {
      const ready = new Set(specs.filter((s) => s.assemblyOrder < spec.assemblyOrder).map((s) => s.id));
      const at = spec.position.map((v, i) => v + (spec.scatteredPosition[i] - v) * 0.25) as Vec3;
      const result = releaseSnapEvaluation(spec, at, spec.rotation, specs, ready);
      check(`${id}/${spec.id}: kéo thẳng về gần đích rồi thả → lắp được`, result.status === 'snap', `${result.status} ${result.wrongTargetId ?? ''}`);
    }
  }
  const pc = MODEL_DEFINITIONS.find((d) => d.id === 'pc')!.specs;
  const [cpu, gpu] = ['pc-cpu', 'pc-gpu'].map((n) => pc.find((s) => s.id === n)!);
  check('vẫn báo sai khi đặt CPU vào chỗ của GPU', evaluateSnap(cpu, gpu.position, cpu.rotation, pc, new Set(pc.map((s) => s.id))).status === 'wrong-target');
}

function testDispose(): void {
  const disposed: string[] = [];
  const track = <T extends THREE.BufferGeometry | THREE.Material>(name: string, item: T): T => {
    item.addEventListener('dispose', () => void disposed.push(name));
    return item;
  };
  const fish = new THREE.Group();
  const body = new THREE.Group();
  const shared = markShared(track('geo-chung', new THREE.SphereGeometry(1)));
  body.add(new THREE.Mesh(shared, track('mat-than', new THREE.MeshBasicMaterial())));
  body.add(new THREE.Mesh(track('geo-rieng', new THREE.BoxGeometry()), [
    track('mat-a', new THREE.MeshBasicMaterial()), track('mat-b', new THREE.MeshBasicMaterial()),
  ]));
  fish.add(body, new THREE.Points(track('geo-diem', new THREE.BufferGeometry()), track('mat-diem', new THREE.PointsMaterial())));
  disposeObject(fish);
  check(
    'dispose: xóa geometry riêng và mọi vật liệu trong nhánh',
    ['geo-rieng', 'geo-diem', 'mat-than', 'mat-a', 'mat-b', 'mat-diem'].every((n) => disposed.includes(n)),
    disposed.join(),
  );
  check('dispose: giữ geometry dùng chung', !disposed.includes('geo-chung'));
}

class FakeEngine implements GameCameraEngine {
  running = false;
  demo = false;
  gameMode = false;
  finish: ((ok: boolean) => void) | null = null;
  isRunning = (): boolean => this.running || this.demo;
  isDemo = (): boolean => this.demo;
  setGameMode = (on: boolean): void => void (this.gameMode = on);
  stop = (): void => {
    this.running = false;
    this.demo = false;
  };
  startCamera = (): Promise<{ ok: boolean; reason: string }> =>
    new Promise((resolve) => {
      this.finish = (ok) => {
        this.running = ok;
        resolve({ ok, reason: ok ? '' : 'bị từ chối' });
      };
    });
}

async function testGameCamera(): Promise<void> {
  const make = (): { engine: FakeEngine; session: GameCameraSession; log: string[] } => {
    const engine = new FakeEngine();
    const log: string[] = [];
    const session = new GameCameraSession(engine, {
      onStatus: () => undefined,
      onError: () => void log.push('loi'),
      onStopped: () => void log.push('tat'),
    });
    return { engine, session, log };
  };

  const a = make();
  let opening = a.session.open();
  check('camera: mở game → bật chế độ game', a.engine.gameMode);
  a.engine.finish?.(true);
  await opening;
  check('camera: game tự bật camera', a.engine.running);
  a.session.close();
  check('camera: đóng game → tắt camera do game bật', !a.engine.running && !a.engine.gameMode && a.log.join() === 'tat');

  const b = make();
  b.engine.running = true;
  await b.session.open();
  b.session.close();
  check('camera: người dùng đã bật từ trước → đóng game vẫn giữ', b.engine.running && b.log.length === 0);

  const c = make();
  opening = c.session.open();
  c.session.close();
  c.engine.finish?.(true);
  await opening;
  check('camera: đóng game khi camera đang mở dở → camera không tự bật sau đó', !c.engine.running);

  const d = make();
  opening = d.session.open();
  const finishFirst = d.engine.finish;
  d.session.close();
  const reopening = d.session.open();
  const finishSecond = d.engine.finish;
  finishFirst?.(false);
  finishSecond?.(true);
  await Promise.all([opening, reopening]);
  check('camera: đóng rồi mở lại nhanh → lần mở sau vẫn có camera, không báo lỗi cũ', d.engine.running && !d.log.includes('loi'));
  d.session.close();
  check('camera: đóng lần cuối → tắt hẳn', !d.engine.running);

  const e = make();
  e.engine.demo = true;
  opening = e.session.open();
  e.engine.finish?.(true);
  await opening;
  check('camera: đang chạy tay giả lập → game chuyển sang camera thật', e.engine.running && !e.engine.demo);

  const f = make();
  opening = f.session.open();
  f.engine.finish?.(false);
  await opening;
  f.session.close();
  check('camera: bị từ chối quyền → báo lỗi, đóng game không tắt nhầm', f.log.join() === 'loi');
}

function testConfidence(): void {
  const engine = new GestureRecognition({ onFrame: () => undefined, onStatus: () => undefined });
  const current = (): number =>
    (engine as unknown as { classifier: { getConfig(): { confidenceThreshold: number } } }).classifier.getConfig().confidenceThreshold;
  engine.updateConfig({ confidenceThreshold: 0.8 });
  engine.setGameMode(true);
  check('ngưỡng: trong game dùng 0,45', current() === 0.45);
  engine.updateConfig({ confidenceThreshold: 0.75, smoothing: 0.5 });
  check('ngưỡng: đổi Cài đặt lúc đang chơi không phá ngưỡng game', current() === 0.45);
  engine.setGameMode(false);
  check('ngưỡng: đóng game → về đúng số người dùng chọn', current() === 0.75, String(current()));
}

async function main(): Promise<void> {
  testOpenKey();
  testGizmo();
  testScatterReach();
  testStraightDrag();
  testDispose();
  await testGameCamera();
  testConfidence();
  console.log(`ALL PHASE 20 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
