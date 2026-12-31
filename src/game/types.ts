import type { Building, Diary, Goal, Island, LogLine, Page, Pair, Phase, Place, Res, Result, RoundResult, Stock, Weather } from '../shared/types';

export interface MonthState {
  round: number; stock: Stock; hope: number; left: Pair<number>; ended: Pair<boolean>; lit: boolean;
  sky: Weather[];
  request: { id: string; until: number } | null;
  queue: string[];
  /** 달을 시작할 때 복사해 둔다. 업데이트로 수치가 바뀌어도 하던 달은 그대로 끝난다. */
  goals: Goal[]; given: number[]; menu: string[];
  built: string[]; helped: string[]; missed: string[]; litCount: number; blocked: number; broke: string[]; mended: string[]; short: number;
  last: RoundResult | null; log: LogLine[];
  /** 마지막 행동 바로 전의 모습. 되돌릴 수 없는 일 뒤에는 null */
  undo: Undo | null;
}
export interface Undo { seat: 0 | 1; stock: Stock; given: number[]; left: number; lit: boolean; litCount: number; built: string[]; mended: string[]; buildings: Building[]; lines: number }
export interface Campaign {
  v: number; /** 혼자 두 역할을 맡는 연습 섬 */ solo: boolean; rng: number; month: number; phase: Phase; names: Pair<string>; seq: Pair<number>; ready: Pair<boolean>;
  buildings: Building[]; bonds: Record<string, number>; places: Place[]; props: Record<string, number>;
  choices: { month: number; id: string; votes: Pair<string> }[];
  diaries: Diary[]; m: MonthState | null; result: Result | null;
  votes: Pair<string | null>; agree: Pair<string | null>; proposal: { by: 0 | 1; name: string } | null;
}

export interface RequestDef { id: string; by: string; text: string; cost: Partial<Stock>; /** 들어주면 바로 받는 답례 */ thanks: Partial<Stock>; done: string }
export interface MonthStory {
  month: number; title: string; season: string;
  start: Stock;
  /** 지난달 목표를 이루지 못했을 때 더 받는 자원 */
  relief: Partial<Stock>;
  /** 폭풍 횟수 범위와 가장 이른 라운드 */
  storms: { min: number; max: number; from: number };
  sky: Partial<Record<Weather, number>>;
  rule: { id: 'ice' | 'fog'; title: string; text: string } | null;
  /** 이달부터 새로 지을 수 있는 건물 */
  opens: string[];
  goals: Goal[]; requests: RequestDef[]; folk: string[];
  intro(c: Campaign): Page[];
  events: { round: number; pages(c: Campaign): Page[] }[];
  outcome(c: Campaign, r: Result): Page[];
  choice: { question: string; options: { id: string; label: string; hint: string; gift?: Partial<Stock>; bond?: string }[] };
  spot: { id: string; text: string };
  diary(c: Campaign, r: Result): string[];
}
export interface Folk { id: string; name: string; gift: Res }
export type { Island };
