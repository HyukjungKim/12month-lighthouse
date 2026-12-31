import { monthOf } from '../../story';
import { RES, ROUNDS, type Action, type Res } from '../shared/types';
import { act, gatherGet, have, needs, Refusal, repairCost, requestOf, tradeGet, works } from './engine';
import type { Campaign } from './types';

export interface Skill {
  /** 라운드마다 상대의 말을 놓칠 확률. 날씨와 부탁을 따로 놓친다 */ miss: number;
  /** 행동마다 엉뚱한 일을 할 확률 */ slip: number;
  /** 날씨를 모를 때도 등대를 켜 둘 확률 */ guess: number;
}
/** 서로 말로 전하며 하지만 가끔 놓치고 실수하는 두 사람 */
export const USUAL: Skill = { miss: 0.2, slip: 0.2, guess: 0 };
/** 규칙만 겨우 아는 두 사람. 실패가 이어지는지 볼 때 쓴다 */
export const CLUMSY: Skill = { miss: 1, slip: 1, guess: 0 };

/** 한 라운드를 둔다. 섬지기는 날씨를, 뱃사람은 부탁을 늘 알고, 상대의 것은 전해 들었을 때만 안다. */
function playRound(c: Campaign, skill: Skill, rnd: () => number): void {
  const m = c.m!, s = m.stock, round = m.round, rule = monthOf(c.month)?.rule?.id;
  const heardSky = rnd() >= skill.miss, heardAsk = rnd() >= skill.miss, sky = heardSky ? m.sky[round - 1] : null;
  const attempt = (seat: 0 | 1, a: Action) => { try { act(c, seat, a); return true; } catch (e) { if (e instanceof Refusal) return false; throw e; } };
  const open = (t: string) => m.goals.some((g, i) => g.t === t && have(c, m, i) < g.n);
  const has = (t: string) => m.goals.some((g) => g.t === t);
  // 종탑이 대신 막아 줄 폭풍이나, 목표를 채운 뒤의 폭풍에는 등유를 아낀다
  const bell = works(c, 'belfry') && !m.log.some((l) => l.text.startsWith('종탑이'));
  const lamp = (sky === 'storm' && !bell && (!has('guard') || open('guard') || s.oil > 3)) || (!heardSky && rnd() < skill.guess);
  const piles = () => m.goals.flatMap((g, i) => (g.t === 'deposit' && have(c, m, i) < g.n ? [{ i, res: g.res, lack: g.n - have(c, m, i) }] : []));
  const wants = (k: Res) => piles().find((p) => p.res === k)?.lack ?? 0;
  /** 이 자리가 아는 부탁의 값 */
  const asked = (seat: 0 | 1, k: Res) => (m.request && (seat || heardAsk) ? requestOf(c, m.request.id)!.cost[k] ?? 0 : 0);
  const toBuild = () => ['workshop', 'dryer', 'pier', 'cellar', 'belfry', 'shelter', 'smithy'].find((id) => m.menu.includes(id) && !c.buildings.some((b) => b.id === id)) ?? null;
  const wantBuild = () => (round <= 4 || open('build') || open('stand')) && !!toBuild();
  const need = needs(c, round);
  const share = () => {
    const r = m.request && requestOf(c, m.request.id);
    if (r && RES.every((k) => s[k] >= (r.cost[k] ?? 0) + (k === 'fish' ? need.fish : k === 'oil' ? need.oil : 0))) attempt(1, { t: 'give' });
    for (const p of piles()) {
      const seat = p.res === 'wood' || p.res === 'stone' ? 0 : 1;
      const basic = p.res === 'fish' ? need.fish : p.res === 'oil' ? need.oil + (lamp && !m.lit ? 1 : 0) : p.res === 'wood' ? 1 + (wantBuild() ? 2 : 0) : wantBuild() ? 1 : 0;
      // 마지막 라운드에는 남길 까닭이 없다
      const rest = round === ROUNDS && seat === 0 ? 0 : basic + asked(seat, p.res);
      const n = Math.min(s[p.res] - rest, p.lack);
      if (n > 0) attempt(seat, { t: 'deposit', goal: p.i, n });
    }
  };
  const any = (seat: 0 | 1): Action => {
    const r = rnd();
    if (seat === 0) return { t: 'gather', res: r < 0.5 ? 'wood' : 'stone' };
    return r < 0.5 ? { t: 'fish' } : r < 0.8 ? { t: 'trade', get: Array.from({ length: tradeGet(c) }, () => (['wood', 'stone', 'oil'] as const)[Math.floor(rnd() * 3)]) } : { t: 'light' };
  };
  const keeper = (): Action => {
    const hurt = c.buildings.find((b) => b.broken), id = toBuild();
    if (hurt && s.wood >= repairCost(c)) return { t: 'repair', id: hurt.id };
    if (id && wantBuild() && s.wood >= 2 && s.stone >= 1) return { t: 'build', id };
    const lackW = asked(0, 'wood') + (wantBuild() ? 2 : 0) + (Math.min(6, wants('wood')) || 1) - s.wood;
    const lackS = asked(0, 'stone') + (wantBuild() ? 1 : 0) + Math.min(6, wants('stone')) - s.stone;
    const wood = asked(0, 'wood') > s.wood || (asked(0, 'stone') <= s.stone && lackW >= lackS);
    return { t: 'gather', res: wood ? (s.wood + gatherGet(c) > 10 ? 'stone' : 'wood') : s.stone + gatherGet(c) > 10 ? 'wood' : 'stone' };
  };
  const sailor = (left: number): Action => {
    const light = !m.lit && lamp;
    if (light && s.oil >= 1) return { t: 'light' };
    const oilWant = need.oil + (light ? 1 : 0) + asked(1, 'oil') + (Math.min(2, wants('oil')) || (has('guard') ? 2 : 1)) - s.oil;
    const get = () => {
      const out: Res[] = [], have = { ...s };
      while (out.length < tradeGet(c)) {
        const k: Res = have.oil < (wants('oil') ? 8 : need.oil + 2 + asked(1, 'oil')) ? 'oil' : asked(1, 'wood') > have.wood ? 'wood' : asked(1, 'stone') > have.stone ? 'stone' : wants('stone') ? 'stone' : 'wood';
        out.push(k); have[k]++;
      }
      return out;
    };
    const catchable = (left - 1) * (rule === 'ice' && sky === 'snow' ? 1 : 2);
    if (s.fish >= 2 && oilWant > 0 && (s.fish - 2 + catchable >= need.fish || s.oil < need.oil)) return { t: 'trade', get: get() };
    // 안개가 낀 줄 알면 교역을 다음 라운드로 미룬다
    if (rule === 'fog' && sky === 'fog' && !m.lit && s.fish < 7 && round < ROUNDS) return { t: 'fish' };
    if (s.fish >= need.fish + 2 + asked(1, 'fish') && (wants('oil') || wants('wood') || wants('stone'))) return { t: 'trade', get: get() };
    return s.fish >= 9 ? { t: 'trade', get: get() } : { t: 'fish' };
  };
  for (let i = 0; i < 3; i++) for (const seat of [1, 0] as const) {
    const a = rnd() < skill.slip ? any(seat) : seat ? sailor(m.left[1]) : keeper();
    if (!attempt(seat, a)) attempt(seat, any(seat));
    share();
  }
  act(c, 0, { t: 'end', on: true }); act(c, 1, { t: 'end', on: true });
}

/** 한 달을 처음부터 끝까지 한다. 달이 없으면 false. */
export function playMonth(c: Campaign, skill: Skill, rnd: () => number): boolean {
  if (c.phase === 'lobby') act(c, 0, { t: 'start' });
  if (c.phase === 'waiting') return false;
  const both = (a: Action) => { act(c, 0, a); act(c, 1, a); };
  if (c.phase === 'intro') both({ t: 'ready', on: true });
  while (c.phase === 'play') playRound(c, skill, rnd);
  both({ t: 'ready', on: true });
  const options = monthOf(c.month)!.choice.options, any = () => options[Math.floor(rnd() * options.length)].id;
  act(c, 0, { t: 'vote', id: any() }); act(c, 1, { t: 'vote', id: any() });
  both({ t: 'agree', id: rnd() < 0.5 ? c.votes[0]! : c.votes[1]! });
  act(c, 0, { t: 'name', name: '우리가 정한 곳' }); act(c, 1, { t: 'accept' });
  both({ t: 'ready', on: true });
  return true;
}
