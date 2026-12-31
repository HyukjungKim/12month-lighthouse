import type { Island } from '../../shared/types';
import { blob, box, curve, dark, dot, gradient, light, line, mix, oval, paintOf, poly, rng, strokes, svg, type Paint, type Pt } from './brush';
import { boat, building, cottage, lighthouse, tree } from './houses';
import { figure } from './people';

export const W = 800, H = 700;
/** 건물 자리. 뒤에서 앞 순서로 그린다. 앞으로 늘어날 자리도 비워 둔다. */
export const SLOT: Record<string, [number, number, number]> = {
  belfry: [392, 338, 0.86], workshop: [262, 398, 0.98], cellar: [508, 384, 0.92], shelter: [394, 446, 1], smithy: [566, 474, 0.96], dryer: [220, 508, 1.04], pier: [118, 592, 0.98],
};
/** 이름 붙인 곳. 화면의 이름표도 이 자리를 쓴다. */
export const SPOTS: Record<string, Pt> = { p1: [330, 588], p2: [252, 300], p3: [640, 602] };

export function skyAndSea(p: Paint, w: number, h: number, horizon: number, seed = 1, frozen = false): string {
  const r = rng(seed);
  let s = `<rect width="${w}" height="${horizon + 6}" fill="url(#sky)"/>` + strokes(r, 60, [-60, w], [0, horizon], [80, 260], [p.sky[0], p.sky[1], p.sky[2], '#fff3df'], [3, 13], 0.16, -0.03);
  s += dot(w * 0.27, p.sunY, 90, 'url(#glow)') + dot(w * 0.27, p.sunY, 33, p.sun) + dot(w * 0.27 - 5, p.sunY - 6, 23, '#fffaf0', 'opacity=".55"');
  const cloud = (x: number, y: number, k: number, o: number) => `<g opacity="${o}">` + blob([[x - 80 * k, y], [x - 62 * k, y - 18 * k], [x - 30 * k, y - 20 * k], [x - 8 * k, y - 40 * k], [x + 28 * k, y - 32 * k], [x + 46 * k, y - 14 * k], [x + 84 * k, y - 8 * k], [x + 76 * k, y + 8 * k], [x, y + 10 * k]], p.cloud) + line([[x - 60 * k, y + 2], [x, y + 4 * k], [x + 66 * k, y - 1]], '#fffaf0', 5 * k, 'opacity=".6"') + line([[x - 20 * k, y - 24 * k], [x + 4 * k, y - 32 * k], [x + 24 * k, y - 25 * k]], '#fffaf0', 4 * k, 'opacity=".6"') + '</g>';
  s += cloud(w * 0.12, horizon * 0.62, 0.9, 0.8) + cloud(w * 0.52, horizon * 0.27, 1.15, 0.75) + cloud(w * 0.9, horizon * 0.56, 0.8, 0.7);
  s += blob([[-30, horizon + 5], [30, horizon - 18], [90, horizon - 34], [150, horizon - 16], [220, horizon + 5]], p.far, 'opacity=".75"') + blob([[w - 190, horizon + 5], [w - 120, horizon - 22], [w - 60, horizon - 12], [w + 10, horizon - 30], [w + 40, horizon + 5]], p.far, 'opacity=".6"');
  s += `<rect y="${horizon}" width="${w}" height="${h - horizon}" fill="url(#sea)"/>` + strokes(r, 120, [-80, w], [horizon + 4, h], [40, 190], [p.foam, p.sea[0], p.sea[1], dark(p.sea[2], 0.15)], [1.5, 6], 0.34) + strokes(r, 26, [w * 0.12, w * 0.42], [horizon + 3, horizon + 90], [16, 70], [p.sun], [2, 4], 0.6);
  if (frozen) for (let i = 0; i < 34; i++) {
    const y = horizon + 12 + r() * (h - horizon - 20), k = 0.35 + ((y - horizon) / (h - horizon)) * 0.9, x = r() * w, a = 34 * k + r() * 40 * k, b = a * 0.3;
    const pts: Pt[] = [[x - a, y], [x - a * 0.5, y - b], [x + a * 0.4, y - b * 0.9], [x + a, y - b * 0.1], [x + a * 0.5, y + b * 0.8], [x - a * 0.4, y + b]];
    s += poly(pts.map(([q, t]) => [q, t + 6 * k]), mix(p.sea[2], '#35506e', 0.3), 'opacity=".55"') + poly(pts, i % 3 ? p.foam : p.shade) + line([[x - a * 0.5, y - b * 0.4], [x + a * 0.3, y - b * 0.3]], '#fff', 2.4 * k, 'opacity=".8"');
  }
  return s;
}
export const skyDefs = (p: Paint) => gradient('sky', p.sky) + gradient('sea', p.sea);

