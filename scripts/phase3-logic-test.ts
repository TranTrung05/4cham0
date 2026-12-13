/**
 * Unit test logic Phase 3 — Smart Snap + Assembly Validation (chạy bằng Node, không
 * cần trình duyệt, không cần test runner).
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npx tsc scripts/phase3-logic-test.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --skipLibCheck --outDir .tmp-p3test
 *   node .tmp-p3test/scripts/phase3-logic-test.js
 *   rmdir /s /q .tmp-p3test
 *
 * Test dùng DỮ LIỆU REGISTRY THẬT (MODEL_DEFINITIONS) + trạng thái giả lập
 * (vị trí/góc đọc từ group), không mock logic snap/validation. Lỗi nào cũng throw
 * → exit code khác 0; pass hết in "ALL PHASE 3 LOGIC TESTS PASSED".
 */
import type { ComponentSpec, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { evaluateSnap, getPrerequisites, SNAP_DISTANCE } from '../src/modules/smartSnap';
import { validateAssemblyState, type ComponentLiveState } from '../src/modules/assemblyValidation';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function stateFor(spec: ComponentSpec, override?: Partial<ComponentLiveState>): ComponentLiveState {
  return {
    assembled: true,
    position: [...spec.position] as Vec3,
    rotation: [...spec.rotation] as Vec3,
    ...override,
  };
}

function statesFor(specs: ComponentSpec[], excludeIds: string[] = []): Map<string, ComponentLiveState> {
  const map = new Map<string, ComponentLiveState>();
  for (const spec of specs) {
    if (excludeIds.includes(spec.id)) continue;
    map.set(spec.id, stateFor(spec));
  }
  return map;
}

function assembledAll(specs: ComponentSpec[]): Set<string> {
  return new Set(specs.map((s) => s.id));
}

function main(): void {
  // 1. Ngưỡng hút kế thừa scene-dragon.js.
  check('SNAP_DISTANCE = 0.58 (kế thừa scene-dragon.js)', SNAP_DISTANCE === 0.58);

  // 2. Mọi linh kiện đều có assemblyOrder (quy tắc thứ tự mã hóa trong registry).
  for (const def of MODEL_DEFINITIONS) {
    for (const spec of def.specs) {
      check(
        `${spec.id} có assemblyOrder`,
        typeof spec.assemblyOrder === 'number' && spec.assemblyOrder >= 0,
      );
    }
    const foundations = def.specs.filter((s) => s.assemblyOrder === 0);
    check(`${def.id} có ít nhất 1 linh kiện nền (order 0)`, foundations.length >= 1);
  }

  // 3. Snap đúng khi ở đúng vị trí + đúng góc + đủ điều kiện tiên quyết (mọi linh kiện).
  for (const def of MODEL_DEFINITIONS) {
    for (const spec of def.specs) {
      const result = evaluateSnap(spec, spec.position, spec.rotation, def.specs, assembledAll(def.specs));
      check(
        `snap đúng: ${spec.id} tại đích`,
        result.status === 'snap',
        `nhận ${result.status}: ${result.reason}`,
      );
    }
  }

  // 4. Thiếu điều kiện tiên quyết → wrong-order (không snap sai).
  for (const def of MODEL_DEFINITIONS) {
    for (const spec of def.specs) {
      const prereq = getPrerequisites(spec, def.specs);
      if (prereq.length === 0) continue;
      const assembled = assembledAll(def.specs);
      assembled.delete(prereq[0].id);
      const result = evaluateSnap(spec, spec.position, spec.rotation, def.specs, assembled);
      check(
        `wrong-order: ${spec.id} thiếu ${prereq[0].id}`,
        result.status === 'wrong-order' && result.missingPrerequisites.includes(prereq[0].displayName),
        `nhận ${result.status}`,
      );
    }
  }

  // 5. Xoay lệch 90° tại đúng vị trí → wrong-orientation (không snap).
  const pcCpu = MODEL_DEFINITIONS.find((d) => d.id === 'pc')!.specs.find((s) => s.id === 'pc-cpu')!;
  const pcSpecs = MODEL_DEFINITIONS.find((d) => d.id === 'pc')!.specs;
  const rotated: Vec3 = [pcCpu.rotation[0], pcCpu.rotation[1] + Math.PI / 2, pcCpu.rotation[2]];
  const rotResult = evaluateSnap(pcCpu, pcCpu.position, rotated, pcSpecs, assembledAll(pcSpecs));
  check('wrong-orientation: CPU xoay 90°', rotResult.status === 'wrong-orientation', `nhận ${rotResult.status}`);

  // 6. Kéo tới đích của linh kiện khác → wrong-target (không gắn sai).
  const pcGpu = pcSpecs.find((s) => s.id === 'pc-gpu')!;
  const wrongTarget = evaluateSnap(pcCpu, pcGpu.position, pcCpu.rotation, pcSpecs, assembledAll(pcSpecs));
  check(
    'wrong-target: CPU kéo tới đích GPU',
    wrongTarget.status === 'wrong-target' && wrongTarget.wrongTargetId === 'pc-gpu',
    `nhận ${wrongTarget.status}`,
  );
  const robotSpecs = MODEL_DEFINITIONS.find((d) => d.id === 'robot')!.specs;
  const gripper = robotSpecs.find((s) => s.id === 'robot-gripper')!;
  const forearm = robotSpecs.find((s) => s.id === 'robot-elbow')!;
  const wrongTarget2 = evaluateSnap(gripper, forearm.position, gripper.rotation, robotSpecs, assembledAll(robotSpecs));
  check(
    'wrong-target: bàn tay kéo tới đích cẳng tay (đích cách 0,42 < 0,58)',
    wrongTarget2.status === 'wrong-target' && wrongTarget2.wrongTargetId === 'robot-elbow',
    `nhận ${wrongTarget2.status}`,
  );

  // 7. Xa mọi đích → none.
  const far = evaluateSnap(pcCpu, [5, 5, 5], pcCpu.rotation, pcSpecs, assembledAll(pcSpecs));
  check('none: CPU ở xa mọi đích', far.status === 'none', `nhận ${far.status}`);

  // 8. Validation: lắp đủ đúng → 100%, valid.
  for (const def of MODEL_DEFINITIONS) {
    const report = validateAssemblyState(def.id, def.displayName, def.specs, statesFor(def.specs));
    check(
      `validation 100%: ${def.id}`,
      report.valid && report.percent === 100 && report.correctCount === def.specs.length,
      `nhận ${report.percent}% valid=${report.valid}`,
    );
  }

  // 9. Validation: thiếu 1 linh kiện → missing + % giảm + không valid + có hướng dẫn sửa.
  const trainDef = MODEL_DEFINITIONS.find((d) => d.id === 'train')!;
  const missingStates = statesFor(trainDef.specs, ['train-panto']);
  const missingReport = validateAssemblyState(trainDef.id, trainDef.displayName, trainDef.specs, missingStates);
  const pantoItem = missingReport.items.find((i) => i.componentId === 'train-panto')!;
  check('validation thiếu: panto = missing', pantoItem.status === 'missing');
  check('validation thiếu: missingCount = 1', missingReport.missingCount === 1);
  check('validation thiếu: không valid', missingReport.valid === false);
  check(
    'validation thiếu: có hướng dẫn sửa',
    pantoItem.issues.length === 1 && pantoItem.issues[0].code === 'MISSING' && pantoItem.issues[0].fix.length > 10,
  );
  check(
    'validation thiếu: percent = 12/13',
    missingReport.percent === Math.round((12 / 13) * 100),
    `nhận ${missingReport.percent}%`,
  );

  // 10. Validation: sai vị trí → WRONG_POSITION.
  const wrongPosStates = statesFor(trainDef.specs);
  const nose = trainDef.specs.find((s) => s.id === 'train-nose')!;
  wrongPosStates.set('train-nose', stateFor(nose, { position: [nose.position[0] + 0.3, 0, 0] }));
  const wrongPosReport = validateAssemblyState(trainDef.id, trainDef.displayName, trainDef.specs, wrongPosStates);
  const noseItem = wrongPosReport.items.find((i) => i.componentId === 'train-nose')!;
  check(
    'validation sai vị trí: mũi tàu lệch 0,30 → wrong',
    noseItem.status === 'wrong' && noseItem.issues.some((i) => i.code === 'WRONG_POSITION'),
  );

  // 11. Validation: sai góc xoay → WRONG_ROTATION.
  const pcDef = MODEL_DEFINITIONS.find((d) => d.id === 'pc')!;
  const wrongRotStates = statesFor(pcDef.specs);
  const cooler = pcDef.specs.find((s) => s.id === 'pc-cooler')!;
  wrongRotStates.set('pc-cooler', stateFor(cooler, { rotation: [0, 0, 0] }));
  const wrongRotReport = validateAssemblyState(pcDef.id, pcDef.displayName, pcDef.specs, wrongRotStates);
  const coolerItem = wrongRotReport.items.find((i) => i.componentId === 'pc-cooler')!;
  check(
    'validation sai góc: tản nhiệt xoay sai → wrong',
    coolerItem.status === 'wrong' && coolerItem.issues.some((i) => i.code === 'WRONG_ROTATION'),
  );

  // 12. Validation: sai thứ tự — lắp mũi tàu khi toa đầu chưa lắp → WRONG_ORDER.
  const wrongOrderStates = statesFor(trainDef.specs, ['train-head']);
  const wrongOrderReport = validateAssemblyState(trainDef.id, trainDef.displayName, trainDef.specs, wrongOrderStates);
  const noseOrderItem = wrongOrderReport.items.find((i) => i.componentId === 'train-nose')!;
  check(
    'validation sai thứ tự: mũi tàu khi thiếu toa đầu',
    noseOrderItem.status === 'wrong' && noseOrderItem.issues.some((i) => i.code === 'WRONG_ORDER'),
    `nhận ${noseOrderItem.issues.map((i) => i.code).join(',')}`,
  );

  // 13. Validation: kết nối không hợp lệ — toa đầu đúng nhưng toa giữa sai vị trí.
  const invalidConnStates = statesFor(trainDef.specs);
  const mid = trainDef.specs.find((s) => s.id === 'train-mid')!;
  invalidConnStates.set('train-mid', stateFor(mid, { position: [mid.position[0] + 0.3, 0, 0] }));
  const invalidReport = validateAssemblyState(trainDef.id, trainDef.displayName, trainDef.specs, invalidConnStates);
  const headItem = invalidReport.items.find((i) => i.componentId === 'train-head')!;
  check(
    'validation kết nối: toa đầu đúng nhưng toa giữa lệch → INVALID_CONNECTION',
    headItem.status === 'wrong' && headItem.issues.some((i) => i.code === 'INVALID_CONNECTION'),
    `nhận ${headItem.issues.map((i) => i.code).join(',')}`,
  );

  console.log(`\nALL PHASE 3 LOGIC TESTS PASSED (${passed} checks).`);
}

main();
