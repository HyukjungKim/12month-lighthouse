import '@fontsource/gowun-dodum/400.css';
import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import '@fontsource/gaegu/700.css';
import './style.css';
import cover from './cover.webp';
import type { ServerMessage } from '../shared/protocol';
import type { Action, Diary, GameView, GoalView, Island, Page, PlayView, Res } from '../shared/types';
import { ICON, RES_ICON, WEATHER_ICON, WEATHER_NAME } from './art/icons';
import { paintOf } from './art/brush';
import { thumb } from './art/houses';
import { SPOTS } from './art/island';
import { diaryImage, image, keyOf, picture, STAMP, type Art } from './art/paint';
import { portrait } from './art/people';
import { esc, morph } from './dom';
import { connect, currentRoom, forgetCurrent, forgetLast, lastRoom, remember, type Link, type LinkState } from './net';
import { setWeather } from './weather';

const app = document.querySelector<HTMLElement>('#app')!, toastBox = document.querySelector<HTMLElement>('#toast')!;
const NAME: Record<Res, string> = { wood: '나무', stone: '돌', fish: '물고기', oil: '등유' };
const RES: Res[] = ['wood', 'stone', 'fish', 'oil'];
const WAIT = '상대를 기다리고 있어요';

/** 읽은 이야기를 폰에 적어 두어 새로고침해도 다시 띄우지 않는다 */
function readSeen(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem('lighthouse-12:seen') ?? '[]') as string[]); } catch { return new Set(); } }
function markSeen(key: string): void { ui.seen.add(key); try { localStorage.setItem('lighthouse-12:seen', JSON.stringify([...ui.seen].slice(-60))); } catch { /* 저장하지 못해도 계속한다 */ } }
/** 보냈지만 아직 답을 받지 못한 행동의 번호와, 빠르게 이어 누른 행동 */
let sent: number | null = null, queue: { round: number; action: Action }[] = [];
let link: Link | null = null, state: LinkState = 'connecting', view: GameView | null = null, room = '';
/** 이 폰에만 있는 화면 상태 */
const ui = { sheet: '', page: 0, flash: 0, scene: '', trade: [] as Res[], seen: readSeen(), busy: false, notice: '', pick: null as [string, string] | null, waiting: false, backup: '', album: 0, peek: null as string | null };

