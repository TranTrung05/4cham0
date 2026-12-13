/**
 * Unit test logic Phase 6 — Movement & Presentation + Demo Mode (chạy bằng Node,
 * không cần trình duyệt, không cần test runner).
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npx tsc scripts/phase6-logic-test.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --strict --skipLibCheck --outDir .tmp-p6test
 *   '{"type":"commonjs"}' | Out-File -FilePath .tmp-p6test\package.json -Encoding ascii
 *   node .tmp-p6test/scripts/phase6-logic-test.js
 *   rmdir /s /q .tmp-p6test
 *
 * Test dùng DỮ LIỆU REGISTRY THẬT (MODEL_DEFINITIONS) + logic thuần
 * (ModelMovementController, PresentationRunner, DemoRunner, validateAssemblyState)
 * + port giả ghi lại lời gọi — không mock logic di chuyển/kịch bản/validation.
 * Lỗi nào cũng throw → exit code khác 0; pass hết in "ALL PHASE 6 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import {
  clampToBounds,
  directionDelta,
  MODEL_MOVE_BOUNDS,
  ModelMovementController,
  MOVE_STEP,
  type MovementPort,
} from '../src/modules/modelMovement';
import {
  buildPresentationScript,
  describeRunAnimation,
  PresentationRunner,
  type PresentationPort,
  type PresentationStep,
} from '../src/modules/presentationMode';
import {
  buildDemoScript,
  buildRobotDemoScript,
  demoAssembledIds,
  DemoRunner,
  type DemoAction,
  type DemoActionResult,
  type DemoPort,
  type DemoStep,
} from '../src/modules/demoMode';
import { validateAssemblyState, type ComponentLiveState } from '../src/modules/assemblyValidation';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defOf(modelId: ModelId) {
  const def = MODEL_DEFINITIONS.find((d) => d.id === modelId);
  if (!def) throw new Error(`Không có mô hình ${modelId}`);
  return def;
}

/** Port di chuyển giả: giữ vị trí mô hình + từng linh kiện trong bộ nhớ. */
function makeMovementPort(): MovementPort & {
  modelPosition: Vec3;
  components: Map<string, Vec3>;
  resetCalls: number;
} {
  const port = {
    modelPosition: [0, 0, 0] as Vec3,
    components: new Map<string, Vec3>(),
    resetCalls: 0,
    getModelPosition(): Vec3 {
      return [...this.modelPosition] as Vec3;
    },
    setModelPosition(position: Vec3): void {
      this.modelPosition = [...position] as Vec3;
    },
    getComponentPosition(componentId: string): Vec3 | null {
      const p = this.components.get(componentId);
      return p ? ([...p] as Vec3) : null;
    },
    setComponentPosition(componentId: string, position: Vec3): boolean {
      if (!this.components.has(componentId)) return false;
      this.components.set(componentId, [...position] as Vec3);
      return true;
    },
    resetModelTransform(): void {
      this.resetCalls++;
      this.modelPosition = [0, 0, 0];
    },
  };
  return port;
}

