import '@fontsource/gowun-dodum/400.css';
import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import '@fontsource/gaegu/700.css';
import './style.css';
import credits from './sound/credits.json';
import cover from './cover.webp';
import type { ServerMessage } from '../shared/protocol';
import type { Action, Diary, GameView, GoalView, Island, Page, PlayView, Res, RoundResult } from '../shared/types';
import { ICON, RES_ICON, WEATHER_ICON, WEATHER_NAME } from './art/icons';
import { paintOf } from './art/brush';
import { thumb } from './art/houses';
import { SLOT, SPOTS } from './art/island';
import { diaryImage, image, keyOf, picture, STAMP, type Art } from './art/paint';
import { portrait } from './art/people';
import { esc, morph } from './dom';
import { guide } from './guide';
import { connect, currentRoom, forgetCurrent, forget, lastRoom, soloRoom, remember, type Link, type LinkState } from './net';
import * as sound from './sound';
import { ambience, isMuted, isQuiet, music, setMuted, setQuiet, sfx, type SoundName } from './sound';
import { setWeather } from './weather';

const CREDITS = credits as { group: string; use: string; title: string; by: string; license: string; licenseUrl: string; page: string }[];
const app = document.querySelector<HTMLElement>('#app')!, toastBox = document.querySelector<HTMLElement>('#toast')!;
const NAME: Record<Res, string> = { wood: '나무', stone: '돌', fish: '물고기', oil: '등유' };
const RES: Res[] = ['wood', 'stone', 'fish', 'oil'];
const WAIT = '상대를 기다리고 있어요';

/** 읽은 이야기를 폰에 적어 두어 새로고침해도 다시 띄우지 않는다 */
function readSeen(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem('lighthouse-12:seen') ?? '[]') as string[]); } catch { return new Set(); } }
function markSeen(key: string): void { ui.seen.add(key); try { localStorage.setItem('lighthouse-12:seen', JSON.stringify([...(ui.seen.has('guide') ? ['guide'] : []), ...[...ui.seen].slice(-60)])); } catch { /* 저장하지 못해도 계속한다 */ } }
/** 폭풍 장면. 끝날 때까지 다른 종이는 기다린다 */
interface Show { last: RoundResult; before: Island; after: Island; lit: boolean }
let show: Show | null = null, showTimers: number[] = [];
const BLOW = 1700, SHOW = 4200;
/** 창고 숫자 위로 떠오르는 변화와, 짓거나 고친 자리의 먼지 */
const fx = { n: 0, delta: {} as Partial<Record<Res, number>>, spot: '', hope: 0 };
/** 보냈지만 아직 답을 받지 못한 행동의 번호와, 빠르게 이어 누른 행동 */
let sent: number | null = null, queue: { round: number; action: Action }[] = [];
let link: Link | null = null, state: LinkState = 'connecting', view: GameView | null = null, room = '';
/** 이 폰에만 있는 화면 상태 */
const ui = { sheet: '', page: 0, flash: 0, scene: '', turned: '', trade: [] as Res[], seen: readSeen(), busy: false, notice: '', pick: null as [string, string] | null, waiting: false, backup: '', album: 0, peek: null as string | null };

let toastTimer = 0;
function toast(text: string, bad = true): void {
  sfx(bad ? 'nope' : 'put', 0.5);
  toastBox.textContent = text; toastBox.classList.add('on');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toastBox.classList.remove('on'), 3200);
}
const josa = (w: string, a: string, b: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };
const art = (a: Art, cls = '', alt = '') => { const key = keyOf(a); return `<img class="art ${cls}" ${'island' in a ? '' : `data-key="${esc(key)}"`} data-art="${esc(key)}" alt="${esc(alt)}">`; };
const btn = (act: string, label: string, cls = '', off = false) => `<button class="btn ${cls}" data-act="${esc(act)}" ${off ? 'disabled' : ''}>${label}</button>`;
const tags = (isle: Island) => isle.places.map((p) => { const s = SPOTS[p.spot]; return s ? `<span class="tag" style="left:${Math.max(12, Math.min(86, s[0] / 8))}%;top:${s[1] / 7}%">${esc(p.name)}</span>` : ''; }).join('');

