/**
 * Unit test logic Phase 7 — Backend & Persistence (chạy bằng Node,
 * không cần trình duyệt, không cần test runner).
 *
 * Chạy trên PC (từ D:\NCKH4cham0):
 *   npx tsc scripts/phase7-logic-test.ts --module commonjs --moduleResolution node ^
 *     --target es2022 --strict --skipLibCheck --outDir .tmp-p7test
 *   '{"type":"commonjs"}' | Out-File -FilePath .tmp-p7test\package.json -Encoding ascii
 *   node .tmp-p7test/scripts/phase7-logic-test.js
 *   rmdir /s /q .tmp-p7test
 *
 * Test dùng DỮ LIỆU REGISTRY THẬT (MODEL_DEFINITIONS) + logic thuần
 * (DataStore/MemoryBackend, reportBuilder, LocalDemoBackend) + HttpBackend chạy
 * qua server HTTP local thật trên 127.0.0.1 (không mock fetch, không mock logic).
 * IndexedDB thật KHÔNG chạy được trong Node — chỉ test backend Memory/localStorage
 * qua DataStore + adapter IndexedDB được kiểm chứng bằng trình duyệt thật sau.
 * Lỗi nào cũng throw → exit code khác 0; pass hết in "ALL PHASE 7 LOGIC TESTS PASSED".
 */
declare const process: { exit(code: number): never };
// @ts-ignore — Node built-in, project không có @types/node
import * as http from 'node:http';
import type { ComponentSpec, ModelId, Vec3 } from '../src/core/types';
import { MODEL_DEFINITIONS } from '../src/models/registry';
import { validateAssemblyState, type ComponentLiveState } from '../src/modules/assemblyValidation';
import {
  createBackendApi,
  HttpBackend,
  LocalDemoBackend,
} from '../src/modules/backendApi';
import {
  DataStore,
  MemoryBackend,
  parseLegacyProgress,
} from '../src/modules/dataStore';
import {
  buildReport,
  csvEscape,
  formatDuration,
  reportFileName,
  reportToCsv,
  reportToJson,
  reportToMarkdown,
} from '../src/modules/reportBuilder';

let passed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}

function defOf(modelId: ModelId) {
  const def = MODEL_DEFINITIONS.find((d) => d.id === modelId);
  if (!def) throw new Error(`Không có mô hình ${modelId} trong registry`);
  return def;
}

function stateFor(
  spec: ComponentSpec,
  position: Vec3 = spec.position,
  rotation: Vec3 = spec.rotation,
  assembled = true,
): ComponentLiveState {
  return { assembled, position, rotation };
}

function stateMap(
  specs: ComponentSpec[],
  overrides: Partial<Record<string, ComponentLiveState>> = {},
): Map<string, ComponentLiveState> {
  const map = new Map<string, ComponentLiveState>();
  for (const spec of specs) map.set(spec.id, overrides[spec.id] ?? stateFor(spec));
  return map;
}

function legacyJson(records: unknown): string {
  return JSON.stringify(records);
}

