import { at, blob, box, dark, dot, light, line, mix, oval, poly, rng, type Paint, type Pt } from './brush';

interface Shape { w: number; d: number; h: number; r: number; wall: string; roof: string }
/** 앞은 박공, 오른쪽으로 옆면이 보이는 집. 바닥 가운데가 (0,0) */
function house(s: Shape, p: Paint, o: { planks?: boolean; stone?: boolean; door?: string; seed?: number } = {}): string {
  const { w, d, h, r, wall, roof } = s, a = w / 2, k = d * 0.3, ov = 7, rnd = rng(o.seed ?? 3);
  const side = dark(wall, 0.24);
  let out = oval(d / 2, 2, a + d * 0.8, 8, '#1d2a44', 'opacity=".2"') + poly([[a, 0], [a + d, -k], [a + d, -h - k], [a, -h]], side) + poly([[-a, 0], [-a, -h], [0, -h - r], [a, -h], [a, 0]], wall);
  if (o.planks) for (let x = -a + 8; x < a; x += 8) out += line([[x, -1], [x + rnd() - 0.5, -h - r * (1 - Math.abs(x) / a) + 3]], dark(wall, 0.2), 1.3, 'opacity=".6"');
  if (o.planks) for (let x = a + 8; x < a + d; x += 9) out += line([[x, -(x - a) * 0.3], [x, -h - (x - a) * 0.3]], dark(side, 0.2), 1.2, 'opacity=".6"');
  if (o.stone) for (let i = 0; i < 26; i++) { const x = -a + 6 + rnd() * (w - 14), y = -4 - rnd() * (h - 6); out += box(x, y - 5, 7 + rnd() * 6, 5, i % 3 ? light(wall, 0.2) : dark(wall, 0.14), 2, 'opacity=".75"'); }
  if (o.stone) for (let i = 0; i < 9; i++) { const x = a + 4 + rnd() * (d - 13); out += box(x, -8 - rnd() * (h - 12) - (x - a) * 0.3, 8, 5, dark(side, 0.14), 2, 'opacity=".7"'); }
  const R: Pt[] = [[0, -h - r - 3], [a + ov, -h + 5], [a + d + ov, -h - k + 5], [d, -h - r - k - 3]];
  out += poly(R, roof) + [0.25, 0.5, 0.75].map((t) => line([[(a + ov) * t, -h - r - 3 + (r + 8) * t], [d + (a + ov) * t, -h - r - k - 3 + (r + 8) * t]], dark(roof, 0.25), 1.5, 'opacity=".7"')).join('');
  out += line([[a + ov, -h + 5], [0, -h - r - 3]], dark(roof, 0.25), 5) + line([[-a - ov, -h + 5], [0, -h - r - 3]], light(roof, 0.12), 7);
  if (p.snow > 0.5) {
    const e = 0.72, q = (t: number, u: number): Pt => [(a + ov) * u + d * t, -h - r - 5 + (r + 8) * u - k * t];
    out += `<path d="M${q(0, 0)}L${q(0, e)}Q${q(0.12, e + 0.2)} ${q(0.25, e)}Q${q(0.38, e - 0.12)} ${q(0.5, e + 0.04)}Q${q(0.62, e + 0.24)} ${q(0.75, e + 0.02)}Q${q(0.88, e - 0.1)} ${q(1, e)}L${q(1, 0)}Z" fill="${p.land}"/>` + line([[-a - ov + 2, -h + 2], [0, -h - r - 7]], p.land, 7) + line([q(0.1, 0.55), q(0.5, 0.6), q(0.95, 0.5)], p.shade, 3, 'opacity=".7"');
  }
  return out + (o.door ? door(-2, o.door, p) : '');
}
const door = (x: number, c: string, _p: Paint) => `<path d="M${x - 9} 0V-23Q${x - 9} -32 ${x} -32Q${x + 9} -32 ${x + 9} -23V0Z" fill="${dark(c, 0.35)}"/><path d="M${x - 7} 0V-22Q${x - 7} -30 ${x} -30Q${x + 7} -30 ${x + 7} -22V0Z" fill="${c}"/>` + line([[x, -28], [x, -1]], dark(c, 0.25), 1.2) + dot(x + 4, -13, 1.5, '#f0cd74') + box(x - 11, -2, 22, 4, '#a9a39c', 1.5);
const pane = (x: number, y: number, w: number, h: number, p: Paint, lit = true) => (lit ? oval(x + w / 2, y + h / 2, w * 1.7, h * 1.5, 'url(#glow)', 'opacity=".55"') : '') + box(x - 1.8, y - 1.8, w + 3.6, h + 3.6, '#5b4538', 2) + box(x, y, w, h, lit ? p.window : '#3c4358', 1) + line([[x + w / 2, y], [x + w / 2, y + h]], '#5b4538', 1.5) + line([[x, y + h / 2], [x + w, y + h / 2]], '#5b4538', 1.5);
const smoke = (x: number, y: number) => `<path d="M${x - 3} ${y + 6}Q${x - 12} ${y - 12} ${x + 2} ${y - 22}Q${x + 14} ${y - 32} ${x + 6} ${y - 50}Q${x + 26} ${y - 36} ${x + 13} ${y - 18}Q${x} ${y - 8} ${x + 4} ${y + 6}Z" fill="#fff8ec" opacity=".62"/>`;
const chimney = (x: number, y: number, p: Paint, on = true) => box(x, y, 11, 22, '#96584a', 1) + box(x + 6, y, 5, 22, '#7a463f') + box(x - 2, y - 3, 15, 5, p.snow > 0.5 ? p.land : '#7a463f', 2) + (on ? smoke(x + 6, y - 10) : '');
const fish = (x: number, y: number, c: string) => `<g transform="translate(${x} ${y})"><path d="M0 0Q6 7 0 18Q-6 7 0 0ZM0 16L4 23L0 21L-4 23Z" fill="${c}"/><circle cx="-1" cy="5" r=".9" fill="#2c2a35"/></g>`;

