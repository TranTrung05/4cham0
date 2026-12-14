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
} from '../src/modules/boothGameLogic';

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

  // Vợt theo tọa độ tay chuẩn hóa.
  game.setNetTargetNormalized(0, 0);
  check('tay góc trên-trái -> vợt trái-trên', game.netX === -TANK_X && game.netY === TANK_Y);
  game.setNetTargetNormalized(1, 1);
  check('tay góc dưới-phải -> vợt phải-dưới', game.netX === TANK_X && game.netY === -TANK_Y);
  game.setNetTargetNormalized(0.5, 0.5);
  check('tay giữa khung -> vợt giữa bể', game.netX === 0 && game.netY === 0);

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

  // Cá quá xa độ sâu vợt hoặc ngoài bán kính thì không bắt được.
  const game3 = new BoothGameLogic(() => 0.5);
  game3.start();
  for (const f of game3.fish) { f.x = 0; f.y = 0; f.z = TANK_Z_MIN; }
  game3.setNetTargetNormalized(0.5, 0.5);
  check('cá ở sâu xa mặt phẳng vợt không bị bắt', game3.catchNow().length === 0);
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
  check('cuối lượt cá nhanh hơn đầu lượt', game5.speedMultiplier() > early * 1.3);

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

  console.log(`ALL PHASE 18 LOGIC TESTS PASSED (${passed} checks)`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error);
  process.exit(1);
}