// ───── 화면 ─────
function home(): string {
  const last = lastRoom();
  return `<main class="home"><div class="cover"><img class="art ready" src="${cover}" alt="눈 덮인 작은 섬과 불 켜진 등대"><h1><small>둘이 함께 쓰는 이야기</small>등대섬의<br>열두 달</h1></div>
  <section class="desk">${ui.notice ? `<p class="notice">${esc(ui.notice)}</p>` : ''}
  ${last ? btn('resume', `${esc(last)}번 섬 이어하기`, 'main') : ''}${btn('create', '새 섬 시작하기', last ? '' : 'main', ui.busy)}
  <form data-form="join" class="row"><input id="code" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="방 번호 6자리" aria-label="방 번호 6자리"><button class="btn">들어가기</button></form>
  ${btn('sheet:solo', '혼자 연습하기', '', ui.busy)}
  <div class="small-row">${btn('sheet:guide', '게임 방법', 'text')}${btn('sheet:restore', '복구 코드', 'text')}${btn('mute', isMuted() ? '소리 켜기' : '소리 끄기', 'text')}</div></section></main>`;
}
function soloSheet(): string {
  const old = soloRoom();
  return `<h2>혼자 연습하기</h2><p>섬지기와 뱃사람을 번갈아 맡아요. 규칙은 둘이 할 때와 같고, 둘이 하는 섬에는 영향을 주지 않아요.</p><p class="notice">이야기도 진짜 섬과 같아요. 둘이 처음 보고 싶은 달은 연습에서 미리 하지 마세요.</p>${old ? btn('resume:solo', `${esc(old)}번 연습 이어하기`, 'main') : ''}${btn('solo', old ? '1월부터 새로 연습하기' : '연습 시작하기', old ? '' : 'main', ui.busy)}`;
}
function restoreSheet(): string {
  return `<h2>복구 코드로 불러오기</h2><p>저장해 둔 코드를 모두 붙여 넣거나 파일을 고르세요. 새 방이 만들어지고, 예전 방은 그대로 남아요.</p><form data-form="restore"><textarea id="restore" rows="5" placeholder="DEUNGDAE1-…" aria-label="복구 코드"></textarea><label class="btn file">파일 고르기<input type="file" id="restore-file" accept=".txt,text/plain"></label><button class="btn main" ${ui.busy ? 'disabled' : ''}>불러오기</button></form>`;
}
function joining(): string {
  if (ui.pick) return `<main class="plain"><h2>어느 자리에 앉을까요?</h2><p>이 폰에는 자리 기록이 없어요. 하던 역할을 골라 주세요.</p><div class="duo">${([0, 1] as const).map((i) => `<button class="role" data-act="seat:${i}">${portrait(i ? 'sailor' : 'keeper')}<b>${esc(ui.pick![i])}</b><small>${i ? '뱃사람' : '섬지기'}</small></button>`).join('')}</div>${btn('leave', '처음으로', 'text')}</main>`;
  return `<main class="plain"><div class="lampspin"></div><h2>${ui.waiting ? '상대에게 물어보고 있어요' : '섬으로 가는 중이에요'}</h2><p>${ui.waiting ? '상대 화면에서 들어와도 좋다고 눌러 주면 이어져요.' : `${esc(room)}번 방에 연결하고 있어요.`}</p>${btn('leave', '처음으로', 'text')}</main>`;
}
function lobby(v: GameView): string {
  const plain = ['섬지기', '뱃사람'];
  const card = (i: 0 | 1) => `<div class="role ${v.seat === i ? 'me' : ''}">${portrait(i ? 'sailor' : 'keeper')}<b>${esc(v.names[i])}</b><small>${i ? '뱃사람: 고기잡이, 교역, 등대 켜기' : '섬지기: 채집, 건설, 수리'}</small><em>${v.seat === i ? '나' : v.online[i] ? '들어왔어요' : v.joined[i] ? '잠시 자리를 비웠어요' : '기다리는 중'}</em></div>`;
  return `<main class="lobby"><p class="over">상대에게 방 번호를 알려 주세요</p><button class="code" data-act="share">${esc(v.code)}<small>눌러서 보내기</small></button>
  <div class="duo">${card(0)}${card(1)}</div>${btn('do:swap', '역할 바꾸기', 'text')}
  <form data-form="nick" class="row"><input id="nick" maxlength="8" placeholder="${plain.includes(v.names[v.seat]) ? '내 이름 (안 적어도 돼요)' : esc(v.names[v.seat])}" aria-label="내 이름"><button class="btn">정하기</button></form>
  ${btn('do:start', v.online[0] && v.online[1] ? '1월을 시작하기' : '둘 다 들어오면 시작할 수 있어요', 'main', !(v.online[0] && v.online[1]))}
  <p class="tip">방 번호만 있으면 몇 달 뒤에도 이어 할 수 있어요.</p></main>`;
}
function reader(v: GameView, pages: Page[], end: string, key: string): string {
  if (ui.scene !== key) { ui.scene = key; ui.page = 0; }
  const i = Math.min(ui.page, pages.length - 1), p = pages[i], done = i === pages.length - 1;
  return `<div class="book"><div class="plate">${art({ bg: p.bg, cast: p.cast, month: v.month })}</div><div class="words"><p data-key="${key}${i}">${esc(p.text)}</p><div class="dots">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>${done ? end : btn('page:1', '다음 장', 'main')}${i ? btn('page:-1', '앞 장', 'text') : ''}</div></div>`;
}
const readyBtn = (v: GameView, label: string) => v.ready[v.seat] ? `<button class="btn main waiting" data-act="ready:0">${WAIT}</button>` : btn('ready:1', label + (v.ready[1 - v.seat] ? ' (상대는 준비됐어요)' : ''), 'main');
function intro(v: GameView): string {
  const gifts = v.gifts.length ? `<div class="gifts"><b>문 앞에 놓인 것들</b>${v.gifts.map((g) => `<div>${g.from === 'choice' ? `<span class="wico">${ICON.lamp}</span>` : g.from === 'relief' ? `<span class="wico">${ICON.heart}</span>` : `<span class="face">${portrait(g.from)}</span>`}<p>${g.from === 'choice' ? `지난달의 선택, “${esc(g.name)}”` : g.from === 'relief' ? '힘들었던 지난달을 본 이웃들' : `가까워진 ${esc(g.name)}`}</p><em>${RES.filter((k) => g.get[k]).map((k) => `${RES_ICON[k]}+${g.get[k]}`).join(' ')}</em></div>`).join('')}</div>` : '';
  const rule = v.rule ? `<div class="rule"><b>이달의 새 규칙: ${esc(v.rule.title)}</b>${esc(v.rule.text)}</div>` : '';
  return `<header class="month"><small>${esc(v.season)}</small><h2>${v.month}월 <span>${esc(v.title)}</span></h2></header>${reader(v, v.pages, gifts + rule + readyBtn(v, `${v.month}월을 시작하기`), `intro${v.month}`)}`;
}
const RESULT = { success: '공동 목표를 모두 이루었어요', partial: '이루지 못한 목표가 남았어요', collapse: '희망이 모두 사라졌어요' };
const outcome = (v: GameView) => `<header class="month"><small>${v.month}월의 끝</small><h2>${RESULT[v.result!]}</h2></header>${reader(v, v.pages, readyBtn(v, '월말의 선택으로'), `out${v.month}`)}`;