let toastTimer = 0;
function toast(text: string): void {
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
  ${btn('sheet:restore', '복구 코드로 불러오기', 'text')}</section></main>`;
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
  const rule = v.rule ? `<div class="rule"><b>이달의 새 규칙: ${esc(v.rule.title)}</b>${esc(v.rule.text)}</div>` : v.month === 1 ? btn('sheet:rules', '규칙 먼저 보기') : '';
  return `<header class="month"><small>${esc(v.season)}</small><h2>${v.month}월 <span>${esc(v.title)}</span></h2></header>${reader(v, v.pages, rule + readyBtn(v, `${v.month}월을 시작하기`), `intro${v.month}`)}`;
}
const RESULT = { success: '공동 목표를 모두 이루었어요', partial: '이루지 못한 목표가 남았어요', collapse: '희망이 모두 사라졌어요' };
const outcome = (v: GameView) => `<header class="month"><small>${v.month}월의 끝</small><h2>${RESULT[v.result!]}</h2></header>${reader(v, v.pages, readyBtn(v, '월말의 선택으로'), `out${v.month}`)}`;

function play(v: GameView, p: PlayView): string {
  const me = v.seat, left = p.left[me], ended = p.ended[me], pal = (1 - me) as 0 | 1, off = ended || !left, b = p.buildings;
  const cell = (k: Res) => { const need = k === 'fish' ? p.need.fish : k === 'oil' ? p.need.oil : 0; return `<div class="cell ${need > p.stock[k] ? 'short' : ''}" aria-label="${NAME[k]} ${p.stock[k]}개">${RES_ICON[k]}<b>${p.stock[k]}</b><span>${need ? `끝에 -${need}` : NAME[k]}</span><i style="width:${p.stock[k] * 10}%"></i></div>`; };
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
  return `<div class="play"><header class="bar"><div><b>${v.month}월 ${p.round}라운드</b><span class="rounds">${Array.from({ length: 8 }, (_, i) => `<i class="${i < p.round - 1 ? 'past' : i === p.round - 1 ? 'now' : ''}"></i>`).join('')}</span></div><div class="hope" aria-label="희망 ${p.hope}">${ICON.heart}<b>${p.hope}</b><small>희망</small></div><button class="icon" data-act="sheet:menu" aria-label="메뉴">${ICON.menu}</button></header>
  <div class="stage ${p.lit ? 'lit' : ''}"><div class="view">${art({ island: v.island }, '', '우리 섬')}<div class="beam"></div>${tags(v.island)}</div><canvas id="fx"></canvas><button class="whole" data-act="sheet:isle" aria-label="섬 전체 보기"></button><button class="log" data-act="sheet:log" data-key="log${ui.flash}">${p.log.length ? `${p.log.at(-1)!.who === null ? '' : `${esc(v.names[p.log.at(-1)!.who!])}: `}${esc(p.log.at(-1)!.text)}` : v.rule ? `새 규칙: ${esc(v.rule.title)}` : '있었던 일이 여기에 적혀요'}</button></div>
  <div class="stock">${RES.map(cell).join('')}</div>${secret}<div class="goals">${goals}</div><div class="acts n${me ? 3 : 4}">${acts}</div>
  <footer><div class="who"><b>내 행동 ${'●'.repeat(left)}${'○'.repeat(3 - left)}</b>${p.undo ? '<button class="undo" data-act="do:undo">되돌리기</button>' : ''}<small>${esc(v.names[pal])}: ${!v.online[pal] ? '자리를 비웠어요' : p.ended[pal] ? '라운드를 마쳤어요' : `행동 ${p.left[pal]}번 남음`}</small></div>${ended ? `<button class="btn main waiting" data-act="do:end:0">상대 기다리는 중 (취소)</button>` : btn(left ? 'sheet:end' : 'do:end:1', '라운드 끝', left ? '' : 'main')}</footer></div>`;
}
function choice(v: GameView): string {
  const c = v.choice!, me = v.seat, pal = 1 - me, label = (id: string) => c.options.find((o) => o.id === id)!.label;
  const list = (on: string | null, act: string, lock: boolean) => c.options.map((o) => `<button class="option ${on === o.id ? 'on' : ''}" data-act="${act}:${o.id}" ${lock ? 'disabled' : ''}><b>${esc(o.label)}</b><small>${esc(o.hint)}</small>${c.agree ? `<em>${[0, 1].filter((i) => c.agree![i] === o.id).map((i) => portrait(i ? 'sailor' : 'keeper')).join('')}</em>` : ''}</button>`).join('');
  return `<main class="plain choice"><p class="over">${v.month}월의 마지막 밤</p><h2>${esc(c.question)}</h2>${c.votes
    ? `<div class="reveal">${[0, 1].map((i) => `<div>${portrait(i ? 'sailor' : 'keeper')}<small>${esc(v.names[i])}의 마음</small><b>${esc(label(c.votes![i]))}</b></div>`).join('')}</div><p>${c.votes[0] === c.votes[1] ? '마음이 같았네요. 이대로 정할까요?' : '마음이 달랐네요. 상의한 뒤 둘 다 같은 답을 눌러 주세요.'}</p>${c.votes[0] === c.votes[1] ? btn(`agree:${c.votes[0]}`, '좋아요, 이대로 정하기', 'main') : list(c.agree![me], 'agree', false)}`
    : `<p>상대에게 보이지 않아요. 솔직하게 골라 주세요.</p>${list(c.mine, 'vote', false)}<p class="tip">${c.mine ? (c.voted[pal] ? '' : `골랐어요. ${esc(v.names[pal])}의 선택을 기다려요. 그 전에는 바꿀 수 있어요.`) : c.voted[pal] ? `${josa(esc(v.names[pal]), '은', '는')} 이미 골랐어요.` : ''}</p>`}</main>`;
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
const RULES = `<h2>한 달 동안 하는 일</h2><ol><li>한 달은 8라운드예요. 라운드마다 각자 행동을 3번 해요. 순서는 자유예요.</li><li><b>섬지기</b>는 날씨를, <b>뱃사람</b>은 주민의 부탁을 혼자만 봐요. 말로 알려 주세요.</li><li>라운드가 끝나면 물고기 2개, 등유 1개를 써요. 모자란 종류마다 희망이 1 줄어요.</li><li><b>폭풍</b>이 오면 건물 하나가 부서져요. 그 라운드에 등대를 켰다면 막을 수 있어요.</li><li>부서진 건물은 고칠 때까지 효과가 없어요.</li><li>부탁 들어주기와 목표에 보태기는 행동을 쓰지 않아요. 부탁을 들어주면 바로 답례를 받고, 놓치면 서운해해요.</li><li>희망이 0이 되면 그 달이 바로 끝나요. 목표를 이루지 못해도 이야기는 계속돼요.</li></ol>`;
function sheet(v: GameView | null): string {
  const [name, arg] = ui.sheet.split(':'), p = v?.play;
  const wrap = (body: string, close = true) => `<div class="veil" data-act="${close ? 'close' : ''}"></div><section class="sheet" role="dialog" aria-modal="true" data-key="${esc(ui.sheet)}">${body}${close ? btn('close', '닫기', 'text') : ''}</section>`;
  if (name === 'restore') return wrap(restoreSheet());
  if (!v) return '';
  if (v.rejoin) return wrap(`<h2>누가 들어오려고 해요</h2><p>${esc(v.names[1 - v.seat])}의 새 폰이 맞나요? 들어오게 하면 그 자리에 앉아요.</p>${btn('admit:1', '맞아요, 들어오게 하기', 'main')}${btn('admit:0', '아니에요', 'text')}`, false);
  if (name === 'rules') return wrap(RULES + (v.rule ? `<div class="rule"><b>${v.month}월의 규칙: ${esc(v.rule.title)}</b>${esc(v.rule.text)}</div>` : ''));
  if (name === 'menu') return wrap(`<h2>${esc(v.code)}번 섬</h2><div class="menu">${btn('sheet:rules', '규칙 보기')}${btn('sheet:folk', '섬의 이웃들')}${btn('sheet:album', '지난 일기', '', !v.diaries.length)}${btn('sheet:backup', '복구 코드')}${btn('share', '방 번호 보내기')}${btn('leave', '처음 화면으로')}</div>`);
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
function render(): void {
  morph(app, `<div class="screen" data-key="${room ? (view?.phase ?? 'join') : 'home'}">${screen()}</div><div class="over-all">${sheet(view)}</div>`);
  document.body.classList.toggle('locked', !!app.querySelector('.sheet'));
  for (const img of app.querySelectorAll<HTMLImageElement>('img[data-art]')) {
    // 섬이 바뀔 때는 새 그림이 다 그려질 때까지 지난 그림을 둔다
    if (img.getAttribute('src')) img.classList.add('ready');
    const key = img.dataset.art!, got = picture(key);
    const put = (url: string) => { if (img.dataset.art === key && img.src !== url) { img.src = url; img.classList.add('ready'); } };
    if (typeof got === 'string') { put(got); img.classList.add('ready'); } else void got.then(put);
  }
  syncHistory();
  if (view?.play) setWeather(view.play.last?.weather ?? (view.month < 3 ? 'snow' : 'clear'));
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
    const why = { missing: '없는 방이에요. 번호를 확인해 주세요', full: '두 자리가 모두 찼어요', denied: '상대가 들어오지 못하게 했어요', newer: '새 버전이 나왔어요. 새로고침해 주세요' }[m.reason];
    if (m.reason === 'missing') forgetLast();
    leave(why); return;
  } else if (m.t === 'view') {
    const old = view; view = m.view; if (sent !== null && view.seq !== sent) sent = null;
    if (old && old.phase !== view.phase) { if (!['menu', 'backup', 'album', 'folk', 'rules'].includes(ui.sheet)) ui.sheet = ''; toastBox.classList.remove('on'); scrollTo(0, 0); }
    const p = view.play, q = old?.play;
    if (p) {
      const line = p.log.at(-1);
      if (q && q.round === p.round && line && line.who === 1 - view.seat && (p.log.length !== q.log.length || line.text !== q.log.at(-1)?.text)) ui.flash++;
      if (q && q.round !== p.round) { ui.sheet = 'round'; ui.trade = []; } else if (!ui.sheet) openEvent();
    }
  }
  flush(); render();
}
function openEvent(): void {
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
  link?.close(); link = null; view = null; room = ''; forgetCurrent(); Object.assign(ui, { notice, sheet: '', pick: null, waiting: false, busy: false, scene: '' }); render();
}
function send(action: Action): void {
  if (!view) return;
  if (sent !== null) {
    // 채집처럼 이어 눌러도 되는 일은 기억했다가 차례로 보낸다
    const p = view.play;
    if (p && ['gather', 'fish'].includes(action.t) && queue.length < 2) queue.push({ round: p.round, action });
    return;
  }
  if (link?.send({ t: 'act', seq: view.seq, action })) sent = view.seq;
  else { queue = []; toast('연결을 다시 잇는 중이에요. 잠시 뒤에 눌러 주세요'); }
}
function flush(): void {
  if (sent !== null || !queue.length) return;
  const next = queue.shift()!, p = view?.play, me = view?.seat;
  if (p && me !== undefined && p.round === next.round && p.left[me] && !p.ended[me]) send(next.action); else queue = [];
}
async function open(path: string, body?: string): Promise<void> {
  ui.busy = true; render();
  try {
    const r = await fetch(path, { method: 'POST', body }), data = (await r.json()) as { code?: string; token?: string; error?: string };
    if (!data.code) throw new Error(data.error ?? '방을 만들지 못했어요');
    if (data.token) remember(data.code, data.token);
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
  try { await navigator.clipboard.writeText(text); toast(done); } catch { app.querySelector<HTMLTextAreaElement>('#backup')?.select(); toast('길게 눌러 직접 복사해 주세요'); }
}

app.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const [k, a, b, c] = el.dataset.act!.split(':');
  if (!k) return;
  if (k === 'create') return void open('/api/rooms');
  if (k === 'resume') return enter(lastRoom()!);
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
  if (k === 'page') ui.page += +a;
  if (k === 'album') ui.album = +a;
  if (k === 'want') ui.trade.push(a as Res);
  if (k === 'unwant') ui.trade.splice(+a, 1);
  if (k === 'peek') { ui.peek = [...el.parentElement!.children].map((x) => `<figure>${x.innerHTML}</figure>`).join(''); ui.sheet = 'peek'; }
  if (k === 'sheet') { ui.sheet = el.dataset.act!.slice(6); ui.trade = []; if (a === 'album') ui.album = 99; if (a === 'backup') { ui.backup = ''; link?.send({ t: 'backup' }); } }
  if (k === 'close') close();
  render();
});
function close(): void {
  if (ui.sheet === 'event') markSeen(`${room}:${view!.play!.event!.key}`);
  const was = ui.sheet; ui.sheet = '';
  if (was === 'round') openEvent();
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
