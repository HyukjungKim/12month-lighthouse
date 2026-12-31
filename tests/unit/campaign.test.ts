import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLUMSY, playMonth, USUAL, type Skill } from '../../src/game/bot';
import { act, newCampaign, SAVE_VERSION, wake } from '../../src/game/engine';
import { monthOf } from '../../story';
import { actAlone } from '../../src/game/solo';
import type { Action } from '../../src/shared/types';
import { decode, encode, load, migrate, NewerSave } from '../../src/game/save';
import type { Campaign } from '../../src/game/types';
import { viewFor } from '../../src/game/view';
import { MONTHS } from '../../story';
import { rng } from './helpers';

const link = { code: '123456', online: [true, true] as [boolean, boolean], joined: [true, true] as [boolean, boolean], rejoin: false };
const finish = (seed: number, skill = USUAL) => { const c = newCampaign(seed), r = rng(seed); while (playMonth(c, skill, r)); return c; };

describe('이어서 하기', () => {
  it('500번 모두 3월 끝까지 가고, 월별 성공률이 목표의 ±5%p 안이다', () => {
    const ok = [0, 0, 0];
    for (let i = 0; i < 500; i++) { const c = finish(20260101 + i * 7919); expect(c.phase).toBe('waiting'); expect(c.month).toBe(4); c.diaries.forEach((d, k) => { if (d.result === 'success') ok[k]++; }); }
    [90, 75, 65].forEach((t, k) => expect(Math.abs(ok[k] / 5 - t)).toBeLessThanOrEqual(5));
  });
  it('말로 전하면 성공률이 확실히 높고, 말없이 하는 어떤 방법보다 낫다', () => {
    const N = 250, rate = (skill: Skill) => { const ok = [0, 0, 0]; for (let i = 0; i < N; i++) finish(777 + i * 7919, skill).diaries.forEach((d, k) => { if (d.result === 'success') ok[k]++; }); return ok.map((x) => (x / N) * 100); };
    const talk = rate({ miss: 0, slip: 0.2, guess: 0 }), quiet = [0, 0.5, 1].map((guess) => rate({ miss: 1, slip: 0.2, guess }));
    talk.forEach((x, k) => expect(x - Math.max(...quiet.map((q) => q[k]))).toBeGreaterThan(25));
  }, 20_000);
  it('실패만 이어져도 막히지 않는다', () => {
    // 아무 일도 하지 않으면 매달 희망이 사라진다
    for (let seed = 0; seed < 50; seed++) {
      const c = newCampaign(seed); act(c, 0, { t: 'start' });
      const both = (a: Parameters<typeof act>[2]) => { act(c, 0, a); act(c, 1, a); };
      for (let month = 1; month <= MONTHS.length; month++) {
        expect([c.month, c.phase]).toEqual([month, 'intro']); both({ t: 'ready', on: true });
        while (c.phase === 'play') both({ t: 'end', on: true });
        expect(c.result).toBe('collapse'); both({ t: 'ready', on: true });
        const id = MONTHS[month - 1].choice.options[0].id; both({ t: 'vote', id }); both({ t: 'agree', id }); act(c, 1, { t: 'name', name: '곳' }); act(c, 0, { t: 'accept' }); both({ t: 'ready', on: true });
      }
      expect(c.phase).toBe('waiting'); expect(c.diaries.map((d) => d.result)).toEqual(['collapse', 'collapse', 'collapse']);
    }
    for (let i = 0; i < 100; i++) expect(finish(i, CLUMSY).phase).toBe('waiting');
  });
  it('기다리는 방은 달이 추가되면 이어지고, 없으면 그대로다', () => {
    const c = finish(3); expect(wake(c)).toBe(false);
    MONTHS.push({ ...MONTHS[2], month: 4 });
    try { expect(wake(c)).toBe(true); expect([c.phase, c.month]).toEqual(['intro', 4]); expect(c.places).toHaveLength(3); } finally { MONTHS.pop(); }
  });
});