function play(v: GameView, p: PlayView): string {
  const me = v.seat, left = p.left[me], ended = p.ended[me], pal = (1 - me) as 0 | 1, off = ended || !left, b = p.buildings;
  const cell = (k: Res) => { const need = k === 'fish' ? p.need.fish : k === 'oil' ? p.need.oil : 0; return `<div class="cell ${need > p.stock[k] ? 'short' : ''}" aria-label="${NAME[k]} ${p.stock[k]}개">${RES_ICON[k]}<b>${p.stock[k]}</b><span>${need ? `끝에 -${need}` : NAME[k]}</span><i style="width:${p.stock[k] * 10}%"></i>${fx.delta[k] ? `<em class="delta ${fx.delta[k]! < 0 ? 'minus' : ''}" data-key="d${fx.n}">${fx.delta[k]! > 0 ? '+' : ''}${fx.delta[k]}</em>` : ''}</div>`; };
  const act = (a: string, icon: string, name: string, cost: string, no: boolean) => `<button class="act" data-act="${a}" ${off || no ? 'disabled' : ''}>${icon}<b>${name}</b><small>${cost}</small></button>`;
  const hurt = b.filter((x) => x.broken).length, free = b.filter((x) => !x.built).length;
  const acts = me === 0
    ? act('do:gather:wood', RES_ICON.wood, '나무 채집', `+${p.gatherGet}`, p.stock.wood >= 10) + act('do:gather:stone', RES_ICON.stone, '돌 채집', `+${p.gatherGet}`, p.stock.stone >= 10) + act('sheet:build', ICON.hammer, '건설', '나무 2, 돌 1', !free) + act('sheet:repair', ICON.mend, '수리', hurt ? `${hurt}곳 파손` : '고칠 곳 없음', !hurt)
    : act('do:fish', RES_ICON.fish, '고기잡이', '물고기 +2', p.stock.fish >= 10) + act('sheet:trade', ICON.trade, '교역', `물고기 2 → 자원 ${p.tradeGet}`, p.stock.fish < 2) + act('do:light', ICON.lamp, p.lit ? '등대 켜짐' : '등대 켜기', '등유 1', p.lit || p.stock.oil < 1);
  const r = p.request, pays = r ? RES.filter((k) => r.cost[k]) : [];
  const secret = me === 0
    ? `<div class="secret"><div class="wico">${WEATHER_ICON[p.sky!]}</div><div><small>나만 아는 날씨</small><b>이번 라운드 끝: ${WEATHER_NAME[p.sky!]}</b></div></div>`
    : r ? `<div class="secret"><div class="face">${portrait(r.by)}</div><div><small>${esc(r.name)} · ${r.until === p.round ? '이번 라운드까지' : '다음 라운드까지'}</small><p>${esc(r.text)}</p><small class="thanks">답례 ${RES.filter((k) => r.thanks[k]).map((k) => `${NAME[k]} ${r.thanks[k]}`).join(', ')}</small></div>${`<button class="give" data-act="do:give" ${ended || pays.some((k) => p.stock[k] < r.cost[k]!) ? 'disabled' : ''}>${pays.map((k) => `<span>${RES_ICON[k]}${r.cost[k]}</span>`).join('')}<b>들어주기</b></button>`}</div>`
      : `<div class="secret"><div class="wico">${ICON.heart}</div><div><small>나만 아는 부탁</small><b>지금은 들어온 부탁이 없어요</b></div></div>`;
  const bar = (g: GoalView, i: number, mark: string) => `<div class="part ${g.have >= g.n ? 'done' : ''}">${mark}<i><em style="width:${(g.have / g.n) * 100}%"></em></i><b>${g.have}/${g.n}</b>${g.t === 'deposit' ? `<button data-act="sheet:pile:${i}" aria-label="${NAME[g.res!]} 보태기" ${ended || g.have >= g.n || !p.stock[g.res!] ? 'disabled' : ''}>${g.have >= g.n ? '완료' : '보태기'}</button>` : ''}</div>`;
  // 이름이 같은 것은 두 사람의 몫으로 나뉜 하나의 목표다
  const goals = [...new Set(p.goals.map((g) => g.text))].map((text) => `<div class="goal"><span>${esc(text)}</span><div>${p.goals.map((g, i) => (g.text === text ? bar(g, i, g.res ? RES_ICON[g.res] : '') : '')).join('')}</div></div>`).join('');
  return `<div class="play"><header class="bar"><div><b>${v.month}월 ${p.round}라운드</b><span class="rounds">${Array.from({ length: 8 }, (_, i) => `<i class="${i < p.round - 1 ? 'past' : i === p.round - 1 ? 'now' : ''}"></i>`).join('')}</span></div><div class="hope ${fx.hope ? (fx.hope > 0 ? 'up' : 'down') : ''}" data-key="h${fx.hope ? fx.n : ''}" aria-label="희망 ${p.hope}">${ICON.heart}<b>${p.hope}</b><small>희망</small></div><button class="icon help" data-act="sheet:guide" aria-label="게임 방법"><b>?</b></button><button class="icon" data-act="sheet:menu" aria-label="메뉴">${ICON.menu}</button></header>
  <div class="stage ${p.lit ? 'lit' : ''}"><div class="view">${art({ island: v.island }, '', '우리 섬')}<div class="beam"></div>${tags(v.island)}${fx.spot ? `<div class="dust" data-key="p${fx.n}" style="${at(fx.spot)}">${'<i></i>'.repeat(7)}</div>` : ''}</div><canvas id="fx"></canvas><button class="whole" data-act="sheet:isle" aria-label="섬 전체 보기"></button><button class="log" data-act="sheet:log" data-key="log${ui.flash}">${p.log.length ? `${p.log.at(-1)!.who === null ? '' : `${esc(v.names[p.log.at(-1)!.who!])}: `}${esc(p.log.at(-1)!.text)}` : v.rule ? `새 규칙: ${esc(v.rule.title)}` : '있었던 일이 여기에 적혀요'}</button>${v.solo ? `<div class="hands" role="group" aria-label="맡은 역할">${([0, 1] as const).map((i) => `<button data-act="hand:${i}" class="${i === me ? 'on' : ''}" aria-pressed="${i === me}">${portrait(i ? 'sailor' : 'keeper')}<span>${i ? '뱃사람' : '섬지기'}<small>${p.ended[i] ? '마쳤어요' : '●'.repeat(p.left[i]) + '○'.repeat(3 - p.left[i])}</small></span></button>`).join('')}</div>` : ''}</div>
  <div class="stock">${RES.map(cell).join('')}</div>${secret}<div class="goals">${goals}</div><div class="acts n${me ? 3 : 4}">${acts}</div>
  <footer><div class="who"><b>내 행동 ${'●'.repeat(left)}${'○'.repeat(3 - left)}</b>${p.undo ? '<button class="undo" data-act="do:undo">되돌리기</button>' : ''}<small>${esc(v.names[pal])}: ${!v.online[pal] ? '자리를 비웠어요' : p.ended[pal] ? '라운드를 마쳤어요' : `행동 ${p.left[pal]}번 남음`}</small></div>${ended ? `<button class="btn main waiting" data-act="do:end:0">${v.solo ? '마친 것 취소' : '상대 기다리는 중 (취소)'}</button>` : btn(left ? 'sheet:end' : 'do:end:1', '라운드 끝', left ? '' : 'main')}</footer></div>`;
}
const at = (id: string) => { const s = SLOT[id]; return s ? `left:${s[0] / 8}%;top:${(s[1] - 34) / 7}%` : ''; };
/** 라운드 끝에 폭풍이 지나가는 몇 초. 누르면 넘어간다. */
function storm(s: Show): string {
  const { broke, blocked } = s.last, how = broke ? 'broke' : blocked ? (s.last.lit ? 'saved' : 'rung') : 'bare';
  const name = broke ? josa(esc(buildingName(broke)), '이', '가') : '';
  // 부서지는 건물, 종탑, 등대 쪽으로 다가간다
  const spot = how === 'saved' ? [664, 90] : SLOT[broke ?? (how === 'rung' ? 'belfry' : 'shelter')] ?? [400, 350];
  return `<button class="show ${how}" data-act="skip" data-key="show" aria-label="폭풍 장면 넘기기"><div class="sea" style="transform-origin:${spot[0] / 8}% ${spot[1] / 7}%;--dx:${(50 - spot[0] / 8) * (how === 'saved' ? 0.35 : 0.8)}%;--dy:${(50 - spot[1] / 7) * (how === 'saved' ? 0.55 : 0.8)}%"><div class="view ${s.lit ? 'lit' : ''}">${art({ island: s.before }, 'was')}${broke ? art({ island: s.after }, 'now') : ''}<div class="beam"></div>${how === 'saved' ? '<div class="guard"></div>' : ''}${how === 'rung' ? `<div class="ring" style="${at('belfry')}"><i></i><i></i><i></i></div>` : ''}${broke ? `<svg class="bolt" style="${at(broke)}" viewBox="0 0 60 200" aria-hidden="true"><path d="M36 0L10 104H30L18 200L54 82H33L50 0Z" fill="#fff6cf"/></svg><div class="dust hit" style="${at(broke)}">${'<i></i>'.repeat(9)}</div>` : ''}</div></div>${CLOUDS}<canvas id="fx"></canvas><div class="flash"></div><h2><small>${s.last.round}라운드의 밤, 폭풍이 와요</small><b>${how === 'broke' ? `${name} 부서졌어요` : how === 'saved' ? '등대 불빛이 섬을 지켰어요' : how === 'rung' ? '바람 종소리가 섬을 지켰어요' : '부서질 곳 없이 지나갔어요'}</b></h2></button>`;
}
const bank = (fill: string, light: string, y: number) => `<path d="M-40 -260H1040V${y}Q1010 ${y + 52} 950 ${y + 26}Q900 ${y + 92} 820 ${y + 40}Q760 ${y + 112} 660 ${y + 52}Q600 ${y + 120} 500 ${y + 58}Q420 ${y + 116} 340 ${y + 46}Q270 ${y + 104} 190 ${y + 40}Q110 ${y + 88} 60 ${y + 24}Q0 ${y + 48} -40 ${y}Z" fill="${fill}"/><path d="M90 ${y + 10}Q180 ${y + 44} 260 ${y + 18}M430 ${y + 22}Q520 ${y + 60} 600 ${y + 24}M730 ${y + 8}Q820 ${y + 40} 900 ${y + 6}" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`;
const CLOUDS = `<svg class="clouds far" viewBox="0 0 1000 300" aria-hidden="true">${bank('#3a4766', '#62708f', 120)}</svg><svg class="clouds near" viewBox="0 0 1000 300" aria-hidden="true">${bank('#26314c', '#4c5a7a', 40)}</svg>`;
let names: Record<string, string> = {};
const buildingName = (id: string) => names[id] ?? '건물';
const outcomeSound = (v: GameView) => sfx(v.result === 'success' ? 'chime' : 'bell', 0.7);
function endShow(): void {
  if (!show) return;
  show = null; showTimers.forEach(clearTimeout); showTimers = []; render();
  if (view?.phase === 'outcome') outcomeSound(view);
}
function startShow(s: Show): void {
  showTimers.forEach(clearTimeout);
  show = s; if (s.last.broke) void picture(keyOf({ island: s.after }));
  sfx('thunder', 0.9);
  showTimers = [window.setTimeout(() => sfx(s.last.broke ? 'crash' : s.last.lit ? 'horn' : s.last.blocked ? 'bell' : 'gust', 0.9), BLOW), window.setTimeout(endShow, SHOW)];
}
function choice(v: GameView): string {
  const c = v.choice!, me = v.seat, pal = 1 - me, label = (id: string) => c.options.find((o) => o.id === id)!.label;
  const list = (on: string | null, act: string, lock: boolean) => c.options.map((o) => `<button class="option ${on === o.id ? 'on' : ''}" data-act="${act}:${o.id}" ${lock ? 'disabled' : ''}><b>${esc(o.label)}</b><small>${esc(o.hint)}</small>${c.agree ? `<em>${[0, 1].filter((i) => c.agree![i] === o.id).map((i) => portrait(i ? 'sailor' : 'keeper')).join('')}</em>` : ''}</button>`).join('');
  return `<main class="plain choice"><p class="over">${v.month}월의 마지막 밤</p><h2>${esc(c.question)}</h2>${v.solo && !c.votes ? `<div class="as">${portrait(me ? 'sailor' : 'keeper')}<b>${me ? '뱃사람' : '섬지기'}의 마음</b></div>` : ''}${c.votes
    ? `<div class="reveal">${[0, 1].map((i) => `<div>${portrait(i ? 'sailor' : 'keeper')}<small>${esc(v.names[i])}의 마음</small><b>${esc(label(c.votes![i]))}</b></div>`).join('')}</div><p>${c.votes[0] === c.votes[1] ? '마음이 같았네요. 이대로 정할까요?' : v.solo ? '마음이 달랐네요. 하나로 정해 주세요.' : '마음이 달랐네요. 상의한 뒤 둘 다 같은 답을 눌러 주세요.'}</p>${c.votes[0] === c.votes[1] ? btn(`agree:${c.votes[0]}`, '좋아요, 이대로 정하기', 'main') : list(c.agree![me], 'agree', false)}`
    : `<p>${v.solo ? '둘이 할 때는 서로 모르게 골라요. 역할마다 한 번씩 골라 주세요.' : '상대에게 보이지 않아요. 솔직하게 골라 주세요.'}</p>${list(c.mine, 'vote', false)}<p class="tip">${c.mine ? (c.voted[pal] ? '' : `골랐어요. ${esc(v.names[pal])}의 선택을 기다려요. 그 전에는 바꿀 수 있어요.`) : c.voted[pal] ? `${josa(esc(v.names[pal]), '은', '는')} 이미 골랐어요.` : ''}</p>`}</main>`;
}
function naming(v: GameView): string {
  const n = v.naming!, s = SPOTS[n.spot] ?? [400, 350], mine = n.proposal?.by === v.seat;
  return `<main class="plain naming"><p class="over">이름 붙이기</p>${n.chosen ? `<p class="tip">우리의 선택: ${esc(n.chosen)}</p>` : ''}<div class="mapview">${art({ island: v.island })}<span class="here" style="left:${s[0] / 8}%;top:${s[1] / 7}%"></span></div><p>${esc(n.text)}</p>${n.proposal ? `<div class="sign"><small>${esc(v.names[n.proposal.by])}의 제안</small><b>${esc(n.proposal.name)}</b></div>${mine ? `<p class="tip">상대가 좋다고 하면 지도에 적혀요.</p>` : btn('do:accept', '좋아요, 이 이름으로 해요', 'main')}` : ''}
  <form data-form="name" class="row"><input id="place" maxlength="12" autocomplete="off" placeholder="${n.proposal ? '다른 이름 제안하기' : '이름을 지어 주세요'}" aria-label="장소 이름"><button class="btn">제안</button></form></main>`;
}
const sheetOf = (d: Diary) => `<article class="diary"><header><b>${d.month}월</b><h3>${esc(d.title)}</h3><em class="stamp ${d.result}">${STAMP[d.result]}</em></header><div class="mapview">${art({ island: d.island }, '', `${d.month}월의 섬`)}${tags(d.island)}</div><div class="lines">${d.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div><ul>${d.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></article>`;
function compare(before: Island, after: Island, first: boolean): string {
  return `<section class="compare"><h3>지난달과 이번 달</h3><div class="pair">${([[first ? '도착한 날' : `${after.month - 1}월`, before], [`${after.month}월`, after]] as const).map(([t, i]) => `<figure data-act="peek" role="button" tabindex="0">${art({ island: i }, '', t)}${tags(i)}<figcaption>${t}</figcaption></figure>`).join('')}</div><small>그림을 누르면 크게 볼 수 있어요</small></section>`;
}
const FIRST: Island = { month: 1, buildings: [], places: [], props: {}, folk: [] };
const diary = (v: GameView) => { const d = v.diaries.at(-1)!; return `<main class="pagey"><p class="over">우리의 일기</p>${sheetOf(d)}${btn(`save:${d.month}`, '일기를 이미지로 저장', '', ui.busy)}${compare(v.before, d.island, d.month === 1)}${readyBtn(v, '이 달을 마치기')}</main>`; };
function waiting(v: GameView): string {
  return `<main class="pagey"><p class="over">다음 이야기</p><h2>${v.month}월은 아직 쓰는 중이에요</h2><p>여기까지의 선택과 섬은 이 방에 저장되어 있어요. 다음 달이 준비되면 같은 방 번호 <b>${esc(v.code)}</b>로 이어 할 수 있어요.</p>${btn('sheet:backup', '복구 코드 받아 두기', 'main')}${v.diaries.map((d, i) => sheetOf(d) + btn(`save:${d.month}`, `${d.month}월 일기 저장`, '', ui.busy) + compare(v.diaries[i - 1]?.island ?? FIRST, d.island, i === 0)).join('')}</main>`;
}

