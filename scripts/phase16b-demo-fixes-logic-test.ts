/**
 * Unit test logic Phase 16 — hồi quy cho 3 lỗi gặp khi demo:
 * 1. Tách hết linh kiện rồi tải lại trang: phải khôi phục 0 linh kiện đã lắp,
 *    không được coi như lần đầu mở (mặc định lắp xong) rồi ghi đè dữ liệu.
 * 2. Nạp model cử chỉ lỗi một lần: lần bấm sau phải nạp lại, không trả kết quả
 *    lỗi cũ; nạp thành công thì vẫn chỉ nạp một lần.
 * 3. Vuốt xong mà tay vẫn mở, đứng yên: mô hình phải trớn tiếp rồi dừng hẳn.
 * Chạy bằng Node, không cần trình duyệt/camera thật. Lỗi nào cũng throw.
 */
declare const process: { exit(code: number): never };
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { AssemblyEngine } from '../src/modules/assemblyEngine';
import { GestureActionController, type GestureViewer } from '../src/modules/gestureActions';
import { GestureRecognition, type GestureFrameResult, type GestureInitResult } from '../src/modules/gestureRecognition';
import { ProgressManager, assembledIdsToRestore } from '../src/modules/progressManager';
import { SwipeRotateTracker } from '../src/modules/swipeRotate';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function setGlobal(name: string, value: unknown): void {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

function testRestoreAfterReload(): void {
  const data = new Map<string, string>();
  setGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  });
  // Một phiên = engine + ProgressManager mới đọc lại localStorage, như khi F5.
  const open = (definition: (typeof MODEL_DEFINITIONS)[number]) => {
    const assembly = new AssemblyEngine();
    const progress = new ProgressManager(assembly);
    const model = definition.build();
    assembly.attach(model, assembledIdsToRestore(progress.getRecord(definition.id), definition.specs.map((spec) => spec.id)));
    return { assembly, progress, model };
  };

  for (const definition of MODEL_DEFINITIONS) {
    const total = definition.specs.length;
    const first = open(definition);
    check(`${definition.id}: lần đầu mở mặc định lắp xong`, first.assembly.getAssembledIds().size === total);

    first.assembly.scatter();
    for (let i = 0; i < 200 && first.assembly.update(0.05); i++);
    const second = open(definition);
    check(
      `${definition.id}: tách hết rồi tải lại → vẫn 0/${total}, dữ liệu lưu không bị ghi đè`,
      second.assembly.getAssembledIds().size === 0 &&
        second.progress.getRecord(definition.id)?.assembledIds.length === 0,
      `assembled=${second.assembly.getAssembledIds().size}`,
    );
    check(
      `${definition.id}: linh kiện nằm ở vị trí chờ lắp sau khi tải lại`,
      second.model.components.every((c) => c.group.position.toArray().every((v, i) => v === c.spec.scatteredPosition[i])),
    );

    const one = definition.specs[0].id;
    second.assembly.setAssembled(one, true, { animate: false });
    const restored = open(definition).assembly.getAssembledIds();
    check(`${definition.id}: lắp dở 1 linh kiện rồi tải lại → giữ đúng linh kiện đó`, restored.size === 1 && restored.has(one));
  }
}

async function testInitRetry(): Promise<void> {
  const callbacks = { onFrame: () => undefined, onStatus: () => undefined };
  setGlobal('window', { location: { href: 'http://127.0.0.1/' } });

  // Đường lỗi thật: file model 404.
  let requests = 0;
  setGlobal('fetch', async () => {
    requests++;
    return { ok: false, status: 404 };
  });
  const engine = new GestureRecognition(callbacks);
  const [a, b] = await Promise.all([engine.init(), engine.init()]);
  check('init: hai lời gọi đồng thời dùng chung một lượt nạp', !a.ok && !b.ok && requests === 1, `requests=${requests}`);
  await engine.init();
  check('init: lần trước lỗi → gọi lại thì nạp lại', requests === 2, `requests=${requests}`);

  // Lỗi rồi thành công (thay phần nạp MediaPipe, giữ nguyên init thật).
  const recovering = new GestureRecognition(callbacks);
  let attempts = 0;
  (recovering as unknown as { initInner: () => Promise<GestureInitResult> }).initInner = async () => {
    attempts++;
    return { ok: attempts > 1, reason: `lượt ${attempts}` };
  };
  check('init: lượt 1 lỗi', !(await recovering.init()).ok);
  check('init: lượt 2 thành công', (await recovering.init()).ok);
  check('init: đã thành công thì không nạp lại', (await recovering.init()).ok && attempts === 2, `attempts=${attempts}`);
}

function testMomentumWithStillHand(): void {
  // Tracker: update() + tick() cùng frame, đúng như controller gọi.
  const tracker = new SwipeRotateTracker();
  let t = 0;
  let x = 0.2;
  for (let i = 0; i < 8; i++) {
    t += 0.033;
    x += 0.05;
    tracker.update(x, 0.5, t);
  }
  let coast = 0;
  for (let i = 0; i < 90; i++) {
    t += 0.033;
    tracker.update(x, 0.5, t);
    coast += tracker.tick(t).angleDelta;
  }
  check('trớn: tay mở đứng yên → mô hình vẫn trớn cùng chiều', coast > 0.05, `coast=${coast}`);
  check('trớn: dừng hẳn trong 3 giây dù tay vẫn mở', !tracker.isMomentumActive(), `v=${tracker.getMomentumVelocity()}`);

  // Controller thật: vuốt, giữ yên tay 3 giây, rồi rút tay ra.
  const rotations: number[] = [];
  const viewer = {
    rotateModelBy: (angle: number) => void rotations.push(angle),
    orbitCamera: () => undefined,
    orbitCameraVertical: () => undefined,
    pickComponentAtNormalized: () => null,
    setHoverComponent: () => undefined,
  } as unknown as GestureViewer;
  const controller = new GestureActionController(viewer, () => ({ ...DEFAULT_SETTINGS }), {
    onStatus: () => undefined,
    onDisplay: () => undefined,
    onCycleToolMode: () => undefined,
  });
  let now = 1000;
  const frame = (px: number, events: GestureFrameResult['events'] = [], handCount = 1): void => {
    now += 33;
    controller.handleFrame(
      { gesture: handCount ? 'open-palm' : 'none', raw: 'OPEN_PALM', confidence: 0.95, state: 'ACTIVE', pointer: handCount ? [px, 0.5, 0] : null, handCount, events },
      [],
      false,
      now,
    );
  };
  frame(0.35, [{ action: 'ACTIVATE', gesture: 'OPEN_PALM', confidence: 0.95, hand: 'right' }]);
  for (let i = 1; i <= 6; i++) frame(0.35 + i * 0.05);
  const swiped = rotations.length;
  check('trớn controller: vuốt có xoay mô hình', swiped > 0);
  for (let i = 0; i < 90; i++) frame(0.65);
  const still = rotations.slice(swiped).reduce((sum, v) => sum + v, 0);
  check('trớn controller: giữ yên tay → mô hình xoay tiếp', Math.abs(still) > 0.05, `still=${still}`);
  const stopped = rotations.length;
  for (let i = 0; i < 30; i++) frame(0, [], 0);
  check('trớn controller: đã dừng thì rút tay ra không xoay vọt thêm', rotations.length === stopped);
}

async function main(): Promise<void> {
  testRestoreAfterReload();
  await testInitRetry();
  testMomentumWithStillHand();
  console.log(`ALL PHASE 16 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