async function main(): Promise<void> {
  // ---------- A. parseLegacyProgress (migration dữ liệu cũ, logic thuần) ----------
  const empty = parseLegacyProgress(null);
  check('parseLegacyProgress(null) → 0 bản ghi, 0 bỏ qua', empty.records.length === 0 && empty.skipped === 0);
  const badJson = parseLegacyProgress('{không phải json');
  check('parseLegacyProgress JSON hỏng → 0 bản ghi, 1 bỏ qua', badJson.records.length === 0 && badJson.skipped === 1);
  const arrayJson = parseLegacyProgress('[]');
  check('parseLegacyProgress JSON mảng → 0 bản ghi, 1 bỏ qua', arrayJson.records.length === 0 && arrayJson.skipped === 1);
  const goodLegacy = parseLegacyProgress(
    legacyJson({
      pc: { modelId: 'pc', assembledIds: ['pc-case', 'pc-cpu'], total: 9, lastOpenedAt: 1000, openedCount: 2, completedAt: null },
      robot: { modelId: 'robot', assembledIds: [], total: 7, lastOpenedAt: 2000, openedCount: 1, completedAt: 3000 },
    }),
  );
  check('parseLegacyProgress hợp lệ → 2 bản ghi, 0 bỏ qua', goodLegacy.records.length === 2 && goodLegacy.skipped === 0);
  check(
    'parseLegacyProgress giữ đúng dữ liệu (pc 2 linh kiện, robot đã hoàn thiện)',
    goodLegacy.records.find((r) => r.modelId === 'pc')?.assembledIds.length === 2 &&
      goodLegacy.records.find((r) => r.modelId === 'robot')?.completedAt === 3000,
  );
  const mixedLegacy = parseLegacyProgress(
    legacyJson({
      pc: { modelId: 'pc', assembledIds: ['pc-case'], total: 9, lastOpenedAt: 1000, openedCount: 1, completedAt: null },
      broken: { modelId: 'pc', assembledIds: 'không phải mảng', total: 9, lastOpenedAt: 1000, openedCount: 1, completedAt: null },
    }),
  );
  check(
    'parseLegacyProgress bản ghi hỏng bị bỏ qua, bản ghi đúng vẫn giữ',
    mixedLegacy.records.length === 1 && mixedLegacy.skipped === 1,
  );

  // ---------- B. MemoryBackend ----------
  const mem = new MemoryBackend();
  await mem.set('a:1', 'x');
  await mem.set('a:2', 'y');
  await mem.set('b:1', 'z');
  check('MemoryBackend set/get', (await mem.get('a:1')) === 'x');
  check('MemoryBackend get key chưa có → null', (await mem.get('a:9')) === null);
  const keysA = await mem.keys('a:');
  check('MemoryBackend keys(prefix) trả hậu tố đã sắp xếp', keysA.length === 2 && keysA[0] === '1' && keysA[1] === '2');
  await mem.remove('a:1');
  check('MemoryBackend remove', (await mem.get('a:1')) === null);
  await mem.clear('a:');
  check('MemoryBackend clear(prefix) chỉ xóa đúng tiền tố', (await mem.get('a:2')) === null && (await mem.get('b:1')) === 'z');

  // ---------- C. DataStore trên MemoryBackend ----------
  const store = new DataStore(new MemoryBackend());
  check('DataStore mới báo kind=memory', store.getBackendKind() === 'memory');

  // C1. Migration: đọc legacy giả → chép sang kho mới, chạy lại thì alreadyDone.
  const migration = await store.migrateLegacyProgress(() =>
    legacyJson({
      pc: { modelId: 'pc', assembledIds: ['pc-case', 'pc-cpu'], total: 9, lastOpenedAt: 1000, openedCount: 2, completedAt: null },
      train: { modelId: 'train', assembledIds: [], total: 13, lastOpenedAt: 2000, openedCount: 1, completedAt: null },
    }),
  );
  check('migration lần đầu: 2 bản ghi, 0 bỏ qua, chưa done', migration.migrated === 2 && migration.skipped === 0 && !migration.alreadyDone);
  const backup = await store.getProgressBackup();
  check(
    'bản sao lưu tiến trình sau migration đủ 2 bản ghi',
    backup !== null && backup.records.length === 2 && backup.records.some((r) => r.modelId === 'pc'),
  );
  const migration2 = await store.migrateLegacyProgress(() => legacyJson({}));
  check('migration lần 2: alreadyDone, không chép lại', migration2.alreadyDone && migration2.migrated === 0);

  // C2. Migration với bản ghi hỏng (store mới).
  const store2 = new DataStore(new MemoryBackend());
  const migrationBad = await store2.migrateLegacyProgress(() =>
    legacyJson({
      pc: { modelId: 'pc', assembledIds: ['pc-case'], total: 9, lastOpenedAt: 1000, openedCount: 1, completedAt: null },
      broken: { modelId: 'pc', assembledIds: 42, total: 9, lastOpenedAt: 1000, openedCount: 1, completedAt: null },
    }),
  );
  check('migration bỏ qua bản ghi hỏng, không mất bản ghi đúng', migrationBad.migrated === 1 && migrationBad.skipped === 1);

  // C3. Báo cáo: lưu / liệt kê (mới nhất trước) / đọc / xóa.
  const pcDef = defOf('pc');
  const pcValidation = validateAssemblyState('pc', pcDef.displayName, pcDef.specs, stateMap(pcDef.specs));
  const reportA = buildReport({
    modelId: 'pc',
    modelName: pcDef.displayName,
    specs: pcDef.specs,
    assembledIds: new Set(pcDef.specs.map((s) => s.id)),
    validation: pcValidation,
    startedAt: 1_000_000,
    completedAt: 1_300_000,
    actionHistory: ['Mở mô hình PC', 'Lắp CPU'],
    source: 'completion',
    id: 'rep-test-a',
  });
  const reportB = buildReport({
    modelId: 'pc',
    modelName: pcDef.displayName,
    specs: pcDef.specs,
    assembledIds: new Set(pcDef.specs.map((s) => s.id).filter((id) => id !== 'pc-cpu')),
    validation: validateAssemblyState(
      'pc',
      pcDef.displayName,
      pcDef.specs,
      stateMap(pcDef.specs, { 'pc-cpu': stateFor(pcDef.specs.find((s) => s.id === 'pc-cpu') as ComponentSpec, undefined, undefined, false) }),
    ),
    startedAt: null,
    completedAt: 1_400_000,
    actionHistory: [],
    source: 'manual',
    id: 'rep-test-b',
  });
  await store.saveReport(reportA);
  await store.saveReport(reportB);
  const listed = await store.listReports();
  check('listReports: 2 báo cáo, mới nhất trước', listed.length === 2 && listed[0].id === 'rep-test-b');
  const fetched = await store.getReport('rep-test-a');
  check('getReport đọc đúng báo cáo (100%, source completion)', fetched !== null && fetched.percent === 100 && fetched.source === 'completion');
  check('getReport id không có → null', (await store.getReport('rep-khong-co')) === null);
  await store.deleteReport('rep-test-b');
  check('deleteReport xóa đúng 1 báo cáo', (await store.listReports()).length === 1);

  // C4. Lịch sử thao tác: giới hạn 500, FIFO (cũ nhất rớt trước).
  for (let i = 0; i < 505; i++) {
    await store.logAction({ kind: 'action', modelId: 'pc', componentId: null, text: `Thao tác ${i}` });
  }
  const actions = await store.getActions(1000);
  check('logAction giới hạn 500 mục', actions.length === 500, `nhận ${actions.length}`);
  check('logAction FIFO: mục cũ nhất đã rớt, mục đầu còn lại là #5', actions[0].text === 'Thao tác 5');
  check('logAction giữ đúng thứ tự, mới nhất cuối', actions[actions.length - 1].text === 'Thao tác 504');
  const recent = await store.getActions(3);
  check('getActions(limit) chỉ trả N mục cuối', recent.length === 3 && recent[0].text === 'Thao tác 502');

  // C5. Lịch sử kiểm tra + hàng chờ + bản sao settings.
  await store.saveValidation({ at: 100, modelId: 'pc', modelName: 'PC', percent: 100, valid: true, correctCount: 9, wrongCount: 0, missingCount: 0, total: 9 });
  await store.saveValidation({ at: 200, modelId: 'pc', modelName: 'PC', percent: 78, valid: false, correctCount: 7, wrongCount: 1, missingCount: 1, total: 9 });
  const validations = await store.getValidations();
  check('saveValidation/getValidations: 2 mục, đúng %', validations.length === 2 && validations[1].percent === 78);
  await store.enqueueOutbox({ type: 'progress', payload: { modelId: 'pc', assembled: 5, total: 9, at: 1 } });
  await store.enqueueOutbox({ type: 'report', payload: reportA });
  check('enqueueOutbox: 2 mục trong hàng chờ', (await store.getOutbox()).length === 2);
  await store.clearOutbox();
  check('clearOutbox: hàng chờ trống', (await store.getOutbox()).length === 0);
  await store.setSettingsMirror({ defaultModel: 'pc', autoRotate: false, autoRotateSpeed: 0.8, accentColor: '#5fe3ff', showGrid: true, speakResponses: true, aiProvider: 'local', gestureEnabled: false, gestureConfidence: 0.6, gestureSmoothing: 0.72, gestureStableFrames: 4, gestureCalibrationInset: 0.1, backendUrl: '' });
  const mirror = await store.getSettingsMirror();
  check('settings mirror: lưu/đọc đúng defaultModel', mirror !== null && mirror.defaultModel === 'pc');

  // ---------- D. reportBuilder (số liệu thật từ registry + validation) ----------
  // D1. formatDuration.
  check('formatDuration(null) → "không rõ"', formatDuration(null).includes('không rõ'));
  check('formatDuration(0) → "0 giây"', formatDuration(0) === '0 giây');
  check('formatDuration(90_000) → "1 phút 30 giây"', formatDuration(90_000) === '1 phút 30 giây');
  check('formatDuration(3_661_000) → "1 giờ 1 phút 1 giây"', formatDuration(3_661_000) === '1 giờ 1 phút 1 giây');

  // D2. Báo cáo PC lắp đủ: 100%, đúng 9, không lỗi, thời gian 5 phút.
  check('báo cáo PC đủ: percent 100, valid, assembled 9/9', reportA.percent === 100 && reportA.valid && reportA.assembledCount === 9 && reportA.missingCount === 0);
  check('báo cáo PC đủ: không lỗi vị trí/kết nối/thứ tự/góc', reportA.positionErrors.length === 0 && reportA.connectionErrors.length === 0 && reportA.orderErrors.length === 0 && reportA.rotationErrors.length === 0);
  check('báo cáo PC đủ: durationMs 300_000, durationText "5 phút 0 giây"', reportA.durationMs === 300_000 && reportA.durationText === '5 phút 0 giây');
  check('báo cáo PC đủ: actionHistory giữ nguyên 2 dòng', reportA.actionHistory.length === 2);

  // D3. Thiếu CPU: missing 1, assembled 8; tản nhiệt cũng sai thứ tự (cần CPU trước)
  // nên correctCount 7/9 → percent 78.
  check('báo cáo thiếu CPU: missing có CPU, percent 78, assembled 8', reportB.missingCount === 1 && reportB.missing[0].componentId === 'pc-cpu' && reportB.percent === 78 && reportB.assembledCount === 8);
  check('báo cáo thiếu CPU: startedAt null → durationMs null, durationText "không rõ"', reportB.durationMs === null && reportB.durationText.includes('không rõ'));

  // D4. Sai vị trí GPU (lệch 0,30): positionErrors có GPU.
  const gpuSpec = pcDef.specs.find((s) => s.id === 'pc-gpu') as ComponentSpec;
  const wrongPosValidation = validateAssemblyState(
    'pc',
    pcDef.displayName,
    pcDef.specs,
    stateMap(pcDef.specs, { 'pc-gpu': stateFor(gpuSpec, [gpuSpec.position[0] + 0.3, gpuSpec.position[1], gpuSpec.position[2]]) }),
  );
  const reportWrongPos = buildReport({
    modelId: 'pc',
    modelName: pcDef.displayName,
    specs: pcDef.specs,
    assembledIds: new Set(pcDef.specs.map((s) => s.id)),
    validation: wrongPosValidation,
    startedAt: 0,
    completedAt: 60_000,
    actionHistory: [],
    source: 'manual',
  });
  check(
    'báo cáo sai vị trí: positionErrors có GPU, percent < 100',
    reportWrongPos.positionErrors.some((e) => e.componentId === 'pc-gpu') && reportWrongPos.percent < 100,
  );

  // D5. Lỗi kết nối: toa đầu đúng nhưng toa giữa lệch → INVALID_CONNECTION.
  const trainDef = defOf('train');
  const middleSpec = trainDef.specs.find((s) => s.id === 'train-mid') as ComponentSpec;
  const connValidation = validateAssemblyState(
    'train',
    trainDef.displayName,
    trainDef.specs,
    stateMap(trainDef.specs, { 'train-mid': stateFor(middleSpec, [middleSpec.position[0] + 0.3, middleSpec.position[1], middleSpec.position[2]]) }),
  );
  const reportConn = buildReport({
    modelId: 'train',
    modelName: trainDef.displayName,
    specs: trainDef.specs,
    assembledIds: new Set(trainDef.specs.map((s) => s.id)),
    validation: connValidation,
    startedAt: 0,
    completedAt: 60_000,
    actionHistory: [],
    source: 'manual',
  });
  check('báo cáo lỗi kết nối: connectionErrors ≥ 1', reportConn.connectionErrors.length >= 1);

  // D6. Xuất file: JSON / Markdown / CSV.
  const json = reportToJson(reportA);
  const parsedBack = JSON.parse(json) as typeof reportA;
  check('reportToJson: parse lại được, đúng id/percent', parsedBack.id === reportA.id && parsedBack.percent === 100);
  const md = reportToMarkdown(reportA);
  check(
    'reportToMarkdown: có tên mô hình, 100%, tên linh kiện, mục còn thiếu',
    md.includes('PC') && md.includes('100%') && md.includes('CPU') && md.includes('Linh kiện còn thiếu'),
  );
  const csv = reportToCsv(reportA);
  const csvLines = csv.split('\n');
  check(
    'reportToCsv: header đúng + 1 dòng/linh kiện (9 dòng dữ liệu)',
    csvLines[0] === 'model_id,model_name,component_id,component_name,status,issues,fix' && csvLines.length === 10,
    `nhận ${csvLines.length} dòng`,
  );
  check('reportToCsv: có dòng CPU trạng thái Đúng', csvLines.some((l) => l.includes('pc-cpu') && l.includes('Đúng')));
  const csvMissing = reportToCsv(reportB);
  check('reportToCsv: dòng CPU thiếu có trạng thái Thiếu', csvMissing.split('\n').some((l) => l.includes('pc-cpu') && l.includes('Thiếu')));
  check('csvEscape: dấu phẩy → bọc ngoặc kép', csvEscape('a,b') === '"a,b"');
  check('csvEscape: ngoặc kép → nhân đôi', csvEscape('a"b') === '"a""b"');
  check('csvEscape: chuỗi thường giữ nguyên', csvEscape('plain') === 'plain');
  check(
    'reportFileName: bao-cao-pc-*.json',
    reportFileName(reportA, 'json').startsWith('bao-cao-pc-') && reportFileName(reportA, 'json').endsWith('.json'),
  );

  // ---------- E. LocalDemoBackend (adapter demo local) ----------
  const localStore = new DataStore(new MemoryBackend());
  const local = new LocalDemoBackend(localStore);
  check('LocalDemoBackend mode=local, label có "demo local"', local.getMode() === 'local' && local.getLabel().includes('demo local'));
  const pingOk = await local.ping();
  check('LocalDemoBackend ping ok', pingOk.ok);
  const saveProg = await local.saveProgress({ modelId: 'pc', assembled: 5, total: 9, at: 5000 });
  check('LocalDemoBackend saveProgress ok', saveProg.ok);
  const loadedProg = await local.loadProgress('pc');
  check('LocalDemoBackend loadProgress đọc lại đúng 5/9', loadedProg !== null && loadedProg.assembled === 5 && loadedProg.total === 9);
  check('LocalDemoBackend loadProgress mô hình chưa có → null', (await local.loadProgress('robot')) === null);
  const saveRep = await local.saveReport(reportA);
  check('LocalDemoBackend saveReport ok', saveRep.ok);
  const listedRep = await local.listReports();
  check('LocalDemoBackend listReports có báo cáo vừa lưu', listedRep.length === 1 && listedRep[0].id === 'rep-test-a');
  const cfg = await local.fetchModelConfig('pc');
  check('LocalDemoBackend fetchModelConfig pc → 9 spec', cfg !== null && cfg.specs.length === 9);
  check('LocalDemoBackend fetchModelConfig id lạ → null', (await local.fetchModelConfig('khong-co')) === null);

  // E2. Offline (mô phỏng): ghi xếp hàng chờ, đồng bộ lại sau.
  local.setOffline(true);
  const pingOff = await local.ping();
  check('LocalDemoBackend offline: ping ok=false', !pingOff.ok);
  const saveOff = await local.saveProgress({ modelId: 'robot', assembled: 3, total: 7, at: 6000 });
  check('LocalDemoBackend offline: saveProgress ok=false (xếp hàng)', !saveOff.ok);
  const saveRepOff = await local.saveReport(reportB);
  check('LocalDemoBackend offline: saveReport ok=false (xếp hàng)', !saveRepOff.ok);
  check('LocalDemoBackend offline: outbox có 2 mục', (await localStore.getOutbox()).length === 2);
  const syncWhileOff = await local.syncOutbox();
  check('LocalDemoBackend offline: syncOutbox synced=0', syncWhileOff.synced === 0);
  local.setOffline(false);
  const sync = await local.syncOutbox();
  check('LocalDemoBackend online lại: syncOutbox synced=2', sync.synced === 2, `nhận ${sync.synced}`);
  check('LocalDemoBackend sau sync: outbox trống', (await localStore.getOutbox()).length === 0);
  const listedAfterSync = await local.listReports();
  check('LocalDemoBackend sau sync: báo cáo từ hàng chờ đã vào kho', listedAfterSync.some((r) => r.id === 'rep-test-b'));

  // E3. Factory: URL trống → local; có URL → http (không có URL mặc định).
  const factoryLocal = createBackendApi({ backendUrl: '' }, localStore);
  check('createBackendApi("") → mode local', factoryLocal.getMode() === 'local');
  const factoryHttp = createBackendApi({ backendUrl: 'http://127.0.0.1:9' }, localStore);
  check('createBackendApi(URL) → mode http, label chứa URL', factoryHttp.getMode() === 'http' && factoryHttp.getLabel().includes('127.0.0.1:9'));

  // ---------- F. HttpBackend qua server HTTP local thật (127.0.0.1, port ngẫu nhiên) ----------
  const httpStore: Record<string, unknown> = {};
  const httpReports: unknown[] = [];
  const readBody = (req: any): Promise<string> =>
    new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk: any) => {
        data += String(chunk);
      });
      req.on('end', () => resolve(data));
    });
  const server = http.createServer(async (req: any, res: any) => {
    const url = String(req.url ?? '');
    const send = (status: number, body: unknown): void => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && url === '/api/health') return send(200, { status: 'ok' });
    if (req.method === 'POST' && url === '/api/progress') {
      const payload = JSON.parse(await readBody(req)) as { modelId: string };
      httpStore[payload.modelId] = payload;
      return send(200, { ok: true });
    }
    if (req.method === 'GET' && url.startsWith('/api/progress/')) {
      const id = decodeURIComponent(url.slice('/api/progress/'.length));
      const found = httpStore[id];
      if (!found) return send(404, { error: 'not found' });
      return send(200, found);
    }
    if (req.method === 'POST' && url === '/api/reports') {
      httpReports.push(JSON.parse(await readBody(req)));
      return send(200, { ok: true });
    }
    if (req.method === 'GET' && url === '/api/reports') return send(200, httpReports);
    if (req.method === 'GET' && url.startsWith('/api/models/')) {
      const id = decodeURIComponent(url.slice('/api/models/'.length));
      const def = MODEL_DEFINITIONS.find((d) => d.id === id);
      if (!def) return send(404, { error: 'not found' });
      return send(200, { modelId: def.id, specs: def.specs });
    }
    return send(404, { error: 'unknown route' });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address() as unknown as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const httpApi = new HttpBackend(baseUrl);
  check('HttpBackend mode=http, label chứa base URL', httpApi.getMode() === 'http' && httpApi.getLabel().includes(baseUrl));
  const httpPing = await httpApi.ping();
  check('HttpBackend ping (server thật) ok', httpPing.ok, httpPing.reason);
  const httpSave = await httpApi.saveProgress({ modelId: 'robot', assembled: 4, total: 7, at: 7000 });
  check('HttpBackend saveProgress ok', httpSave.ok);
  const httpLoaded = await httpApi.loadProgress('robot');
  check('HttpBackend loadProgress đọc lại đúng 4/7', httpLoaded !== null && httpLoaded.assembled === 4 && httpLoaded.total === 7);
  check('HttpBackend loadProgress id chưa có → null (404)', (await httpApi.loadProgress('train')) === null);
  const httpSaveRep = await httpApi.saveReport(reportA);
  check('HttpBackend saveReport ok', httpSaveRep.ok);
  const httpListed = await httpApi.listReports();
  check('HttpBackend listReports có 1 báo cáo', httpListed.length === 1 && httpListed[0].id === 'rep-test-a');
  const httpCfg = await httpApi.fetchModelConfig('pc');
  check('HttpBackend fetchModelConfig pc → 9 spec', httpCfg !== null && httpCfg.specs.length === 9);
  check('HttpBackend fetchModelConfig id lạ → null (404)', (await httpApi.fetchModelConfig('khong-co')) === null);
  server.close();
  const deadApi = new HttpBackend('http://127.0.0.1:1');
  const deadPing = await deadApi.ping();
  check('HttpBackend ping server chết → ok=false (không throw)', !deadPing.ok);
  const deadSave = await deadApi.saveProgress({ modelId: 'pc', assembled: 1, total: 9, at: 1 });
  check('HttpBackend saveProgress server chết → ok=false (không throw)', !deadSave.ok);

  console.log(`\nALL PHASE 7 LOGIC TESTS PASSED (${passed} checks)`);
}

main().catch((error: unknown) => {
  console.error(`\nPHASE 7 LOGIC TESTS FAILED sau ${passed} checks passed:`, error);
  process.exit(1);
});