// ───── 아래에서 올라오는 종이 ─────
function sheet(v: GameView | null): string {
  const [name, arg] = ui.sheet.split(':'), p = v?.play;
  const wrap = (body: string, close = true) => `<div class="veil" data-act="${close ? 'close' : ''}"></div><section class="sheet" role="dialog" aria-modal="true" data-key="${esc(ui.sheet)}">${body}${close ? btn('close', '닫기', 'text') : ''}</section>`;
  if (show) return '';
  if (name === 'restore') return wrap(restoreSheet());
  if (name === 'solo') return wrap(soloSheet());
  if (name === 'guide') return guide(v, +(arg ?? 0));
  if (!v) return '';
  if (v.rejoin) return wrap(`<h2>누가 들어오려고 해요</h2><p>${esc(v.names[1 - v.seat])}의 새 폰이 맞나요? 들어오게 하면 그 자리에 앉아요.</p>${btn('admit:1', '맞아요, 들어오게 하기', 'main')}${btn('admit:0', '아니에요', 'text')}`, false);
  if (name === 'menu') return wrap(`<h2>${esc(v.code)}번 ${v.solo ? '연습 섬' : '섬'}</h2><div class="menu">${btn('sheet:guide', '게임 방법')}${btn('sheet:folk', '섬의 이웃들')}${btn('sheet:album', '지난 일기', '', !v.diaries.length)}${btn('sheet:backup', '복구 코드')}${v.solo ? '' : btn('share', '방 번호 보내기')}${btn('leave', '처음 화면으로')}</div><div class="menu">${btn('mute', isMuted() ? '소리 켜기' : '소리 끄기')}${btn('quiet', isQuiet() ? '음악 켜기' : '음악 끄기', '', isMuted())}</div>${btn('sheet:credits', '소리를 만든 사람들', 'text')}`);
  if (name === 'credits') return wrap(`<h2>소리를 만든 사람들</h2><p>위키미디어 공용에 공개된 녹음을 자르고 크기를 맞추어 썼어요. 음악은 원본과 같은 조건(CC BY-SA)으로 누구나 다시 쓸 수 있어요.</p>${[...new Set(CREDITS.map((c) => c.group))].map((g) => `<h3>${esc(g)}</h3><ul class="credits">${CREDITS.filter((c) => c.group === g).map((c) => `<li><b>${esc(c.use)}</b><a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.title)}</a><small>${esc(c.by)} · ${c.licenseUrl ? `<a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>` : esc(c.license)}</small></li>`).join('')}</ul>`).join('')}`);
  if (name === 'folk') return wrap(`<h2>섬의 이웃들</h2>${v.bonds.map((b) => `<div class="folk">${portrait(b.id)}<b>${esc(b.name)}</b><span>${b.level < 0 ? '조금 서운해해요' : b.level === 0 ? '아직 서먹해요' : b.level === 1 ? '인사를 나눠요' : b.level < 4 ? '자주 찾아와요' : '식구 같아요'}</span></div>`).join('')}`);
  if (name === 'album') { const i = Math.min(ui.album, v.diaries.length - 1), d = v.diaries[i]; return d ? wrap(`<div class="tabs">${v.diaries.map((x, k) => `<button data-act="album:${k}" class="${k === i ? 'on' : ''}">${x.month}월</button>`).join('')}</div>${sheetOf(d)}${btn(`save:${d.month}`, '이미지로 저장', '', ui.busy)}${compare(v.diaries[i - 1]?.island ?? FIRST, d.island, i === 0)}`) : ''; }
  if (name === 'backup') return wrap(`<h2>복구 코드</h2><p>지금까지의 진행이 모두 담긴 글자예요. 방이 없어져도 이 코드로 이어 할 수 있어요. 진행한 뒤에는 새로 받아 주세요.</p><textarea id="backup" readonly rows="5" aria-label="복구 코드">${esc(ui.backup)}</textarea>${btn('copy', '코드 복사', 'main', !ui.backup)}${btn('file', '파일로 저장', '', !ui.backup)}`);
  if (name === 'peek') return wrap(`<div class="big">${ui.peek ?? ''}</div>`);
  if (!p) return '';
  if (name === 'log') return wrap(`<h2>있었던 일</h2><ul class="logs">${[...p.log].reverse().map((l) => `<li><small>${l.round}라운드</small>${l.who === null ? '' : `<b>${esc(v.names[l.who])}</b> `}${esc(l.text)}</li>`).join('') || '<li>아직 조용해요.</li>'}</ul><h3>건물</h3>${p.buildings.filter((b) => b.built).map((b) => `<div class="fact"><b>${b.name}${b.broken ? ' (파손)' : ''}</b><small>${b.effect}</small></div>`).join('') || '<p>아직 지은 건물이 없어요.</p>'}`);
  if (name === 'isle') return wrap(`<h2>우리 섬</h2><div class="mapview">${art({ island: v.island }, '', '우리 섬')}${tags(v.island)}</div>`);
  if (name === 'build') return wrap(`<h2>무엇을 지을까요?</h2><p>나무 2개와 돌 1개를 써요.</p>${p.buildings.filter((b) => !b.built).map((b) => `<button class="option pic" data-act="do:build:${b.id}" ${p.stock.wood < 2 || p.stock.stone < 1 || !p.left[0] ? 'disabled' : ''}>${thumb(b.id, paintOf(v.month))}<span><b>${b.name}</b><small>${b.effect}</small></span></button>`).join('')}`);
  if (name === 'repair') return wrap(`<h2>어디를 고칠까요?</h2>${p.buildings.filter((b) => b.broken).map((b) => `<button class="option pic" data-act="do:repair:${b.id}">${thumb(b.id, paintOf(v.month), true)}<span><b>${b.name}</b><small>${b.effect}</small></span></button>`).join('')}`);
  if (name === 'pile') { const g = p.goals[+arg], s = g?.res ? Math.min(p.stock[g.res], g.n - g.have) : 0; return g?.res && s ? wrap(`<h2>${esc(g.text)}</h2><p>창고의 ${josa(NAME[g.res], '을', '를')} 보태요. 라운드 끝에 쓸 몫을 남겨 두세요.</p><div class="counts">${Array.from({ length: s }, (_, i) => `<button data-act="do:deposit:${arg}:${i + 1}">${RES_ICON[g.res!]}${i + 1}</button>`).join('')}</div>`) : ''; }
  if (name === 'trade') { const full = ui.trade.length >= p.tradeGet; return wrap(`<h2>무엇으로 바꿀까요?</h2><p>물고기 2마리를 주고 ${p.tradeGet}개를 받아요.</p><div class="counts">${(['wood', 'stone', 'oil'] as Res[]).map((k) => `<button data-act="want:${k}" ${full ? 'disabled' : ''}>${RES_ICON[k]}${NAME[k]}</button>`).join('')}</div><div class="slots">${Array.from({ length: p.tradeGet }, (_, i) => `<button data-act="unwant:${i}" aria-label="${ui.trade[i] ? NAME[ui.trade[i]] + ' 빼기' : '빈칸'}">${ui.trade[i] ? RES_ICON[ui.trade[i]] : ''}</button>`).join('')}</div>${btn('trade', '교역하기', 'main', !full)}`); }
  if (name === 'end') return wrap(`<h2>행동이 ${p.left[v.seat]}번 남았어요</h2><p>그래도 이번 라운드를 마칠까요?</p>${btn('do:end:1', '라운드 끝내기', 'main')}`);
  if (name === 'round' && p.last) {
    const l = p.last, broke = l.broke && p.buildings.find((b) => b.id === l.broke)?.name;
    return wrap(`<div class="night ${l.weather}">${WEATHER_ICON[l.weather]}<div><small>${l.round}라운드가 지나고</small><h2>${WEATHER_NAME[l.weather]}</h2></div></div><ul class="sum">${l.weather === 'storm' ? `<li>${broke ? `${josa(broke, '이', '가')} 부서졌어요. 고치기 전까지 효과가 없어요.` : l.blocked ? l.lit ? '불빛 덕분에 모두 무사했어요.' : '종소리 덕분에 모두 무사했어요.' : '부서질 건물이 없었어요.'}</li>` : ''}<li>물고기 ${l.ate}개, 등유 ${l.burned}개를 썼어요.</li>${l.lack.length ? `<li class="bad">${l.lack.map((k) => NAME[k]).join(', ')} 부족으로 희망이 ${l.lack.length} 줄었어요.</li>` : ''}${l.missedName ? `<li class="bad">${esc(l.missedName)}의 부탁을 들어주지 못했어요. 조금 서운해해요.</li>` : ''}</ul>${btn('close', p.event && !ui.seen.has(`${room}:${p.event.key}`) ? '계속' : `${p.round}라운드 시작`, 'main')}`, false);
  }
  if (name === 'event' && p.event) return `<div class="veil"></div><section class="sheet story" role="dialog" aria-modal="true" data-key="event">${reader(v, p.event.pages, btn('close', '섬으로 돌아가기', 'main'), `ev${p.event.key}`)}</section>`;
  return '';
}

