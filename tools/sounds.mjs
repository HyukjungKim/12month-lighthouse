// 위키미디어 공용의 녹음을 받아 자르고 다듬어 src/client/sound에 넣고 출처(credits.json)를 적는다.
// 쓰는 법: node tools/sounds.mjs <원본을 둘 폴더>   (ffmpeg 필요, 이미 받은 원본은 다시 받지 않는다)
// 소리는 퍼블릭 도메인이나 CC0만 쓴다. 음악은 PeriTune의 CC BY 4.0 곡(2026년 2월 이전 공개)만 쓰고, 만든 사람과 조건과 고친 점을 출처 화면에 밝힌다.
// 다른 라이선스를 더할 때는 출처 화면의 문구로 조건을 지킬 수 있는지 먼저 확인할 것.
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const PD = ['퍼블릭 도메인', ''], CC0 = ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/deed.ko'], BY = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.ko'];
// 이름, 쓰는 곳, 원본, 만든 사람, 라이선스, 시작(초), 길이(초), 높낮이(1보다 작으면 낮고 느리게), 고르게 다듬기, 크기(dB: 효과음은 가장 큰 0.1초, 배경은 전체 평균. 폰 스피커에서 들리는 250Hz 위만 잰다)
const S = [
  ['axe', '나무 하기', 'Hitting wooden pole.ogg', 'stephan', PD, 1.18, 1.0, 0.72, 'lowpass=6000', -15],
  ['pick', '돌 캐기', 'Grinding and tapping ro.ogg', 'stilgar', PD, 38.0, 1.1, 1, 'highpass=120', -17],
  ['hammer', '짓기', 'Tack tack tack.ogg', 'stephan', PD, 0, 0.9, 0.8, '', -17],
  ['saw', '고치기', 'Sawing or winding something.ogg', 'stephan', PD, 0.05, 2.0, 0.9, 'lowpass=7000', -21],
  ['splash', '고기잡이', 'Bathtub water splashes.ogg', 'gradha', PD, 3.1, 1.6, 1, '', -16],
  ['coins', '교역', 'Shaking coins in palm.ogg', 'ezwa', PD, 0.1, 1.4, 1, 'lowpass=10000', -21],
  ['match', '등대 켜기', 'Zzrrrp sizzle.ogg', 'stephan', PD, 0.05, 1.8, 0.9, 'lowpass=9000', -19],
  ['door', '부탁 들어주기', 'Door knocker audio.ogg', 'Mx. Granger', CC0, 0.2, 1.1, 0.9, 'lowpass=8000', -17],
  ['put', '보태기', 'Knocking on wood or door.ogg', 'stephan', PD, 0.68, 0.42, 0.9, '', -18],
  ['turn', '라운드 끝', 'Ting.ogg', 'thore', PD, 0.25, 2.2, 0.8, '', -20],
  ['page', '책장 넘기기', 'Turning a page.ogg', 'planish', PD, 1.1, 1.5, 1, 'highpass=150', -20],
  ['chime', '목표를 채웠을 때', 'Windchime.ogg', 'stephan', PD, 0, 3.4, 1, '', -18],
  ['bell', '종소리', 'Striking a bell 15cm large.ogg', 'stephan', PD, 15.1, 4.0, 0.6, 'lowpass=7000', -16],
  ['horn', '등대의 무적', 'Original foghorn at East Brother Island Lighthouse.ogg', 'Elwood P. Dowd', CC0, 0.38, 4.3, 1, 'lowpass=5000', -16],
  ['thunder', '천둥', 'Storm thunderbolts.ogg', 'stephan', PD, 89.3, 6.0, 1, '', -13],
  ['crash', '건물이 부서질 때', 'Clonk debris falling off table.ogg', 'stephan', PD, 0, 2.4, 0.7, '', -13],
  ['gust', '돌풍', '帕卡颱風逼近下的風聲.ogg', '胡蘿蔔', CC0, 17.4, 4.2, 1, 'highpass=90', -16],
  ['waves', '파도', 'On a pebble beach.ogg', 'earthcalling', PD, 13.5, 25, 1, 'highpass=220:p=2,highpass=160,lowpass=8000', -23, 1],
  ['rain', '비', 'Rain (1).ogg', 'ezwa', PD, 5, 22, 1, 'highpass=150', -24, 1],
  ['wind', '바람', '帕卡颱風逼近下的風聲.ogg', '胡蘿蔔', CC0, 13, 18, 1, 'highpass=90,dynaudnorm=f=700:g=15:m=25', -23, 1],
  ['birds', '갈매기', 'Gull 1.ogg', 'avphillips', PD, 0, 17.5, 1, 'highpass=300,apad=pad_dur=16', -27, 1],
  // 단추와 놀이의 시작과 끝
  ['tap', '단추 누르기', 'Mechanical tack.ogg', 'stephan', PD, 0, 0.2, 0.8, 'lowpass=7000', -24],
  ['open', '창 열기', 'Turning a page.ogg', 'planish', PD, 1.1, 0.7, 1.25, 'highpass=150', -22],
  ['shut', '창 닫기', 'Knocking on wood or door.ogg', 'stephan', PD, 0.68, 0.3, 1.3, '', -23],
  ['nope', '할 수 없을 때', 'Hitting wooden pole.ogg', 'stephan', PD, 1.18, 0.5, 0.5, 'lowpass=3000', -19],
  ['start', '시작', 'Windchime.ogg', 'stephan', PD, 0, 2.6, 1.3, '', -18],
  ['leave', '섬을 나갈 때', 'Striking a bell 15cm large.ogg', 'stephan', PD, 15.1, 3.0, 0.8, 'lowpass=6000', -20],
  ['hello', '동료가 왔을 때', 'Door knocker audio.ogg', 'Mx. Granger', CC0, 0.2, 1.1, 1.1, 'lowpass=8000', -19],
  ['reveal', '마음을 펼칠 때', 'Ting.ogg', 'thore', PD, 0.25, 2.6, 1.2, '', -20],
  ['pen', '일기를 펼칠 때', 'Turning a page.ogg', 'planish', PD, 1.1, 2.0, 0.8, 'highpass=150', -20],
  // 이야기 장면
  ['jingle', '방울', 'Soothing jingling little bells ambience.ogg', 'stephan', PD, 0, 3.0, 1, '', -20],
  ['clang', '쇠붙이', 'Ting.ogg', 'thore', PD, 0.25, 1.2, 0.5, '', -19],
  ['creak', '삐걱임', 'Squeaky door.ogg', 'leonmire', PD, 0, 2.2, 0.8, 'lowpass=6000', -21],
  ['fire', '난롯불', 'Dry grass burning in open fireplace.ogg', 'ezwa', PD, 1, 22, 1, 'highpass=150,lowpass=9000', -26, 1],
  ['ice', '얼음', 'Bones breaking wood fire ice crackling.ogg', 'stephan', PD, 20, 24, 0.8, 'highpass=150', -27, 1],
  ['boat', '배에 닿는 물결', 'Boat by a wharf 1.ogg', 'ezwa', PD, 2, 24, 1, 'highpass=120', -25, 1],
  ['clock', '똑딱임', 'Mechanical tack.ogg', 'stephan', PD, 0, 0.2, 0.7, 'apad=whole_len=33075,aloop=loop=11:size=33075', -36, 1],
  // 음악. 마지막 두 칸은 파일 주소와 소개 글
  ['music-title', '첫 화면', 'Gentle Theme', 'PeriTune', BY, 0, 134, 1, '', -19, 'music', 'https://peritune.com/music/PerituneMaterial_Gentle_Theme_X-Fade.mp3', '2018/04/24/gentle_theme/'],
  ['music-01', '1월', 'Pale Warmth', 'PeriTune', BY, 0, 0, 1, '', -19, 'music', 'https://peritune.com/music/Peritune_Pale_Warmth.mp3', '2024/12/05/pale_warmth/'],
  ['music-02', '2월', 'Snowy Day4', 'PeriTune', BY, 0, 0, 1, '', -19, 'music', 'https://peritune.com/music/PerituneMaterial_Snowy_Day4.mp3', '2020/12/04/snowy_day4/'],
  ['music-03', '3월', 'Poema2', 'PeriTune', BY, 0, 0, 1, '', -19, 'music', 'https://peritune.com/music/PerituneMaterial_Poema2.mp3', '2020/11/13/poema2/'],
  ['music-night', '일기를 쓰는 밤', 'Music-box Gentle2', 'PeriTune', BY, 0, 0, 1, '', -19, 'music', 'https://peritune.com/wp-content/uploads/2017/09/PerituneMaterial_Music-box_Gentle2.mp3', '2017/09/19/music-box_gentle2/'],
];
const dir = process.argv[2], out = new URL('../src/client/sound/', import.meta.url).pathname;
if (!dir) { console.error('원본을 둘 폴더를 적어 주세요.'); process.exit(1); }
mkdirSync(dir, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e9 });
const samples = (...a) => { const b = ff('-v', 'error', ...a, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };

for (const [name, , title, , , start, len, pitch, clean, level, loop, url] of S) {
  const file = url ? url.split('/').pop() : title.replaceAll(' ', '_'), raw = `${dir}/${file}`;
  if (!existsSync(raw)) {
    const h = createHash('md5').update(file).digest('hex');
    const r = await fetch(url ?? `https://upload.wikimedia.org/wikipedia/commons/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(file)}`, { headers: { 'user-agent': 'game-sound-tool/1.0' } });
    if (!r.ok) throw new Error(`${title}: ${r.status} (잠시 뒤 다시 실행하세요)`);
    writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  if (loop === 'music') {
    const cut = len ? `atrim=0:${len},afade=out:st=${len - 6}:d=6,` : '', loud = +/I:\s+(-[\d.]+) LUFS\s+Threshold/.exec(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', raw, '-af', `${cut}ebur128`, '-f', 'null', '-']).stderr.toString().split('Summary:')[1])[1];
    ff('-v', 'error', '-i', raw, '-af', `${cut}volume=${level - loud}dB`, '-ar', '44100', '-map_metadata', '-1', '-vn', '-b:a', '80k', `${out}${name}.mp3`);
    console.log(name, `${(level - loud).toFixed(1)}dB`); continue;
  }
  const real = len / pitch, chain = ['aresample=44100', `atrim=${start}:${start + len}`, 'asetpts=PTS-STARTPTS', pitch !== 1 && `asetrate=${44100 * pitch},aresample=44100`, clean, !loop && `afade=in:d=0.004,afade=out:st=${Math.max(0, real * 0.55)}:d=${real * 0.45}`].filter(Boolean).join(',');
  const a = samples('-i', raw, '-af', `${chain},highpass=250`), w = loop ? a.length : Math.min(4410, a.length);
  let most = 0; for (let i = 0; i + w <= a.length; i += loop ? w : 441) { let sum = 0; for (let j = i; j < i + w; j++) sum += a[j] * a[j]; most = Math.max(most, Math.sqrt(sum / w)); }
  if (!most) throw new Error(`${title}: 소리가 비어 있어요`);
  const gain = level - 20 * Math.log10(most);
  ff('-v', 'error', '-i', raw, '-af', `${chain},volume=${gain}dB,alimiter=limit=0.85:level=0`, '-ac', '1', '-ar', '44100', '-map_metadata', '-1', '-b:a', loop ? '56k' : '64k', `${out}${name}.mp3`);
  console.log(name.padEnd(8), `${(a.length / 44100).toFixed(1)}초`, `${gain.toFixed(1)}dB`);
}
writeFileSync(`${out}credits.json`, JSON.stringify(S.map(([, use, title, by, [license, licenseUrl], , , , , , loop, , post]) => ({ group: post ? '음악' : loop ? '배경 소리' : '효과음', use, title: title.replace(/\.\w+$/, ''), by, license, licenseUrl, page: post ? `https://peritune.com/blog/${post}` : `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replaceAll(' ', '_'))}` })), null, 1) + '\n');