const DRAW: Record<string, (p: Paint, ok: boolean) => string> = {
  dryer: (p, ok) => {
    const wood = '#a97c52', post = (x: number, y: number) => line([[x - 8, y], [x + 1, y - 66]], wood, 5) + line([[x + 10, y], [x + 1, y - 66]], dark(wood, 0.2), 5);
    const cloth = `<path d="M-52 -64L-6 -88L62 -78L50 -50Q42 -44 34 -53Q24 -44 14 -54Q4 -47 -6 -57Q-16 -49 -26 -58Q-38 -50 -52 -64Z" fill="#c96a4f"/><path d="M-22 -80L-36 -56M4 -86L-6 -58M30 -83L18 -54" stroke="#f2ddba" stroke-width="7" opacity=".9"/>`;
    return oval(4, 2, 60, 8, '#1d2a44', 'opacity=".2"') + post(48, -6) + post(-40, 0) + line([[-44, -40], [4, -36], [52, -45]], '#6b5238', 2.4) + line([[-43, -26], [4, -21], [51, -31]], '#6b5238', 2) + (ok ? [-34, -24, -14, -3, 8, 19, 30, 40].map((x, i) => fish(x, -40 + (i % 2) + Math.abs(x - 4) * -0.05, ['#8fb0b8', '#b9cdc9', '#d6b48c'][i % 3])).join('') + [-28, -8, 12, 32].map((x, i) => fish(x, -24, ['#d6b48c', '#8fb0b8'][i % 2])).join('') : fish(-20, -38, '#8fb0b8')) + cloth + (p.snow > 0.5 ? line([[-44, -69], [-6, -89], [56, -80]], p.land, 7) : '') + box(20, -13, 20, 14, '#8b6a4a', 2) + line([[22, -9], [38, -9]], '#5f4630', 1.5) + fish(30, -20, '#b9cdc9');
  },
  workshop: (p, ok) => at(-6, 0, 1, chimney(26, -92, p, ok) + house({ w: 58, d: 42, h: 36, r: 30, wall: '#c08a58', roof: '#4f7466' }, p, { planks: true, door: '#5e7f8a', seed: 5 }) + pane(43, -36, 15, 13, p, ok) + dot(0, -50, 7, '#f1e0bd') + line([[-4, -50], [4, -50]], '#a9643c', 2) + line([[0, -54], [0, -46]], '#a9643c', 2)) +
    [[52, 2], [62, 2], [57, -7]].map(([x, y]) => dot(x, y - 5, 5.4, '#8d6340') + dot(x, y - 5, 3.6, '#ddb482') + dot(x, y - 5, 1.6, '#b98655')).join('') + line([[-46, 0], [-38, -28]], '#a97c52', 3.5) + line([[-56, 0], [-49, -34]], '#c79a69', 3.5) + line([[-50, 0], [-54, -30]], '#b48759', 3.5),
  shelter: (p, ok) => {
    const wood = '#8a6243';
    return oval(6, 2, 62, 9, '#1d2a44', 'opacity=".2"') + line([[-34, -4], [-34, -48]], wood, 6) + line([[44, -10], [44, -58]], dark(wood, 0.2), 6) + poly([[-30, -4], [-30, -46], [40, -54], [40, -12]], '#6d5140') + (ok ? oval(4, -22, 48, 34, 'url(#glow)') : '') +
      line([[-22, -6], [-8, -8]], '#6b452c', 6) + line([[24, -10], [36, -14]], '#6b452c', 6) + (ok ? `<path d="M4 -2Q-10 -10 0 -28Q3 -20 8 -34Q22 -14 13 -3Z" fill="#ee7f38"/><path d="M6 -3Q-2 -9 5 -21Q14 -12 10 -3Z" fill="#ffd45e"/>` : line([[2, -6], [6, -18]], '#9aa1ab', 3, 'opacity=".5"')) + line([[-6, -2], [16, -7]], '#59382a', 5) + line([[-4, -8], [16, 0]], '#754c33', 5) +
      [-12, -4, 6, 16, 24].map((x, i) => oval(x, 1 + (i % 2), 6, 4, i % 2 ? '#8d8f98' : '#a9a9ac')).join('') + poly([[-52, -44], [-8, -84], [62, -76], [58, -50], [20, -50]], '#c89a4c') + poly([[-52, -44], [-8, -84], [20, -50]], '#dcb263') + [-34, -18, -2].map((x, i) => line([[x, -48], [-10 + i * 6, -78 + i * 3]], '#a87b35', 1.6, 'opacity=".8"')).join('') + [12, 28, 44].map((x) => line([[x - 14, -80], [x + 6, -52]], '#a87b35', 1.6, 'opacity=".8"')).join('') +
      (p.snow > 0.5 ? `<path d="M-40 -56Q-30 -72 -8 -88L62 -80L60 -66Q50 -60 42 -67Q32 -58 22 -68Q10 -60 2 -70Q-10 -62 -18 -68Q-28 -54 -40 -56Z" fill="${p.land}"/>` : '') + dot(-34, -40, 5, '#ffe7a0') + dot(-34, -40, 14, 'url(#glow)');
  },
  cellar: (p, ok) => blob([[-56, 0], [-48, -34], [-22, -58], [14, -62], [46, -42], [60, 0], [0, 5]], p.snow > 0.5 ? p.land : p.shade) + blob([[14, -60], [46, -42], [60, 0], [28, 3], [36, -26]], p.snow > 0.5 ? p.shade : dark(p.shade, 0.18), 'opacity=".8"') +
    `<path d="M-30 1V-22Q-30 -46 -6 -46Q18 -46 18 -22V1Z" fill="#8b8f98"/>` + [[-29, -12], [-28, -25], [-20, -38], [-6, -43], [8, -38], [16, -25], [17, -12]].map(([x, y], i) => oval(x, y, 6, 5, i % 2 ? '#a7aab0' : '#767b87')).join('') + `<path d="M-21 1V-20Q-21 -36 -6 -36Q9 -36 9 -20V1Z" fill="#74503a"/>` + line([[-13, -34], [-13, 0]], '#523729', 1.4) + line([[0, -34], [0, 0]], '#523729', 1.4) + box(-20, -24, 28, 3, '#3f3a42') + box(-20, -9, 28, 3, '#3f3a42') + dot(4, -16, 2, '#e8c062') +
    [[30, 0, 1], [45, 2, 0.8]].map(([x, y, s]) => at(x, y, s, `<path d="M-9 0Q-13 -12 -9 -24H9Q13 -12 9 0Z" fill="#b5523f"/><path d="M4 0Q8 -12 4 -24H9Q13 -12 9 0Z" fill="#8f3d35"/>` + box(-11, -8, 22, 3, '#59424a') + box(-11, -19, 22, 3, '#59424a') + `<path d="M0 -17Q5 -10 0 -7Q-5 -10 0 -17Z" fill="#f6dc90"/>`)).join('') + (ok ? dot(-6, -52, 5, '#ffe7a0') + dot(-6, -52, 18, 'url(#glow)') : ''),
  pier: (p, ok) => {
    let s = oval(4, 3, 68, 9, '#1d2a44', 'opacity=".18"');
    const r = rng(21);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) { const x = -54 + i * 13.5 + row * 6, y = -4 - row * 9; s += oval(x, y, 8 + r() * 1.6, 6, ['#9a9ea9', '#b9b6b1', '#7f8696', '#c9beb0'][Math.floor(r() * 4)]); }
    s += poly([[-46, -26], [-34, -36], [66, -36], [58, -26]], '#c79c6c') + poly([[-46, -26], [58, -26], [58, -21], [-46, -21]], '#8f6844') + [-28, -10, 8, 26, 44].map((x) => line([[x, -26], [x + 9, -36]], '#8f6844', 1.5)).join('');
    s += line([[-38, -20], [-38, -54]], '#6f4f38', 7) + line([[52, -24], [52, -60]], '#6f4f38', 7) + (p.snow > 0.5 ? oval(-38, -56, 6, 4, p.land) + oval(52, -62, 6, 4, p.land) : '') + line([[-38, -46], [8, -34], [52, -52]], '#d8c39a', 3);
    s += box(4, -54, 22, 19, '#b88452', 2) + line([[4, -48], [26, -48]], '#7d5736', 1.6) + line([[15, -54], [15, -35]], '#7d5736', 1.6) + box(27, -47, 15, 12, '#5f8a8b', 2) + (ok ? line([[-22, -36], [-22, -84]], '#6f4f38', 4) + poly([[-20, -84], [10, -77], [-20, -69]], '#e3ad3f') + poly([[-20, -78], [-4, -77], [-20, -75]], '#c9503f') : poly([[-24, -36], [-20, -36], [6, -58], [3, -61]], '#6f4f38'));
    return s;
  },
  belfry: (p, ok) => house({ w: 46, d: 30, h: 28, r: 6, wall: '#b9b2a8', roof: '#7a5f6a' }, { ...p, snow: 0 }, { stone: true, door: '#8a4b43', seed: 8 }) + poly([[-18, -34], [-14, -80], [26, -86], [32, -40]], '#d8c7ab') + poly([[16, -36], [18, -85], [26, -86], [32, -40]], '#b19c84') +
    `<path d="M-8 -52V-68Q-8 -78 3 -78Q13 -78 13 -68V-52Z" fill="#4a4152"/>` + (ok ? `<path d="M-3 -56Q-3 -70 3 -70Q9 -70 9 -56L11 -53H-5Z" fill="#e2ac42"/><circle cx="3" cy="-51" r="2.4" fill="#8d6326"/>` : line([[-6, -54], [12, -64]], '#8a6238', 4)) + poly([[-24, -78], [4, -116], [34, -86], [24, -80]], '#7a4f63') + poly([[4, -116], [34, -86], [16, -81]], '#5f3f55') + (p.snow > 0.5 ? poly([[-16, -90], [4, -118], [24, -96], [6, -98]], p.land) : '') + line([[4, -116], [4, -134]], '#4c4048', 2.4) + `<path d="M4 -132L22 -128L4 -123Z" fill="#c9503f"/>`,
  smithy: (p, ok) => box(-34, -88, 20, 60, '#7b7680', 2) + box(-24, -88, 10, 60, '#615d6b') + (ok ? smoke(-24, -96) : '') + house({ w: 60, d: 40, h: 34, r: 26, wall: '#8f8c93', roof: '#3f4a5e' }, p, { stone: true, seed: 12 }) + `<path d="M-19 1V-20Q-19 -34 -2 -34Q15 -34 15 -20V1Z" fill="#372e39"/>` + (ok ? oval(-2, -10, 26, 22, 'url(#glow)') + `<path d="M-10 -2Q-14 -14 -4 -20Q-3 -14 3 -22Q12 -10 6 -2Z" fill="#f08a3c"/><path d="M-6 -2Q-6 -10 0 -14Q6 -8 2 -2Z" fill="#ffdf73"/>` : '') +
    `<path d="M38 2L42 -8L36 -12H30V-17H56L62 -13L52 -10L56 2Z" fill="#4e5566"/>` + line([[42, -20], [56, -30]], '#9b6a3c', 3) + box(52, -36, 11, 8, '#6f7789', 1.5, 'transform="rotate(-35 57 -32)"'),
};
/** 부서진 자리: 뚫린 지붕, 떨어진 널빤지. 건물마다 지붕 위치가 다르다. */
const HURT: Record<string, Pt> = { dryer: [4, -72], workshop: [24, -58], shelter: [32, -66], cellar: [18, -48], pier: [14, -31], belfry: [12, -97], smithy: [27, -54] };
const WRECK = ([x, y]: Pt) => `<g transform="translate(${x} ${y})"><path d="M-17 -5L-9 -12L-1 -9L8 -13L18 -4L13 3L17 9L4 11L-3 7L-12 10Z" fill="#2f2a3b"/>` + line([[-17, -8], [12, 9]], '#a97c52', 3.6) + line([[13, -11], [-6, 10]], '#8a6243', 3.6) + '</g>' + line([[-52, 5], [-30, -3]], '#a97c52', 5) + line([[-36, 7], [-16, 6]], '#8a6243', 5) + line([[46, 7], [66, -3]], '#8a6243', 5) + poly([[-48, -1], [-40, -8], [-34, 0]], '#6d6f7d');
const patch = (x: number, y: number, c: string, a: number) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-8" y="-6" width="17" height="13" rx="2" fill="${c}"/><rect x="-6" y="-4" width="13" height="9" rx="1" fill="none" stroke="#fbf0da" stroke-width="1.2" stroke-dasharray="2.5 2"/></g>`;