async function main(): Promise<void> {
  // ================= 1. Di chuyển mô hình: 6 hướng + bước 0,5 =================
  const port = makeMovementPort();
  const movement = new ModelMovementController(port);
  check('MOVE_STEP = 0,5 (khớp lệnh giọng nói Phase 4)', MOVE_STEP === 0.5);
  check('forward: z −0,5', JSON.stringify(movement.moveModel('forward').position) === JSON.stringify([0, 0, -0.5]));
  check('back: z +0,5 (về 0)', JSON.stringify(movement.moveModel('back').position) === JSON.stringify([0, 0, 0]));
  check('left: x −0,5', JSON.stringify(movement.moveModel('left').position) === JSON.stringify([-0.5, 0, 0]));
  check('right: x +0,5 (về 0)', JSON.stringify(movement.moveModel('right').position) === JSON.stringify([0, 0, 0]));
  check('up: y +0,5', JSON.stringify(movement.moveModel('up').position) === JSON.stringify([0, 0.5, 0]));
  check('down: y −0,5 (về 0)', JSON.stringify(movement.moveModel('down').position) === JSON.stringify([0, 0, 0]));
  check(
    'directionDelta khớp 6 hướng',
    JSON.stringify(directionDelta('forward')) === JSON.stringify([0, 0, -0.5]) &&
      JSON.stringify(directionDelta('back')) === JSON.stringify([0, 0, 0.5]) &&
      JSON.stringify(directionDelta('left')) === JSON.stringify([-0.5, 0, 0]) &&
      JSON.stringify(directionDelta('right')) === JSON.stringify([0.5, 0, 0]) &&
      JSON.stringify(directionDelta('up')) === JSON.stringify([0, 0.5, 0]) &&
      JSON.stringify(directionDelta('down')) === JSON.stringify([0, -0.5, 0]),
  );

  // ================= 2. Giới hạn vị trí (kẹp, không dời ra khỏi tầm nhìn) =================
  const clampRight = movement.moveModel('right', 20);
  check('di chuyển phải 20 bước → kẹp tại x=4, clamped=true', clampRight.position[0] === 4 && clampRight.clamped === true, JSON.stringify(clampRight.position));
  const clampDown = movement.moveModel('down', 20);
  check('di chuyển xuống 20 bước → kẹp tại y=−1, clamped=true', clampDown.position[1] === -1 && clampDown.clamped === true, JSON.stringify(clampDown.position));
  check(
    'clampToBounds trực tiếp: z vượt → kẹp ±4',
    clampToBounds([0, 0, 9], MODEL_MOVE_BOUNDS).position[2] === 4 &&
      clampToBounds([0, 0, 9], MODEL_MOVE_BOUNDS).clamped === true,
  );
  movement.reset();
  check('reset: về (0,0,0) + gọi resetModelTransform', JSON.stringify(movement.getModelPosition()) === JSON.stringify([0, 0, 0]) && port.resetCalls === 1);

  // ================= 3. Di chuyển linh kiện riêng (mô hình đứng yên) =================
  const cpuSpec = defOf('pc').specs.find((s) => s.id === 'pc-cpu');
  if (!cpuSpec) throw new Error('Không có pc-cpu');
  port.components.set('pc-cpu', [...cpuSpec.position] as Vec3);
  const beforeModel = movement.getModelPosition();
  const compResult = movement.moveComponent('pc-cpu', 'right');
  check(
    'moveComponent CPU sang phải 0,5 — mô hình đứng yên',
    compResult !== null && compResult.ok === true &&
      Math.abs((compResult.position[0] ?? 0) - (cpuSpec.position[0] + 0.5)) < 1e-9 &&
      JSON.stringify(movement.getModelPosition()) === JSON.stringify(beforeModel),
    JSON.stringify(compResult),
  );
  check('moveComponent linh kiện không tồn tại → null', movement.moveComponent('khong-co', 'right') === null);
  const compClamp = movement.moveComponent('pc-cpu', 'up', 20);
  check('linh kiện lên 20 bước → kẹp y=4', compClamp !== null && compClamp.position[1] === 4 && compClamp.clamped === true);

  // ================= 4. Di chuyển liên tục: bắt đầu / tick / dừng ngay =================
  movement.reset();
  check('chưa chạy liên tục → isMoving false', movement.isMoving() === false);
  check('startContinuous forward → true', movement.startContinuous('forward') === true);
  check('startContinuous lần 2 khi đang chạy → false', movement.startContinuous('back') === false);
  movement.tick();
  movement.tick();
  check('tick ×3 (1 lúc start + 2 tay) → z=−1,5', movement.getModelPosition()[2] === -1.5, JSON.stringify(movement.getModelPosition()));
  check('stop() khi đang chạy → true + isMoving false', movement.stop() === true && movement.isMoving() === false);
  check('stop() khi không chạy → false', movement.stop() === false);

  // ================= 5. Phân biệt camera / mô hình / linh kiện =================
  movement.reset();
  movement.moveModel('forward');
  check(
    'sau moveModel: mô tả ghi rõ MÔ HÌNH (không phải camera)',
    movement.describeLastMovement().includes('MÔ HÌNH') && !movement.describeLastMovement().includes('CAMERA'),
    movement.describeLastMovement(),
  );
  movement.moveComponent('pc-cpu', 'left');
  check(
    'sau moveComponent: mô tả ghi rõ LINH KIỆN + id',
    movement.describeLastMovement().includes('LINH KIỆN') && movement.describeLastMovement().includes('pc-cpu'),
    movement.describeLastMovement(),
  );
  movement.noteCameraMovement('left');
  check(
    'sau noteCameraMovement: mô tả ghi rõ CAMERA + mô hình đứng yên',
    movement.describeLastMovement().includes('CAMERA') && movement.describeLastMovement().includes('mô hình đứng yên'),
    movement.describeLastMovement(),
  );
  const fresh = new ModelMovementController(makeMovementPort());
  check(
    'chưa di chuyển gì: mô tả "đang đứng yên"',
    fresh.describeLastMovement().includes('đang đứng yên'),
    fresh.describeLastMovement(),
  );

  // ================= 6. Kịch bản trình diễn 8 bước (dữ liệu registry thật) =================
  for (const def of MODEL_DEFINITIONS) {
    const script = buildPresentationScript(def);
    const phases = script.map((s) => s.phaseIndex);
    check(
      `${def.id}: kịch bản đủ 8 bước lớn, đúng thứ tự 1→8`,
      phases[0] === 1 && phases[phases.length - 1] === 8 && phases.every((p, i) => i === 0 || p >= phases[i - 1]),
      phases.join(','),
    );
    check(
      `${def.id}: tổng bước hiển thị = 7 + số linh kiện (${script.length})`,
      script.length === 7 + def.specs.length,
      `nhận ${script.length}, kỳ vọng ${7 + def.specs.length}`,
    );
    const highlights = script.filter((s) => s.phase === 'highlight');
    check(
      `${def.id}: highlight đủ ${def.specs.length} linh kiện theo assemblyOrder`,
      highlights.length === def.specs.length &&
        highlights.every((h, i) => h.subIndex === i + 1 && h.subTotal === def.specs.length),
    );
    check(
      `${def.id}: caption highlight chứa tên + mô tả linh kiện`,
      highlights.every((h) => {
        const spec = def.specs.find((s) => s.id === h.componentId);
        return !!spec && h.caption.includes(spec.displayName) && h.caption.includes(spec.description);
      }),
    );
  }
  check('mô tả animation tàu chứa 350 km/h', describeRunAnimation('train').includes('350'));
  check('mô tả animation robot chứa khớp vai', describeRunAnimation('robot').includes('khớp vai'));
  check('mô tả animation PC chứa quạt', describeRunAnimation('pc').includes('Quạt'));
  check('mô tả animation cầu chứa trình tự', describeRunAnimation('bridge').includes('trình tự'));

  // ================= 7. Runner: chạy đúng thứ tự, hoàn thiện thật, dừng giữa chừng =================
  const calls: string[] = [];
  const glowState = { on: false };
  let validateValid = true;
  const fakePresPort: PresentationPort = {
    showOverview: () => {
      calls.push('overview');
    },
    setAutoRotate: (on) => {
      calls.push(on ? 'autorotate-on' : 'autorotate-off');
    },
    explode: async () => {
      calls.push('explode');
    },
    assemble: async () => {
      calls.push('assemble');
    },
    highlightComponent: (id) => {
      calls.push(`highlight:${id ?? 'null'}`);
    },
    focusComponent: (id) => {
      calls.push(`focus:${id}`);
    },
    showConnections: (on) => {
      calls.push(on ? 'connections-on' : 'connections-off');
    },
    validateAssembly: () => ({ valid: validateValid, percent: validateValid ? 100 : 86, wrongCount: validateValid ? 0 : 1, missingCount: 0 }),
    setCompletedGlow: (on) => {
      glowState.on = on;
      calls.push(on ? 'glow-on' : 'glow-off');
    },
    startAnimation: () => {
      calls.push('start-animation');
      return true;
    },
    stopAnimation: () => {
      calls.push('stop-animation');
    },
    setCaption: (text) => {
      calls.push(`caption:${text.slice(0, 12)}`);
    },
  };
  const robotScript = buildPresentationScript(defOf('robot'));
  const runner = new PresentationRunner(fakePresPort);
  runner.load(robotScript);
  check('runner load: status idle, 20 bước (robot 13 linh kiện: 7 bước chung + 13 highlight)', runner.getStatus() === 'idle' && runner.getTotalSteps() === 20);
  await runner.start();
  check('runner start: bước 1 overview, đã gọi showOverview', runner.getCurrentIndex() === 0 && calls.includes('overview'));
  await runner.next();
  check('runner next: bước 2 rotate, autorotate bật', runner.getCurrentIndex() === 1 && calls.includes('autorotate-on'));
  await runner.next();
  check('runner next: bước 3 explode', runner.getCurrentIndex() === 2 && calls.includes('explode'));
  await runner.next();
  check(
    'runner next: bước 4 highlight linh kiện đầu tiên (đế robot, order 0)',
    runner.getCurrentIndex() === 3 &&
      runner.getCurrentStep()?.componentId === 'robot-base' &&
      calls.includes('highlight:robot-base'),
    runner.getCurrentStep()?.componentId ?? 'null',
  );
  // Chạy hết 12 highlight còn lại + sang connections (13 lần next từ highlight đầu).
  for (let i = 0; i < 13; i++) await runner.next();
  check('sau 13 highlight: tới bước connections, đã hiện connection markers', runner.getCurrentStep()?.phase === 'connections' && calls.includes('connections-on'));
  await runner.next();
  check('bước assemble: đã gọi assemble + ẩn connection', runner.getCurrentStep()?.phase === 'assemble' && calls.includes('assemble') && calls.includes('connections-off'));
  await runner.next();
  check(
    'bước complete (validation đạt): phát sáng xanh dương',
    runner.getCurrentStep()?.phase === 'complete' && glowState.on === true && calls.includes('glow-on'),
  );
  await runner.next();
  check('bước run: đã gọi start-animation', runner.getCurrentStep()?.phase === 'run' && calls.includes('start-animation'));
  check('next() ở bước cuối → false + status finished', (await runner.next()) === false && runner.getStatus() === 'finished');
  check('previous() từ cuối → về bước complete', (await runner.previous()) === true && runner.getCurrentStep()?.phase === 'complete');

  // Runner dừng giữa chừng + hoàn thiện KHÔNG đạt thì không phát sáng.
  const calls2: string[] = [];
  const glowState2 = { on: false };
  validateValid = false;
  const fakePort2: PresentationPort = {
    ...fakePresPort,
    validateAssembly: () => ({ valid: false, percent: 86, wrongCount: 1, missingCount: 0 }),
    setCompletedGlow: (on) => {
      glowState2.on = on;
      calls2.push(on ? 'glow-on' : 'glow-off');
    },
    setCaption: (text) => {
      calls2.push(`caption:${text.slice(0, 12)}`);
    },
    startAnimation: () => {
      calls2.push('start-animation');
      return true;
    },
    stopAnimation: () => {
      calls2.push('stop-animation');
    },
  };
  const runner2 = new PresentationRunner(fakePort2);
  runner2.load(robotScript);
  await runner2.start();
  // Nhảy thẳng tới bước complete bằng next() liên tục.
  while (runner2.getCurrentStep()?.phase !== 'complete' && runner2.getStatus() !== 'finished') {
    await runner2.next();
  }
  check(
    'bước complete (validation KHÔNG đạt): KHÔNG phát sáng (trung thực, không giả hoàn thiện)',
    glowState2.on === false && !calls2.includes('glow-on'),
  );
  runner2.stop();
  check(
    'runner stop(): status idle + tắt autorotate/connection/animation',
    runner2.getStatus() === 'idle' && calls2.includes('stop-animation'),
  );

  // Tự chạy: startAuto → chạy, pause → dừng, resume → chạy tiếp.
  const runner3 = new PresentationRunner(fakePresPort);
  runner3.load(buildPresentationScript(defOf('pc')));
  runner3.startAuto(30);
  await sleep(80);
  check('startAuto: đang tự chạy + đã sang bước sau bước 1', runner3.isAutoRunning() === true && runner3.getCurrentIndex() >= 1, `index=${runner3.getCurrentIndex()}`);
  runner3.pauseAuto();
  const pausedIndex = runner3.getCurrentIndex();
  check('pauseAuto: hết tự chạy + status paused', runner3.isAutoRunning() === false && runner3.getStatus() === 'paused');
  await sleep(90);
  check('đã pause: không tự sang bước nữa', runner3.getCurrentIndex() === pausedIndex);
  runner3.resumeAuto(30);
  check('resumeAuto: tự chạy trở lại', runner3.isAutoRunning() === true);
  runner3.stop();
  check('stop() sau auto: hết tự chạy, status idle', runner3.isAutoRunning() === false && runner3.getStatus() === 'idle');

  // ================= 8. Kịch bản demo: robot 10 bước, PC/tàu/cầu 6 bước =================
  const robotDemo = buildRobotDemoScript();
  check('kịch bản robot đúng 10 bước (§28)', robotDemo.length === 10, `nhận ${robotDemo.length}`);
  check('robot bước 1 mở thư viện, bước 2 chọn robot', robotDemo[0].actions.some((a) => a.kind === 'open-library') && robotDemo[1].actions.some((a) => a.kind === 'open-model' && a.modelId === 'robot'));
  check(
    'robot bước 4 nói "Xoay mô hình 360 độ", bước 5 nói "Chọn cánh tay robot"',
    robotDemo[3].actions.some((a) => a.kind === 'voice' && a.text === 'Xoay mô hình 360 độ') &&
      robotDemo[4].actions.some((a) => a.kind === 'voice' && a.text === 'Chọn cánh tay robot'),
  );
  check(
    'robot bước 6 kiểm tra highlight khớp vai',
    robotDemo[5].actions.some((a) => a.kind === 'verify-selected' && a.componentId === 'robot-shoulder'),
  );
  check(
    'robot bước 8 lắp ráp rồi cố tình lắp sai bàn tay phải',
    robotDemo[7].actions.some((a) => a.kind === 'assemble-all') &&
      robotDemo[7].actions.some((a) => a.kind === 'misplace' && a.componentId === 'robot-gripper'),
  );
  check(
    'robot bước 9 kiểm tra (mong đợi lỗi) rồi sửa bàn tay phải vào đúng connector',
    robotDemo[8].expectFailure === true &&
      robotDemo[8].actions.some((a) => a.kind === 'validate') &&
      robotDemo[8].actions.some((a) => a.kind === 'snap' && a.componentId === 'robot-gripper'),
  );
  check(
    'robot bước 10 hoàn thiện → trình chiếu → tự chạy',
    robotDemo[9].actions.some((a) => a.kind === 'complete') &&
      robotDemo[9].actions.some((a) => a.kind === 'enter-presentation') &&
      robotDemo[9].actions.some((a) => a.kind === 'start-presentation-auto'),
  );
  for (const modelId of ['pc', 'train', 'bridge'] as const) {
    check(`kịch bản ${modelId} đúng 6 bước`, buildDemoScript(modelId).length === 6);
  }
  check(
    'trạng thái demo robot: bệ, hai chân, khung chậu, thân đã lắp; đầu và tay chưa lắp',
    JSON.stringify(demoAssembledIds('robot')) === JSON.stringify(['robot-base', 'robot-leg-right', 'robot-leg-left', 'robot-pelvis', 'robot-torso']),
  );
  check(
    'trạng thái demo tàu: ray + 6 bogie đã lắp',
    demoAssembledIds('train').length === 7 && demoAssembledIds('train').includes('train-track'),
  );

  // ================= 9. Demo runner robot: chạy đủ 10 bước, lắp sai → lỗi → sửa → hoàn thiện =================
  const demoCalls: string[] = [];
  let demoMisplaced = false;
  const fakeDemoPort: DemoPort = {
    execute: async (action: DemoAction): Promise<DemoActionResult> => {
      demoCalls.push(action.kind + ('componentId' in action ? `:${action.componentId}` : '') + ('text' in action ? `:${action.text}` : ''));
      switch (action.kind) {
        case 'validate':
          return demoMisplaced
            ? { ok: false, message: 'Kiểm tra: 86% — 1 sai (bàn tay phải sai vị trí).' }
            : { ok: true, message: 'Kiểm tra: ĐẠT 100%.' };
        case 'misplace':
          demoMisplaced = true;
          return { ok: true, message: 'Đã cố tình đặt sai vị trí.' };
        case 'snap':
          demoMisplaced = false;
          return { ok: true, message: 'Đã lắp vào đúng connector.' };
        case 'verify-selected':
          return { ok: true, message: 'Đang chọn đúng khớp vai.' };
        case 'complete':
          return demoMisplaced
            ? { ok: false, message: 'Chưa hoàn thiện được.' }
            : { ok: true, message: 'Đã hoàn thiện mô hình Robot.' };
        default:
          return { ok: true, message: 'ok' };
      }
    },
  };
  const demoRunner = new DemoRunner(fakeDemoPort);
  demoRunner.load(robotDemo);
  await demoRunner.start(5);
  check('demo robot chạy xong: status finished', demoRunner.getStatus() === 'finished', demoRunner.getStatus());
  check(
    'demo robot: đủ 10 bước, kết quả đều ok (kể cả bước 9 mong đợi lỗi validation)',
    demoRunner.getResults().length === 10 && demoRunner.getResults().every((r) => r.ok),
    JSON.stringify(demoRunner.getResults().map((r) => r.ok)),
  );
  const expectedOrder = ['prepare', 'open-library', 'open-model', 'apply-demo-state', 'rotate-model', 'zoom-model', 'voice:Xoay mô hình 360 độ', 'voice:Chọn cánh tay robot', 'verify-selected:robot-shoulder', 'voice:Phóng to bộ phận này', 'open-assembly', 'assemble-all', 'misplace:robot-gripper', 'validate', 'snap:robot-gripper', 'complete', 'enter-presentation', 'start-presentation-auto'];
  check(
    'demo robot: thứ tự action đúng kịch bản §28',
    JSON.stringify(demoCalls) === JSON.stringify(expectedOrder),
    demoCalls.join(' | '),
  );
  check(
    'demo robot: bước 9 validate trả lỗi (lắp sai) nhưng bước vẫn ok nhờ expectFailure',
    demoRunner.getResults()[8].ok === true && demoRunner.getResults()[8].messages.some((m) => m.includes('86%')),
    JSON.stringify(demoRunner.getResults()[8]),
  );

  // ================= 10. Demo dừng giữa chừng + bước thất bại thật thì dừng =================
  const slowPort: DemoPort = {
    execute: async (): Promise<DemoActionResult> => {
      await sleep(30);
      return { ok: true, message: 'ok' };
    },
  };
  const demoRunner2 = new DemoRunner(slowPort);
  demoRunner2.load(buildDemoScript('pc'));
  const startPromise = demoRunner2.start(5);
  await sleep(50);
  demoRunner2.stop();
  await startPromise;
  check('demo dừng giữa chừng: status stopped, chưa chạy hết 6 bước', demoRunner2.getStatus() === 'stopped' && demoRunner2.getResults().length < 6, `status=${demoRunner2.getStatus()}, steps=${demoRunner2.getResults().length}`);

  const failPort: DemoPort = {
    execute: async (action: DemoAction): Promise<DemoActionResult> => {
      if (action.kind === 'voice') return { ok: false, message: 'Lệnh giọng nói không hiểu.' };
      return { ok: true, message: 'ok' };
    },
  };
  const demoRunner3 = new DemoRunner(failPort);
  demoRunner3.load(buildDemoScript('pc'));
  await demoRunner3.start(5);
  check(
    'demo bước voice thất bại thật → status failed, dừng ngay (không chạy tiếp)',
    demoRunner3.getStatus() === 'failed' && demoRunner3.getResults().length < 6,
    `status=${demoRunner3.getStatus()}, steps=${demoRunner3.getResults().length}`,
  );

  // ================= 11. Validation thật: lắp sai bàn tay phải → báo lỗi → sửa → đạt =================
  const robotSpecs = defOf('robot').specs;
  function stateFor(spec: ComponentSpec, override?: Partial<ComponentLiveState>): ComponentLiveState {
    return {
      assembled: true,
      position: [...spec.position] as Vec3,
      rotation: [...spec.rotation] as Vec3,
      ...override,
    };
  }
  const allOk = new Map<string, ComponentLiveState>();
  for (const spec of robotSpecs) allOk.set(spec.id, stateFor(spec));
  const reportOk = validateAssemblyState('robot', 'Robot', robotSpecs, allOk);
  check('validation robot lắp đủ đúng: valid + 100%', reportOk.valid === true && reportOk.percent === 100);
  const gripperSpec = robotSpecs.find((s) => s.id === 'robot-gripper');
  if (!gripperSpec) throw new Error('Không có robot-gripper');
  const misplaced = new Map<string, ComponentLiveState>();
  for (const spec of robotSpecs) {
    misplaced.set(
      spec.id,
      spec.id === 'robot-gripper'
        ? stateFor(spec, { position: [3.2, 2.1, -1.4] })
        : stateFor(spec),
    );
  }
  const reportBad = validateAssemblyState('robot', 'Robot', robotSpecs, misplaced);
  check(
    'validation sau khi lắp sai bàn tay phải: invalid + gripper WRONG_POSITION',
    reportBad.valid === false &&
      reportBad.items.some((i) => i.componentId === 'robot-gripper' && i.issues.some((issue) => issue.code === 'WRONG_POSITION')),
    JSON.stringify(reportBad.items.find((i) => i.componentId === 'robot-gripper')?.issues),
  );
  // Sửa: lắp lại đúng vị trí đích (như action snap trong demo) → đạt lại.
  const fixed = new Map<string, ComponentLiveState>();
  for (const spec of robotSpecs) fixed.set(spec.id, stateFor(spec));
  const reportFixed = validateAssemblyState('robot', 'Robot', robotSpecs, fixed);
  check('validation sau khi sửa bàn tay phải: valid + 100% (demo hoàn thiện được)', reportFixed.valid === true && reportFixed.percent === 100);

  // ================= 12. Kịch bản demo cho mọi mô hình đều có bước hoàn thiện + trình chiếu =================
  for (const modelId of ['robot', 'pc', 'train', 'bridge'] as const) {
    const script = buildDemoScript(modelId);
    const last = script[script.length - 1];
    check(
      `demo ${modelId}: bước cuối hoàn thiện → trình chiếu → tự chạy`,
      last.actions.some((a) => a.kind === 'complete') &&
        last.actions.some((a) => a.kind === 'enter-presentation') &&
        last.actions.some((a) => a.kind === 'start-presentation-auto'),
    );
    check(
      `demo ${modelId}: mọi bước đều có nhãn + ghi chú`,
      script.every((s: DemoStep) => s.label.length > 0 && s.note.length > 0),
    );
  }
  // buildPresentationScript: mọi bước đều có caption (không bước trống).
  const trainScript: PresentationStep[] = buildPresentationScript(defOf('train'));
  check(
    'kịch bản tàu: mọi bước đều có caption',
    trainScript.every((s) => s.caption.length > 0),
  );

  console.log(`\nALL PHASE 6 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exit(1);
});
