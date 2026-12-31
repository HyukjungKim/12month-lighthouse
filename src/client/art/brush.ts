/** 물감 느낌을 내는 기본 붓질. 모든 그림은 여기서 나온 SVG 조각으로 만든다. */
export type Pt = [number, number];
export function rng(seed: number): () => number {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const f = (n: number) => Math.round(n * 10) / 10;
/** 점을 부드럽게 잇는 선 */
export function curve(p: Pt[], closed = false): string {
  const at = (i: number) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return closed ? d + 'Z' : d;
}
export const poly = (p: Pt[], fill: string, more = '') => `<path d="M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${fill}" ${more}/>`;
export const blob = (p: Pt[], fill: string, more = '') => `<path d="${curve(p, true)}" fill="${fill}" ${more}/>`;
export const line = (p: Pt[], color: string, w: number, more = '') => `<path d="${curve(p)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const dot = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${more}/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string, more = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${more}/>`;
export const box = (x: number, y: number, w: number, h: number, fill: string, r = 0, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${fill}" ${more}/>`;
export const at = (x: number, y: number, s: number, body: string, flip = false, turn = 0) => `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})${turn ? ` rotate(${turn})` : ''}">${body}</g>`;

/** 색을 섞는다. t가 1이면 b */
export function mix(a: string, b: string, t: number): string {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export const dark = (c: string, t = 0.2) => mix(c, '#1d2a44', t);
export const light = (c: string, t = 0.25) => mix(c, '#fff6e4', t);

/** 마른 붓으로 짧게 여러 번 스친 자국 */
export function strokes(r: () => number, n: number, x: [number, number], y: [number, number], len: [number, number], colors: string[], w: [number, number], o = 0.5, tilt = 0): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = x[0] + r() * (x[1] - x[0]), b = y[0] + r() * (y[1] - y[0]), l = len[0] + r() * (len[1] - len[0]);
    out += line([[a, b], [a + l / 2, b + tilt * l / 2 + (r() - 0.5) * 3], [a + l, b + tilt * l]], colors[Math.floor(r() * colors.length)], w[0] + r() * (w[1] - w[0]), `opacity="${f(o * (0.5 + r() * 0.7))}"`);
  }
  return out;
}

/** 가장자리를 살짝 흔들고, 밝은 결과 어두운 결을 얹는다. */
const paintFilter = (id: string, freq: string, hi: number, lo: number) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="${id === 'fine' ? 2.6 : 4}" xChannelSelector="R" yChannelSelector="G" result="g"/>
<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="9" result="n"/><feColorMatrix in="n" values="0 0 0 0 1  0 0 0 0 .97  0 0 0 0 .88  ${hi} 0 0 0 ${-hi * 0.42}" result="hi"/><feColorMatrix in="n" values="0 0 0 0 .2  0 0 0 0 .24  0 0 0 0 .42  0 ${lo} 0 0 ${-lo * 0.42}" result="lo"/>
<feComposite in="hi" in2="g" operator="in" result="hi2"/><feComposite in="lo" in2="g" operator="in" result="lo2"/><feMerge><feMergeNode in="g"/><feMergeNode in="hi2"/><feMergeNode in="lo2"/></feMerge></filter>`;
/** 종이와 물감 결. id가 겹치지 않게 한 그림에 한 번만 넣는다. */
export const DEFS = `
<filter id="cut" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>
${paintFilter('gouache', '.014 .05', 0.85, 0.42)}${paintFilter('fine', '.05 .11', 0.5, 0.24)}
<filter id="paper" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .24  0 0 0 0 .2  0 0 .9 0 -.38"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="14"/></filter><filter id="soft2"><feGaussianBlur stdDeviation="5"/></filter>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffc66b" stop-opacity="0"/></radialGradient>
<radialGradient id="edge" cx=".5" cy=".48" r=".75"><stop offset=".68" stop-color="#2a2038" stop-opacity="0"/><stop offset="1" stop-color="#2a2038" stop-opacity=".3"/></radialGradient>`;

export const gradient = (id: string, stops: string[], extra = '') => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1" ${extra}>${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
export const svg = (w: number, h: number, body: string, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${DEFS}${defs}</defs>${body}<rect width="${w}" height="${h}" fill="url(#edge)"/><rect width="${w}" height="${h}" filter="url(#paper)" opacity=".4"/></svg>`;

/** 달마다 다른 물감 */
export interface Paint { sky: string[]; sun: string; sunY: number; sea: string[]; foam: string; land: string; shade: string; low: string; rock: string; path: string; tree: string; snow: number; cloud: string; far: string; window: string; bloom: string[] }
const PAINTS: Record<number, Paint> = {
  1: { sky: ['#263f63', '#5d7f9d', '#d9b9a0', '#f4d3a6'], sun: '#fbe6bd', sunY: 118, sea: ['#7d9fae', '#3f6a83', '#274a66'], foam: '#e9f0ec', land: '#eef0ea', shade: '#bccddb', low: '#d9e2e4', rock: '#6d7585', path: '#cdbfae', tree: '#2f5a58', snow: 1, cloud: '#e7cdbd', far: '#7d94a8', window: '#ffd578', bloom: ['#c2473f', '#d9785b'] },
  2: { sky: ['#4a5684', '#8b93b8', '#d3bccb', '#f3d9cf'], sun: '#fff0dc', sunY: 96, sea: ['#d5e3e6', '#a9c8d3', '#7ea6b9'], foam: '#f7fbfa', land: '#f3f2f3', shade: '#c5c9e0', low: '#e0e4ee', rock: '#7b7d95', path: '#cfc3c0', tree: '#3d6470', snow: 1, cloud: '#eadbe2', far: '#a2a8c6', window: '#ffd27d', bloom: ['#8b4a6b', '#c9849a'] },
  3: { sky: ['#6f9aa3', '#a9c4bd', '#e8dcc0', '#f7dfb8'], sun: '#fff3cd', sunY: 130, sea: ['#a5c6bf', '#639b9c', '#3f7a84'], foam: '#eef4e6', land: '#a9b970', shade: '#7c9a63', low: '#c0c886', rock: '#83796f', path: '#dcc59c', tree: '#4c7a55', snow: 0.25, cloud: '#f1e8d4', far: '#9dbab0', window: '#ffdc8a', bloom: ['#e98a8f', '#f3c04f', '#f7efe0'] },
};
export const paintOf = (month: number): Paint => PAINTS[month] ?? PAINTS[Math.min(3, Math.max(1, month))];