export function building(id: string, x: number, y: number, s: number, p: Paint, o: { broken: boolean; mended: number }): string {
  const [hx, hy] = HURT[id] ?? [0, -50];
  const spots: [number, number, string, number][] = [[hx, hy, '#d9a441', -12], [hx - 15, hy + 3, '#5f8f8f', 9], [hx + 13, hy + 8, '#b85a4a', 5]];
  return at(x, y, s, `<g ${o.broken ? 'transform="rotate(-3.500)"' : ''}>${DRAW[id]?.(o.broken ? { ...p, window: '#3c4358' } : p, !o.broken) ?? ''}</g>${o.broken ? WRECK([hx, hy]) : spots.slice(0, o.mended).map((q) => patch(...q)).join('')}`);
}

/** 고르는 목록에 넣는 작은 그림 */
export const thumb = (id: string, p: Paint, broken = false) => `<svg viewBox="-72 -118 160 132" aria-hidden="true"><defs><radialGradient id="glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffc66b" stop-opacity="0"/></radialGradient></defs>${building(id, 0, 0, 1, p, { broken, mended: 0 })}</svg>`;

/** 등대. 바닥 가운데가 (0,0), 높이 220쯤 */
export function lighthouse(x: number, y: number, s: number, p: Paint): string {
  const wall = '#f5ecda', red = '#c4523f';
  const w = (t: number) => 34 - 13 * t; // 높이에 따른 반폭
  const band = (a: number, b: number, c: string, d: string) => poly([[-w(a), -a * 150], [-w(b), -b * 150], [w(b), -b * 150], [w(a), -a * 150]], c) + poly([[w(a) * 0.3, -a * 150], [w(b) * 0.3, -b * 150], [w(b), -b * 150], [w(a), -a * 150]], d) + poly([[-w(a), -a * 150], [-w(b), -b * 150], [-w(b) * 0.66, -b * 150], [-w(a) * 0.66, -a * 150]], light(c, 0.35), 'opacity=".6"');
  return at(x, y, s, oval(8, 3, 52, 10, '#1d2a44', 'opacity=".22"') + band(0, 1, wall, mix(wall, '#7f8fb0', 0.42)) + band(0.22, 0.42, red, dark(red, 0.25)) + band(0.64, 0.84, red, dark(red, 0.25)) +
    `<path d="M-11 1V-24Q-11 -35 0 -35Q11 -35 11 -24V1Z" fill="#5d4038"/><path d="M-8 1V-23Q-8 -32 0 -32Q8 -32 8 -23V1Z" fill="#477077"/>` + dot(5, -14, 1.8, '#f0cd74') + box(-14, -2, 28, 5, '#aaa49e', 2) + pane(-6, -76, 10, 13, p) + pane(-5, -118, 9, 11, p) +
    poly([[-30, -150], [30, -150], [26, -158], [-26, -158]], '#46526a') + `<path d="M-29 -158V-172H29V-158" fill="none" stroke="#46526a" stroke-width="2.4"/>` + [-19, -10, 0, 10, 19].map((q) => line([[q, -158], [q, -172]], '#46526a', 1.6)).join('') +
    dot(0, -178, 62, 'url(#glow)', 'class="lamp"') + box(-16, -188, 32, 30, '#ffe9a8', 2) + poly([[-6, -160], [-8, -174], [0, -184], [8, -174], [6, -160]], '#fff8dc') + [-16, -5.5, 5.5, 16].map((q) => line([[q, -188], [q, -158]], '#46526a', 2)).join('') +
    `<path d="M-22 -187Q-18 -208 0 -212Q18 -208 22 -187Z" fill="${red}"/><path d="M4 -212Q18 -208 22 -187H8Z" fill="${dark(red, 0.25)}"/>` + (p.snow > 0.5 ? `<path d="M-19 -194Q-14 -210 0 -214Q14 -210 19 -194Q12 -198 6 -194Q0 -200 -7 -194Q-13 -199 -19 -194Z" fill="${p.land}"/>` : '') + dot(0, -215, 4, '#46526a') + line([[0, -216], [0, -228]], '#46526a', 2));
}
/** 두 사람이 사는 집 */
export const cottage = (x: number, y: number, s: number, p: Paint, roof = '#9c5145', wall = '#efe0c4', gate = '#3f7478') => at(x, y, s, chimney(20, -88, p) + house({ w: 54, d: 46, h: 32, r: 30, wall, roof }, p, { door: gate, seed: 2 }) + pane(38, -33, 14, 12, p) + pane(57, -38, 12, 12, p) + dot(0, -46, 5, '#5b4538') + dot(0, -46, 3.4, p.window) + box(-25, -9, 9, 9, '#b5623f', 2) + [[-23, -13], [-19, -15], [-17, -11]].map(([a, b]) => dot(a, b, 3, p.snow > 0.5 ? '#5a8069' : p.bloom[0])).join(''));

