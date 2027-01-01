import type { Campaign } from '../src/game/types';
import type { Page } from '../src/shared/types';

export const page = (bg: string, cast: string, text: string, sound?: string): Page => ({ bg, cast: cast ? cast.split(' ') : [], text, ...(sound && { sound }) });
export const picked = (c: Campaign, month: number) => c.choices.find((x) => x.month === month)?.id;
export const resultOf = (c: Campaign, month: number) => c.diaries.find((d) => d.month === month)?.result;
export const placeOf = (c: Campaign, month: number) => c.places.find((p) => p.month === month)?.name ?? '이름 없는 곳';
export const bond = (c: Campaign, id: string) => c.bonds[id] ?? 0;
export const scars = (c: Campaign) => c.buildings.filter((b) => b.broken).length;
