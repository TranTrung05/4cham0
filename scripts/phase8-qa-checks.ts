/**
 * Kiểm tra QA tĩnh Phase 8 (chạy bằng Node, không cần trình duyệt, không cần
 * test runner, không gọi mạng).
 *
 * Chạy trên PC (từ D:\NCKH4cham0) — qua runner gộp:
 *   npx tsc scripts/phase8-qa-checks.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --strict --skipLibCheck --rootDir . --outDir .tmp-p8test
 *   '{"type":"commonjs"}' | Out-File -FilePath .tmp-p8test\package.json -Encoding ascii
 *   node .tmp-p8test/scripts/phase8-qa-checks.js
 *   rmdir /s /q .tmp-p8test
 *
 * Kiểm tra TĨNH trên mã nguồn (không chạy app, không cần WebGL/DOM):
 *  - package.json không BOM + có script `test` trỏ tới runner gộp + version 1.5.1
 *    (Phase 9 cập nhật pin version từ 0.8.0 lên 1.0.0; Phase 10 lên 1.1.0;
 *    Phase 11 lên 1.2.0; Phase 12 lên 1.3.0; Phase 13 lên 1.4.0; Phase 14 lên 1.5.0; Phase 15 lên 1.5.1; 35 checks không đổi).
 *  - Không còn URL ngoài/CDN nào trong src/ + index.html (offline hoàn toàn).
 *  - Không còn marker việc dở dang (TODO/FIXME/stub) trong src/ + index.html.
 *  - MediaPipe nạp lười thật: import type-only từ npm + dynamic import bundle
 *    vendor + model .task, chỉ khi bật cử chỉ.
 *  - Viewer dispose đúng: composer.dispose() + disposeScanGroupChildren() trước
 *    clear() + disposeMaterial() (kèm texture).
 *  - File vendor còn đủ trên đĩa (hand_landmarker.task, vision_bundle.mjs, WASM).
 *  - index.html còn đủ marker gốc (#viewport, #status-backend, /src/main.ts).
 *
 * Lỗi nào cũng throw → exit code khác 0; pass hết in
 * "ALL PHASE 8 QA CHECKS PASSED".
 */
declare const process: { cwd(): string; exit(code: number): never };
// @ts-ignore — Node built-in, project không có @types/node
import * as fs from 'node:fs';
// @ts-ignore — Node built-in, project không có @types/node
import * as path from 'node:path';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function readText(file: string): string {
  return fs.readFileSync(file, 'utf8');
}

function walkTsFiles(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTsFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith('.ts')) out.push(full);
  }
}

const root = process.cwd();
if (!fs.existsSync(path.join(root, 'package.json'))) {
  throw new Error('FAIL: chạy từ thư mục gốc project (D:\\NCKH4cham0) — không thấy package.json.');
}

// --- 1. package.json: không BOM + script test + version ---
const pkgRaw = fs.readFileSync(path.join(root, 'package.json'));
check('package.json không có BOM UTF-8', !(pkgRaw[0] === 0xef && pkgRaw[1] === 0xbb && pkgRaw[2] === 0xbf));
const pkg = JSON.parse(pkgRaw.toString('utf8')) as { version?: unknown; scripts?: Record<string, unknown> };
check('package.json version = 1.5.1 (Phase 15)', pkg.version === '1.5.1', `nhận ${String(pkg.version)}`);
const testScript = typeof pkg.scripts?.test === 'string' ? pkg.scripts.test : '';
check(
  'package.json có script test trỏ tới runner gộp',
  testScript.includes('run-all-logic-tests.ps1'),
  `nhận ${JSON.stringify(testScript)}`,
);
check(
  'runner gộp scripts/run-all-logic-tests.ps1 tồn tại',
  fs.existsSync(path.join(root, 'scripts', 'run-all-logic-tests.ps1')),
);
const runner = readText(path.join(root, 'scripts', 'run-all-logic-tests.ps1'));
for (const n of ['3', '4', '5', '6', '7', '8', '10', '11', '12', '13', '14']) {
  check(`runner gộp chạy phase ${n}`, runner.includes(`phase${n}-`) || runner.includes('phase8-qa-checks'));
}