const tuft = (x: number, y: number, c: string, k = 1) => line([[x - 5 * k, y - 8 * k], [x, y]], c, 2 * k) + line([[x, y - 11 * k], [x, y]], c, 2 * k) + line([[x + 5 * k, y - 8 * k], [x, y]], c, 2 * k);
export function rock(x: number, y: number, k: number, p: Paint): string {
  return poly([[x - 26 * k, y], [x - 20 * k, y - 20 * k], [x - 4 * k, y - 30 * k], [x + 16 * k, y - 22 * k], [x + 27 * k, y]], p.rock) + poly([[x - 20 * k, y - 20 * k], [x - 4 * k, y - 30 * k], [x + 2 * k, y - 17 * k], [x - 10 * k, y - 11 * k]], light(p.rock, 0.3)) + poly([[x + 2 * k, y - 17 * k], [x + 16 * k, y - 22 * k], [x + 27 * k, y], [x + 6 * k, y]], dark(p.rock, 0.25)) + (p.snow > 0.5 ? blob([[x - 21 * k, y - 19 * k], [x - 4 * k, y - 32 * k], [x + 16 * k, y - 22 * k], [x + 2 * k, y - 20 * k]], p.land) : '');
}

const COAST: Pt[] = [[58, 566], [96, 528], [128, 470], [170, 400], [214, 330], [270, 292], [340, 284], [420, 262], [500, 226], [580, 196], [668, 192], [726, 214], [744, 280], [748, 360], [764, 450], [756, 520], [716, 566], [640, 590], [560, 584], [478, 604], [392, 608], [310, 588], [220, 612], [120, 606]];

function land(p: Paint, r: () => number): string {
  const under = COAST.map(([x, y]): Pt => [x + (x - 410) * 0.045, y + (y > 440 ? 15 : 3)]);
  let s = blob(under.map(([x, y]) => [x + (x - 410) * 0.03, y + 9]), p.foam, 'opacity=".55"') + blob(under, p.snow > 0.5 ? mix(p.path, p.land, 0.35) : '#ead8b0') + blob(COAST, p.land);
  // 오른쪽 절벽
  s += poly([[744, 262], [752, 350], [770, 452], [762, 536], [730, 574], [690, 578], [704, 500], [694, 410], [712, 320], [700, 262], [716, 226]], p.rock) + poly([[716, 226], [744, 262], [752, 350], [728, 372], [712, 320], [700, 262]], light(p.rock, 0.24)) + poly([[770, 452], [762, 536], [730, 574], [736, 470]], dark(p.rock, 0.28));
  for (let i = 0; i < 16; i++) { const y = 250 + i * 20, x = 706 + r() * 26; s += line([[x, y], [x + 12 + r() * 22, y + 4 + r() * 8]], i % 2 ? dark(p.rock, 0.3) : light(p.rock, 0.35), 3, 'opacity=".55"'); }
  // 언덕의 층과 그늘
  s += blob([[176, 404], [226, 334], [290, 300], [360, 296], [330, 330], [260, 356]], p.shade, 'opacity=".55"') + blob([[420, 270], [520, 226], [620, 200], [700, 208], [704, 300], [640, 296], [560, 318], [470, 322]], p.low, 'opacity=".9"') + blob([[470, 326], [560, 316], [650, 298], [704, 306], [700, 340], [620, 338], [540, 354]], p.shade, 'opacity=".75"') + blob([[150, 456], [240, 418], [350, 398], [470, 404], [600, 402], [696, 412], [690, 440], [560, 436], [420, 470], [290, 440], [190, 476]], p.shade, 'opacity=".5"') + blob([[110, 540], [220, 536], [330, 520], [480, 528], [640, 508], [720, 520], [700, 554], [600, 566], [470, 584], [380, 588], [300, 566], [200, 590], [110, 590]], p.low, 'opacity=".9"');
  s += `<clipPath id="isle"><path d="${curve(COAST, true)}"/></clipPath><g clip-path="url(#isle)">` + strokes(r, 150, [70, 700], [215, 610], [22, 90], [p.shade, light(p.land, 0.5), p.low, mix(p.land, p.shade, 0.5)], [2, 7], 0.42, -0.08) + '</g>';
  // 길
  const way: Pt[] = [[128, 582], [178, 560], [262, 548], [330, 506], [352, 470], [318, 430], [340, 392], [430, 372], [520, 336], [590, 300], [640, 262]];
  s += line(way, dark(p.path, 0.12), 21, 'opacity=".55"') + line(way, p.path, 16) + line([[352, 500], [470, 506], [586, 492]], p.path, 11) + line(way, light(p.path, 0.45), 4, 'opacity=".5" stroke-dasharray="3 16"');
  return s;
}

