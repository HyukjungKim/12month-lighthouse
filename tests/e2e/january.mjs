// 브라우저 창 2개로 1월을 처음부터 끝까지 하고, 도중에 창과 서버를 모두 껐다가 이어 한다.
// 실행: node tests/e2e/january.mjs [그림을 저장할 폴더]  (이야기 내용은 출력하지 않는다)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8799, URL = `http://localhost:${PORT}`, shots = process.argv[2], store = mkdtempSync(join(tmpdir(), 'lighthouse-'));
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
async function round(k, s) {
  const n = k.view.play.round; await Promise.all([read(k), read(s)]);
  const storm = k.view.play.sky === 'storm';
  for (let i = 0; i < 3; i++) {
    const { stock, buildings, tradeGet } = k.view.play, ruined = buildings.find((b) => b.broken), free = buildings.find((b) => !b.built);
    if (ruined && stock.wood) { await click(k, 'sheet:repair'); await act(k, `do:repair:${ruined.id}`); }
    else if (free && stock.wood >= 2 && stock.stone >= 1) { await click(k, 'sheet:build'); if (i === 0) await shot(k, `build-${n}`); await act(k, `do:build:${free.id}`); }
    else if (stock.wood < 10 || stock.stone < 10) await act(k, `do:gather:${stock.stone >= 10 || (stock.wood <= stock.stone * 2 && stock.wood < 10) ? 'wood' : 'stone'}`);
    const g = k.view.play.goals[0], rest = Math.min(k.view.play.stock.stone - 1, g.n - g.have);
    if (rest > 0) { await click(k, 'sheet:pile:0'); await act(k, `do:deposit:0:${rest}`); }
    const q = s.view.play;
    if (storm && !q.lit && q.stock.oil) await act(s, 'do:light');
    else if (q.stock.fish >= 4) { await click(s, 'sheet:trade'); for (let j = 0; j < tradeGet; j++) await click(s, 'want:oil'); await act(s, 'trade'); }
    else await act(s, 'do:fish');
    const r = s.view.play.request, now = s.view.play.stock;
    if (r && Object.entries(r.cost).every(([a, b]) => now[a] >= b + (a === 'fish' ? 2 : a === 'oil' ? 1 : 0))) await act(s, 'do:give');
    const spare = s.view.play.stock.oil - 2, goal = s.view.play.goals[1], put = Math.min(spare, goal.n - goal.have);
    if (put > 0) { await click(s, 'sheet:pile:1'); await act(s, `do:deposit:1:${put}`); }
  }
  if (n === 2) { await shot(k, 'play-keeper'); await shot(s, 'play-sailor'); }
  await end(k); await until(() => s.view.play?.ended[0], '상대가 마친 것'); await end(s);
  await until(() => k.view.play?.round !== n && s.view.play?.round !== n, `${n}라운드 끝`);
  if (n === 3) await shot(k, 'round-end');
}