function screen(): string {
  if (!room) return home();
  const v = view;
  if (!v) return joining();
  const body = { lobby, intro, play: () => play(v, v.play!), outcome, choice, naming, diary, waiting }[v.phase](v);
  const menu = v.phase === 'play' || v.phase === 'lobby' ? '' : `<button class="icon float" data-act="sheet:menu" aria-label="메뉴">${ICON.menu}</button>`;
  const lost = state !== 'open' ? `<div class="lost">${state === 'replaced' ? `다른 창에서 이 자리를 열었어요 ${btn('again', '여기서 하기', 'text')}` : '연결이 끊겨 다시 잇고 있어요'}</div>` : v.phase !== 'lobby' && v.phase !== 'play' && v.joined[1 - v.seat] && !v.online[1 - v.seat] ? `<div class="lost soft">${josa(esc(v.names[1 - v.seat]), '이', '가')} 자리를 비웠어요</div>` : '';
  return body + menu + lost;
}
let drawing = 0;
/** 지금 읽고 있는 이야기 장 */
function pageNow(): Page | undefined {
  const pages = ui.sheet === 'event' ? view?.play?.event?.pages : view?.phase === 'intro' || view?.phase === 'outcome' ? view.pages : undefined;
  return pages?.[Math.min(ui.page, pages.length - 1)];
}
/** 장면에 맞는 곡. 놀이 중에는 작게, 폭풍 때는 거의 들리지 않게 */
function song(): void {
  const v = view, month = String(v?.month ?? 0).padStart(2, '0');
  if (!v || v.phase === 'lobby' || v.phase === 'waiting') return music('06', 0.5);
  if (v.phase === 'intro') return music(month, 0.45);
  if (v.phase === 'play') return music(month, show ? 0.05 : 0.26);
  if (v.phase === 'diary') return music('night', 0.5);
  music('', 0);
}
function render(): void {
  morph(app, `<div class="screen" data-key="${room ? (view?.phase ?? 'join') : 'home'}">${screen()}</div><div class="over-all">${show ? storm(show) : ''}${sheet(view)}</div>`);
  document.body.classList.toggle('locked', !!app.querySelector('.sheet'));
  for (const img of app.querySelectorAll<HTMLImageElement>('img[data-art]')) {
    // 섬이 바뀔 때는 새 그림이 다 그려질 때까지 지난 그림을 둔다
    if (img.getAttribute('src')) img.classList.add('ready');
    const key = img.dataset.art!, got = picture(key);
    const put = (url: string) => { if (img.dataset.art === key && img.src !== url) { img.src = url; img.classList.add('ready'); } };
    if (typeof got === 'string') { put(got); img.classList.add('ready'); } else void got.then(put);
  }
  syncHistory();
  const sky = show ? 'storm' : (view?.play?.last?.weather ?? (view && view.month < 3 ? 'snow' : 'clear'));
  if (view?.play || show) setWeather(sky);
  const scene = show ? undefined : pageNow();
  ambience(!room || !view ? 'sea' : show || view.play ? sky : 'sea', view?.month ?? 1, scene?.bg);
  // 이야기 장을 펼칠 때 그 장의 소리를 한 번 낸다
  const turned = scene ? `${room}:${ui.scene}:${ui.page}` : '';
  if (turned !== ui.turned) { ui.turned = turned; if (scene?.sound) window.setTimeout(() => { if (ui.turned === turned) sfx(scene.sound as SoundName, 0.6); }, 700); }
  song();
  // 다음 장 그림을 미리 그려 둔다
  clearTimeout(drawing);
  const ahead = view?.play?.event?.pages ?? view?.pages ?? [];
  drawing = window.setTimeout(() => { for (const p of ahead) void picture(keyOf({ bg: p.bg, cast: p.cast, month: view!.month })); }, 500);
}

