import { monthOf } from '../../story';
import { RES, ROUNDS, type Action, type Res } from '../shared/types';
import { act, gatherGet, have, needs, Refusal, repairCost, requestOf, tradeGet } from './engine';
import type { Campaign } from './types';

export interface Skill { /** 라운드마다 상대의 말을 놓칠 확률 */ miss: number; /** 행동마다 엉뚱한 일을 할 확률 */ slip: number }
/** 서로 말로 전하며 하지만 가끔 놓치고 실수하는 두 사람 */
export const USUAL: Skill = { miss: 0.2, slip: 0.2 };
/** 규칙만 겨우 아는 두 사람. 실패가 이어지는지 볼 때 쓴다 */
export const CLUMSY: Skill = { miss: 1, slip: 1 };

/** 한 라운드를 둔다. 날씨는 이번 라운드 것만, 부탁은 지금 온 것만 본다. */
function playRound(c: Campaign, skill: Skill, rnd: () => number): void {
  const m = c.m!, s = m.stock, month = c.month, round = m.round;
  const told = rnd() >= skill.miss;
  const storm = told && m.sky[round - 1] === 'storm';
  const rule = monthOf(month)?.rule?.id;
  const snow = told && rule === 'ice' && m.sky[round - 1] === 'snow', fog = told && rule === 'fog' && m.sky[round - 1] === 'fog';
  const request = told && m.request ? requestOf(c, m.request.id)! : null;
  const attempt = (seat: 0 | 1, a: Action) => { try { act(c, seat, a); return true; } catch (e) { if (e instanceof Refusal) return false; throw e; } };
  const goal = (t: string) => m.goals.findIndex((g, i) => g.t === t && have(m, i) < g.n);
  const cost = (k: Res) => request?.cost[k] ?? 0;
  /** 아직 다 모으지 못한 보태기 목표 */
  const piles = () => m.goals.flatMap((g, i) => (g.t === 'deposit' && have(m, i) < g.n ? [{ i, res: g.res, lack: g.n - have(m, i) }] : []));
  const wants = (k: Res) => piles().find((p) => p.res === k)?.lack ?? 0;
  const toBuild = () => ['workshop', 'dryer', 'pier', 'cellar', 'shelter', 'belfry', 'smithy'].find((id) => m.menu.includes(id) && !c.buildings.some((b) => b.id === id)) ?? null;
  const wantBuild = () => round <= 6 || goal('build') >= 0;
  const litGoal = () => { const i = goal('lit'); return i >= 0 && m.goals[i].n - have(m, i) >= ROUNDS - round + 1 - 2; };
  const share = () => {
    const need = needs(c, round);
    if (request && m.request && RES.every((k) => s[k] >= cost(k) + (k === 'fish' ? need.fish : k === 'oil' ? need.oil : 0))) attempt(1, { t: 'give' });
    for (const p of piles()) {
      const basic = p.res === 'fish' ? need.fish : p.res === 'oil' ? need.oil + (storm && !m.lit ? 1 : 0) : 0;
      const asked = request && m.request ? cost(p.res) : 0;
      const spare = p.res === 'wood' ? 1 + (round < 5 && toBuild() ? 2 : 0) : p.res === 'stone' && round < 5 && toBuild() ? 1 : 0;
      // 마지막 라운드에는 희망이 넉넉하면 배고픔을 감수하고 채운다
      const push = round === ROUNDS && m.hope > 2 && s[p.res] >= p.lack;
      while (s[p.res] > (push ? 0 : basic + asked + spare) && attempt(round % 2 ? 0 : 1, { t: 'deposit', goal: p.i }));
    }
  };
  const any = (seat: 0 | 1): Action => {
    const r = rnd();
    if (seat === 0) return { t: 'gather', res: r < 0.5 ? 'wood' : 'stone' };
    return r < 0.5 ? { t: 'fish' } : r < 0.8 ? { t: 'trade', get: Array.from({ length: tradeGet(c) }, () => (['wood', 'stone', 'oil'] as const)[Math.floor(rnd() * 3)]) } : { t: 'light' };
  };
  const keeper = (): Action => {
    const hurt = c.buildings.find((b) => b.broken);
    if (hurt && s.wood >= repairCost(c)) return { t: 'repair', id: hurt.id };
    const id = toBuild();
    if (id && wantBuild() && s.wood >= 2 && s.stone >= 1) return { t: 'build', id };
    const lackW = cost('wood') + (id && wantBuild() ? 2 : 0) + (Math.min(4, wants('wood')) || 1) - s.wood;
    const lackS = cost('stone') + (id && wantBuild() ? 1 : 0) + Math.min(4, wants('stone')) - s.stone;
    return { t: 'gather', res: lackW >= lackS ? (s.wood + gatherGet(c) > 10 ? 'stone' : 'wood') : 'stone' };
  };
  const sailor = (left: number): Action => {
    const need = needs(c, round);
    const wantLight = !m.lit && (storm || litGoal() || fog);
    if (wantLight && s.oil >= 1 && (storm || s.oil > need.oil || litGoal())) return { t: 'light' };
    const oilWant = need.oil + (wantLight ? 1 : 0) + (request && m.request ? cost('oil') : 0) + (Math.min(2, wants('oil')) || 1) - s.oil;
    const get = () => {
      const out: Res[] = [];
      const have = { ...s };
      while (out.length < tradeGet(c)) { const k: Res = have.oil < (wants('oil') ? 8 : 5) ? 'oil' : have.wood <= have.stone ? 'wood' : 'stone'; out.push(k); have[k]++; }
      return out;
    };
    if (oilWant > 0 && s.fish >= 2 && (s.fish - 2 + (left - 1) * (snow ? 1 : 2) >= need.fish || s.oil < need.oil)) return { t: 'trade', get: get() };
    if (s.fish >= need.fish + 2 + (wants('fish') ? 4 : 0) && wants('oil')) return { t: 'trade', get: get() };
    if (s.fish >= 8 && s.oil < 6) return { t: 'trade', get: get() };
    return s.fish >= 10 ? { t: 'trade', get: get() } : { t: 'fish' };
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
