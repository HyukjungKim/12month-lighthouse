import { FOLK, monthOf } from '../../story';
import type { ChoiceView, GameView, PlayView } from '../shared/types';
import { BUILDINGS } from './buildings';
import { firstIsland, gatherGet, giftsOf, have, islandOf, KEEPER, lastDiary, needs, requestOf, SAILOR, tradeGet } from './engine';
import type { Campaign } from './types';

function playView(c: Campaign, seat: 0 | 1): PlayView | null {
  const m = c.m, story = monthOf(c.month);
  if (!m || !story || c.phase !== 'play') return null;
  const event = story.events.find((e) => e.round === m.round);
  const v: PlayView = {
    round: m.round, stock: m.stock, hope: m.hope, left: m.left, ended: m.ended, lit: m.lit,
    goals: m.goals.map((g, i) => ({ text: g.text, t: g.t, n: g.n, have: Math.min(g.n, have(c, m, i)), res: 'res' in g ? g.res : null })),
    buildings: m.menu.map((id) => { const b = c.buildings.find((x) => x.id === id); return { id, ...BUILDINGS[id], built: !!b, broken: !!b?.broken }; }),
    last: m.last && { ...m.last, missedName: FOLK.find((f) => f.id === m.last!.missed)?.name ?? null }, undo: m.undo?.seat === seat && !m.ended[seat], log: m.log.slice(-12),
    event: event ? { key: `${c.month}-${m.round}`, pages: event.pages(c) } : null,
    need: needs(c, m.round), tradeGet: tradeGet(c), gatherGet: gatherGet(c),
  };
  if (seat === KEEPER) v.sky = m.sky[m.round - 1];
  if (seat === SAILOR) {
    const r = m.request && requestOf(c, m.request.id);
    v.request = r ? { by: r.by, name: FOLK.find((f) => f.id === r.by)!.name, text: r.text, cost: r.cost, thanks: r.thanks, until: m.request!.until } : null;
  }
  return v;
}

function choiceView(c: Campaign, seat: 0 | 1): ChoiceView | null {
  if (c.phase !== 'choice') return null;
  const { question, options } = monthOf(c.month)!.choice;
  const open = !!c.votes[0] && !!c.votes[1];
  return {
    question, options: options.map(({ id, label, hint }) => ({ id, label, hint })),
    voted: [!!c.votes[0], !!c.votes[1]], mine: c.votes[seat],
    votes: open ? [c.votes[0]!, c.votes[1]!] : null, agree: open ? c.agree : null,
  };
}

/** 이 자리에서 보아도 되는 것만 담는다. 앞으로의 날씨와 이야기, 상대의 비밀은 넣지 않는다. */
export function viewFor(c: Campaign, seat: 0 | 1, link: Pick<GameView, 'code' | 'online' | 'joined' | 'rejoin'>): GameView {
  const story = monthOf(c.month), last = lastDiary(c);
  const before = c.phase === 'diary' ? c.diaries.at(-2)?.island : last?.island;
  return {
    ...link, solo: c.solo, seat, seq: c.seq[seat], names: c.names, phase: c.phase, month: c.month,
    title: c.phase === 'lobby' ? '' : (story?.title ?? ''), season: story?.season ?? '',
    rule: c.phase !== 'lobby' && story?.rule ? { title: story.rule.title, text: story.rule.text } : null,
    ready: c.ready, island: c.phase === 'lobby' ? firstIsland() : c.phase === 'waiting' && last ? last.island : islandOf(c), before: before ?? firstIsland(),
    pages: c.phase === 'intro' ? story!.intro(c) : c.phase === 'outcome' ? story!.outcome(c, c.result!) : [],
    result: ['outcome', 'choice', 'naming', 'diary'].includes(c.phase) ? c.result : null,
    finale: c.phase === 'outcome' ? c.m!.last : null, gifts: c.phase === 'intro' ? giftsOf(c) : [],
    play: playView(c, seat), choice: choiceView(c, seat),
    naming: c.phase === 'naming' ? { spot: story!.spot.id, text: story!.spot.text, chosen: story!.choice.options.find((o) => o.id === c.choices.at(-1)?.id)?.label ?? '', proposal: c.proposal } : null,
    diaries: c.diaries,
    bonds: c.phase === 'lobby' ? [] : FOLK.filter((f) => f.id in c.bonds || (story?.folk ?? []).includes(f.id)).map((f) => ({ id: f.id, name: f.name, level: c.bonds[f.id] ?? 0 })),
  };
}