export function tree(x: number, y: number, s: number, p: Paint, seed: number, kind: 'pine' | 'bare' | 'round' = 'pine'): string {
  const r = rng(seed), c = mix(p.tree, r() < 0.5 ? '#2a4a5e' : '#7c9a63', r() * 0.35);
  if (kind === 'bare') return at(x, y, s, line([[0, 0], [1, -24], [-2, -50]], '#6b5248', 5) + line([[0, -24], [14, -44], [16, -56]], '#6b5248', 3) + line([[0, -32], [-14, -48], [-16, -60]], '#6b5248', 3) + line([[-2, -48], [6, -64]], '#6b5248', 2.4) + (p.snow > 0.5 ? line([[2, -27], [13, -43]], p.land, 2) : [[14, -58], [-16, -62], [6, -66], [18, -48], [-10, -50], [-4, -58], [10, -52]].map(([a, b], i) => dot(a, b, 5 + (i % 3), p.bloom[i % 2 ? 0 : p.bloom.length - 1], 'opacity=".9"')).join('')));
  if (kind === 'round') return at(x, y, s, line([[0, 0], [0, -22]], '#6b4e3d', 6) + blob([[-24, -30], [-18, -52], [0, -62], [19, -52], [25, -30], [8, -18], [-10, -18]], c) + blob([[4, -22], [24, -30], [18, -50], [8, -40]], dark(c, 0.25), 'opacity=".6"') + (p.snow > 0.5 ? blob([[-20, -44], [-4, -62], [17, -52], [6, -48], [-6, -50]], p.land) : [[-10, -44], [2, -52], [10, -38], [-4, -34]].map(([a, b]) => dot(a, b, 3, light(c, 0.35))).join('')));
  let out = oval(4, 1, 20, 5, '#1d2a44', 'opacity=".18"') + line([[0, 0], [0, -14]], '#6b4e3d', 6);
  for (let i = 0; i < 4; i++) {
    const w = 25 - i * 5, b = -9 - i * 16, j = (r() - 0.5) * 4;
    out += `<path d="M${-w + j} ${b}Q${-w / 2} ${b + 6} 0 ${b + 3}Q${w / 2} ${b + 7} ${w + j} ${b}Q${w * 0.3} ${b - 10} ${j / 2} ${b - 27}Q${-w * 0.3} ${b - 10} ${-w + j} ${b}Z" fill="${mix(c, '#fff6e4', i * 0.05)}"/><path d="M2 ${b + 3}Q${w / 2} ${b + 7} ${w + j} ${b}Q${w * 0.3} ${b - 10} ${j / 2} ${b - 27}Z" fill="${dark(c, 0.3)}" opacity=".5"/>`;
    if (p.snow > 0.5) out += `<path d="M${-w * 0.72 + j} ${b - 4}Q${-w * 0.35} ${b - 2} ${-w * 0.1} ${b - 5}Q${w * 0.2} ${b - 9} ${w * 0.42} ${b - 6}Q${w * 0.2} ${b - 14} ${j / 2} ${b - 28}Q${-w * 0.3} ${b - 13} ${-w * 0.72 + j} ${b - 4}Z" fill="${p.land}"/>`;
  }
  return at(x, y, s, out);
}
export const boat = (x: number, y: number, s: number, hull: string, sail = true) => at(x, y, s, (sail ? line([[0, -8], [0, -78]], '#6f4f38', 4) + `<path d="M4 -76Q38 -50 36 -20L4 -16Z" fill="#f6ead2"/><path d="M4 -52Q24 -42 34 -32L35 -26L4 -34Z" fill="#c9674f" opacity=".85"/><path d="M-4 -70Q-24 -40 -26 -18L-4 -16Z" fill="#e8d6b6"/>` : line([[-20, -12], [40, -30]], '#c79a69', 4) + oval(44, -31, 9, 3.4, '#c79a69', 'transform="rotate(-16 44 -31)"')) + `<path d="M-46 -16Q-2 -8 48 -20Q40 4 24 6H-24Q-40 4 -46 -16Z" fill="${hull}"/><path d="M-46 -16Q-2 -8 48 -20L46 -13Q-2 -1 -43 -9Z" fill="#f5ead6"/>` + line([[-34, -1], [0, 2], [32, -3]], dark(hull, 0.3), 1.6));