function prop(id: string, t: number, p: Paint): string {
  const n = (max: number) => Math.max(1, Math.round(max * t));
  if (id === 'tank') return box(566, 226, 44, 5, '#6b5238', 2) + Array.from({ length: n(5) }, (_, i) => { const x = 574 + (i % 3) * 14 + (i > 2 ? 7 : 0), y = i > 2 ? 210 : 226; return `<path d="M${x - 6} ${y}Q${x - 9} ${y - 8} ${x - 6} ${y - 16}H${x + 6}Q${x + 9} ${y - 8} ${x + 6} ${y}Z" fill="${i % 2 ? '#b5523f' : '#3f7478'}"/>` + line([[x - 7, y - 5], [x + 7, y - 5]], '#4c4048', 1.6) + line([[x - 7, y - 12], [x + 7, y - 12]], '#4c4048', 1.6); }).join('');
  if (id === 'larder') return line([[446, 562], [446, 510]], '#6f4f38', 5) + line([[538, 556], [538, 504]], '#6f4f38', 5) + line([[438, 512], [546, 505]], '#8a6243', 5) + line([[446, 532], [538, 527]], '#6b5238', 2) + Array.from({ length: n(12) }, (_, i) => { const top = i < 7, x = top ? 454 + i * 12.6 : 458 + (i - 7) * 17, y = top ? 513 - i * 0.7 : 532; return `<path d="M${x} ${y}q5 6 0 15q-5 -9 0 -15zm0 14l3 5h-6z" fill="${['#7fa3b0', '#c9a27a', '#a9c2c2'][i % 3]}"/>`; }).join('') + (p.snow > 0.5 ? line([[440, 508], [544, 501]], p.land, 4) : '');
  if (id === 'seawall') return Array.from({ length: n(22) }, (_, i) => { const row = i < 13 ? 0 : 1, k = row ? i - 13 : i, x = 408 + k * 15 + row * 14, y = 607 - k * 0.9 - row * 10 + Math.sin(k * 0.8) * 2, w = 8.6 - (k % 3) * 0.7; return `<path d="M${x - w} ${y}Q${x - w} ${y - 11} ${x - 1} ${y - 12}Q${x + w} ${y - 11} ${x + w} ${y}Z" fill="${['#8e8c98', '#a5a1a8', '#7b7a88'][(i * 2 + row) % 3]}"/>` + line([[x - 4, y - 9], [x + 3, y - 9.5]], p.snow > 0.5 ? '#f4f6fa' : '#c6c2c6', 2.4); }).join('');
  if (id === 'footing') return Array.from({ length: n(9) }, (_, i) => { const x = 628 + i * 9, y = 247 - Math.abs(i - 4) * 1.3; return `<path d="M${x - 5.4} ${y}Q${x - 6} ${y - 8} ${x} ${y - 8.500}Q${x + 6} ${y - 8} ${x + 5.4} ${y}Z" fill="${['#97939d', '#aba6ac', '#83818e'][i % 3]}"/>` + line([[x - 3, y - 6.5], [x + 2, y - 7]], '#d5d1d3', 1.4); }).join('');
  if (id === 'lanterns') { const at: Pt[] = [[366, 462], [306, 416], [372, 370], [470, 340], [532, 338], [622, 262]]; return at.slice(0, n(6)).map(([x, y]) => dot(x, y - 26, 20, 'url(#glow)', 'opacity=".8"') + line([[x, y], [x, y - 24]], '#4d3b3a', 3) + box(x - 5, y - 33, 10, 11, '#ffe39a', 2) + poly([[x - 7, y - 33], [x, y - 40], [x + 7, y - 33]], '#b5523f')).join(''); }
  if (id === 'boardwalk') return Array.from({ length: n(20) }, (_, i) => { const u = i / 19, way: Pt[] = [[352, 470], [318, 430], [340, 392], [430, 372], [520, 336], [590, 300], [640, 262]], k = u * (way.length - 1), j = Math.min(way.length - 2, Math.floor(k)), q = k - j, x = way[j][0] + (way[j + 1][0] - way[j][0]) * q, y = way[j][1] + (way[j + 1][1] - way[j][1]) * q; return line([[x - 10, y - 2.5], [x + 10, y + 2.5]], i % 2 ? '#b98a5c' : '#a4754a', 6.5) + line([[x - 9, y - 4], [x + 8, y]], '#dcb588', 1.4); }).join('');
  if (id === 'beacon') return dot(702, 520, 20 + 46 * t, 'url(#glow)', `opacity="${0.35 + t * 0.6}"`) + box(692, 546, 22, 14, '#8b8791', 3) + line([[703, 548], [703, 516]], '#4d4a55', 5) + box(695, 500, 16, 18, t > 0.99 ? '#ffe7a0' : mix('#6d6a75', '#ffe7a0', t), 3) + poly([[691, 501], [703, 489], [715, 501]], '#c4523f');
  return '';
}

