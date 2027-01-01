// 폰에서 불편했던 곳들을 브라우저 창 2개로 확인한다.
// 실행: node tests/e2e/comfort.mjs [그림을 저장할 폴더]  (이야기 내용은 출력하지 않는다)
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8798, URL = `http://localhost:${PORT}`, shots = process.argv[2], store = mkdtempSync(join(tmpdir(), 'lighthouse-c-'));
let server;
async function up() {
  server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--persist-to', store, '--inspector-port', '0'], { stdio: 'ignore', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(URL)).ok) return; } catch { /* 아직 */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('서버가 켜지지 않았어요');
}
const down = async () => { const gone = new Promise((r) => server.once('exit', r)); process.kill(-server.pid, 'SIGTERM'); await gone; await new Promise((r) => setTimeout(r, 800)); };
const phone = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'ko-KR', deviceScaleFactor: shots ? 2 : 1 };
const frames = [[], []], errors = [];
/** 실제로 재생을 시작한 소리를 적어 둔다 */
const listen = () => { window.heard = []; window.tunes = []; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.player = this; window.tunes.push(this.src); return play.call(this); }; const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { let peak = 0; for (const v of this.buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(v)); window.heard.push({ loop: this.loop, s: this.buffer.duration, peak }); return start.apply(this, a); }; };
function watch(page, who) {
  const p = { page, who, view: null, backup: '' };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    const t = String(payload); if (t[0] !== '{') return;
    const m = JSON.parse(t); frames[who]?.push(m);
    if (m.t === 'view') p.view = m.view; if (m.t === 'backup') p.backup = m.code;
  }));
  return p;
}
const shot = async (p, name) => { if (shots) { await p.page.waitForTimeout(1500); await p.page.screenshot({ path: join(shots, `${name}.png`) }); } };
const click = (p, act) => p.page.locator(`[data-act="${act}"]`).first().click({ timeout: 8000 });
const until = async (test, what) => { for (let i = 0; i < 200; i++) { if (test()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error(`기다리다 멈춤: ${what}`); };
/** 떠 있는 라운드 결과와 이야기를 읽고 닫는다 */
async function read(p) {
  for (let i = 0; i < 8; i++) {
    await p.page.waitForTimeout(60);
    if (await p.page.locator('.show').count()) { await click(p, 'skip'); continue; }
    if (!(await p.page.locator('.sheet').count())) return;
    if (await p.page.locator('.sheet [data-act="page:1"]').count()) await click(p, 'page:1'); else await click(p, 'close');
  }
}
async function act(p, action) { const seq = p.view.seq; await click(p, action); await until(() => p.view.seq > seq, action); }
async function end(p) { if (p.view.play.left[p.view.seat]) { await click(p, 'sheet:end'); await p.page.locator('.sheet [data-act="do:end:1"]').click(); } else await click(p, 'do:end:1'); }
/** 불편했던 곳들: 뒤로 가기, 빠른 연타, 되돌리기, 놓친 부탁, 다시 뜨는 이야기, 작은 화면 */
const began = Date.now(); await up(); const browser = await chromium.launch();
const sheets = (p) => p.page.locator('.sheet').count(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const ctx = [await browser.newContext(phone), await browser.newContext(phone)];
  const [k, s] = [watch(await ctx[0].newPage(), 0), watch(await ctx[1].newPage(), 1)]; await k.page.addInitScript(listen);
  await k.page.goto(URL); assert.ok(await k.page.locator('.cover img').evaluate((i) => i.decode().then(() => i.naturalWidth > 500))); await shot(k, 'home');
  await k.page.goto(URL); await click(k, 'sheet:restore'); await k.page.goBack(); await wait(150); assert.equal(await sheets(k), 0); assert.ok(k.page.url().startsWith(URL));
  await click(k, 'create'); await until(() => k.view, '방'); await s.page.goto(`${URL}/?room=${k.view.code}`); await until(() => s.view && k.view.online[1], '입장'); await shot(k, 'lobby');
  await click(k, 'do:start'); await until(() => s.view.phase === 'intro', '시작');
  for (const p of [k, s]) { while (await p.page.locator('[data-act="page:1"]').count()) await click(p, 'page:1'); await click(p, 'ready:1'); }
  await until(() => k.view.phase === 'play' && s.view.phase === 'play', '1라운드'); await read(k); await read(s); await shot(k, 'keeper'); await shot(s, 'sailor');

  await click(k, 'sheet:menu'); await click(k, 'sheet:folk'); await k.page.goBack(); await wait(150); assert.equal(await sheets(k), 0); assert.equal(await k.page.locator('.play').count(), 1);
  await click(k, 'sheet:menu'); await click(k, 'close'); await wait(150); await k.page.goBack(); await wait(200); assert.equal(await k.page.locator('.home').count(), 1); await click(k, 'resume'); await until(() => k.page && k.view.online[0], '다시'); await k.page.locator('.play').waitFor(); await read(k);
  console.log('✓ 뒤로 가기는 종이를 닫고, 그다음 첫 화면으로 감');

  const box = await s.page.locator('[data-act="do:fish"]').boundingBox(); for (let i = 0; i < 3; i++) await s.page.touchscreen.tap(box.x + 30, box.y + 30);
  await until(() => s.view.play.left[1] === 0, '연타 3번'); console.log('✓ 빠르게 3번 눌러도 3번 모두 처리됨');
  // 둘이 동시에 이어 눌러도 놓치지 않는다
  const kb = await k.page.locator('[data-act="do:gather:stone"]').boundingBox(), tap = () => k.page.touchscreen.tap(kb.x + 20, kb.y + 30); await tap(); await click(s, 'do:end:1'); await tap(); await wait(400); await act(s, 'do:end:0');
  assert.equal(k.view.play.left[0], 1);
  const stone = k.view.play.stock.stone; await act(k, 'do:undo'); assert.equal(k.view.play.stock.stone, stone - 2); assert.equal(k.view.play.left[0], 2);
  await click(k, 'sheet:pile:0'); await shot(k, 'pile'); await act(k, 'do:deposit:0:1'); assert.equal(k.view.play.goals[0].have, 1); await act(k, 'do:undo'); assert.equal(k.view.play.goals[0].have, 0); console.log('✓ 채집과 보태기를 되돌림');

  for (let r = 1; r <= 2; r++) { for (const p of [k, s]) { await read(p); await end(p); await wait(120); } await until(() => k.view.play.round === r + 1 && s.view.play.round === r + 1, '라운드'); }
  assert.ok(k.view.play.last.missedName); await wait(200); assert.equal(await k.page.locator('.sum .bad').filter({ hasText: k.view.play.last.missedName }).count(), 1); await shot(k, 'missed');
  await read(k); k.view = null; await k.page.reload(); await until(() => k.view, '새로고침'); await wait(500); assert.equal(await sheets(k), 0); console.log('✓ 놓친 부탁을 알리고, 읽은 이야기는 새로고침해도 다시 뜨지 않음');
  assert.ok(frames[0].every((m) => !m.view?.play || !('request' in m.view.play)));

  // 소리: 누르면 나고, 끄면 나지 않고, 끈 것은 새로고침해도 이어진다
  const heard = () => k.page.evaluate(() => window.heard.length);
  await act(k, 'do:gather:wood'); await wait(500); const played = await k.page.evaluate(() => window.heard);
  assert.ok(played.some((x) => x.loop && x.s > 10 && x.peak > 0.02), '배경 소리'); assert.ok(played.some((x) => !x.loop && x.peak > 0.05), '효과음');
  // 음악: 그달의 곡이 흐르고, 음악만 따로 끌 수 있다
  const tune = () => k.page.evaluate(() => ({ src: window.player.src, long: window.player.duration, on: !window.player.paused, at: window.player.currentTime, broken: !!window.player.error }));
  const t1 = await tune(); assert.ok(t1.src.startsWith('blob:') && t1.long > 100 && t1.on && !t1.broken, JSON.stringify(t1)); assert.ok(await k.page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('music-01'))), '1월 곡'); await wait(600); assert.ok((await tune()).at > t1.at);
  const taps = () => k.page.evaluate(() => window.heard.length), quietly = await taps(); await click(k, 'sheet:menu'); await wait(150); assert.ok(await taps() > quietly, '누르는 소리');
  await click(k, 'quiet'); await wait(1300); assert.equal((await tune()).on, false); await click(k, 'quiet'); await wait(1300); assert.equal((await tune()).on, true); await k.page.locator('.sheet button[data-act="close"]').last().click(); console.log('✓ 그달의 곡이 흐르고, 음악만 따로 끄고 켤 수 있음');
  await click(k, 'sheet:menu'); await click(k, 'mute'); await click(k, 'sheet:credits'); assert.ok(await k.page.locator('.credits li').count() >= 35); await shot(k, 'credits'); await k.page.locator('.sheet button[data-act="close"]').last().click(); await read(k);
  const before = await heard(); await act(k, 'do:gather:wood'); await wait(300); assert.equal(await heard(), before);
  await k.page.reload(); await k.page.locator('.play').waitFor(); await read(k); await act(k, 'do:undo'); await act(k, 'do:gather:wood'); await wait(300); assert.equal(await heard(), 0);
  const all = await k.page.evaluate(async () => { const src = await (await fetch(document.querySelector('script[src]').src)).text(), c = new AudioContext(), out = []; for (const m of new Set(src.match(/\/assets\/\w+-[\w-]+\.mp3|data:audio\/mpeg;base64,[\w+/=]+/g))) out.push((await c.decodeAudioData(await (await fetch(m)).arrayBuffer())).duration); return out; });
  assert.equal(all.length, readdirSync('src/client/sound').filter((f) => f.endsWith('.mp3')).length); assert.ok(all.every((d) => d > 0.05)); console.log(`✓ 소리가 나고, 끄면 조용하고, 소리 파일 ${all.length}개가 모두 열림`);

  const wrong = []; await read(s);
  for (const [w, h] of [[320, 568], [360, 640], [390, 780], [844, 390], [1280, 800]]) for (const p of [k, s]) {
    await p.page.setViewportSize({ width: w, height: h }); await wait(150);
    const bad = await p.page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('.play button:not(.whole),.secret p,.secret small,.goal span,.part b,.cell span')) { const b = e.getBoundingClientRect(); if (b.right > innerWidth + 1 || b.left < -1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push('x:' + (e.dataset.act ?? e.className) + e.textContent.slice(0, 4)); } const s = document.querySelector('.secret'); if (s.scrollHeight > s.clientHeight + 2) out.push('secret'); const f = document.querySelector('footer').getBoundingClientRect(); if (f.bottom > innerHeight + 1) out.push('footer ' + f.bottom); const a = document.querySelector('.acts').getBoundingClientRect(); if (a.bottom > f.top + 1) out.push('acts under footer ' + Math.round(a.bottom - f.top)); return out; });
    if (shots) { await wait(500); await p.page.screenshot({ path: join(shots, `size-${w}-${p.who}.png`) }); }
    const bar = await p.page.evaluate(() => [...document.querySelectorAll('.bar .icon')].map((e) => e.getBoundingClientRect()).every((b) => b.width >= 40 && b.height >= 40 && b.right <= innerWidth)); if (!bar) bad.push('위쪽 단추');
    if (bad.length) wrong.push(`${w}x${h} ${p.who}: ${bad}`);
  }
  assert.deepEqual(wrong, []);
  console.log('✓ 320부터 1280까지, 가로 화면에서도 라운드 끝 단추가 보이고 글이 잘리지 않음');
  assert.deepEqual(errors, []); console.log(`✓ 화면 오류 없음 (${Math.round((Date.now() - began) / 1000)}초)`);
} finally { await browser.close(); await down().catch(() => {}); rmSync(store, { recursive: true, force: true }); }
