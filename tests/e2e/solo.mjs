// 혼자 하는 연습 섬을 브라우저 창 1개로 1월 끝까지 확인한다.
// 실행: node tests/e2e/solo.mjs [그림을 저장할 폴더]  (이야기 내용은 출력하지 않는다)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8799, URL = `http://localhost:${PORT}`, shots = process.argv[2], store = mkdtempSync(join(tmpdir(), 'lighthouse-s-'));
let server;
async function up() {
  server = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--persist-to', store, '--inspector-port', '0'], { stdio: 'ignore', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(URL)).ok) return; } catch { /* 아직 */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error('서버가 켜지지 않았어요');
}
const down = async () => { const gone = new Promise((r) => server.once('exit', r)); process.kill(-server.pid, 'SIGTERM'); await gone; await new Promise((r) => setTimeout(r, 800)); };
const phone = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'ko-KR', deviceScaleFactor: shots ? 2 : 1 };
const frames = [[], []], errors = [];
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
const began = Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
await up(); const browser = await chromium.launch();
try {
  const ctx = await browser.newContext(phone), p = watch(await ctx.newPage(), 0);
  // 둘이 하는 섬을 하나 만들어 두고, 연습이 이어하기 단추를 덮지 않는지 본다
  await p.page.goto(URL); await click(p, 'create'); await until(() => p.view, '둘이 하는 방'); const real = p.view.code; assert.equal(p.view.solo, false); await p.page.goBack(); await wait(200);
  await click(p, 'sheet:solo'); await shot(p, 'solo-sheet'); p.view = null; await click(p, 'solo'); await until(() => p.view, '연습 섬'); const code = p.view.code;
  assert.equal(p.view.solo, true); assert.equal(p.view.phase, 'intro');
  while (await p.page.locator('[data-act="page:1"]').count()) await click(p, 'page:1');
  await click(p, 'ready:1'); await until(() => p.view.phase === 'play', '1라운드');
  // 처음에는 게임 방법이 저절로 열리고, 한 번 보면 다시 뜨지 않는다
  await p.page.locator('.guide').waitFor(); const goals = p.view.play.goals.length;
  assert.equal(await p.page.locator('.aims li').count(), goals);
  for (const [w, h] of [[320, 568], [390, 780], [844, 390]]) { await p.page.setViewportSize({ width: w, height: h }); for (let i = 0; i < 4; i++) { await p.page.locator(`.tabs [data-act="guide:${i}"]`).click(); await wait(300); if (shots) await p.page.screenshot({ path: join(shots, `guide-${w}-${i}.png`) }); const bad = await p.page.evaluate(() => [...document.querySelectorAll('.guide *')].filter((e) => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 || (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 2 && !e.closest('svg')); }).map((e) => e.className || e.tagName)); assert.deepEqual(bad, [], `${w} ${i}`); } }
  await p.page.setViewportSize({ width: 390, height: 780 }); await p.page.locator('.guide .main').click(); await wait(150); assert.equal(await p.page.locator('.guide').count(), 0);
  await click(p, 'sheet:guide'); await p.page.locator('.guide').waitFor(); await p.page.locator('.guide [data-act="close"]').first().click(); await read(p); console.log('✓ 게임 방법이 처음 한 번 저절로 열리고, 물음표로 다시 볼 수 있음');
  await shot(p, 'solo-keeper');
  assert.ok(p.view.play.sky && !('request' in p.view.play));
  const hand = async (n) => { if (p.view.seat !== n) { await click(p, `hand:${n}`); await until(() => p.view.seat === n, '역할 바꾸기'); } };
  await hand(1); assert.ok(!('sky' in p.view.play) && 'request' in p.view.play); await shot(p, 'solo-sailor'); await hand(0);

  const wrong = [];
  for (const [w, h] of [[320, 568], [360, 640], [390, 780], [844, 390], [1280, 800]]) for (const n of [0, 1]) {
    await p.page.setViewportSize({ width: w, height: h }); await hand(n); await wait(150);
    const bad = await p.page.evaluate(() => { const out = [], box = (q) => document.querySelector(q).getBoundingClientRect(), s = box('.stage'), t = box('.hands'), l = box('.log'), f = box('footer'); if (t.bottom > s.bottom + 1 || t.top < s.top) out.push('hands'); if (l.bottom > t.top + 1) out.push('log over hands'); if (f.bottom > innerHeight + 1) out.push('footer'); for (const b of document.querySelectorAll('.hands button')) if (b.scrollWidth > b.clientWidth + 1 || b.offsetHeight < 44) out.push('button'); return out; });
    if (shots) { await wait(400); await p.page.screenshot({ path: join(shots, `solo-${w}-${n}.png`) }); }
    if (bad.length) wrong.push(`${w}x${h} ${n}: ${bad}`);
  }
  assert.deepEqual(wrong, []); await p.page.setViewportSize({ width: 390, height: 780 }); await hand(0); console.log('✓ 역할을 바꾸며 각자의 비밀만 보이고, 작은 화면에서도 단추가 겹치지 않음');

  // 역할을 바꾸자마자 누른 행동이 엉뚱한 역할로 가지 않는다
  await p.page.evaluate(() => { document.querySelector('[data-act="hand:1"]').click(); document.querySelector('[data-act="do:gather:wood"]').click(); }); await until(() => p.view.seat === 1, '바꾸기'); await wait(200); assert.deepEqual(p.view.play.left, [3, 3]); assert.equal(await p.page.locator('#toast.on').count(), 0); await hand(0);

  while (p.view.phase === 'play') {
    const r = p.view.play.round; await read(p); assert.equal(p.view.seat, 0);
    if (r === 4) { p.view = null; await p.page.reload(); await until(() => p.view, '새로고침'); await p.page.locator('.play').waitFor(); await wait(200); assert.equal(await p.page.locator('.guide').count(), 0); await read(p); assert.equal(p.view.play.round, 4); }
    const st = p.view.play.stock; await act(p, st.wood <= st.stone ? 'do:gather:wood' : 'do:gather:stone');
    await end(p); await until(() => p.view.seat === 1, '뱃사람 차례'); await wait(80);
    if (p.view.play.stock.fish < 9) await act(p, 'do:fish'); if (r % 2 && p.view.play.stock.oil > 1) await act(p, 'do:light');
    await end(p); await until(() => p.view.phase !== 'play' || p.view.play.round === r + 1, '라운드'); await wait(80);
  }
  await read(p); while (await p.page.locator('[data-act="page:1"]').count()) await click(p, 'page:1'); await click(p, 'ready:1'); await until(() => p.view.phase === 'choice', '선택'); await shot(p, 'solo-choice');
  const o = p.view.choice.options; await click(p, `vote:${o[0].id}`); await until(() => p.view.seat === 1, '뱃사람 마음'); assert.equal(p.view.choice.mine, null); await click(p, `vote:${o[1].id}`); await until(() => p.view.choice?.votes, '공개'); await shot(p, 'solo-reveal');
  await click(p, `agree:${o[1].id}`); await until(() => p.view.phase === 'naming', '이름'); await p.page.fill('#place', '연습 자리'); await p.page.click('form[data-form=name] button'); await until(() => p.view.phase === 'diary', '일기');
  await click(p, 'ready:1'); await until(() => p.view.month === 2 && p.view.phase === 'intro', '2월'); console.log('✓ 창 하나로 1월을 끝까지 하고 2월로 이어짐');

  const q = watch(await (await browser.newContext(phone)).newPage(), 1); await q.page.goto(`${URL}/?room=${code}`); await q.page.locator('.notice').waitFor(); assert.equal(q.view, null); console.log('✓ 하고 있는 연습 섬에는 다른 사람이 들어오지 못함');
  await click(p, 'sheet:menu'); assert.equal(await p.page.locator('.sheet [data-act="share"]').count(), 0); await click(p, 'sheet:backup'); await until(() => p.backup, '복구 코드'); await p.page.locator('.sheet button[data-act="close"]').last().click();
  await p.page.goBack(); await wait(250); assert.ok((await p.page.locator('[data-act="resume"]').textContent()).includes(real)); await shot(p, 'solo-home');
  await click(p, 'sheet:solo'); p.view = null; await click(p, 'resume:solo'); await until(() => p.view, '이어하기'); assert.deepEqual([p.view.code, p.view.month], [code, 2]);
  await q.page.goto(URL); await click(q, 'sheet:restore'); await q.page.fill('#restore', p.backup); await q.page.click('.sheet .btn.main'); await until(() => q.view, '복구'); assert.deepEqual([q.view.solo, q.view.month], [true, 2]); console.log('✓ 연습과 둘이 하는 섬을 따로 이어 하고, 복구 코드로도 이어짐');
  assert.deepEqual(errors, []); console.log(`✓ 화면 오류 없음 (${Math.round((Date.now() - began) / 1000)}초)`);
} finally { await browser.close(); await down().catch(() => {}); rmSync(store, { recursive: true, force: true }); }
