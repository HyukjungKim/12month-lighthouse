/** 서버와 화면이 함께 쓰는 모양. 이야기 내용은 여기에 두지 않는다. */
export const RES = ['wood', 'stone', 'fish', 'oil'] as const;
export type Res = (typeof RES)[number];
export type Stock = Record<Res, number>;
export const WEATHERS = ['clear', 'cloud', 'wind', 'snow', 'rain', 'fog', 'storm'] as const;
export type Weather = (typeof WEATHERS)[number];
export type Result = 'success' | 'partial' | 'collapse';
export const PHASES = ['lobby', 'intro', 'play', 'outcome', 'choice', 'naming', 'diary', 'waiting'] as const;
export type Phase = (typeof PHASES)[number];
export type Pair<T> = [T, T];

export const CAP = 10;
export const HOPE = 8;
export const HOPE_MAX = 10;
export const ROUNDS = 8;
export const ACTIONS = 3;

export type Goal =
  /** stand: 월말에 멀쩡한 건물 수, guard: 폭풍을 막은 횟수 */
  | { t: 'build' | 'requests' | 'lit' | 'stand' | 'guard'; n: number; text: string }
  /** 창고에서 덜어 내 조금씩 보태는 목표. prop은 섬 그림에 나타나는 것 */
  | { t: 'deposit'; res: Res; n: number; prop: string; text: string }
  /** 달을 마칠 때 창고에 남아 있어야 하는 목표 */
  | { t: 'keep'; res: Res; n: number; text: string };

export interface Building { id: string; month: number; broken: boolean; mended: number; /** 부서진 채로 넘긴 달의 수 */ scar: number }
export interface Place { month: number; spot: string; name: string }

/** 섬 그림을 그리는 데 필요한 전부. 일기와 비교에도 쓴다. */
export interface Island {
  month: number;
  buildings: { id: string; broken: boolean; mended: number }[];
  places: Place[];
  /** 섬에 남은 물건과 0~1 진행 정도 */
  props: Record<string, number>;
  /** 섬에 모습을 보이는 주민 */
  folk: string[];
}

export interface Page { text: string; /** 배경 */ bg: string; /** 등장인물 */ cast: string[]; /** 이 장을 펼칠 때 나는 소리 */ sound?: string }
export interface Diary { month: number; title: string; result: Result; lines: string[]; facts: string[]; island: Island }

export interface RoundResult {
  round: number; weather: Weather; lit: boolean; blocked: boolean; broke: string | null;
  ate: number; burned: number; lack: Res[]; hope: number;
  /** 기한이 지난 부탁을 한 주민의 id */
  missed: string | null;
}
export interface LogLine { round: number; who: 0 | 1 | null; text: string }

export type Action =
  | { t: 'swap' } | { t: 'nick'; name: string } | { t: 'start' } | { t: 'ready'; on: boolean }
  | { t: 'gather'; res: Res } | { t: 'build'; id: string } | { t: 'repair'; id: string }
  | { t: 'fish' } | { t: 'trade'; get: Res[] } | { t: 'light' }
  | { t: 'undo' } | { t: 'give' } | { t: 'deposit'; goal: number; n?: number } | { t: 'end'; on: boolean }
  | { t: 'vote'; id: string } | { t: 'agree'; id: string }
  | { t: 'name'; name: string } | { t: 'accept' };

export interface BuildingView { id: string; name: string; effect: string; built: boolean; broken: boolean }
export interface GoalView { text: string; have: number; n: number; res: Res | null; t: Goal['t'] }

export interface PlayView {
  round: number; stock: Stock; hope: number; left: Pair<number>; ended: Pair<boolean>; lit: boolean;
  goals: GoalView[]; buildings: BuildingView[];
  /** 섬지기에게만 */
  sky?: Weather;
  /** 뱃사람에게만. null이면 지금은 부탁이 없다 */
  request?: { by: string; name: string; text: string; cost: Partial<Stock>; thanks: Partial<Stock>; until: number } | null;
  last: (RoundResult & { missedName: string | null }) | null; log: LogLine[];
  /** 방금 한 내 행동을 되돌릴 수 있는지 */
  undo: boolean;
  event: { key: string; pages: Page[] } | null;
  need: { fish: number; oil: number }; tradeGet: number; gatherGet: number;
}
export interface ChoiceView {
  question: string; options: { id: string; label: string; hint: string }[];
  /** 공개 전에는 상대가 골랐는지만 알려 준다 */
  voted: Pair<boolean>; mine: string | null; votes: Pair<string> | null; agree: Pair<string | null> | null;
}
/** from: 주민 id, 'choice'(지난 선택), 'relief'(힘들었던 달 뒤의 도움) */
export interface Gift { from: string; name: string; get: Partial<Stock> }
export interface GameView {
  code: string; /** 혼자 하는 연습 섬. seat는 지금 맡은 역할 */ solo: boolean; seat: 0 | 1; seq: number; online: Pair<boolean>; joined: Pair<boolean>; rejoin: boolean;
  names: Pair<string>; phase: Phase; month: number; title: string; season: string;
  rule: { title: string; text: string } | null;
  ready: Pair<boolean>; island: Island; before: Island;
  pages: Page[]; result: Result | null;
  /** 달의 마지막 라운드에 있었던 일. 월말 장면에서만 */
  finale: RoundResult | null;
  /** 지난달의 선택과 이웃 덕분에 이달에 받은 것. 달을 여는 장면에서만 */
  gifts: Gift[];
  play: PlayView | null; choice: ChoiceView | null;
  naming: { spot: string; text: string; /** 방금 둘이 정한 월말 선택 */ chosen: string; proposal: { by: 0 | 1; name: string } | null } | null;
  diaries: Diary[];
  bonds: { id: string; name: string; level: number }[];
}
