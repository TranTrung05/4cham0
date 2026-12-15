/**
 * Unit test logic Phase 23 — sửa mic luôn mở và bỏ đọc to phản hồi:
 * 1. Chrome (continuous=true) trả lại mọi câu từ đầu phiên: mỗi câu chỉ chạy đúng một lần.
 * 2. Im lặng là bình thường: mic mở phiên mới, không tính lỗi, không tự tắt.
 * 3. Lỗi mạng vẫn thử lại tối đa 3 lần; nghe được giọng thì bộ đếm về 0.
 * 4. App không còn đọc to phản hồi (mic luôn mở từng nghe lại giọng máy và chạy thành lệnh).
 */
declare const process: { exit(code: number): never };
declare function require(name: string): any;
import { ContinuousVoice, type ContinuousRecognitionSession, type ContinuousRecognitionResultEvent } from '../src/modules/continuousVoice';
import { DEFAULT_SETTINGS } from '../src/core/settings';

let passed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (!cond) throw new Error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  passed++;
  console.log(`PASS: ${name}`);
}
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Phiên giả làm đúng như Chrome: `results` cộng dồn cả phiên, `resultIndex` chỉ câu vừa đổi. */
class ChromeLikeSession implements ContinuousRecognitionSession {
  onresult: ((event: ContinuousRecognitionResultEvent) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  private items: Array<{ isFinal: boolean; text: string }> = [];
  start(): void {}
  stop(): void {}
  abort(): void {}
  /** false = trình duyệt không gửi resultIndex (app phải tự nhớ câu đã xử lý). */
  sendIndex = true;
  private emit(index: number): void {
    const results: any = { length: this.items.length };
    this.items.forEach((it, i) => (results[i] = { isFinal: it.isFinal, length: 1, 0: { transcript: it.text, confidence: 0.9 } }));
    this.onresult?.(this.sendIndex ? { results, resultIndex: index } : { results });
  }
  /** Người dùng nói một câu: vài kết quả tạm rồi câu cuối, cùng một vị trí. */
  say(text: string): void {
    const index = this.items.length;
    const words = text.split(' ');
    this.items.push({ isFinal: false, text: words[0] });
    this.emit(index);
    this.items[index] = { isFinal: true, text };
    this.emit(index);
  }
  silence(withEnd = true): void {
    this.onerror?.({ error: 'no-speech' });
    if (withEnd) this.onend?.();
  }
  fail(code: string): void {
    this.onerror?.({ error: code });
    this.onend?.();
  }
}

function makeVoice(): { voice: ContinuousVoice; sessions: ChromeLikeSession[]; heard: string[]; errors: string[] } {
  const sessions: ChromeLikeSession[] = [];
  const heard: string[] = [];
  const errors: string[] = [];
  const voice = new ContinuousVoice(
    () => {
      const s = new ChromeLikeSession();
      sessions.push(s);
      return s;
    },
    { onFinal: (t) => heard.push(t), onInterim: () => {}, onState: () => {}, onErrorMessage: (m) => errors.push(m) },
    { maxRetries: 3, retryBaseDelayMs: 5, hearingQuietMs: 20 },
  );
  voice.enable();
  sessions[0].onstart?.();
  return { voice, sessions, heard, errors };
}

async function testEachSentenceOnce(): Promise<void> {
  const { sessions, heard } = makeVoice();
  for (const t of ['tách lớp', 'phóng to CPU', 'đặt lại góc nhìn']) sessions[0].say(t);
  {
    const other = makeVoice();
    other.sessions[0].sendIndex = false;
    for (const t of ['tách lớp', 'phóng to CPU', 'đặt lại góc nhìn']) other.sessions[0].say(t);
    check('trình duyệt không gửi resultIndex → vẫn mỗi câu một lệnh', other.heard.length === 3, JSON.stringify(other.heard));
  }
  check('nói 3 câu trong một phiên → đúng 3 lệnh, không lặp', JSON.stringify(heard) === JSON.stringify(['tách lớp', 'phóng to CPU', 'đặt lại góc nhìn']), JSON.stringify(heard));
  // Phiên mới (Chrome tự kết thúc phiên) bắt đầu lại từ vị trí 0: câu mới vẫn được nhận.
  sessions[0].onend?.();
  sessions[1].onstart?.();
  sessions[1].say('tách lớp');
  check('phiên mới nói lại câu cũ → vẫn chạy (là lần nói mới)', heard.length === 4 && heard[3] === 'tách lớp');
}

async function testSilence(): Promise<void> {
  const { voice, sessions, errors } = makeVoice();
  for (let i = 0; i < 10; i++) {
    sessions[sessions.length - 1].silence();
    sessions[sessions.length - 1].onstart?.();
  }
  check('im lặng 10 lần liên tiếp → mic vẫn bật, đang nghe', voice.isEnabled() && voice.getState() === 'listening', voice.getState());
  check('im lặng → mỗi lần mở đúng một phiên mới', sessions.length === 11, `${sessions.length}`);
  check('im lặng → không báo lỗi, không tính lần thử lại', errors.length === 0 && voice.getRetryCount() === 0);
  // Phòng khi trình duyệt không bắn onend sau no-speech.
  sessions[sessions.length - 1].silence(false);
  await sleep(1700);
  check('im lặng mà không có onend → vẫn tự mở phiên mới', sessions.length === 12 && voice.isEnabled());
  voice.disable();
  const n = sessions.length;
  sessions[n - 1].silence(false);
  await sleep(1700);
  check('đã tắt mic thì im lặng không mở lại phiên', sessions.length === n && !voice.isEnabled());
}

async function testNetwork(): Promise<void> {
  {
    const { voice, sessions, errors } = makeVoice();
    for (let i = 0; i < 4; i++) {
      sessions[sessions.length - 1].fail('network');
      await sleep(40);
      sessions[sessions.length - 1].onstart?.();
    }
    check('mất mạng 4 lần liên tiếp → mic báo lỗi và tắt', !voice.isEnabled() && voice.getState() === 'error' && errors.length === 1);
  }
  {
    const { voice, sessions } = makeVoice();
    for (let i = 0; i < 6; i++) {
      sessions[sessions.length - 1].fail('network');
      await sleep(40);
      sessions[sessions.length - 1].onstart?.();
      sessions[sessions.length - 1].say('phóng to CPU');
    }
    check('mạng chập chờn nhưng vẫn nghe được giọng giữa các lần → mic không tắt', voice.isEnabled() && voice.getRetryCount() === 0);
  }
}

function testNoSpokenReplies(): void {
  const fs = require('fs');
  const path = require('path');
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|html)$/.test(f)) files.push(p);
    }
  };
  walk('src');
  files.push('index.html');
  const speaking = files.filter((f) => /speechSynthesis|SpeechSynthesisUtterance|set-speak-responses/.test(fs.readFileSync(f, 'utf8')));
  check('app không còn chỗ nào đọc to phản hồi', speaking.length === 0, speaking.join(', '));
  check('cài đặt không còn tùy chọn đọc to', !('speakResponses' in DEFAULT_SETTINGS));
}

(async () => {
  try {
    await testEachSentenceOnce();
    await testSilence();
    await testNetwork();
    testNoSpokenReplies();
    console.log(`ALL PHASE 23 LOGIC TESTS PASSED (${passed} checks)`);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
})();
