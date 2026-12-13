/**
 * Unit test logic Phase 17 — mô hình robot hình người, Cầu Rồng và PC dựng lại:
 * 1. Dữ liệu mô hình nhất quán: id không trùng, connector trỏ đúng hai chiều, gọi
 *    được mọi linh kiện bằng tên hoặc bí danh, lắp theo assemblyOrder là xong.
 * 2. Hình học hợp lệ (không NaN), linh kiện raycast được, linh kiện không rơi xuống bàn.
 * 3. Vẫy chào: t = 0 đúng vị trí lắp; chi không rời khớp, không dãn dài.
 * 4. Tiến trình lưu từ bản mô hình cũ không làm mô hình mới mở ra dở dang.
 */
declare const process: { exit(code: number): never };
import * as THREE from 'three';
import { chamferBox } from '../src/core/partBuilder';
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { ROBOT_SPECS, robotWavePose } from '../src/models/robot';
import { parseVoiceCommand } from '../src/modules/intentParser';
import { assembledIdsToRestore } from '../src/modules/progressManager';
import { evaluateSnap } from '../src/modules/smartSnap';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function testModel(modelId: ModelId, count: number): void {
  const definition = MODEL_DEFINITIONS.find((d) => d.id === modelId)!;
  const specs: ComponentSpec[] = definition.specs;
  const ids = specs.map((s) => s.id);
  check(`${modelId}: ${count} linh kiện, id không trùng`, specs.length === count && new Set(ids).size === count);

  const oneWay = specs.flatMap((spec) =>
    spec.connectors.flatMap((conn) =>
      conn.compatibleWith
        .filter((id) => {
          const partner = specs.find((s) => s.id === id);
          return !partner?.connectors.some((c) => c.type === conn.type && c.compatibleWith.includes(spec.id));
        })
        .map((id) => `${conn.id} → ${id}`),
    ),
  );
  check(`${modelId}: connector khớp loại và trỏ hai chiều`, oneWay.length === 0, oneWay.join(', '));

  // Lắp lần lượt theo assemblyOrder, mỗi linh kiện phải snap được.
  const assembled = new Set<string>();
  for (const spec of [...specs].sort((a, b) => a.assemblyOrder - b.assemblyOrder)) {
    const result = evaluateSnap(spec, spec.position, spec.rotation, specs, assembled);
    check(`${modelId}: lắp ${spec.id} đúng thứ tự → snap`, result.status === 'snap', result.status);
    assembled.add(spec.id);
  }

  for (const spec of specs) {
    for (const phrase of [spec.displayName, ...spec.aliases]) {
      const parsed = parseVoiceCommand(`Chọn ${phrase}`, { currentModelId: modelId, selectedId: null });
      const got = parsed.kind === 'tool' ? parsed.call.componentId : parsed.kind;
      check(`${modelId}: nói “Chọn ${phrase}” → ${spec.id}`, got === spec.id, String(got));
    }
  }

  const model = definition.build();
  model.root.updateMatrixWorld(true);
  for (const { spec, group } of model.components) {
    let vertices = 0;
    let finite = true;
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
      const array = object.geometry.getAttribute('position').array as ArrayLike<number>;
      vertices += array.length / 3;
      for (let i = 0; i < array.length; i++) if (!Number.isFinite(array[i])) finite = false;
    });
    check(`${modelId}: hình học ${spec.id} hợp lệ`, finite && vertices > 0, `${vertices} đỉnh`);
    const box = new THREE.Box3().setFromObject(group);
    check(`${modelId}: ${spec.id} không lún xuống mặt bàn`, box.min.y > -0.02, box.min.y.toFixed(3));
    // Bắn tia từ nhiều điểm trên lưới của chính linh kiện: phải chọn trúng được.
    const size = box.getSize(new THREE.Vector3());
    const ray = new THREE.Raycaster();
    let hit = false;
    for (let i = 1; i < 24 && !hit; i++) {
      for (let j = 1; j < 24 && !hit; j++) {
        ray.set(
          new THREE.Vector3(box.min.x + (size.x * i) / 24, box.min.y + (size.y * j) / 24, box.max.z + 1),
          new THREE.Vector3(0, 0, -1),
        );
        hit = ray.intersectObject(group, true).some((h) => h.object instanceof THREE.Mesh);
      }
    }
    check(`${modelId}: chọn được ${spec.id} bằng raycast`, hit);
  }
}

