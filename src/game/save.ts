import { BUILDINGS } from './buildings';
import { SAVE_VERSION } from './engine';
import { CAP, HOPE_MAX, PHASES, RES, ROUNDS, WEATHERS } from '../shared/types';
import type { Campaign } from './types';

export class NewerSave extends Error {}
type Raw = Record<string, any>;
type Step = (raw: Raw) => Raw;
/**
 * 저장 모양을 바꿀 때는 SAVE_VERSION을 올리고, 여기에 이전 버전에서 다음 버전으로 바꾸는 함수를 더한다.
 * 이미 있는 함수와 tests/fixtures의 견본은 고치거나 지우지 않는다.
 */
export const STEPS: Record<number, Step> = {
  // 되돌리기와 놓친 부탁 알림이 생겼다
  1: (s) => ({ ...s, m: s.m && { ...s.m, undo: null, last: s.m.last && { ...s.m.last, missed: null } } }),
  // 혼자 하는 연습 섬이 생겼다
  2: (s) => ({ ...s, solo: false }),
};

export function migrate(raw: Raw, steps = STEPS, target = SAVE_VERSION): Raw {
  let save = structuredClone(raw);
  if (!Number.isInteger(save?.v) || save.v < 1) throw new Error('저장 버전을 알 수 없어요');
  if (save.v > target) throw new NewerSave('더 새로운 버전에서 저장했어요. 새로고침한 뒤 다시 해 주세요');
  while (save.v < target) { const from = save.v; save = steps[from](save); save.v = from + 1; }
  return save;
}

const must = (ok: unknown) => { if (!ok) throw new Error('복구 코드의 내용이 올바르지 않아요'); };
const num = (n: unknown, lo: number, hi: number) => must(Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi);
const str = (s: unknown, max = 200) => must(typeof s === 'string' && s.length <= max);
const list = (a: unknown, max: number, each: (x: any) => void) => { must(Array.isArray(a) && a.length <= max); (a as unknown[]).forEach(each); };
const pair = (a: unknown, each: (x: any) => void) => { must(Array.isArray(a) && a.length === 2); list(a, 2, each); };
const bool = (b: unknown) => must(typeof b === 'boolean');
const id = (s: unknown) => must(typeof s === 'string' && /^[a-z0-9-]{1,24}$/.test(s));
const building = (s: unknown) => must(typeof s === 'string' && Object.hasOwn(BUILDINGS, s));
const maybe = (x: unknown, f: (x: any) => void) => { if (x !== null) f(x); };
const record = (r: unknown, lo: number, hi: number) => { must(r && typeof r === 'object' && !Array.isArray(r)); Object.entries(r as object).forEach(([k, n]) => { id(k); must(typeof n === 'number' && n >= lo && n <= hi); }); };

function checkIsland(i: Raw): void {
  must(i); num(i.month, 1, 13); record(i.props, 0, 1); list(i.folk, 12, id);
  list(i.buildings, 30, (b) => { building(b.id); bool(b.broken); num(b.mended, 0, 999); });
  list(i.places, 12, (p) => { num(p.month, 1, 12); id(p.spot); str(p.name, 30); });
}
const result = (r: unknown) => must(['success', 'partial', 'collapse'].includes(r as string));

const standing = (b: Raw) => { building(b.id); num(b.month, 1, 12); bool(b.broken); num(b.mended, 0, 999); num(b.scar, 0, 99); };