const FOLK_AT: Record<string, [number, number, number, boolean]> = { v1: [318, 472, 0.43, false], v2: [184, 436, 0.42, false], v3: [286, 566, 0.45, false], v4: [470, 432, 0.43, true], v5: [262, 326, 0.42, true] };

/** 섬 전체 그림. 일기, 비교, 놀이 화면이 모두 이 함수를 쓴다. */
export function islandSvg(isle: Island, players = true): string {
  const p = paintOf(isle.month), r = rng(77), spring = p.snow <= 0.5;
  let s = skyAndSea(p, W, H, 262, 5, isle.month === 2);
  s += `<g filter="url(#gouache)">` + land(p, r);
  for (const [x, y, k, seed, kind] of [[448, 268, 0.62, 1, 'pine'], [480, 256, 0.75, 2, 'pine'], [512, 246, 0.6, 3, 'pine'], [298, 318, 0.55, 4, 'bare'], [326, 306, 0.7, 5, 'pine'], [354, 300, 0.58, 6, 'pine'], [200, 372, 0.7, 7, 'pine'], [684, 366, 0.8, 14, 'pine'], [664, 352, 0.58, 15, 'pine'], [168, 446, 0.72, 8, 'round']] as const) s += tree(x, y, k, p, seed, kind);
  s += lighthouse(664, 238, 0.92, p) + prop('tank', isle.props.tank ?? 0, p).repeat(isle.props.tank ? 1 : 0) + cottage(560, 296, 0.82, p);
  if (isle.props.footing) s += prop('footing', isle.props.footing, p);
  if (isle.props.boardwalk) s += prop('boardwalk', isle.props.boardwalk, p);
  if (isle.month === 3) for (const [x, y, a] of [[232, 470, 34], [640, 404, 30], [420, 556, 36], [520, 286, 24]]) s += blob([[x - a, y], [x - a * 0.4, y - a * 0.24], [x + a * 0.6, y - a * 0.2], [x + a, y + 2], [x, y + a * 0.25]], '#f6f3ea', 'opacity=".9"');
  for (let i = 0; i < 46; i++) {
    const x = 120 + r() * 560, y = 330 + r() * 230;
    if (spring) s += i % 3 ? tuft(x, y, dark(p.shade, 0.15), 0.7) : dot(x, y, 2.8, p.bloom[i % p.bloom.length]) + dot(x + 7, y + 3, 2.3, p.bloom[(i + 1) % p.bloom.length]);
    else if (i % 4 === 0) s += tuft(x, y, '#a08f7c', 0.6);
  }
  const things: [number, string][] = Object.entries(SLOT).flatMap(([id, [x, y, k]]) => { const b = isle.buildings.find((q) => q.id === id); return b ? [[y, building(id, x, y, k, p, b)] as [number, string]] : [[y, ground(x, y, k, p)] as [number, string]]; });
  for (const id of isle.folk) { const q = FOLK_AT[id]; if (q) things.push([q[1], figure(id, q[0], q[1], q[2], q[3])]); }
  if (players) things.push([330, figure('keeper', 622, 330, 0.43)], [604, figure('sailor', 196, 584, 0.46, true)]);
  // 주민들이 사는 집과 우물, 돌담
  things.push([548, cottage(366, 556, 0.68, p, '#4f7466', '#e9d3ac', '#a5483d')], [424, cottage(650, 432, 0.62, p, '#7a4f63', '#dfd6cf', '#4c6a8a')], [500, well(456, 500, p)]);
  things.push([410, wall([[150, 420], [172, 398], [196, 386]], p)], [530, wall([[560, 528], [606, 522], [650, 526]], p)], [446, wall([[446, 462], [478, 458], [506, 462]], p)]);
  things.push([540, tree(690, 500, 0.8, p, 9, 'bare')], [546, tree(312, 540, 0.5, p, 10, 'round')], [575, tree(612, 566, 0.85, p, 11)], [577, tree(578, 574, 0.6, p, 12)]);
  if (isle.props.larder) things.push([560, prop('larder', isle.props.larder, p)]);
  if (isle.props.lanterns) things.push([400, prop('lanterns', isle.props.lanterns, p)]);
  if (isle.props.seawall) things.push([606, prop('seawall', isle.props.seawall, p)]);
  if (isle.props.beacon) things.push([562, prop('beacon', isle.props.beacon, p)]);
  s += '</g><g filter="url(#fine)">' + things.sort((a, b) => a[0] - b[0]).map((t) => t[1]).join('');
  for (const [x, y, k] of [[72, 616, 0.9], [760, 588, 1.15], [716, 612, 0.75], [424, 628, 0.7], [462, 636, 0.5]]) s += rock(x, y, k, p);
  // 작은 선착장과 배
  s += [30, 58, 86].map((x) => line([[x, 640], [x, 612]], '#5f4636', 6)).join('') + poly([[16, 618], [36, 606], [128, 598], [120, 612]], '#b98a5c') + poly([[16, 618], [120, 612], [120, 619], [16, 626]], '#80593b') + [40, 62, 84, 104].map((x) => line([[x, 616], [x + 12, 603]], '#80593b', 1.6)).join('');
  if (!(isle.month === 2)) s += boat(214, 660, 0.82, '#3f7478'); else s += boat(214, 654, 0.82, '#3f7478', false);
  if (isle.month === 3) s += boat(622, 640, 0.62, '#8a6a52', false);
  s += '</g>';
  // 물가의 거품과 앞쪽 물결
  s += [[70, 640, 90], [250, 632, 120], [470, 650, 110], [620, 634, 90], [330, 676, 160], [60, 684, 120], [560, 686, 170]].map(([x, y, w]) => line([[x, y], [x + w * 0.3, y - 4], [x + w * 0.6, y + 2], [x + w, y - 2]], p.foam, 3.4, 'opacity=".75"')).join('');
  return svg(W, H, s, skyDefs(p));
}
const well = (x: number, y: number, p: Paint) => oval(x, y, 20, 6, '#1d2a44', 'opacity=".2"') + `<path d="M${x - 14} ${y}V${y - 14}H${x + 14}V${y}Q${x} ${y + 6} ${x - 14} ${y}Z" fill="${p.rock}"/>` + oval(x, y - 14, 14, 5, light(p.rock, 0.35)) + oval(x, y - 14, 10, 3.2, '#2f3a50') + line([[x - 12, y - 14], [x - 12, y - 38]], '#80593b', 3) + line([[x + 12, y - 14], [x + 12, y - 38]], '#80593b', 3) + poly([[x - 20, y - 34], [x, y - 50], [x + 20, y - 34]], '#a5563f') + (p.snow > 0.5 ? poly([[x - 16, y - 39], [x, y - 52], [x + 16, y - 39], [x, y - 43]], p.land) : '') + line([[x, y - 36], [x, y - 24]], '#d8c39a', 1.4) + box(x - 4, y - 25, 8, 7, '#80593b', 1);
const wall = (w: Pt[], p: Paint) => { let s = ''; for (let i = 0; i + 1 < w.length; i++) for (let k = 0; k < 4; k++) { const x = w[i][0] + ((w[i + 1][0] - w[i][0]) * k) / 4, y = w[i][1] + ((w[i + 1][1] - w[i][1]) * k) / 4; s += oval(x, y, 7, 5.5, k % 2 ? p.rock : light(p.rock, 0.25)) + oval(x + 3, y - 7, 6, 4.4, k % 2 ? light(p.rock, 0.35) : light(p.rock, 0.1)) + (p.snow > 0.5 ? oval(x + 3, y - 10, 6, 2.6, p.land) : ''); } return s; };
/** 아직 비어 있는 집터 */
const ground = (x: number, y: number, k: number, p: Paint) => oval(x, y - 4, 40 * k, 10 * k, p.shade, 'opacity=".55"') + line([[x - 24 * k, y - 2], [x - 24 * k, y - 15 * k]], '#a97c52', 3) + line([[x + 24 * k, y - 4], [x + 24 * k, y - 17 * k]], '#a97c52', 3) + line([[x - 24 * k, y - 12 * k], [x, y - 9 * k], [x + 24 * k, y - 14 * k]], '#e9d9b8', 1.5, 'opacity=".9"');
