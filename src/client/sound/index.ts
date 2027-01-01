import type { Weather } from '../../shared/types';

// 위키미디어 공용의 녹음을 다듬은 것. 출처는 credits.json, 다시 만드는 법은 tools/sounds.mjs
const FILES = import.meta.glob<string>('./*.mp3', { query: '?url', import: 'default', eager: true });
export type SoundName = 'axe' | 'pick' | 'hammer' | 'saw' | 'splash' | 'coins' | 'match' | 'door' | 'put' | 'turn' | 'page' | 'chime' | 'bell' | 'horn' | 'thunder' | 'crash' | 'gust'
  | 'tap' | 'open' | 'shut' | 'nope' | 'start' | 'leave' | 'hello' | 'reveal' | 'pen' | 'jingle' | 'bleat' | 'clang' | 'creak';
type Loop = 'waves' | 'wind' | 'rain' | 'birds' | 'fire' | 'ice' | 'boat' | 'clock';
const KEY = 'lighthouse-12:mute';
let muted = false;
let quiet = false;
try { muted = localStorage.getItem(KEY) === '1'; quiet = localStorage.getItem(`${KEY}:music`) === '1'; } catch { /* 저장하지 못해도 소리는 난다 */ }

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
    for (const n of ['tap', 'open', 'shut', 'axe', 'pick', 'splash', 'turn', 'page']) void buffer(n);
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume();
  mix(); tune();
}
addEventListener('pointerdown', wakeUp, true);
addEventListener('click', wakeUp, true);
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { player?.pause(); void ctx.suspend(); } else if (!muted) { void ctx.resume(); tune(); } });

/** 지금까지 내려고 한 효과음의 수. 아무 소리도 없는 단추를 찾아 누르는 소리를 낼 때 쓴다 */
export let asked = 0;
export function sfx(name: SoundName, volume = 1): void {
  asked++;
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
type Mix = Partial<Record<Loop, number>>;
/** 이야기 그림의 배경마다 나는 소리 */
const SCENES: Record<string, Mix> = {
  sea: { waves: 0.4, wind: 0.1 }, dock: { waves: 0.25, boat: 0.4 }, lamp: { clock: 0.35, wind: 0.14 }, village: { fire: 0.16, wind: 0.12 }, shore: { waves: 0.5 },
  hearth: { fire: 0.55 }, storm: { wind: 0.6, rain: 0.45, waves: 0.35 }, ice: { ice: 0.4, wind: 0.24 }, hill: { wind: 0.26, birds: 0.08 }, fog: { waves: 0.24, wind: 0.08 }, boat: { boat: 0.55, waves: 0.2 },
};
/** 섬의 배경 소리. 이미 지나간 날씨만 들려주므로 섬지기의 비밀은 새지 않는다. 이야기를 읽을 때는 그 장면의 소리를 낸다. */
export function ambience(sky: Weather | 'sea', month: number, scene?: string): void {
  want = (scene && SCENES[scene]) || { waves: sky === 'storm' ? 0.55 : 0.3, wind: { storm: 0.6, wind: 0.5, snow: 0.22 }[sky as 'wind'] ?? 0, rain: { storm: 0.6, rain: 0.42 }[sky as 'rain'] ?? 0, birds: month >= 3 && (sky === 'clear' || sky === 'cloud' || sky === 'sea') ? 0.2 : 0 };
  const fog = sky === 'fog' && !scene;
  if (fog && !fogTimer) fogTimer = window.setInterval(() => sfx('horn', 0.25), 24_000);
  if (!fog) { clearInterval(fogTimer); fogTimer = 0; }
  mix();
}

// ───── 음악 ─────
// 몇 분짜리 곡이라 한꺼번에 풀지 않고 흘려 듣는다. 폰은 처음 누를 때 쓴 재생기만 계속 쓸 수 있어 하나를 돌려 쓴다.
const REST = 25_000;
let player: HTMLAudioElement | null = null, volume: GainNode | null = null, piece = '', playing = '', level = 0, swap = 0, rest = 0;
function tune(): void {
  if (!ctx) return;
  if (!player) {
    player = new Audio(); player.preload = 'none'; volume = ctx.createGain(); volume.gain.value = 0;
    ctx.createMediaElementSource(player).connect(volume).connect(out!);
    // 같은 곡이 쉬지 않고 되풀이되면 지치므로 잠시 파도 소리만 남긴다
    player.onended = () => { if (playing !== 'night') rest = window.setTimeout(() => { rest = 0; tune(); }, REST); };
  }
  const on = !muted && !quiet && !document.hidden ? piece : '';
  volume!.gain.setTargetAtTime(on && on === playing ? level : 0, ctx.currentTime, 0.35);
  if (on === playing) { if (on && player.paused && !player.ended && !rest) void player.play().catch(() => {}); else if (on && player.ended && !rest && on !== 'night') void player.play().catch(() => {}); return; }
  clearTimeout(swap); clearTimeout(rest); rest = 0;
  const change = () => {
    playing = on; player!.pause();
    if (!on) return;
    player!.src = FILES[`./music-${on}.mp3`]; void player!.play().catch(() => { playing = ''; }); volume!.gain.setTargetAtTime(level, ctx!.currentTime, 0.8);
  };
  // 첫 곡은 누른 순간에 바로 틀어야 폰이 허락한다
  if (!playing) change(); else swap = window.setTimeout(change, 900);
}
/** 흐를 곡을 정한다. '01'~'12'는 그달의 곡, 'night'는 한 달을 닫는 자장가. 없는 곡이면 조용하다. */
export function music(name: string, loud: number): void {
  const next = FILES[`./music-${name}.mp3`] ? name : '';
  if (next === piece && loud === level) return;
  piece = next; level = loud; tune();
}
export const isQuiet = () => quiet;
export function setQuiet(on: boolean): void {
  quiet = on;
  try { localStorage.setItem(`${KEY}:music`, on ? '1' : '0'); } catch { /* 이번에만 적용된다 */ }
  tune();
}
export const isMuted = () => muted;
export function setMuted(on: boolean): void {
  muted = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 이번에만 적용된다 */ }
  if (on) { player?.pause(); void ctx?.suspend(); } else wakeUp();
}
