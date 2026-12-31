import type { Diary, Island } from '../../shared/types';
import { islandSvg, SPOTS, W, H } from './island';
import { sceneSvg } from './scene';

/** 결이 있는 그림은 그리는 데 시간이 걸려, 한 번 그린 것은 사진처럼 저장해 두고 쓴다. */
const cache = new Map<string, Promise<string>>();
const ready = new Map<string, string>();
const blobUrl = (svg: string) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
export async function image(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; });
  return img;
}
async function bake(svg: string, w: number, h: number): Promise<string> {
  const src = blobUrl(svg);
  try {
    const img = await image(src), canvas = document.createElement('canvas'), k = 1.5;
    canvas.width = w * k; canvas.height = h * k;
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.92));
    if (!blob) return src;
    URL.revokeObjectURL(src);
    return URL.createObjectURL(blob);
  } catch { return src; }
}
export type Art = { island: Island } | { bg: string; cast: string[]; month: number };
export const keyOf = (a: Art) => JSON.stringify('island' in a ? { ...a.island, places: [] } : a);
/** 이미 그린 그림이면 바로, 아니면 그린 뒤에 준다. */
export function picture(key: string): string | Promise<string> {
  const done = ready.get(key);
  if (done) return done;
  let job = cache.get(key);
  if (!job) {
    const a = JSON.parse(key);
    job = 'bg' in a ? bake(sceneSvg(a.bg, a.cast, a.month), 800, 600) : bake(islandSvg(a), W, H);
    cache.set(key, job);
    void job.then((url) => ready.set(key, url));
  }
  return job;
}

const PAPER = '#f7efe0', INK = '#3a2c36', RED = '#b8472f';
export const STAMP = { success: '이루었다', partial: '남겨 두었다', collapse: '견디었다' } as const;
function wrapText(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number): number {
  let row = '';
  for (const word of text.split(' ')) {
    if (row && g.measureText(row + ' ' + word).width > w) { g.fillText(row, x, y); y += lh; row = ''; }
    row = row ? row + ' ' + word : word;
    while (g.measureText(row).width > w) { let n = row.length; while (g.measureText(row.slice(0, n)).width > w) n--; g.fillText(row.slice(0, n), x, y); y += lh; row = row.slice(n); }
  }
  g.fillText(row, x, y);
  return y + lh;
}
/** 일기 한 장을 그림 파일로 만든다. */
export async function diaryImage(d: Diary, names: [string, string]): Promise<Blob> {
  const cw = 1080, c = document.createElement('canvas'), g = c.getContext('2d')!;
  const text = [d.title, ...d.lines, ...d.facts, ...names, '등대섬의 열두 달 월 일기 0123456789'].join('');
  await Promise.all(["400 40px 'Gowun Batang'", "700 60px 'Gowun Batang'", "700 40px 'Gaegu'"].map((f) => document.fonts.load(f, text)));
  const img = await image(await picture(keyOf({ island: d.island }))), iw = cw - 160, ih = (iw * H) / W;
  // 글이 길면 종이를 늘려 한 번 더 그린다
  const draw = (ch: number): number => {
  c.width = cw; c.height = ch;
  g.fillStyle = PAPER; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = '#d9c7a6'; g.lineWidth = 3; g.strokeRect(34, 34, cw - 68, ch - 68); g.lineWidth = 1; g.strokeRect(44, 44, cw - 88, ch - 88);
  g.fillStyle = RED; g.font = "700 116px 'Gowun Batang'"; g.fillText(`${d.month}월`, 80, 168);
  g.fillStyle = INK; g.font = "700 54px 'Gowun Batang'"; g.fillText(d.title, 80 + (d.month > 9 ? 250 : 190), 160);
  g.save(); g.shadowColor = 'rgba(58,44,54,.35)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = '#fffaf0'; g.fillRect(68, 208, iw + 24, ih + 24); g.restore();
  g.drawImage(img, 80, 220, iw, ih);
  g.textAlign = 'center'; g.font = "700 30px 'Gaegu'";
  for (const p of d.island.places) {
    const s = SPOTS[p.spot]; if (!s) continue;
    const half = g.measureText(p.name).width / 2 + 16, x = Math.max(86 + half, Math.min(74 + iw - half, 80 + (s[0] / W) * iw)), y = 220 + (s[1] / H) * ih;
    g.fillStyle = 'rgba(255,250,240,.93)'; g.beginPath(); g.roundRect(x - half, y - 26, half * 2, 40, 9); g.fill(); g.fillStyle = INK; g.fillText(p.name, x, y + 3);
  }
  g.save(); g.translate(cw - 190, 220 + ih + 6); g.rotate(-0.12); g.strokeStyle = RED; g.fillStyle = 'rgba(247,239,224,.94)'; g.lineWidth = 6; g.beginPath(); g.roundRect(-104, -40, 208, 80, 14); g.fill(); g.stroke(); g.fillStyle = RED; g.font = "700 40px 'Gaegu'"; g.fillText(STAMP[d.result], 0, 14); g.restore();
  g.textAlign = 'left'; g.fillStyle = INK; g.font = "400 37px 'Gowun Batang'";
  let y = 220 + ih + 104;
  for (const l of d.lines) y = wrapText(g, l, 80, y, iw, 56) + 8;
  g.font = "700 34px 'Gaegu'"; g.fillStyle = '#6d5a55';
  for (const l of d.facts) y = wrapText(g, `· ${l}`, 80, y + 2, iw, 42);
  g.fillStyle = '#8a7568'; g.font = "400 26px 'Gowun Batang'"; g.fillText('등대섬의 열두 달', 80, ch - 72); g.textAlign = 'right'; g.fillText(`섬지기 ${names[0]} · 뱃사람 ${names[1]}`, cw - 80, ch - 72); g.textAlign = 'left';
  return y;
  };
  const bottom = draw(1620);
  if (bottom > 1500) draw(Math.ceil(bottom + 130));
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('그림을 만들지 못했어요'))), 'image/png'));
}