// ───── 접속 ─────
function receive(m: ServerMessage): void {
  if (m.t === 'joined') { sent = null; queue = []; ui.pick = null; ui.waiting = false; }
  else if (m.t === 'waiting') ui.waiting = true;
  else if (m.t === 'pick') ui.pick = m.names;
  else if (m.t === 'error') { toast(m.message); sent = null; queue = []; }
  else if (m.t === 'backup') ui.backup = m.code;
  else if (m.t === 'refused') {
    const why = { missing: '없는 방이에요. 번호를 확인해 주세요', full: '두 자리가 모두 찼어요', denied: '상대가 들어오지 못하게 했어요', newer: '새 버전이 나왔어요. 새로고침해 주세요', solo: '다른 창이나 폰에서 하고 있는 연습 섬이에요' }[m.reason];
    if (m.reason === 'missing') forget(room);
    leave(why); return;
  } else if (m.t === 'view') {
    const old = view; view = m.view; if (view.seat !== old?.seat) { sent = null; queue = []; } else if (sent !== null && view.seq !== sent) sent = null;
    if (old && old.phase !== view.phase) { if (!['menu', 'backup', 'album', 'folk', 'guide'].includes(ui.sheet)) ui.sheet = ''; toastBox.classList.remove('on'); scrollTo(0, 0); }
    const p = view.play, q = old?.play;
    react(old, view);
    if (p) {
      const line = p.log.at(-1);
      if (q && q.round === p.round && line && line.who === 1 - view.seat && !view.solo && (p.log.length !== q.log.length || line.text !== q.log.at(-1)?.text)) ui.flash++;
      if (q && q.round !== p.round) { ui.sheet = 'round'; ui.trade = []; } else if (!ui.sheet) openEvent();
    }
  }
  flush(); render();
}
/** 바뀐 것을 보고 숫자, 먼지, 소리, 폭풍 장면을 낸다. 새로 들어왔을 때는 아무것도 하지 않는다. */
function react(old: GameView | null, v: GameView): void {
  Object.assign(fx, { n: fx.n + 1, delta: {}, spot: '', hope: 0 });
  const p = v.play, q = old?.play;
  if (p) names = Object.fromEntries(p.buildings.map((b) => [b.id, b.name]));
  if (!old) return;
  if (q) {
    const last = p && p.round !== q.round ? p.last : v.finale;
    if (last && (!p || p.round !== q.round)) {
      if (last.weather === 'storm') startShow({ last, before: old.island, after: v.island, lit: last.lit });
      else sfx('turn', 0.5);
    }
  }
  if (p && q) {
    for (const k of RES) if (p.stock[k] !== q.stock[k]) fx.delta[k] = p.stock[k] - q.stock[k];
    fx.hope = p.hope - q.hope;
    if (p.round === q.round) {
      const made = p.buildings.find((b) => { const was = q.buildings.find((x) => x.id === b.id); return b.built && (!was?.built || (was.broken && !b.broken)); });
      if (made) fx.spot = made.id;
      if (p.lit && !q.lit) sfx('match', 0.8);
      p.goals.forEach((g, i) => { if (g.have >= g.n && (q.goals[i]?.have ?? 0) < g.n) sfx('chime', 0.7); });
    }
  }
  // 상대가 들어왔을 때, 몰래 고른 마음이 드러날 때
  if (!v.solo && v.online[1 - v.seat] && !old.online[1 - v.seat]) sfx('hello', 0.6);
  if (v.choice?.votes && old.choice && !old.choice.votes) sfx('reveal', 0.8);
  if (old.phase !== v.phase) {
    if (v.phase === 'play' || (v.phase === 'intro' && old.phase === 'lobby')) sfx('start', 0.8);
    if (v.phase === 'outcome' && !show) outcomeSound(v);
    if (v.phase === 'diary') sfx('pen', 0.7);
    if (v.phase === 'intro' && old.phase !== 'lobby') sfx('page', 0.7);
    if (v.phase === 'naming') sfx('chime', 0.5);
  }
}
function openEvent(): void {
  // 처음 하는 사람에게는 게임 방법을 먼저 보여 준다
  if (view?.play && !ui.seen.has('guide')) { ui.sheet = 'guide'; return; }
  const e = view?.play?.event;
  if (e && !ui.seen.has(`${room}:${e.key}`)) ui.sheet = 'event';
}
function enter(code: string): void {
  sent = null; queue = []; toastBox.classList.remove('on'); room = code; view = null; ui.sheet = ''; ui.notice = ''; ui.pick = null; ui.waiting = false; ui.busy = false; state = 'connecting';
  link?.close();
  link = connect(code, receive, (s) => { state = s; render(); });
  render();
}
function leave(notice = ''): void {
  sent = null; queue = []; toastBox.classList.remove('on');
  show = null; showTimers.forEach(clearTimeout); link?.close(); link = null; view = null; room = ''; forgetCurrent(); Object.assign(ui, { notice, sheet: '', pick: null, waiting: false, busy: false, scene: '' }); render();
}
function send(action: Action): void {
  if (!view) return;
  if (sent !== null) {
    // 채집처럼 이어 눌러도 되는 일은 기억했다가 차례로 보낸다
    const p = view.play;
    if (p && ['gather', 'fish'].includes(action.t) && queue.length < 2) queue.push({ round: p.round, action });
    return;
  }
  if (link?.send({ t: 'act', seq: view.seq, seat: view.seat, action })) { sent = view.seq; const s = OWN[action.t === 'gather' ? action.res : action.t]; if (s) sfx(s, 0.75); }
  else { queue = []; toast('연결을 다시 잇는 중이에요. 잠시 뒤에 눌러 주세요'); }
}
/** 내 행동에 바로 나는 소리 */
const OWN: Record<string, SoundName> = { wood: 'axe', stone: 'pick', build: 'hammer', repair: 'saw', fish: 'splash', trade: 'coins', give: 'door', deposit: 'put', end: 'turn' };
function flush(): void {
  if (sent !== null || !queue.length) return;
  const next = queue.shift()!, p = view?.play, me = view?.seat;
  if (p && me !== undefined && p.round === next.round && p.left[me] && !p.ended[me]) send(next.action); else queue = [];
}
async function open(path: string, body?: string): Promise<void> {
  ui.busy = true; sfx('start', 0.8); render();
  try {
    const r = await fetch(path, { method: 'POST', body }), data = (await r.json()) as { code?: string; token?: string; error?: string };
    if (!data.code) throw new Error(data.error ?? '방을 만들지 못했어요');
    if (data.token) remember(data.code, data.token, path === '/api/solo');
    enter(data.code);
  } catch (e) { ui.busy = false; toast(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '인터넷 연결을 확인해 주세요'); render(); }
}
function save(blob: Blob, name: string): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
async function saveDiary(month: number): Promise<void> {
  const v = view!, d = v.diaries.find((x) => x.month === month)!;
  ui.busy = true; render();
  try {
    const name = `lighthouse-diary-${String(month).padStart(2, '0')}.png`, blob = await diaryImage(d, v.names), file = new File([blob], name, { type: 'image/png' });
    await image(URL.createObjectURL(blob));
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name !== 'AbortError') save(blob, name); } } else save(blob, name);
  } catch { toast('그림을 만들지 못했어요. 다시 눌러 주세요'); }
  ui.busy = false; render();
}
async function copy(text: string, done: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); toast(done, false); } catch { app.querySelector<HTMLTextAreaElement>('#backup')?.select(); toast('길게 눌러 직접 복사해 주세요'); }
}

