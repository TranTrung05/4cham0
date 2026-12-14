/**
 * Unit test logic Phase 18 — trò chơi gian hàng "Bắt cá trong bể hologram":
 * vòng lặp attract -> playing 10 s -> finished -> tự reset; cá bơi trong
 * thể tích bể, không thoát biên; chụp bắt đúng bán kính + độ sâu vợt,
 * điểm theo loại cá (thường 1, lớn 2, vàng 3), cooldown chống chụp liên
 * tục; độ khó tăng dần; danh hiệu theo điểm.
 * Chạy bằng Node, không cần trình duyệt/camera thật.
 */
declare const process: { exit(code: number): never };
import {
  BoothGameLogic,
  BOOTH_GAME_DURATION_SEC,
  BOOTH_FINISHED_HOLD_SEC,
  TANK_X,
  TANK_Y,
  TANK_Z_MIN,
  TANK_Z_MAX,
  FISH_COUNT,
  NET_Z,
  FISH_POINTS,
  FISH_NAMES_VI,
  CATCH_RADIUS,
} from '../src/modules/boothGameLogic';
import {
  extrapolatePointer,
  GAME_NUM_HANDS,
  GAME_CAMERA_WIDTH,
  GAME_CAMERA_HEIGHT,
  GAME_POINTER_MIN_CUTOFF_HZ,
  GAME_POINTER_BETA,
  MEDIAPIPE_NUM_HANDS,
} from '../src/modules/gestureRecognition';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function main(): void {
  const game = new BoothGameLogic(() => 0.5);
  check('khởi đầu ở màn hình chờ attract', game.state === 'attract');
  check('thời lượng lượt chơi 10 giây', BOOTH_GAME_DURATION_SEC === 10);
  check('bể luôn có đủ cá', game.fish.length === FISH_COUNT);
  check('điểm theo loại cá: thường 1, lớn 2, vàng 3',
    FISH_POINTS.normal === 1 && FISH_POINTS.big === 2 && FISH_POINTS.gold === 3);
  // Phase 18.4 — hệ sinh thái DƯỚI NƯỚC: thêm cá mập,
  // bạch tuộc, sứa, cá ngựa, cua, cá đuối.
  check('điểm loài dưới nước: rùa/sứa/cá ngựa 2, cá heo/bạch tuộc/cua/cá đuối 3, cá mập 5',
    FISH_POINTS.turtle === 2 && FISH_POINTS.jellyfish === 2 && FISH_POINTS.seahorse === 2 &&
    FISH_POINTS.dolphin === 3 && FISH_POINTS.octopus === 3 &&
    FISH_POINTS.crab === 3 && FISH_POINTS.stingray === 3 && FISH_POINTS.shark === 5);
  check('tên loài tiếng Việt để hiện khi bắt trúng',
    FISH_NAMES_VI.shark === 'Cá mập' && FISH_NAMES_VI.octopus === 'Bạch tuộc' &&
    FISH_NAMES_VI.jellyfish === 'Sứa' && FISH_NAMES_VI.seahorse === 'Cá ngựa' &&
    FISH_NAMES_VI.crab === 'Cua' && FISH_NAMES_VI.stingray === 'Cá đuối' &&
    FISH_NAMES_VI.turtle === 'Rùa' && FISH_NAMES_VI.dolphin === 'Cá heo');
  check('đàn mở màn đủ hệ sinh thái dưới nước ngay màn hình chờ',
    (['shark', 'octopus', 'jellyfish', 'seahorse', 'crab', 'stingray',
      'turtle', 'dolphin', 'gold', 'big'] as const)
      .every((k) => game.fish.some((f) => f.kind === k)));
  check('đàn mở màn 14 con toàn loài dưới nước',
    FISH_COUNT === 14 && game.fish.length === 14);
  check('bán kính vùng bắt mở rộng 2.3', CATCH_RADIUS === 2.3);

  // Vợt theo tọa độ tay chuẩn hóa (khuếch đại 1.55x quanh tâm, Phase 18.3).
  game.setNetTargetNormalized(0, 0);
  check('tay góc trên-trái -> vợt trái-trên', game.netX === -TANK_X && game.netY === TANK_Y);
  game.setNetTargetNormalized(1, 1);
  check('tay góc dưới-phải -> vợt phải-dưới', game.netX === TANK_X && game.netY === -TANK_Y);
  game.setNetTargetNormalized(0.5, 0.5);
  check('tay giữa khung -> vợt giữa bể', game.netX === 0 && game.netY === 0);
  game.setNetTargetNormalized(0.7, 0.5);
  check('khuếch đại tay 1.55x: tay 0.7 -> vợt 0.81 bể', Math.abs(game.netX - TANK_X * 0.62) < 1e-9);
  game.setNetTargetNormalized(0.83, 0.5);
  check('tay chưa tới mép khung (0.83) vợt đã chạm biên bể', game.netX === TANK_X);
  check('bể mở rộng: ngang 6.2, dọc 3.1, sâu -7.5..1.0',
    TANK_X === 6.2 && TANK_Y === 3.1 && TANK_Z_MIN === -7.5 && TANK_Z_MAX === 1.0);

  // Cá bơi lâu vẫn trong thể tích bể (kể cả độ sâu).
  for (let i = 0; i < 60 * 30; i++) game.update(1 / 60);
  check('cá không thoát biên ngang/dọc bể',
    game.fish.every((f) => Math.abs(f.x) <= TANK_X && Math.abs(f.y) <= TANK_Y));
  check('cá giữ trong khoảng độ sâu của bể',
    game.fish.every((f) => f.z >= TANK_Z_MIN && f.z <= TANK_Z_MAX));
  check('attract không tính điểm', game.score === 0);

  // Chụp bắt: đặt vợt đúng vị trí một con cá ở độ sâu gần vợt.
  const game2 = new BoothGameLogic(() => 0.5);
  check('chưa chơi thì chụp không tính', game2.catchNow().length === 0);
  const startEvents = game2.start();
  check('start phát event started, vào playing',
    startEvents[0]?.type === 'started' && game2.state === 'playing');
  const target = game2.fish[0];
  target.x = 0; target.y = 0; target.z = NET_Z;
  game2.setNetTargetNormalized(0.5, 0.5);
  const caught = game2.catchNow();
  check('chụp trúng cá trong bán kính + độ sâu vợt',
    caught.length >= 1 && caught[0].type === 'caught');
  check('điểm cộng đúng loại cá', game2.score >= FISH_POINTS[target.kind]);
  check('bể vẫn đủ cá sau khi bắt (cá mới thay vào)', game2.fish.length === FISH_COUNT);
  check('cooldown chặn chụp liên tục', game2.catchNow().length === 0);

  // Phase 18.1: bỏ điều kiện độ sâu — cá sâu xa vẫn bắt được nếu trong vợt.
  const game3 = new BoothGameLogic(() => 0.5);
  game3.start();
  for (const f of game3.fish) { f.x = 0; f.y = 0; f.z = TANK_Z_MIN; }
  game3.setNetTargetNormalized(0.5, 0.5);
  check('cá ở sâu xa vẫn bắt được (không xét độ sâu)', game3.catchNow().length >= 1);
  // Phase 18.3: vùng bắt rộng 2.3 — cá lệch tâm 2.0 vẫn ăn.
  const game3b = new BoothGameLogic(() => 0.5);
  game3b.start();
  for (const f of game3b.fish) { f.x = 99; f.y = 99; f.z = NET_Z; }
  game3b.fish[0].x = 2.0; game3b.fish[0].y = 0;
  game3b.setNetTargetNormalized(0.5, 0.5);
  check('cá lệch tâm 2.0 vẫn trong bán kính vợt 2.3', game3b.catchNow().length === 1);
  // Bắt cá mập được 5 điểm.
  const gameShark = new BoothGameLogic(() => 0.5);
  gameShark.start();
  for (const f of gameShark.fish) { f.x = 99; f.y = 99; f.z = NET_Z; }
  const shark = gameShark.fish.find((f) => f.kind === 'shark')!;
  shark.x = 0; shark.y = 0;
  gameShark.setNetTargetNormalized(0.5, 0.5);
  const sharkCaught = gameShark.catchNow();
  check('bắt cá mập cộng 5 điểm', sharkCaught.length === 1 && sharkCaught[0].points === 5 && gameShark.score === 5);
  // Cua luôn ở đáy bể sau khi bơi lâu.
  const gameCrab = new BoothGameLogic(() => 0.5);
  for (let i = 0; i < 60 * 20; i++) gameCrab.update(1 / 60);
  const crab = gameCrab.fish.find((f) => f.kind === 'crab');
  check('cua đi ngang ở đáy bể', !crab || Math.abs(crab.y - (-TANK_Y + 0.55)) < 1e-9);
  // Cooldown ngắn: sau 0.3s chụp lại được (giữ chụm tự chụp lặp).
  for (let i = 0; i < 18; i++) game3b.update(1 / 60);
  game3b.fish[0].x = 0; game3b.fish[0].y = 0;
  check('sau cooldown 0.25s chụp lại ăn tiếp', game3b.catchNow().length >= 1);
  const game4 = new BoothGameLogic(() => 0.5);
  game4.start();
  for (const f of game4.fish) { f.x = TANK_X; f.y = TANK_Y; f.z = NET_Z; }
  game4.setNetTargetNormalized(0, 1); // vợt góc đối diện
  check('cá ngoài bán kính vợt không bị bắt', game4.catchNow().length === 0);

  // Độ khó tăng dần trong lượt.
  const game5 = new BoothGameLogic(() => 0.5);
  game5.start();
  const early = game5.speedMultiplier();
  for (let i = 0; i < 60 * 8; i++) game5.update(1 / 60);
  check('cuối lượt cá nhanh hơn đầu lượt', game5.speedMultiplier() > early * 1.25);

  // Hết 10 giây -> finished -> tự về attract; danh hiệu theo điểm.
  let finished = 0;
  for (let i = 0; i < 60 * 8; i++) {
    finished += game5.update(1 / 60).filter((e) => e.type === 'finished').length;
  }
  check('hết giờ phát finished đúng 1 lần rồi tự về attract',
    finished === 1 && game5.state === 'attract');
  check('finished giữ đủ thời gian hiện điểm', BOOTH_FINISHED_HOLD_SEC >= 3);
  const titleGame = new BoothGameLogic(() => 0.5);
  titleGame.score = 3;
  check('dưới 5 điểm: Tân binh bể cá', titleGame.title().includes('Tân binh'));
  titleGame.score = 7;
  check('5-9 điểm: Thợ bắt cá', titleGame.title().includes('Thợ bắt cá'));
  titleGame.score = 12;
  check('10+ điểm: Thợ săn cá vàng', titleGame.title().includes('cá vàng'));

  // Phase 18.2 — cấu hình giảm lag tay trong game.
  check('game numHands=1, demo chính giữ 2', GAME_NUM_HANDS === 1 && MEDIAPIPE_NUM_HANDS === 2);
  check('game camera 640x480', GAME_CAMERA_WIDTH === 640 && GAME_CAMERA_HEIGHT === 480);
  check('One-Euro game nhanh hơn demo chính (minCutoff 4Hz, beta 14)',
    GAME_POINTER_MIN_CUTOFF_HZ === 4 && GAME_POINTER_BETA === 14);
  const pred = extrapolatePointer([0.6, 0.5, 0], [0.5, 0.5, 0], 0.1);
  check('dự đoán pointer tiến theo vận tốc tay', pred[0] > 0.6 && pred[0] <= 0.67, `x=${pred[0]}`);
  const predClamp = extrapolatePointer([0.9, 0.5, 0], [0.1, 0.5, 0], 0.016);
  check('dự đoán pointer bị kẹp không vọt quá 0.07', predClamp[0] <= 0.97 && predClamp[0] >= 0.9);
  const predNone = extrapolatePointer([0.5, 0.5, 0], null, 0.016);
  check('không có mẫu trước thì giữ nguyên pointer', predNone[0] === 0.5);
  const predStill = extrapolatePointer([0.5, 0.5, 0], [0.5, 0.5, 0], 0.016);
  check('tay đứng yên dự đoán không trôi', predStill[0] === 0.5 && predStill[1] === 0.5);

  console.log(`ALL PHASE 18 LOGIC TESTS PASSED (${passed} checks)`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