describe('저장과 복구', () => {
  it('어느 장면에서든 복구 코드로 똑같이 이어진다', async () => {
    const c = newCampaign(5), r = rng(5); let n = 0;
    const same = async () => { expect(await decode(await encode(c))).toEqual(c); n++; };
    await same(); while (playMonth(c, USUAL, r)) await same();
    const d = newCampaign(6); act(d, 0, { t: 'start' }); act(d, 0, { t: 'ready', on: true }); act(d, 1, { t: 'ready', on: true }); act(d, 0, { t: 'gather', res: 'wood' });
    expect(await decode(`  ${(await encode(d)).replace(/(.{40})/g, '$1\n')} `)).toEqual(d); expect(n).toBe(4);
  });
  it('공개 전 선택은 복구 코드에 넣지 않는다', async () => {
    const c = newCampaign(5); act(c, 0, { t: 'start' }); c.phase = 'choice'; c.result = 'partial'; c.votes = ['open', null];
    expect((await decode(await encode(c))).votes).toEqual([null, null]);
  });
  it('빠지거나 바뀌거나 꾸며 낸 코드는 거절한다', async () => {
    const code = await encode(finish(8));
    await expect(decode(code.slice(0, -9))).rejects.toThrow(); await expect(decode('안녕')).rejects.toThrow();
    for (const bad of [{ month: 99 }, { phase: 'x' }, { names: ['a'] }, { buildings: [{ id: '__proto__', month: 1, broken: false, mended: 0, scar: 0 }] }]) await expect(encode({ ...finish(8), ...bad } as unknown as Campaign).then(decode)).rejects.toThrow();
  });
  it('첫 버전의 저장 견본이 지금도 그대로 이어진다', () => {
    const old = JSON.parse(readFileSync('tests/fixtures/save-v1.json', 'utf8')) as Campaign[];
    expect(old.length).toBeGreaterThanOrEqual(3);
    for (const raw of old) { const c = load(raw); expect(viewFor(c, 0, link).month).toBe(c.month); expect(c.names).toEqual(raw.names); expect(c.diaries).toEqual(raw.diaries); if (c.phase !== 'waiting') { while (c.phase === 'play') { act(c, 0, { t: 'end', on: true }); act(c, 1, { t: 'end', on: true }); } } expect(viewFor(c, 1, link).phase).toBe(c.phase); }
  });
  it('두 번째 버전의 저장 견본도 그대로 이어지고, 되돌리기까지 남는다', async () => {
    const old = JSON.parse(readFileSync('tests/fixtures/save-v2.json', 'utf8')) as Campaign[];
    for (const raw of old) { const now = { ...raw, v: SAVE_VERSION, solo: false }; expect(load(raw)).toEqual(now); expect(await decode(await encode(load(raw)))).toEqual(now); }
    const c = load(old[0]), wood = c.m!.undo!.stock.wood; act(c, 0, { t: 'undo' }); expect(c.m!.stock.wood).toBe(wood);
  });
  it('혼자 하는 연습은 두 역할을 번갈아 맡으며 규칙은 같다', () => {
    const c = newCampaign(11, true); let hand: 0 | 1 = 0; const go = (a: Action) => { hand = actAlone(c, hand, a); };
    act(c, 0, { t: 'start' }); go({ t: 'ready', on: true }); expect([c.phase, hand]).toEqual(['play', 0]);
    expect(() => go({ t: 'fish' })).toThrow();
    for (let r = 1; c.phase === 'play'; r++) { expect(c.m!.round).toBe(r); expect(viewFor(c, hand, link).play!.sky).toBeDefined(); go({ t: 'end', on: true }); expect(hand).toBe(1); expect(viewFor(c, hand, link).play!.sky).toBeUndefined(); go({ t: 'end', on: true }); expect(hand).toBe(0); }
    go({ t: 'ready', on: true }); expect(c.phase).toBe('choice');
    const [x, y] = monthOf(1)!.choice.options; go({ t: 'vote', id: x.id }); expect(hand).toBe(1); expect(viewFor(c, hand, link).choice!.mine).toBeNull();
    go({ t: 'vote', id: y.id }); expect([hand, c.phase]).toEqual([0, 'choice']); go({ t: 'agree', id: y.id }); expect(c.phase).toBe('naming');
    go({ t: 'name', name: '연습 자리' }); expect(c.phase).toBe('diary'); go({ t: 'ready', on: true }); expect([c.month, c.phase]).toEqual([2, 'intro']); expect(load(structuredClone(c))).toEqual(c);
  });
  it('세 번째 버전의 저장 견본도 그대로 이어진다', async () => {
    const old = JSON.parse(readFileSync('tests/fixtures/save-v3.json', 'utf8')) as Campaign[]; expect(old.map((c) => c.solo)).toEqual([true, false]);
    for (const raw of old) { expect(load(raw)).toEqual(raw); expect(await decode(await encode(load(raw)))).toEqual(raw); }
  });
  it('버전을 차례로 올리고, 더 새 저장은 건드리지 않는다', () => {
    const steps = { 1: (s: any) => ({ ...s, a: 1 }), 2: (s: any) => ({ ...s, b: s.a + 1 }) };
    expect(migrate({ v: 1 }, steps, 3)).toEqual({ v: 3, a: 1, b: 2 });
    expect(() => migrate({ v: SAVE_VERSION + 1 })).toThrow(NewerSave);
  });
});

