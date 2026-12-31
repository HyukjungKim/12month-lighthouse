import type { Weather } from '../../shared/types';

// 위키미디어 공용의 녹음을 다듬은 것. 출처는 credits.json, 다시 만드는 법은 tools/sounds.mjs
const FILES = import.meta.glob<string>('./*.mp3', { query: '?url', import: 'default', eager: true });
export type SoundName = 'axe' | 'pick' | 'hammer' | 'saw' | 'splash' | 'coins' | 'match' | 'door' | 'put' | 'turn' | 'page' | 'chime' | 'bell' | 'horn' | 'thunder' | 'crash' | 'gust';
type Loop = 'waves' | 'wind' | 'rain' | 'birds';
const KEY = 'lighthouse-12:mute';
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* 저장하지 못해도 소리는 난다 */ }

let ctx: AudioContext | null = null, out: GainNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const loops = new Map<Loop, { gain: GainNode; level: number }>();
let want: Partial<Record<Loop, number>> = {}, fogTimer = 0;

function buffer(name: string): Promise<AudioBuffer | null> {
  let b = buffers.get(name);
  if (!b) {
    const url = FILES[`./${name}.mp3`];
    b = url ? fetch(url).then((r) => r.arrayBuffer()).then((a) => ctx!.decodeAudioData(a)).catch(() => { buffers.delete(name); return null; }) : Promise.resolve(null);
    buffers.set(name, b);
  }
  return b;
}
/** 끝을 처음에 겹쳐 이음매가 들리지 않게 한다 */
function seamless(b: AudioBuffer): AudioBuffer {
  const fade = Math.min(Math.floor(b.sampleRate * 1.5), Math.floor(b.length / 3)), n = b.length - fade, o = ctx!.createBuffer(b.numberOfChannels, n, b.sampleRate);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const from = b.getChannelData(c), to = o.getChannelData(c);
    to.set(from.subarray(0, n));
    for (let i = 0; i < fade; i++) { const t = (i / fade) * (Math.PI / 2); to[i] = from[i] * Math.sin(t) + from[n + i] * Math.cos(t); }
  }
  return o;
}
/** 폰은 처음 누르기 전에는 소리를 내지 못한다 */
function wakeUp(): void {
  if (muted) return;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination);
    for (const n of ['axe', 'pick', 'splash', 'turn', 'page']) void buffer(n);
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume();
  mix();
}
addEventListener('pointerdown', wakeUp, true);
addEventListener('click', wakeUp, true);
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) void ctx.suspend(); else if (!muted) void ctx.resume(); });

export function sfx(name: SoundName, volume = 1): void {
  if (muted || !ctx || document.hidden) return;
  void buffer(name).then((b) => {
    if (!b || !ctx || muted) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    // 같은 소리도 매번 조금씩 다르게 들린다
    s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = volume; s.connect(g).connect(out!); s.start();
  });
}

function mix(): void {
  if (!ctx || muted) return;
  for (const [name, level] of Object.entries(want) as [Loop, number][]) {
    if (loops.has(name) || !level) continue;
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out!); loops.set(name, { gain, level: 0 });
    void buffer(name).then((b) => { if (!b || !ctx) { loops.delete(name); return; } const s = ctx.createBufferSource(); s.buffer = seamless(b); s.loop = true; s.connect(gain); s.start(0, Math.random() * s.buffer.duration); });
  }
  for (const [name, l] of loops) {
    const level = want[name] ?? 0;
    if (level !== l.level) { l.level = level; l.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.7); }
  }
}
/** 섬의 배경 소리. 이미 지나간 날씨만 들려주므로 섬지기의 비밀은 새지 않는다. */
export function ambience(sky: Weather | 'sea', month: number): void {
  want = { waves: sky === 'storm' ? 0.55 : 0.3, wind: { storm: 0.6, wind: 0.5, snow: 0.22 }[sky as 'wind'] ?? 0, rain: { storm: 0.6, rain: 0.42 }[sky as 'rain'] ?? 0, birds: month >= 3 && (sky === 'clear' || sky === 'cloud' || sky === 'sea') ? 0.2 : 0 };
  if (sky === 'fog' && !fogTimer) fogTimer = window.setInterval(() => sfx('horn', 0.25), 24_000);
  if (sky !== 'fog') { clearInterval(fogTimer); fogTimer = 0; }
  mix();
}
export const isMuted = () => muted;
export function setMuted(on: boolean): void {
  muted = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 이번에만 적용된다 */ }
  if (on) void ctx?.suspend(); else wakeUp();
}
