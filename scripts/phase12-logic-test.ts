/**
 * Unit test logic Phase 12 — Magnetic auto-snap + Mode pill + Drawer policy:
 * 1. Magnetic Snap: socket tương thích được liệt kê đầy đủ, lực hút trong
 *    bán kính (lerp, không nhảy tức thời), thả trong ngưỡng snap thì khớp
 *    đúng vị trí, socket không tương thích thì KHÔNG hút (phản hồi đỏ).
 * 2. Mode pill: đổi chế độ đổi đúng nhãn/màu tiếng Việt, tiến độ lắp ráp
 *    cập nhật, hint bar đổi theo chế độ, tốc độ chỉ hiện khi tàu đang chạy.
 * 3. Drawer policy: chọn/kéo (chuột hay cử chỉ) KHÔNG mở drawer; nút
 *    "Chi tiết" / nhấn đúp / menu mới mở; nút Chi tiết chỉ bật khi có chọn.
 * Chạy bằng Node, không cần trình duyệt/camera. Dùng DỮ LIỆU REGISTRY THẬT
 * (MODEL_DEFINITIONS). Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 12 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
import type { ComponentSpec, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { evaluateSnap, SNAP_DISTANCE } from '../src/modules/smartSnap';
import {
  evaluateMagneticDrag,
  listCompatibleSockets,
  magneticPull,
  nearestCompatibleSocket,
  PULL_RADIUS,
  PULL_STRENGTH,
  SNAP_PULSE_DURATION_MS,
  SNAP_PULSE_MAX_SCALE,
  snapPulseScale,
} from '../src/modules/magneticSnap';
import {
  formatAssemblyProgress,
  getModeMeta,
  MODE_META,
  resolveAppMode,
  shouldShowSpeed,
  type AppMode,
} from '../src/modules/modeStatus';
import {
  isDetailsButtonEnabled,
  shouldOpenDrawerOn,
  type DrawerOpenTrigger,
} from '../src/modules/drawerPolicy';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function dist(a: Vec3, b: Vec3): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

/** Vị trí cách đích một khoảng d theo một hướng (giữ nguyên các trục còn lại). */
function offsetFromTarget(spec: ComponentSpec, d: number, dir: Vec3 = [1, 0, 0]): Vec3 {
  return [spec.position[0] + d * dir[0], spec.position[1] + d * dir[1], spec.position[2] + d * dir[2]];
}

const DIRS: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0],
  [0, -1, 0],
];

/**
 * Tìm một hướng kéo mà tại khoảng cách d, Smart Snap cho đúng trạng thái mong
 * muốn (bố cục tàu dày nên hướng +X có thể chạm vùng hút của linh kiện kề).
 */
function findPosFor(d: number, want: 'none' | 'snap'): Vec3 {
  for (const dir of DIRS) {
    const pos = offsetFromTarget(dragged, d, dir);
    const status = evaluateSnap(dragged, pos, dragged.rotation, trainSpecs, allAssembled).status;
    if (status === want) return pos;
  }
  throw new Error(`Không tìm được hướng kéo cho khoảng cách ${d} với trạng thái ${want}`);
}

const trainSpecs: ComponentSpec[] = MODEL_DEFINITIONS.find((d) => d.id === 'train')?.specs ?? [];
if (trainSpecs.length !== 13) throw new Error(`Kỳ vọng tàu có 13 linh kiện, nhận ${trainSpecs.length}`);
// Linh kiện tàu có đối tác nối (để test socket tương thích) — lấy linh kiện đầu tiên có partner.
const foundDragged = trainSpecs.find((s) => s.compatibleWith.length > 0);
if (!foundDragged) throw new Error('Không tìm thấy linh kiện tàu nào có compatibleWith');
// Đặt vị trí tách lớp đủ xa để linh kiện dùng trọn bán kính hút 1,6 (giới hạn theo quãng
// đường tách lớp được kiểm ở Phase 20).
const dragged: ComponentSpec = {
  ...foundDragged,
  scatteredPosition: [foundDragged.position[0], foundDragged.position[1] + 3, foundDragged.position[2]],
};
const allAssembled = new Set(trainSpecs.map((s) => s.id));