describe('비밀과 이름', () => {
  it('상대의 비밀, 앞날의 날씨, 다음 이야기를 보내지 않는다', () => {
    const c = newCampaign(9); act(c, 0, { t: 'start' });
    const later = MONTHS.slice(1).flatMap((m) => [m.title, m.rule!.title, m.choice.question, m.spot.text, ...m.requests.map((r) => r.text), ...m.goals.map((g) => g.text)]);
    const intro = JSON.stringify(viewFor(c, 0, link)); act(c, 0, { t: 'ready', on: true }); act(c, 1, { t: 'ready', on: true });
    const k = viewFor(c, 0, link), s = viewFor(c, 1, link);
    expect(k.play).toHaveProperty('sky'); expect(k.play).not.toHaveProperty('request'); expect(s.play).toHaveProperty('request'); expect(s.play).not.toHaveProperty('sky');
    for (const v of [k, s]) { expect(typeof (v.play!.sky ?? '')).toBe('string'); expect(JSON.stringify(v)).not.toContain('queue'); }
    for (const t of later) for (const text of [intro, JSON.stringify(k), JSON.stringify(s)]) expect(text.includes(t)).toBe(false);
    const secret = MONTHS[0].requests.find((r) => r.id === c.m!.request!.id)!.text; expect(JSON.stringify(k).includes(secret)).toBe(false);
  });
  it('화면 파일에 이야기가 들어 있지 않다', async () => {
    const { build } = await import('vite'); const out = (await build({ configFile: './vite.config.ts', logLevel: 'silent', build: { write: false } })) as any;
    const js = [out].flat().flatMap((o: any) => o.output).filter((f: any) => f.fileName.endsWith('.js')).map((f: any) => f.code).join('');
    expect(js.length).toBeGreaterThan(1000);
    const words = MONTHS.flatMap((m) => [m.title, m.choice.question, m.spot.text, ...m.requests.map((r) => r.text)]);
    expect(words.filter((w) => js.includes(w)).length).toBe(0);
  });
  it('이름은 모두 세 글자 이상이다', async () => {
    const { BUILDINGS } = await import('../../src/game/buildings'), { FOLK } = await import('../../story');
    for (const name of ['등대섬의 열두 달', '섬지기', '뱃사람', ...Object.values(BUILDINGS).map((b) => b.name), ...FOLK.map((f) => f.name)]) expect([...name.replace(/\s/g, '')].length).toBeGreaterThanOrEqual(3);
  });
  for (const m of MONTHS) it(`${m.month}월 검증`, () => {
    // 이야기 내용이 출력되지 않도록 개수만 비교한다
    const pages = (['success', 'partial', 'collapse'] as const).flatMap((r) => m.choice.options.flatMap((o) => [0, 2].flatMap((bond) => { const c = finish(1); c.month = m.month; c.bonds = Object.fromEntries(['v1', 'v2', 'v3', 'v4', 'v5'].map((x) => [x, bond])); c.diaries.forEach((d) => (d.result = r)); c.choices.forEach((x) => { if (x.month === m.month - 1) x.id = MONTHS[m.month - 2].choice.options[m.choice.options.indexOf(o)].id; }); return [...m.intro(c), ...m.outcome(c, r), ...m.events.flatMap((e) => e.pages(c)), ...m.diary(c, r).map((text) => ({ text, bg: 'sea', cast: [] }))]; })));
    expect(pages.filter((p) => !p.text || /undefined|이름 없는 곳/.test(p.text)).length).toBe(0);
    expect(pages.filter((p) => !['sea', 'dock', 'lamp', 'village', 'shore', 'hearth', 'storm', 'ice', 'hill', 'fog', 'boat'].includes(p.bg)).length).toBe(0);
    expect(m.requests.length).toBeGreaterThanOrEqual(4); expect(new Set(m.goals.map((g) => g.text)).size).toBe(2);
    expect(new Set(m.choice.options.map((o) => o.id)).size).toBe(3);
  });
});
