import type { Campaign, Folk, MonthStory } from '../src/game/types';
import { january } from './months/01';
import { february } from './months/02';
import { march } from './months/03';

export const FOLK: Folk[] = [
  { id: 'v1', name: '복순할매', gift: 'fish' },
  { id: 'v2', name: '곰솔아재', gift: 'wood' },
  { id: 'v3', name: '해솔이', gift: 'stone' },
  { id: 'v4', name: '미리내 선생', gift: 'oil' },
  { id: 'v5', name: '염소 구름이', gift: 'wood' },
];
/** 달을 추가할 때는 여기에 더하기만 한다. 기다리던 방은 저절로 이어진다. */
export const MONTHS: MonthStory[] = [january, february, march];
export const monthOf = (month: number): MonthStory | undefined => MONTHS.find((m) => m.month === month);
export type { Campaign };