async function main(): Promise<void> {
  // ---------- 1. Magnetic Snap — socket tương thích ----------
  const sockets = listCompatibleSockets(dragged, dragged.position, trainSpecs);
  check(
    'magnetic: liệt kê được socket tương thích của linh kiện đang kéo',
    sockets.length > 0 && sockets.every((s) => s.partnerId !== dragged.id && s.distance >= 0),
    JSON.stringify(sockets.map((s) => s.partnerId)),
  );
  check(
    'magnetic: socket liệt kê theo thứ tự gần → xa',
    sockets.every((s, i) => i === 0 || s.distance >= sockets[i - 1].distance),
  );
  const nearest = nearestCompatibleSocket(dragged, dragged.position, trainSpecs);
  check(
    'magnetic: socket gần nhất trùng socket đầu danh sách',
    nearest !== null && nearest.partnerId === sockets[0].partnerId,
  );

  // ---------- 2. Magnetic Snap — lực hút trong bán kính ----------
  const pullPos = findPosFor(1.2, 'none'); // 0,9 < 1,2 < 1,6: ngoài snap, trong vùng hút (Phase 19)
  const pullEval = evaluateMagneticDrag(dragged, pullPos, dragged.rotation, trainSpecs, allAssembled);
  check('magnetic: ngoài ngưỡng snap thì Smart Snap trả none', pullEval.evaluation.status === 'none');
  check('magnetic: trong bán kính hút thì shouldPull=true', pullEval.shouldPull === true);
  check('magnetic: pullFactor dương, mạnh dần khi gần đích (Phase 19)', pullEval.pullFactor > 0 && pullEval.pullFactor < 0.65);
  check(
    'magnetic: pullTarget là vị trí đích của chính linh kiện',
    pullEval.pullTarget !== null && dist(pullEval.pullTarget, dragged.position) === 0,
  );
  const pulled = magneticPull(pullPos, dragged.position, PULL_STRENGTH);
  check(
    'magnetic: lerp kéo về phía đích (gần đích hơn vị trí cũ, không nhảy tới đích)',
    dist(pulled, dragged.position) < dist(pullPos, dragged.position) && dist(pulled, dragged.position) > 0,
    `trước ${dist(pullPos, dragged.position).toFixed(3)} sau ${dist(pulled, dragged.position).toFixed(3)}`,
  );
  check(
    'magnetic: lerp đúng hệ số PULL_STRENGTH truyền vào (quãng còn lại = 65% của 1,2)',
    Math.abs(dist(pulled, dragged.position) - 1.2 * (1 - PULL_STRENGTH)) < 1e-9,
  );
  check('magnetic: guide line trong vùng hút là cyan', pullEval.guideLineColor === 'cyan');
  check('magnetic: trong vùng hút thì không báo socket sai', pullEval.incompatibleNear === false);

  // Ngoài bán kính hút → không hút.
  const farPos = offsetFromTarget(dragged, PULL_RADIUS + 0.5);
  const farEval = evaluateMagneticDrag(dragged, farPos, dragged.rotation, trainSpecs, allAssembled);
  check('magnetic: ngoài bán kính hút thì shouldPull=false', farEval.shouldPull === false && farEval.pullFactor === 0);

  // ---------- 3. Magnetic Snap — thả trong ngưỡng thì snap đúng vị trí ----------
  const snapPos = findPosFor(SNAP_DISTANCE / 2, 'snap');
  const snapEval = evaluateMagneticDrag(dragged, snapPos, dragged.rotation, trainSpecs, allAssembled);
  check(
    'magnetic: thả trong ngưỡng snap → status snap',
    snapEval.evaluation.status === 'snap',
    snapEval.evaluation.reason,
  );
  check(
    'magnetic: snap targetPosition đúng vị trí đích của linh kiện',
    dist(snapEval.evaluation.targetPosition, dragged.position) === 0,
  );
  check('magnetic: guide line khi snap được là xanh lá', snapEval.guideLineColor === 'green');
  check(
    'magnetic: Smart Snap gốc vẫn khớp (evaluateSnap trực tiếp)',
    evaluateSnap(dragged, snapPos, dragged.rotation, trainSpecs, allAssembled).status === 'snap',
  );

  // ---------- 4. Magnetic Snap — socket không tương thích: KHÔNG snap ----------
  // Chọn linh kiện không tương thích XA NHẤT so với đích của linh kiện đang kéo
  // (để vị trí test chắc chắn gần đích của nó hơn đích của chính mình).
  const other = trainSpecs
    .filter((s) => s.id !== dragged.id && !dragged.compatibleWith.includes(s.id))
    .sort((a, b) => dist(b.position, dragged.position) - dist(a.position, dragged.position))[0];
  if (!other) throw new Error('Không tìm thấy linh kiện tàu không tương thích để test wrong-target');
  const wrongPos: Vec3 = [other.position[0] + 0.2, other.position[1], other.position[2]];
  const wrongEval = evaluateMagneticDrag(dragged, wrongPos, dragged.rotation, trainSpecs, allAssembled);
  check(
    'magnetic: kéo tới gần đích linh kiện khác → wrong-target, không snap',
    wrongEval.evaluation.status === 'wrong-target',
    wrongEval.evaluation.status,
  );
  check('magnetic: gần socket sai thì incompatibleNear=true', wrongEval.incompatibleNear === true);
  check('magnetic: gần socket sai thì KHÔNG hút', wrongEval.shouldPull === false && wrongEval.pullTarget === null);
  check('magnetic: guide line khi gần socket sai là đỏ', wrongEval.guideLineColor === 'red');

  // ---------- 5. Xung xác nhận snap ----------
  check('magnetic: pulse bắt đầu ở scale 1', Math.abs(snapPulseScale(0) - 1) < 1e-9);
  check(
    'magnetic: pulse giữa chừng phồng tới đúng 1,18',
    Math.abs(snapPulseScale(SNAP_PULSE_DURATION_MS / 2) - SNAP_PULSE_MAX_SCALE) < 1e-9,
  );
  check(
    'magnetic: pulse kết thúc về scale 1',
    Math.abs(snapPulseScale(SNAP_PULSE_DURATION_MS) - 1) < 1e-9,
  );

  // ---------- 6. Mode pill — nhãn / màu / ưu tiên ----------
  const modes: AppMode[] = ['view', 'assemble', 'exploded', 'presenting', 'gesture'];
  const labels = modes.map((m) => MODE_META[m].label);
  check(
    'mode: đủ 5 nhãn tiếng Việt đúng yêu cầu',
    labels.includes('Xem mô hình') &&
      labels.includes('Lắp ráp') &&
      labels.includes('Đã tách lớp') &&
      labels.includes('Trình chiếu') &&
      labels.includes('Cử chỉ tay'),
    labels.join(', '),
  );
  check(
    'mode: mỗi chế độ một màu riêng (phân biệt ngay)',
    new Set(modes.map((m) => MODE_META[m].color)).size === modes.length,
  );
  check(
    'mode: mặc định là Xem mô hình',
    resolveAppMode({ presenting: false, gestureActive: false, exploded: false, assemblyIntent: false }) === 'view',
  );
  check(
    'mode: ý định lắp ráp → Lắp ráp',
    resolveAppMode({ presenting: false, gestureActive: false, exploded: false, assemblyIntent: true }) === 'assemble',
  );
  check(
    'mode: đang tách lớp → Đã tách lớp (thắng ý định lắp ráp)',
    resolveAppMode({ presenting: false, gestureActive: false, exploded: true, assemblyIntent: true }) === 'exploded',
  );
  check(
    'mode: cử chỉ tay → Cử chỉ tay (thắng tách lớp)',
    resolveAppMode({ presenting: false, gestureActive: true, exploded: true, assemblyIntent: false }) === 'gesture',
  );
  check(
    'mode: trình chiếu → Trình chiếu (ưu tiên cao nhất)',
    resolveAppMode({ presenting: true, gestureActive: true, exploded: true, assemblyIntent: true }) === 'presenting',
  );
  check(
    'mode: getModeMeta trả đúng nhãn của chế độ',
    getModeMeta('presenting').label === 'Trình chiếu' && getModeMeta('gesture').label === 'Cử chỉ tay',
  );

  // ---------- 7. Mode pill — tiến độ + hint theo chế độ + tốc độ ----------
  check('mode: tiến độ "Đã lắp 8/13"', formatAssemblyProgress(8, 13) === 'Đã lắp 8/13');
  check('mode: tiến độ "Đã lắp 0/13"', formatAssemblyProgress(0, 13) === 'Đã lắp 0/13');
  check('mode: tiến độ "Đã lắp 13/13"', formatAssemblyProgress(13, 13) === 'Đã lắp 13/13');
  check(
    'mode: mỗi chế độ có hint riêng, không rỗng',
    modes.every((m) => MODE_META[m].hints.length > 0),
  );
  check(
    'mode: hint trình chiếu khác hint lắp ráp (chỉ hiện shortcut đúng chế độ)',
    MODE_META.presenting.hints.join() !== MODE_META.assemble.hints.join() &&
      MODE_META.presenting.hints.some((h) => h.includes('Esc')),
  );
  check(
    'mode: hint lắp ráp nhắc tới socket tương thích / vùng hút',
    MODE_META.assemble.hints.some((h) => h.includes('Socket') || h.includes('vùng hút')),
  );
  check('mode: tốc độ chỉ hiện khi tàu đang chạy (speed > 0)', shouldShowSpeed('train', 120, true) === true);
  check('mode: tốc độ ẩn khi tàu đứng yên (0 km/h)', shouldShowSpeed('train', 0, false) === false);
  check('mode: tốc độ ẩn khi speed = 0 dù running=true', shouldShowSpeed('train', 0, true) === false);
  check('mode: tốc độ ẩn với mô hình không phải tàu', shouldShowSpeed('turntable', 120, true) === false);

  // ---------- 8. Drawer policy — chọn/kéo KHÔNG mở, yêu cầu rõ ràng mới mở ----------
  const neverOpen: DrawerOpenTrigger[] = ['select', 'drag', 'gesture-point', 'gesture-drag'];
  for (const t of neverOpen) {
    check(`drawer: "${t}" KHÔNG tự mở drawer`, shouldOpenDrawerOn(t) === false);
  }
  const explicitOpen: DrawerOpenTrigger[] = ['details-button', 'double-click', 'menu-nav', 'gesture-button'];
  for (const t of explicitOpen) {
    check(`drawer: "${t}" ĐƯỢC mở drawer`, shouldOpenDrawerOn(t) === true);
  }
  check('drawer: nút Chi tiết tắt khi chưa chọn linh kiện', isDetailsButtonEnabled(null) === false);
  check('drawer: nút Chi tiết tắt khi id rỗng', isDetailsButtonEnabled('') === false);
  check('drawer: nút Chi tiết bật khi có linh kiện được chọn', isDetailsButtonEnabled(dragged.id) === true);

  console.log(`ALL PHASE 12 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
