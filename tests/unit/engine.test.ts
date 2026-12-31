import { describe, expect, it } from 'vitest';
import { act, giftsOf, newCampaign, Refusal } from '../../src/game/engine';
import { monthOf } from '../../story';
import type { Campaign } from '../../src/game/types';
import type { Weather } from '../../src/shared/types';

function playing(seed = 1): Campaign {
  const c = newCampaign(seed);
  act(c, 0, { t: 'start' }); act(c, 0, { t: 'ready', on: true }); act(c, 1, { t: 'ready', on: true });
  c.m!.sky = Array<Weather>(8).fill('clear');
  return c;
}
const end = (c: Campaign) => { act(c, 0, { t: 'end', on: true }); act(c, 1, { t: 'end', on: true }); };
const stock = (c: Campaign, wood: number, stone: number, fish: number, oil: number) => { c.m!.stock = { wood, stone, fish, oil }; };
const put = (c: Campaign, id: string, broken = false) => c.buildings.push({ id, month: 1, broken, mended: 0, scar: 0 });

describe('규칙', () => {
  it('채집, 건설, 수리', () => {
    const c = playing(); stock(c, 2, 1, 5, 5);
    act(c, 0, { t: 'build', id: 'dryer' }); expect(c.m!.stock).toMatchObject({ wood: 0, stone: 0 });
    act(c, 0, { t: 'gather', res: 'wood' }); expect(c.m!.stock.wood).toBe(2);
    c.buildings[0].broken = true; act(c, 0, { t: 'repair', id: 'dryer' }); expect(c.m!.stock.wood).toBe(1); expect(c.buildings[0]).toMatchObject({ broken: false, mended: 1 });
    expect(() => act(c, 0, { t: 'gather', res: 'wood' })).toThrow(Refusal);
  });
  it('고기잡이, 교역, 등대', () => {
    const c = playing(); stock(c, 0, 0, 0, 1);
    act(c, 1, { t: 'fish' }); act(c, 1, { t: 'trade', get: ['oil', 'wood'] }); act(c, 1, { t: 'light' });
    expect(c.m!.stock).toEqual({ wood: 1, stone: 0, fish: 0, oil: 1 }); expect(c.m!.lit).toBe(true);
  });
  it('역할이 다른 행동과 모자란 자원은 거절하고 아무것도 바꾸지 않는다', () => {
    const c = playing(); stock(c, 0, 0, 1, 0); const before = structuredClone(c);
    for (const [s, a] of [[1, { t: 'gather', res: 'wood' }], [0, { t: 'fish' }], [0, { t: 'build', id: 'dryer' }], [0, { t: 'build', id: 'smithy' }], [1, { t: 'trade', get: ['oil', 'oil'] }], [1, { t: 'trade', get: ['fish', 'oil'] }], [1, { t: 'light' }], [0, { t: 'gather', res: 'oil' }], [0, { t: '없음' }]] as const) expect(() => act(c, s, a as never)).toThrow(Refusal);
    expect(c).toEqual(before);
  });
  it('창고는 10개까지', () => { const c = playing(); stock(c, 9, 0, 9, 0); act(c, 0, { t: 'gather', res: 'wood' }); act(c, 1, { t: 'fish' }); expect(c.m!.stock).toMatchObject({ wood: 10, fish: 10 }); });
  it('라운드 끝에 물고기 2, 등유 1을 쓰고 모자란 종류마다 희망이 준다', () => {
    const c = playing(); stock(c, 0, 0, 2, 1); end(c); expect(c.m!.stock).toMatchObject({ fish: 0, oil: 0 }); expect(c.m!.hope).toBe(8);
    stock(c, 0, 0, 1, 0); end(c); expect(c.m!.hope).toBe(6);
  });
  it('폭풍은 멀쩡한 건물 하나를 부수고, 등대를 켜면 막는다', () => {
    const c = playing(); put(c, 'dryer'); put(c, 'workshop'); c.m!.sky[0] = c.m!.sky[1] = 'storm'; stock(c, 0, 0, 9, 9);
    act(c, 1, { t: 'light' }); end(c); expect(c.buildings.filter((b) => b.broken)).toHaveLength(0);
    end(c); expect(c.buildings.filter((b) => b.broken)).toHaveLength(1);
  });
  it('부서진 건물은 효과가 없다', () => {
    const c = playing(); put(c, 'workshop'); stock(c, 0, 0, 5, 5); act(c, 0, { t: 'gather', res: 'wood' }); expect(c.m!.stock.wood).toBe(3);
    c.buildings[0].broken = true; act(c, 0, { t: 'gather', res: 'wood' }); expect(c.m!.stock.wood).toBe(5);
  });
  it('희망이 0이 되면 바로 끝나고 다음 달로 갈 수 있다', () => {
    const c = playing(); for (let i = 0; i < 4; i++) { stock(c, 0, 0, 0, 0); end(c); }
    expect([c.phase, c.result, c.m!.round]).toEqual(['outcome', 'collapse', 4]);
  });
  it('실패한 다음 달에는 자원을 더 준다', () => {
    const begin = (result: 'success' | 'partial') => { const c = playing(); c.phase = 'diary'; c.diaries = [{ month: 1, title: '', result, lines: [], facts: [], island: { month: 1, buildings: [], places: [], props: {}, folk: [] } }]; act(c, 0, { t: 'ready', on: true }); act(c, 1, { t: 'ready', on: true }); return Object.values(c.m!.stock).reduce((a, b) => a + b); };
    expect(begin('partial')).toBeGreaterThan(begin('success'));
  });
  it('받은 것의 까닭을 모두 더하면 실제로 더 받은 자원과 같다', () => {
    const c = playing(); c.phase = 'diary'; c.bonds = { v1: 2, v4: 3 }; c.choices = [{ month: 1, id: monthOf(1)!.choice.options[0].id, votes: ['open', 'open'] }];
    c.diaries = [{ month: 1, title: '', result: 'partial', lines: [], facts: [], island: { month: 1, buildings: [], places: [], props: {}, folk: [] } }];
    act(c, 0, { t: 'ready', on: true }); act(c, 1, { t: 'ready', on: true });
    const gifts = giftsOf(c), start = monthOf(2)!.start; expect(gifts.map((g) => g.from)).toEqual(['relief', 'choice', 'v1', 'v4']);
    for (const k of ['wood', 'stone', 'fish', 'oil'] as const) expect(c.m!.stock[k]).toBe(start[k] + gifts.reduce((a, g) => a + (g.get[k] ?? 0), 0));
  });
  it('이달의 규칙이 적용된다', () => {
    for (const [month, sky] of [[2, 'snow'], [3, 'fog']] as const) {
      const c = playing(); c.month = month; c.m!.sky[0] = sky; stock(c, 0, 0, 2, 2);
      if (month === 2) { act(c, 1, { t: 'fish' }); expect(c.m!.stock.fish).toBe(3); }
      else { act(c, 1, { t: 'trade', get: ['oil', 'oil'] }); expect(c.m!.stock.oil).toBe(3); act(c, 1, { t: 'light' }); c.m!.stock.fish = 2; act(c, 1, { t: 'trade', get: ['oil', 'oil'] }); expect(c.m!.stock.oil).toBe(4); }
    }
  });
  it('방금 한 일은 되돌리고, 상대가 움직이거나 비밀이 드러나는 일은 되돌릴 수 없다', () => {
    const c = playing(); stock(c, 4, 4, 4, 4); const was = structuredClone(c);
    for (const [s, a] of [[0, { t: 'gather', res: 'wood' }], [0, { t: 'build', id: 'dryer' }], [1, { t: 'trade', get: ['oil', 'oil'] }], [1, { t: 'light' }], [1, { t: 'fish' }], [0, { t: 'deposit', goal: 0, n: 3 }]] as const) { act(c, s, a as never); act(c, s, { t: 'undo' }); expect(c).toEqual(was); }
    expect(() => act(c, 0, { t: 'undo' })).toThrow(Refusal);
    act(c, 0, { t: 'gather', res: 'wood' }); expect(() => act(c, 1, { t: 'undo' })).toThrow(Refusal); act(c, 1, { t: 'fish' }); expect(() => act(c, 0, { t: 'undo' })).toThrow(Refusal);
    act(c, 1, { t: 'end', on: true }); act(c, 0, { t: 'end', on: true }); expect(c.m!.undo).toBeNull();
    const ice = playing(); ice.month = 2; act(ice, 1, { t: 'fish' }); expect(() => act(ice, 1, { t: 'undo' })).toThrow(Refusal);
  });
  it('부탁을 들어주면 답례를 받고, 놓치면 누구였는지 남는다', () => {
    const c = playing(), r = monthOf(1)!.requests.find((x) => x.id === c.m!.request!.id)!; stock(c, 5, 5, 5, 5); act(c, 1, { t: 'give' });
    for (const k of ['wood', 'stone', 'fish', 'oil'] as const) expect(c.m!.stock[k]).toBe(5 - (r.cost[k] ?? 0) + (r.thanks[k] ?? 0));
    expect(c.m!.undo).toBeNull();
    const d = playing(), by = monthOf(1)!.requests.find((x) => x.id === d.m!.request!.id)!.by; end(d); expect(d.m!.last!.missed).toBeNull(); end(d); expect(d.m!.last!.missed).toBe(by); expect(d.bonds[by]).toBe(-1);
  });
  it('처음부터 마음이 같으면 한 사람만 눌러도 정해지고, 늦게 누른 쪽도 거절되지 않는다', () => {
    const c = playing(), { id } = monthOf(1)!.choice.options[0]; c.phase = 'choice'; c.result = 'partial'; act(c, 0, { t: 'vote', id }); act(c, 1, { t: 'vote', id });
    act(c, 1, { t: 'agree', id }); expect(c.phase).toBe('naming'); act(c, 0, { t: 'agree', id }); expect(c.choices).toHaveLength(1);
  });
  it('월말 선택은 둘이 같은 답을 골라야 정해진다', () => {
    const c = playing(), [a, b] = monthOf(1)!.choice.options; c.phase = 'choice'; c.result = 'partial';
    expect(() => act(c, 0, { t: 'agree', id: a.id })).toThrow(Refusal);
    act(c, 0, { t: 'vote', id: a.id }); act(c, 1, { t: 'vote', id: b.id }); act(c, 0, { t: 'agree', id: a.id }); act(c, 1, { t: 'agree', id: b.id }); expect(c.phase).toBe('choice');
    act(c, 0, { t: 'agree', id: b.id }); expect(c.phase).toBe('naming'); expect(c.choices[0]).toEqual({ month: 1, id: b.id, votes: [a.id, b.id] });
    act(c, 0, { t: 'name', name: '별이 내린 곳' }); expect(() => act(c, 0, { t: 'accept' })).toThrow(Refusal); act(c, 1, { t: 'accept' }); expect(c.places[0].name).toBe('별이 내린 곳'); expect(c.phase).toBe('diary');
  });
});