// 따로 정한 소리가 없는 단추는 가볍게 똑 소리를 낸다
app.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLButtonElement>('button,a,label,[data-act]'), before = sound.asked;
  if (!el || el.disabled || el.dataset.act === '') return;
  const [k, a] = (el.dataset.act ?? '').split(':');
  press(e);
  if (sound.asked === before) sfx(k === 'sheet' || k === 'peek' ? 'open' : k === 'close' ? 'shut' : k === 'leave' ? 'leave' : (k === 'resume' || k === 'again' || (k === 'do' && a === 'start')) ? 'start' : 'tap', 0.55);
});
function press(e: MouseEvent): void {
  const el = (e.target as Element).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const [k, a, b, c] = el.dataset.act!.split(':');
  if (!k) return;
  if (k === 'create') return void open('/api/rooms');
  if (k === 'solo') return void open('/api/solo');
  if (k === 'resume') return enter((a ? soloRoom() : lastRoom())!);
  if (k === 'hand') { if (view && +a !== view.seat && link?.send({ t: 'hand', seat: +a as 0 | 1 })) sfx('page', 0.5); return; }
  if (k === 'leave') return leave();
  if (k === 'again') return enter(room);
  if (k === 'seat') { link?.send({ t: 'join', seat: +a as 0 | 1 }); return; }
  if (k === 'admit') { link?.send({ t: 'admit', ok: a === '1' }); return; }
  if (k === 'ready') return send({ t: 'ready', on: a === '1' });
  if (k === 'vote' || k === 'agree') return send({ t: k, id: a });
  if (k === 'save') return void saveDiary(+a);
  if (k === 'copy') return void copy(ui.backup, '복구 코드를 복사했어요');
  if (k === 'file') return save(new Blob([ui.backup], { type: 'text/plain' }), `lighthouse-backup-${room}.txt`);
  if (k === 'share') {
    const text = `등대섬의 열두 달, 방 번호 ${room}`, url = `${location.origin}/?room=${room}`;
    if (navigator.share) return void navigator.share({ title: '등대섬의 열두 달', text, url }).catch(() => {});
    return void copy(`${text}\n${url}`, '방 번호를 복사했어요');
  }
  if (k === 'trade') { send({ t: 'trade', get: ui.trade }); ui.trade = []; ui.sheet = ''; return render(); }
  if (k === 'do') {
    ui.sheet = '';
    if (a === 'gather') send({ t: 'gather', res: b as Res });
    else if (a === 'build' || a === 'repair') send({ t: a, id: b });
    else if (a === 'deposit') send({ t: 'deposit', goal: +b, n: +c });
    else if (a === 'end') send({ t: 'end', on: b === '1' });
    else send({ t: a } as Action);
    return render();
  }
  if (k === 'skip') return endShow();
  if (k === 'mute') setMuted(!isMuted());
  if (k === 'quiet') setQuiet(!isQuiet());
  if (k === 'page') { ui.page += +a; sfx('page', 0.6); }
  if (k === 'guide') { ui.sheet = `guide:${a}`; sfx('page', 0.6); app.querySelector('.sheet')?.scrollTo(0, 0); }
  if (k === 'album') ui.album = +a;
  if (k === 'want') ui.trade.push(a as Res);
  if (k === 'unwant') ui.trade.splice(+a, 1);
  if (k === 'peek') { ui.peek = [...el.parentElement!.children].map((x) => `<figure>${x.innerHTML}</figure>`).join(''); ui.sheet = 'peek'; }
  if (k === 'sheet') { ui.sheet = el.dataset.act!.slice(6); ui.trade = []; if (a === 'album') ui.album = 99; if (a === 'backup') { ui.backup = ''; link?.send({ t: 'backup' }); } }
  if (k === 'close') close();
  render();
}
function close(): void {
  if (ui.sheet === 'event') markSeen(`${room}:${view!.play!.event!.key}`);
  const was = ui.sheet; ui.sheet = '';
  if (was.startsWith('guide') && view?.play) markSeen('guide');
  if (was === 'round' || was.startsWith('guide')) openEvent();
}

