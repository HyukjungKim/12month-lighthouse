import type { Action, GameView } from './types';

// paint-what-you-say의 접속 규약을 복사해 두 자리 게임에 맞게 고쳤다.
export type ClientMessage =
  | { t: 'join'; token?: string; seat?: 0 | 1 }
  | { t: 'admit'; ok: boolean }
  | { t: 'backup' }
  /** seq는 이 자리에서 지금까지 받아들여진 행동 수. 두 번 눌러도 한 번만 처리된다. */
  | { t: 'act'; seq: number; seat: 0 | 1; action: Action }
  /** 연습 섬에서 맡을 역할을 바꾼다 */
  | { t: 'hand'; seat: 0 | 1 };

export type RefuseReason = 'missing' | 'full' | 'denied' | 'newer' | 'solo';
export type ServerMessage =
  | { t: 'joined'; token: string; solo: boolean }
  | { t: 'view'; view: GameView }
  | { t: 'backup'; code: string }
  | { t: 'error'; message: string }
  | { t: 'waiting' }
  /** 아무도 없는 방에 자리표 없이 들어왔을 때 누구였는지 묻는다 */
  | { t: 'pick'; names: [string, string] }
  | { t: 'refused'; reason: RefuseReason };

export const PING = 'ping';
export const PONG = 'pong';
export const CLOSE_REPLACED = 4001;
export const CLOSE_REFUSED = 4002;
export const NETWORK = { pingMs: 4_000, staleMs: 12_000 };