/** 밖에서 들어온 저장을 믿지 않고 모두 확인한다. */
export function check(c: Raw): Campaign {
  bool(c.solo); num(c.rng, -(2 ** 31), 2 ** 31); num(c.month, 1, 13); must(PHASES.includes(c.phase));
  pair(c.names, (n) => str(n, 16)); pair(c.seq, (n) => num(n, 0, 1e9)); pair(c.ready, bool);
  list(c.buildings, 30, standing);
  record(c.bonds, -9, 9); record(c.props, 0, 1); maybe(c.result, result);
  list(c.places, 12, (p) => { num(p.month, 1, 12); id(p.spot); str(p.name, 30); });
  list(c.choices, 12, (x) => { num(x.month, 1, 12); id(x.id); pair(x.votes, id); });
  list(c.diaries, 12, (d) => { num(d.month, 1, 12); str(d.title, 40); result(d.result); list(d.lines, 12, (l) => str(l, 400)); list(d.facts, 12, (l) => str(l, 400)); checkIsland(d.island); });
  pair(c.votes, (x) => maybe(x, id)); pair(c.agree, (x) => maybe(x, id));
  maybe(c.proposal, (p) => { num(p.by, 0, 1); str(p.name, 30); });
  must((c.phase === 'lobby' || c.phase === 'waiting') === (c.m === null));
  must(!['outcome', 'choice', 'naming', 'diary'].includes(c.phase) || c.result);
  maybe(c.m, (m) => {
    num(m.round, 1, ROUNDS); num(m.hope, 0, HOPE_MAX); bool(m.lit); pair(m.left, (n) => num(n, 0, 9)); pair(m.ended, bool);
    must(m.stock); for (const k of RES) num(m.stock[k], 0, CAP);
    list(m.sky, ROUNDS, (w) => must(WEATHERS.includes(w))); must(m.sky.length === ROUNDS);
    maybe(m.request, (r) => { id(r.id); num(r.until, 1, 99); });
    for (const k of ['queue', 'helped', 'missed']) list(m[k], 60, id);
    for (const k of ['menu', 'built', 'broke', 'mended']) list(m[k], 99, building);
    for (const k of ['litCount', 'blocked', 'short']) num(m[k], 0, 99);
    list(m.goals, 4, (g) => { must(['build', 'requests', 'lit', 'stand', 'guard', 'deposit', 'keep'].includes(g.t)); num(g.n, 1, 99); str(g.text, 80); if (g.t === 'deposit') id(g.prop); if (g.t === 'deposit' || g.t === 'keep') must(RES.includes(g.res)); });
    list(m.given, 4, (n) => num(n, 0, 99)); must(m.given.length === m.goals.length);
    maybe(m.last, (l) => { must(WEATHERS.includes(l.weather)); maybe(l.broke, building); list(l.lack, 4, (k) => must(RES.includes(k))); num(l.round, 1, ROUNDS); num(l.hope, 0, HOPE_MAX); num(l.ate, 0, 9); num(l.burned, 0, 9); bool(l.lit); bool(l.blocked); maybe(l.missed, id); });
    list(m.log, 400, (l) => { num(l.round, 1, ROUNDS); must(l.who === null || l.who === 0 || l.who === 1); str(l.text, 200); });
    maybe(m.undo, (u) => {
      num(u.seat, 0, 1); must(u.stock); for (const k of RES) num(u.stock[k], 0, CAP);
      list(u.given, 4, (n) => num(n, 0, 99)); must(u.given.length === m.goals.length); num(u.left, 0, 9); bool(u.lit); num(u.litCount, 0, 99); num(u.lines, 0, m.log.length);
      for (const k of ['built', 'mended']) list(u[k], 99, building);
      list(u.buildings, 30, standing);
    });
  });
  return c as Campaign;
}
export const load = (raw: Raw): Campaign => check(migrate(raw));

// 복구 코드: 진행 상황 전체를 압축해 글자로 바꾼 것. 서버의 방이 없어져도 이것만으로 이어 할 수 있다.
const PREFIX = 'DEUNGDAE1-';
const MAX_BYTES = 400_000;
const crc = (bytes: Uint8Array) => { let h = 0x811c9dc5; for (const b of bytes) h = Math.imul(h ^ b, 0x01000193); return (h >>> 0).toString(36).padStart(7, '0'); };
async function pipe(bytes: Uint8Array, through: { readable: ReadableStream; writable: WritableStream }): Promise<Uint8Array> {
  const reader = new Response(bytes as BodyInit).body!.pipeThrough(through as ReadableWritablePair<Uint8Array, Uint8Array>).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error('복구 코드가 너무 커요'); }
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function encode(c: Campaign): Promise<string> {
  // 아직 공개하지 않은 선택은 넣지 않는다. 불러온 뒤 다시 고르면 된다.
  const hidden = c.phase === 'choice' && !(c.votes[0] && c.votes[1]);
  const save = hidden ? { ...c, votes: [null, null] } : c;
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(save)), new CompressionStream('deflate-raw'));
  let bin = '';
  for (const b of packed) bin += String.fromCharCode(b);
  return PREFIX + crc(packed) + '-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decode(code: string): Promise<Campaign> {
  const text = code.replace(/\s+/g, '');
  const at = text.indexOf(PREFIX);
  if (at < 0) throw new Error('복구 코드가 아니에요. 처음부터 끝까지 복사했는지 확인해 주세요');
  const body = text.slice(at + PREFIX.length), sum = body.slice(0, 7);
  let packed: Uint8Array;
  try { packed = Uint8Array.from(atob(body.slice(8).replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)); } catch { throw new Error('복구 코드의 일부가 빠졌어요'); }
  if (crc(packed) !== sum) throw new Error('복구 코드의 일부가 빠지거나 바뀌었어요');
  return load(JSON.parse(new TextDecoder().decode(await pipe(packed, new DecompressionStream('deflate-raw')))));
}
