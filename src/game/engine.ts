import { FOLK, MONTHS, monthOf } from '../../story';
import { ACTIONS, CAP, HOPE, HOPE_MAX, RES, ROUNDS, type Action, type Gift, type Goal, type Island, type Pair, type Res, type Stock, type Weather } from '../shared/types';
import { BUILDINGS } from './buildings';
import type { Campaign, MonthState, RequestDef } from './types';

export const SAVE_VERSION = 3;
export const KEEPER = 0;
export const SAILOR = 1;
export const RES_NAME: Record<Res, string> = { wood: '나무', stone: '돌', fish: '물고기', oil: '등유' };

/** 화면에 그대로 보여 줄 수 있는 거절 이유 */
export class Refusal extends Error {}
const no = (message: string): never => { throw new Refusal(message); };

export function josa(word: string, pair: '이/가' | '을/를' | '은/는' | '과/와'): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const [a, b] = pair.split('/');
  return word + (code >= 0 && code < 11172 && code % 28 ? a : b);
}

function random(c: Campaign): number {
  c.rng = (c.rng + 0x6d2b79f5) | 0;
  let t = c.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}
const int = (c: Campaign, n: number) => Math.floor(random(c) * n);
function shuffle<T>(c: Campaign, list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = int(c, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function newCampaign(seed: number, solo = false): Campaign {
  return {
    v: SAVE_VERSION, solo, rng: seed | 0, month: 1, phase: 'lobby', names: ['섬지기', '뱃사람'], seq: [0, 0], ready: [false, false],
    buildings: [], bonds: {}, places: [], props: {}, choices: [], diaries: [], m: null, result: null,
    votes: [null, null], agree: [null, null], proposal: null,
  };
}

export const works = (c: Campaign, id: string) => c.buildings.some((b) => b.id === id && !b.broken);
const add = (s: Stock, k: Res, n: number) => { s[k] = Math.max(0, Math.min(CAP, s[k] + n)); };
const canPay = (s: Stock, cost: Partial<Stock>) => RES.every((k) => s[k] >= (cost[k] ?? 0));
const pay = (s: Stock, cost: Partial<Stock>) => { for (const k of RES) s[k] -= cost[k] ?? 0; };
export const lastDiary = (c: Campaign) => c.diaries.at(-1) ?? null;

export function islandOf(c: Campaign): Island {
  const props = { ...c.props };
  c.m?.goals.forEach((g, i) => { if (g.t === 'deposit' && c.m!.given[i]) props[g.prop] = Math.max(props[g.prop] ?? 0, c.m!.given[i] / g.n); });
  return {
    month: c.month, props,
    buildings: c.buildings.map(({ id, broken, mended }) => ({ id, broken, mended })),
    places: c.places.map((p) => ({ ...p })),
    folk: monthOf(c.month)?.folk ?? monthOf(c.month - 1)?.folk ?? [],
  };
}
/** 섬에 처음 도착한 날의 모습. 1월과 비교할 때 쓴다. */
export const firstIsland = (): Island => ({ month: 1, buildings: [], places: [], props: {}, folk: [] });

/** 이달을 시작할 때 더 받는 자원과 그 까닭 */
export function giftsOf(c: Campaign): Gift[] {
  const story = monthOf(c.month), before = lastDiary(c), out: Gift[] = [];
  if (!story || !before) return out;
  if (before.result !== 'success' && RES.some((k) => story.relief[k])) out.push({ from: 'relief', name: '', get: story.relief });
  const picked = c.choices.find((x) => x.month === c.month - 1), option = monthOf(c.month - 1)?.choice.options.find((o) => o.id === picked?.id);
  if (option?.gift) out.push({ from: 'choice', name: option.label, get: option.gift });
  for (const f of FOLK) if ((c.bonds[f.id] ?? 0) >= 2) out.push({ from: f.id, name: f.name, get: { [f.gift]: 1 } });
  return out;
}

function startMonth(c: Campaign): void {
  const story = monthOf(c.month);
  c.ready = [false, false]; c.votes = [null, null]; c.agree = [null, null]; c.proposal = null; c.result = null;
  if (!story) { c.phase = 'waiting'; c.m = null; return; }
  const stock = { ...story.start };
  for (const g of giftsOf(c)) for (const k of RES) add(stock, k, g.get[k] ?? 0);

  const weights = Object.entries(story.sky) as [Weather, number][];
  const total = weights.reduce((a, [, w]) => a + w, 0);
  const sky = Array.from({ length: ROUNDS }, () => { let r = random(c) * total; return (weights.find(([, w]) => (r -= w) < 0) ?? weights[0])[0]; });
  const count = story.storms.min + int(c, story.storms.max - story.storms.min + 1);
  for (const r of shuffle(c, Array.from({ length: ROUNDS - story.storms.from + 1 }, (_, i) => i + story.storms.from)).slice(0, count)) sky[r - 1] = 'storm';

  c.m = {
    round: 1, stock, hope: HOPE, left: [ACTIONS, ACTIONS], ended: [false, false], lit: false, sky,
    request: null, queue: shuffle(c, story.requests.map((r) => r.id)),
    goals: story.goals.map((g) => ({ ...g })), given: story.goals.map(() => 0),
    menu: MONTHS.filter((m) => m.month <= c.month).flatMap((m) => m.opens),
    built: [], helped: [], missed: [], litCount: 0, blocked: 0, broke: [], mended: [], short: 0, last: null, log: [], undo: null,
  };
  nextRequest(c, c.m);
  c.phase = 'intro';
}

/** 기한이 지난 부탁을 치우고 새 부탁을 받는다. 놓친 주민의 id를 돌려준다. */
function nextRequest(c: Campaign, m: MonthState): string | null {
  let late: string | null = null;
  if (m.request && m.request.until < m.round) {
    const { by } = requestOf(c, m.request.id)!;
    m.missed.push(m.request.id);
    c.bonds[by] = Math.max(-2, (c.bonds[by] ?? 0) - 1);
    m.request = null; late = by;
  }
  if (!m.request && m.round % 2 === 1 && m.queue.length) m.request = { id: m.queue.shift()!, until: m.round + 1 };
  return late;
}
export const requestOf = (c: Campaign, id: string): RequestDef | undefined => monthOf(c.month)?.requests.find((r) => r.id === id);

export function have(c: Campaign, m: MonthState, i: number): number {
  const g: Goal = m.goals[i];
  if (g.t === 'build') return m.built.length;
  if (g.t === 'requests') return m.helped.length;
  if (g.t === 'lit') return m.litCount;
  if (g.t === 'stand') return c.buildings.filter((b) => !b.broken).length;
  if (g.t === 'guard') return m.blocked;
  if (g.t === 'deposit') return m.given[i];
  return m.stock[(g as Extract<Goal, { t: 'keep' }>).res];
}
export const needs = (c: Campaign, round: number) => ({ fish: works(c, 'dryer') ? 1 : 2, oil: works(c, 'cellar') && round % 2 === 0 ? 0 : 1 });
export const tradeGet = (c: Campaign) => (works(c, 'pier') ? 3 : 2);
export const gatherGet = (c: Campaign) => (works(c, 'workshop') ? 3 : 2);
export const repairCost = (c: Campaign) => (works(c, 'smithy') ? 0 : 1);

function finish(c: Campaign, m: MonthState): void {
  c.result = m.hope <= 0 ? 'collapse' : m.goals.every((g, i) => have(c, m, i) >= g.n) ? 'success' : 'partial';
  for (const b of c.buildings) if (b.broken) b.scar++;
  c.props = islandOf(c).props;
  c.phase = 'outcome'; c.ready = [false, false];
}

function endRound(c: Campaign, m: MonthState): void {
  const weather = m.sky[m.round - 1];
  const need = needs(c, m.round);
  let blocked = false, broke: string | null = null;
  if (weather === 'storm') {
    const standing = c.buildings.filter((b) => !b.broken);
    if (m.lit || (works(c, 'belfry') && !m.log.some((l) => l.text.startsWith('종탑이')))) {
      blocked = true; m.blocked++;
      if (!m.lit) m.log.push({ round: m.round, who: null, text: '종탑이 폭풍을 먼저 알려 모두 무사했다' });
    } else if (standing.length) {
      const b = standing[int(c, standing.length)];
      b.broken = true; broke = b.id; m.broke.push(b.id);
      m.log.push({ round: m.round, who: null, text: `폭풍에 ${josa(BUILDINGS[b.id].name, '이/가')} 부서졌다` });
    }
  }
  const lack = (['fish', 'oil'] as const).filter((k) => m.stock[k] < need[k]);
  const ate = Math.min(m.stock.fish, need.fish), burned = Math.min(m.stock.oil, need.oil);
  m.stock.fish -= ate; m.stock.oil -= burned; m.short += lack.length;
  m.hope = Math.max(0, m.hope - lack.length);
  m.last = { round: m.round, weather, lit: m.lit, blocked, broke, ate, burned, lack, hope: m.hope, missed: null };
  m.undo = null;
  if (m.hope <= 0 || m.round >= ROUNDS) return finish(c, m);
  m.round++; m.left = [ACTIONS, ACTIONS]; m.ended = [false, false]; m.lit = false;
  m.last.missed = nextRequest(c, m);
}

const FACT = (n: number, text: string) => (n ? [text] : []);
function writeDiary(c: Campaign): void {
  const story = monthOf(c.month)!, m = c.m!;
  const names = (ids: string[]) => [...new Set(ids)].map((id) => BUILDINGS[id].name).join(', ');
  const place = c.places.find((p) => p.month === c.month);
  const pick = c.choices.find((x) => x.month === c.month);
  c.diaries.push({
    month: c.month, title: story.title, result: c.result!, island: islandOf(c), lines: story.diary(c, c.result!),
    facts: [
      ...FACT(m.built.length, `새로 지은 곳: ${names(m.built)}`),
      ...FACT(c.buildings.filter((b) => b.broken).length, `고치지 못한 곳: ${names(c.buildings.filter((b) => b.broken).map((b) => b.id))}`),
      `들어준 부탁 ${m.helped.length}번, 등대를 켠 밤 ${m.litCount}번`,
      ...(pick ? [`우리의 선택: ${story.choice.options.find((o) => o.id === pick.id)!.label}`] : []),
      ...(place ? [`이름 붙인 곳: ${place.name}`] : []),
    ],
  });
}

export function cleanName(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  return [...raw.normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
}

/** 행동 하나를 적용한다. 할 수 없으면 Refusal을 던지고 아무것도 바꾸지 않는다. */
export function act(c: Campaign, seat: 0 | 1, a: Action): void {
  const m = c.m, other = (1 - seat) as 0 | 1;
  const both = (p: Pair<boolean>) => p[0] && p[1];
  switch (a.t) {
    case 'nick': {
      if (c.phase !== 'lobby') no('이름은 시작하기 전에만 바꿀 수 있어요');
      const name = cleanName(a.name, 8);
      if (!name) no('이름을 한 글자 이상 적어 주세요');
      c.names[seat] = name; return;
    }
    case 'start':
      if (c.phase !== 'lobby') no('이미 시작했어요');
      return startMonth(c);
    case 'ready': {
      if (!['intro', 'outcome', 'diary'].includes(c.phase)) no('이미 다음 장면으로 넘어갔어요');
      c.ready[seat] = a.on === true;
      if (!both(c.ready)) return;
      c.ready = [false, false];
      if (c.phase === 'intro') c.phase = 'play';
      else if (c.phase === 'outcome') c.phase = 'choice';
      else { c.month++; startMonth(c); }
      return;
    }
    case 'vote': {
      if (c.phase !== 'choice' || both([!!c.votes[0], !!c.votes[1]])) no('이미 공개했어요');
      if (!monthOf(c.month)!.choice.options.some((o) => o.id === a.id)) no('없는 선택이에요');
      c.votes[seat] = a.id; return;
    }
    case 'agree': {
      // 같은 마음을 둘이 동시에 눌렀을 때 늦은 쪽은 이미 정해져 있다
      if (c.phase === 'naming' && c.choices.at(-1)?.id === a.id) return;
      if (c.phase !== 'choice' || !c.votes[0] || !c.votes[1]) no('둘 다 고른 뒤에 정할 수 있어요');
      const option = monthOf(c.month)!.choice.options.find((o) => o.id === a.id) ?? no('없는 선택이에요');
      c.agree[seat] = a.id;
      // 처음부터 마음이 같았다면 한 사람만 눌러도 정해진다
      if (c.agree[other] !== a.id && !(c.votes[0] === a.id && c.votes[1] === a.id)) return;
      c.choices.push({ month: c.month, id: a.id, votes: [c.votes[0]!, c.votes[1]!] });
      if (option.bond) c.bonds[option.bond] = Math.min(5, (c.bonds[option.bond] ?? 0) + 1);
      c.phase = 'naming'; return;
    }
    case 'name': {
      if (c.phase !== 'naming') no('지금은 이름을 붙일 수 없어요');
      const name = cleanName(a.name, 12);
      if (!name) no('이름을 한 글자 이상 적어 주세요');
      c.proposal = { by: seat, name }; return;
    }
    case 'accept': {
      if (c.phase !== 'naming' || !c.proposal || c.proposal.by === seat) no('상대가 지은 이름이 있을 때 정할 수 있어요');
      c.places.push({ month: c.month, spot: monthOf(c.month)!.spot.id, name: c.proposal!.name });
      c.phase = 'diary'; writeDiary(c); return;
    }
    case 'swap': no('자리를 바꿀 수 없어요');
  }

  if (c.phase !== 'play' || !m) return no('지금은 할 수 없어요');
  if (a.t === 'end') {
    m.ended[seat] = a.on === true;
    if (both(m.ended)) endRound(c, m);
    return;
  }
  if (m.ended[seat]) no('라운드 끝을 취소한 뒤에 할 수 있어요');
  if (a.t === 'undo') {
    const u = m.undo;
    if (!u || u.seat !== seat) return no('지금은 되돌릴 수 없어요');
    Object.assign(m, { stock: u.stock, given: u.given, lit: u.lit, litCount: u.litCount, built: u.built, mended: u.mended, undo: null });
    m.left[seat] = u.left; c.buildings = u.buildings; m.log.length = u.lines;
    return;
  }
  const before = structuredClone({ seat, stock: m.stock, given: m.given, left: m.left[seat], lit: m.lit, litCount: m.litCount, built: m.built, mended: m.mended, buildings: c.buildings, lines: m.log.length });
  work(c, m, seat, a);
  // 해 봐야 상대만 아는 날씨가 드러나는 일과, 주민에게 건넨 것은 되돌리지 않는다
  const rule = monthOf(c.month)?.rule?.id;
  m.undo = a.t === 'give' || (a.t === 'fish' && rule === 'ice') || (a.t === 'trade' && rule === 'fog') ? null : before;
}

function work(c: Campaign, m: MonthState, seat: 0 | 1, a: Action): void {
  const { stock } = m;
  const say = (text: string) => { m.log.push({ round: m.round, who: seat, text }); };

  // 행동 횟수를 쓰지 않는 일
  if (a.t === 'deposit') {
    const g = m.goals[a.goal];
    if (!g || g.t !== 'deposit') return no('보탤 수 없는 목표예요');
    if (m.given[a.goal] >= g.n) no('이미 다 모았어요');
    if (stock[g.res] < 1) no(`${josa(RES_NAME[g.res], '이/가')} 없어요`);
    const n = Math.min(Number.isInteger(a.n) && a.n! > 0 ? a.n! : 1, stock[g.res], g.n - m.given[a.goal]);
    stock[g.res] -= n; m.given[a.goal] += n;
    if (m.given[a.goal] === g.n) say(`목표에 필요한 ${josa(RES_NAME[g.res], '을/를')} 모두 모았다`);
    return;
  }
  if (a.t === 'give') {
    if (seat !== SAILOR) no('부탁은 뱃사람이 들어줄 수 있어요');
    const r = (m.request && requestOf(c, m.request.id)) || no('지금은 부탁이 없어요');
    if (!canPay(stock, r.cost)) no('부탁받은 것이 창고에 모자라요');
    pay(stock, r.cost); m.helped.push(r.id); m.request = null;
    c.bonds[r.by] = Math.min(5, (c.bonds[r.by] ?? 0) + 1);
    if (works(c, 'shelter')) m.hope = Math.min(HOPE_MAX, m.hope + 1);
    for (const k of RES) add(stock, k, r.thanks[k] ?? 0);
    const got = RES.filter((k) => r.thanks[k]).map((k) => `${RES_NAME[k]} ${r.thanks[k]}개`).join(', ');
    return say(r.done + (got ? `. 답례로 ${josa(got, '을/를')} 받았다` : ''));
  }

  if (m.left[seat] < 1) no('이번 라운드 행동을 모두 썼어요');
  const mine = { gather: KEEPER, build: KEEPER, repair: KEEPER, fish: SAILOR, trade: SAILOR, light: SAILOR }[a.t as 'fish'];
  if (mine !== seat) no('다른 사람이 할 수 있는 일이에요');
  const weather = m.sky[m.round - 1], rule = monthOf(c.month)?.rule?.id;
  if (a.t === 'gather') {
    if (a.res !== 'wood' && a.res !== 'stone') no('나무나 돌만 모을 수 있어요');
    if (stock[a.res] >= CAP) no('창고가 가득 찼어요');
    add(stock, a.res, gatherGet(c)); say(`${josa(RES_NAME[a.res], '을/를')} 모았다`);
  } else if (a.t === 'build') {
    if (!m.menu.includes(a.id) || c.buildings.some((b) => b.id === a.id)) no('지금은 지을 수 없는 건물이에요');
    if (!canPay(stock, { wood: 2, stone: 1 })) no('나무 2개와 돌 1개가 필요해요');
    pay(stock, { wood: 2, stone: 1 });
    c.buildings.push({ id: a.id, month: c.month, broken: false, mended: 0, scar: 0 });
    m.built.push(a.id); say(`${josa(BUILDINGS[a.id].name, '을/를')} 지었다`);
  } else if (a.t === 'repair') {
    const b = c.buildings.find((x) => x.id === a.id && x.broken) ?? no('고칠 곳이 아니에요');
    if (stock.wood < repairCost(c)) no('나무가 모자라요');
    stock.wood -= repairCost(c); b.broken = false; b.mended++; m.mended.push(b.id);
    say(`${josa(BUILDINGS[b.id].name, '을/를')} 고쳤다`);
  } else if (a.t === 'fish') {
    if (stock.fish >= CAP) no('창고가 가득 찼어요');
    const n = rule === 'ice' && weather === 'snow' ? 1 : 2;
    add(stock, 'fish', n); say(`물고기를 ${n}마리 낚았다`);
  } else if (a.t === 'trade') {
    const thin = rule === 'fog' && weather === 'fog' && !m.lit ? 1 : 0;
    if (!Array.isArray(a.get) || a.get.length !== tradeGet(c) || a.get.some((k) => !RES.includes(k) || k === 'fish')) no('받을 자원을 다시 골라 주세요');
    if (stock.fish < 2) no('물고기 2마리가 필요해요');
    stock.fish -= 2;
    const got = a.get.slice(0, a.get.length - thin);
    for (const k of got) add(stock, k, 1);
    say(`물고기 2마리를 ${josa(got.map((k) => RES_NAME[k]).join(', '), '과/와')} 바꿨다`);
  } else if (a.t === 'light') {
    if (m.lit) no('이번 라운드에는 이미 켰어요');
    if (stock.oil < 1) no('등유가 없어요');
    stock.oil--; m.lit = true; m.litCount++; say('등대를 켰다');
  } else return no('알 수 없는 행동이에요');
  m.left[seat]--;
}

/** 4월처럼 아직 없던 달이 추가되면, 기다리던 방을 그 달로 넘긴다. */
export function wake(c: Campaign): boolean {
  if (c.phase !== 'waiting' || !monthOf(c.month)) return false;
  startMonth(c);
  return true;
}
