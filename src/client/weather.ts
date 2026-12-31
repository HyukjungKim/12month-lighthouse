import type { Weather } from '../shared/types';

/** 섬 위에 내리는 눈과 비, 흐르는 안개를 가볍게 그린다. */
let kind: Weather = 'clear', frame = 0, last = 0;
let bits: { x: number; y: number; s: number; v: number }[] = [];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export function setWeather(w: Weather): void {
  if (w !== kind || !bits.length) {
    kind = w;
    const n = { clear: 0, cloud: 0, wind: 16, snow: 46, rain: 60, fog: 7, storm: 210 }[w];
    bits = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), s: Math.random(), v: 0.6 + Math.random() * 0.7 }));
  }
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick(now: number): void {
  frame = 0;
  const c = [...document.querySelectorAll<HTMLCanvasElement>('#fx')].at(-1);
  if (!c) return;
  const w = (c.width = c.clientWidth), h = (c.height = c.clientHeight), g = c.getContext('2d')!, dt = calm.matches ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.85)'; g.lineCap = 'round';
  for (const b of bits) {
    if (kind === 'snow') { b.y += dt * 0.09 * b.v; b.x += Math.sin(now / 900 + b.s * 9) * dt * 0.02; g.beginPath(); g.arc(b.x * w, b.y * h, 1.2 + b.s * 2.2, 0, 7); g.fill(); }
    else if (kind === 'rain' || kind === 'storm') { const k = kind === 'storm' ? 1.5 : 1; b.y += dt * 1.1 * b.v * k; b.x -= dt * 0.35 * k; g.globalAlpha = 0.5; g.lineWidth = 1.3; g.beginPath(); g.moveTo(b.x * w, b.y * h); g.lineTo(b.x * w + 5 * k, b.y * h - 13); g.stroke(); g.globalAlpha = 1; }
    else if (kind === 'wind') { b.x += dt * 0.35 * b.v; g.globalAlpha = 0.45; g.lineWidth = 1.6; g.beginPath(); g.moveTo(b.x * w, b.y * h); g.quadraticCurveTo(b.x * w + 18, b.y * h - 5 * b.s, b.x * w + 34, b.y * h); g.stroke(); g.globalAlpha = 1; }
    else { b.x += dt * 0.02 * b.v; const r = w * (0.22 + b.s * 0.2), x = b.x * (w + r * 2) - r, y = h * (0.3 + b.y * 0.6), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, 'rgba(250,246,232,.42)'); f.addColorStop(1, 'rgba(250,246,232,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
    if (b.y > 1.02) b.y = -0.02;
    if (b.x > 1.02) b.x = -0.05;
    if (b.x < -0.06) b.x = 1.01;
  }
  if (bits.length) frame = requestAnimationFrame(tick);
}
