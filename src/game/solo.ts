import { act } from './engine';
import type { Action } from '../shared/types';
import type { Campaign } from './types';

/**
 * 혼자 하는 연습 섬: 한 사람이 두 역할을 번갈아 맡는다. 규칙은 둘이 할 때와 같고,
 * 상대를 기다리는 일만 대신한다. 다음에 맡을 역할을 돌려준다.
 */
export function actAlone(c: Campaign, seat: 0 | 1, a: Action): 0 | 1 {
  const other = (1 - seat) as 0 | 1, { phase } = c, round = c.m?.round;
  act(c, seat, a);
  // 둘 다 눌러야 하는 것은 한 번에 끝낸다
  if (a.t === 'ready' && a.on && c.phase === phase) act(c, other, a);
  if (a.t === 'agree' && c.phase === phase) act(c, other, a);
  if (a.t === 'name') act(c, other, { t: 'accept' });
  if (c.phase !== phase || c.m?.round !== round) return 0;
  // 한 역할의 차례가 끝나면 남은 역할로 넘긴다
  if (a.t === 'vote') return c.votes[other] ? 0 : other;
  if (a.t === 'end' && a.on) return other;
  return seat;
}