function testWave(): void {
  const rest = new Map(ROBOT_SPECS.map((s) => [s.id, s]));
  for (const [id, pose] of robotWavePose(0)) {
    const spec = rest.get(id)!;
    check(`vẫy chào t=0: ${id} đúng vị trí lắp`, dist(pose.position, spec.position) < 1e-9 && pose.rotation.every((r) => Math.abs(r) < 1e-9));
  }
  let worst = 0;
  let handTop = 0;
  for (let t = 0; t < 12; t += 0.05) {
    const pose = robotWavePose(t);
    for (const prefix of ['robot-', 'robot-left-']) {
      const chain = ['shoulder', 'elbow', 'gripper'].map((n) => prefix + n);
      for (let i = 1; i < chain.length; i++) {
        // Điểm khớp tính theo chi phía trên phải trùng gốc của chi phía dưới.
        const parent = pose.get(chain[i - 1])!;
        const offset = new THREE.Vector3(...rest.get(chain[i])!.position)
          .sub(new THREE.Vector3(...rest.get(chain[i - 1])!.position))
          .applyEuler(new THREE.Euler(...parent.rotation))
          .add(new THREE.Vector3(...parent.position));
        worst = Math.max(worst, dist([offset.x, offset.y, offset.z], pose.get(chain[i])!.position));
      }
    }
    handTop = Math.max(handTop, pose.get('robot-gripper')!.position[1]);
  }
  check('vẫy chào: cẳng tay và bàn tay luôn dính khớp', worst < 1e-9, `lệch ${worst}`);
  check('vẫy chào: tay phải giơ cao hơn vai', handTop > rest.get('robot-shoulder')!.position[1] + 0.3, `${handTop}`);
}

function testOldRecord(): void {
  const ids = ROBOT_SPECS.map((s) => s.id);
  const old = ['robot-base', 'robot-torso', 'robot-shoulder', 'robot-elbow', 'robot-wrist', 'robot-gripper', 'robot-motor'];
  check('bản ghi robot cũ (7 linh kiện) → mở như lần đầu', assembledIdsToRestore({ assembledIds: old, total: 7 }, ids) === undefined);
  check('bản ghi có id lạ → mở như lần đầu', assembledIdsToRestore({ assembledIds: ['robot-wrist'], total: ids.length }, ids) === undefined);
  const current = assembledIdsToRestore({ assembledIds: ['robot-base'], total: ids.length }, ids);
  check('bản ghi đúng phiên bản → giữ nguyên tiến trình', current?.size === 1 && current.has('robot-base'));
}

function testChamfer(): void {
  // Góc vát lớn từng làm khối tự cắt và phình ra ngoài kích thước yêu cầu.
  const geometry = chamferBox(0.2, 0.2, 0.27, 0.06);
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  check('chamferBox giữ đúng kích thước', dist([size.x, size.y, size.z], [0.2, 0.2, 0.27]) < 1e-6);
  let inside = true;
  const pos = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    const outward = pos.getX(i) * normal.getX(i) + pos.getY(i) * normal.getY(i) + pos.getZ(i) * normal.getZ(i);
    if (outward <= 0) inside = false;
  }
  check('chamferBox lồi, mọi mặt hướng ra ngoài', inside);
}

try {
  testModel('robot', 13);
  testModel('bridge', 7);
  testModel('pc', 9);
  testWave();
  testOldRecord();
  testChamfer();
  console.log(`ALL PHASE 17 LOGIC TESTS PASSED (${passed} checks)`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