// 뒤로 가기: 열린 종이를 먼저 닫고, 그다음 첫 화면으로 간다. 게임 밖으로 바로 나가지 않는다.
let depth = Number(history.state?.depth) || 0, moving = false;
function syncHistory(): void {
  if (moving) return;
  const want = (room ? 1 : 0) + (ui.sheet && app.querySelector('.sheet') && !view?.rejoin ? 1 : 0);
  while (depth < want) history.pushState({ depth: ++depth }, '');
  if (depth > want) { moving = true; history.go(want - depth); }
}
addEventListener('popstate', (e) => {
  depth = Number(e.state?.depth) || 0;
  if (moving) { moving = false; return syncHistory(); }
  if (show) return endShow();
  if (ui.sheet) close(); else if (room) return leave();
  render();
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement, field = form.querySelector<HTMLInputElement | HTMLTextAreaElement>('input:not([type=file]),textarea')!, value = field.value.trim();
  if (form.dataset.form === 'join') return /^[1-9]\d{5}$/.test(value) ? enter(value) : toast('방 번호 6자리를 적어 주세요');
  if (form.dataset.form === 'restore') return value ? void open('/api/restore', value) : toast('복구 코드를 붙여 넣어 주세요');
  if (!value) return toast('이름을 적어 주세요');
  send(form.dataset.form === 'nick' ? { t: 'nick', name: value } : { t: 'name', name: value });
  field.value = ''; field.blur();
});
app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'restore-file' && el.files?.[0]) void el.files[0].text().then((t) => { app.querySelector<HTMLTextAreaElement>('#restore')!.value = t; });
});

const asked = new URLSearchParams(location.search).get('room');
if (asked) history.replaceState(history.state, '', '/');
const start = asked && /^[1-9]\d{5}$/.test(asked) ? asked : currentRoom();
if (start) enter(start); else render();