const began = Date.now(); await up(); const browser = await chromium.launch();
try {
  const ctx = [await browser.newContext(phone), await browser.newContext(phone)];
  let [k, s] = [watch(await ctx[0].newPage(), 0), watch(await ctx[1].newPage(), 1)];
  await k.page.goto(URL); await shot(k, 'home'); await click(k, 'create'); await until(() => k.view, '방 만들기');
  const code = k.view.code; await s.page.goto(URL); await s.page.fill('#code', code); await s.page.getByRole('button', { name: '들어가기' }).click();
  await until(() => s.view && k.view.online[1], '둘 다 입장'); assert.deepEqual([k.view.seat, s.view.seat], [0, 1]);
  await k.page.fill('#nick', '<b>별</b>'); await k.page.getByRole('button', { name: '정하기' }).click(); await until(() => s.view.names[0] === 'b별/b', '이름');
  await shot(k, 'lobby'); await click(k, 'do:start'); await until(() => s.view.phase === 'intro', '시작');
  await shot(k, 'intro');
  for (const p of [k, s]) { while (await p.page.locator('[data-act="page:1"]').count()) await click(p, 'page:1'); await click(p, 'ready:1'); }
  await until(() => k.view.phase === 'play' && s.view.phase === 'play', '1라운드');
  for (let r = 1; r <= 8; r++) {
    if (r === 3) { await k.page.waitForTimeout(600); await shot(k, 'event'); }
    if (r === 5) {
      // 5라운드 도중에 한 명은 행동하고, 창 두 개와 서버를 모두 닫았다가 다시 연다
      await read(k); await act(k, k.view.play.stock.stone < 10 ? 'do:gather:stone' : 'do:gather:wood'); const before = structuredClone(k.view.play);
      await k.page.close(); await s.page.close(); await down(); await up();
      [k, s] = [watch(await ctx[0].newPage(), 0), watch(await ctx[1].newPage(), 1)];
      for (const p of [k, s]) { await p.page.goto(URL); await click(p, 'resume'); await until(() => p.view, '이어하기'); }
      await until(() => k.view.online[1], '다시 만남'); assert.deepEqual([k.view.seat, s.view.seat], [0, 1]);
      assert.deepEqual(k.view.play, before); console.log('✓ 5라운드 도중 창 2개와 서버를 껐다 켠 뒤 같은 상태로 이어짐');
      await read(k); while (k.view.play.left[0] && (k.view.play.stock.wood < 10 || k.view.play.stock.stone < 10)) await act(k, k.view.play.stock.wood < 10 ? 'do:gather:wood' : 'do:gather:stone');
      await read(s); for (let i = 0; i < 3; i++) await act(s, s.view.play.stock.fish < 10 ? 'do:fish' : 'do:light');
      await end(k); await until(() => s.view.play.ended[0], '마침'); await end(s); await until(() => k.view.play?.round === 6 && s.view.play?.round === 6, '6라운드');
      continue;
    }
    await round(k, s); if (k.view.phase !== 'play') break;
  }
  await until(() => k.view.phase === 'outcome' && s.view.phase === 'outcome', '월말'); await shot(k, 'outcome');
  for (const p of [k, s]) { while (await p.page.locator('[data-act="page:1"]').count()) await click(p, 'page:1'); await click(p, 'ready:1'); }
  await until(() => k.view.phase === 'choice' && s.view.phase === 'choice', '선택');
  const [x, y] = k.view.choice.options; await act(k, `vote:${x.id}`);
  await until(() => s.view.choice.voted[0], '상대가 골랐다는 표시'); assert.equal(s.view.choice.votes, null); assert.ok(!JSON.stringify(s.view.choice).includes(`"mine":"${x.id}"`)); await shot(k, 'choice');
  await act(s, `vote:${y.id}`); await until(() => k.view.choice.votes, '공개'); await shot(s, 'reveal');
  await act(k, `agree:${x.id}`); await act(s, `agree:${y.id}`); assert.equal(k.view.phase, 'choice'); await act(s, `agree:${x.id}`);
  await until(() => k.view.phase === 'naming' && s.view.phase === 'naming', '이름 붙이기');
  await s.page.fill('#place', '첫 발자국'); await s.page.getByRole('button', { name: '제안', exact: true }).click(); await until(() => k.view.naming.proposal, '제안'); await shot(k, 'naming');
  await act(k, 'do:accept'); await until(() => k.view.phase === 'diary' && s.view.phase === 'diary', '일기');
  await k.page.waitForTimeout(1500); if (shots) await k.page.screenshot({ path: join(shots, 'diary.png'), fullPage: true });
  assert.equal(await k.page.locator('.pair figure').count(), 2);
  await k.page.evaluate(() => { delete Navigator.prototype.canShare; });
  const [file] = await Promise.all([k.page.waitForEvent('download'), click(k, 'save:1')]); const png = join(shots ?? store, 'diary-export.png'); await file.saveAs(png);
  const { statSync } = await import('node:fs'); assert.ok(statSync(png).size > 200_000); console.log('✓ 일기 이미지 저장, 지난달 비교');
  for (const p of [k, s]) await click(p, 'ready:1'); await until(() => k.view.month === 2 && k.view.phase === 'intro', '2월');
  console.log(`✓ 창 2개로 1월을 끝까지 진행하고 2월로 이어짐 (결과: ${k.view.diaries[0].result})`);
  // 복구 코드로 새 방 만들기
  await click(k, 'sheet:menu'); await click(k, 'sheet:backup'); await until(() => k.backup, '복구 코드'); await shot(k, 'backup');
  const third = watch(await (await browser.newContext(phone)).newPage(), 9); await third.page.goto(URL); await click(third, 'sheet:restore'); await third.page.fill('#restore', k.backup); await third.page.getByRole('button', { name: '불러오기', exact: true }).click(); await click(third, 'seat:1'); await until(() => third.view, '불러온 방');
  assert.notEqual(third.view.code, code); assert.equal(third.view.seat, 1); assert.deepEqual([third.view.diaries, third.view.island, third.view.month, third.view.pages], [k.view.diaries, k.view.island, 2, k.view.pages]); console.log('✓ 복구 코드로 새 방에서 이어짐');
  // 자리 기록이 없는 폰은 상대의 승인을 받는다
  await s.page.close(); await until(() => !k.view.online[1], '자리 비움'); const fresh = watch(await (await browser.newContext(phone)).newPage(), 9); await fresh.page.goto(`${URL}/?room=${code}`); await until(() => k.view.rejoin, '입장 요청'); await click(k, 'admit:1'); await until(() => fresh.view, '승인 뒤 입장'); assert.equal(fresh.view.seat, 1); console.log('✓ 폰을 바꿔도 상대 승인으로 같은 자리에 앉음');
  assert.ok(frames[0].every((m) => !m.view?.play || !('request' in m.view.play))); assert.ok(frames[1].every((m) => !m.view?.play || !('sky' in m.view.play))); console.log('✓ 상대만 볼 정보가 전송되지 않음');
  assert.deepEqual(errors, []); console.log(`✓ 화면 오류 없음 (${Math.round((Date.now() - began) / 1000)}초)`);
} finally { await browser.close(); await down().catch(() => {}); rmSync(store, { recursive: true, force: true }); }