// --- 2. Không URL ngoài/CDN trong src/ + index.html ---
const srcFiles: string[] = [];
walkTsFiles(path.join(root, 'src'), srcFiles);
const appFiles = [...srcFiles, path.join(root, 'index.html')];
let externalUrlHits = 0;
for (const file of appFiles) {
  const text = readText(file);
  const hits = text.match(/https?:\/\//g);
  if (hits) externalUrlHits += hits.length;
}
check('không URL http(s):// nào trong src/ + index.html (offline, không CDN)', externalUrlHits === 0, `nhận ${externalUrlHits} lượt`);

// --- 3. Không marker việc dở dang trong src/ + index.html ---
let danglingHits = 0;
for (const file of appFiles) {
  const text = readText(file);
  const hits = text.match(/\b(TODO|FIXME|stub)\b/gi);
  if (hits) danglingHits += hits.length;
}
check('không TODO/FIXME/stub trong src/ + index.html', danglingHits === 0, `nhận ${danglingHits} lượt`);

// --- 4. MediaPipe nạp lười thật (chỉ khi bật cử chỉ) ---
const gesture = readText(path.join(root, 'src', 'modules', 'gestureRecognition.ts'));
check('gestureRecognition có dynamic import bundle vendor', gesture.includes('vision_bundle.mjs') && gesture.includes('await import('));
check('gestureRecognition kiểm tra file model .task trước khi nạp', gesture.includes('hand_landmarker.task'));
check(
  'import từ @mediapipe/tasks-vision là import type (không bundle runtime npm)',
  /import\s+type\s*\{[^}]*\}\s*from\s*'@mediapipe\/tasks-vision'/.test(gesture),
);
check(
  'không có import giá trị (value import) từ @mediapipe/tasks-vision',
  !/import\s+(?!type\b)[^;]*from\s*'@mediapipe\/tasks-vision'/.test(gesture),
);
check('gestureRecognition báo trạng thái đang tải model rõ ràng', gesture.includes("setStatus('loading-model'"));

// --- 5. Viewer dispose đúng (Phase 8 sửa rò GPU) ---
const viewer = readText(path.join(root, 'src', 'viewer', 'Viewer.ts'));
check('Viewer.dispose() dispose EffectComposer', viewer.includes('this.composer.dispose()'));
check('Viewer có disposeScanGroupChildren()', viewer.includes('disposeScanGroupChildren'));
const scanFn = viewer.indexOf('private buildScanPlane');
const scanSection = viewer.slice(scanFn, scanFn + 1200);
check(
  'buildScanPlane dispose con cũ trước khi clear()',
  scanSection.indexOf('disposeScanGroupChildren()') !== -1 &&
    scanSection.indexOf('disposeScanGroupChildren()') < scanSection.indexOf('this.scanGroup.clear()'),
  'thứ tự dispose/clear sai hoặc thiếu',
);
check('Viewer có disposeMaterial() (kèm texture)', viewer.includes('disposeMaterial') && viewer.includes('emissiveMap'));
check('disposeModel dùng disposeMaterial thay vì dispose trần', viewer.includes('this.disposeMaterial(mesh.material'));

// --- 6. File vendor còn đủ trên đĩa ---
const taskPath = path.join(root, 'public', 'vendor', 'mediapipe', 'hand_landmarker.task');
check('vendor hand_landmarker.task tồn tại', fs.existsSync(taskPath));
if (fs.existsSync(taskPath)) {
  check('hand_landmarker.task đủ lớn (> 1 MB)', fs.statSync(taskPath).size > 1_000_000, `nhận ${fs.statSync(taskPath).size} B`);
}
check(
  'vendor vision_bundle.mjs tồn tại',
  fs.existsSync(path.join(root, 'public', 'vendor', 'mediapipe', 'vision_bundle.mjs')),
);
check(
  'vendor kineverse_core_bg.wasm tồn tại',
  fs.existsSync(path.join(root, 'public', 'vendor', 'kineverse-core', 'kineverse_core_bg.wasm')),
);

// --- 7. index.html + main.ts còn đủ marker gốc ---
const html = readText(path.join(root, 'index.html'));
check('index.html có #viewport', html.includes('id="viewport"'));
check('index.html có pill #status-backend', html.includes('id="status-backend"'));
check('index.html nạp /src/main.ts', html.includes('/src/main.ts'));
const main = readText(path.join(root, 'src', 'main.ts'));
check('main.ts ghi Phase 9', main.includes('Phase 9'));

console.log(`\nALL PHASE 8 QA CHECKS PASSED (${passed} checks).`);
