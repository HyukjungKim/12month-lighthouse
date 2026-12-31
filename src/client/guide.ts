import type { GameView, GoalView, Res } from '../shared/types';
import { ICON, RES_ICON, WEATHER_ICON } from './art/icons';
import { portrait } from './art/people';
import { esc } from './dom';

/** 게임 방법. 플레이 중에는 이달의 목표와 지금 수치로 설명한다. (이야기 내용은 넣지 않는다) */
export const GUIDE = ['목표', '행동', '라운드 끝', '첫 라운드'];
const KEEPER = `<i class="by">${portrait('keeper')}섬지기</i>`, SAILOR = `<i class="by">${portrait('sailor')}뱃사람</i>`;
const cost = (k: Res, n: number, sign = '') => `<span class="n">${RES_ICON[k]}${sign}${n}</span>`;

function how(g: GoalView): [string, string] {
  if (g.t === 'deposit' || g.t === 'keep') {
    const last = g.t === 'deposit' ? '‘보태기’를 눌러요.' : '창고에 남겨 둬요.', icon = RES_ICON[g.res!];
    if (g.res === 'fish') return [icon, `${SAILOR}이 고기잡이로 잡고, ${last}`];
    if (g.res === 'oil') return [icon, `${SAILOR}이 물고기 2마리를 등유로 교역하고, ${last}`];
    return [icon, `${KEEPER}가 ${g.res === 'wood' ? '나무' : '돌'}를 채집하고, ${last}`.replace('돌를', '돌을')];
  }
  if (g.t === 'stand' || g.t === 'build') return [ICON.hammer, `${KEEPER}가 건설해요.${g.t === 'stand' ? ' 부서진 건물은 수리해야 다시 세어져요.' : ''}`];
  if (g.t === 'guard') return [WEATHER_ICON.storm, `${KEEPER}가 폭풍 소식을 알려 주면, ${SAILOR}이 그 라운드에 등대를 켜요.`];
  if (g.t === 'lit') return [ICON.lamp, `${SAILOR}이 등대를 켜요.`];
  return [ICON.heart, `${SAILOR}이 주민의 부탁을 들어줘요.`];
}

export function guide(v: GameView | null, page: number): string {
  const p = v?.play, me = v?.seat ?? 0, trade = p?.tradeGet ?? 2, gather = p?.gatherGet ?? 2, need = p?.need ?? { fish: 2, oil: 1 };
  const row = (icon: string, name: string, text: string) => `<li>${icon}<b>${name}</b><span>${text}</span></li>`;
  const role = (i: number) => `<section class="${i === me && p ? 'mine' : ''}"><h3>${portrait(i ? 'sailor' : 'keeper')}${i ? '뱃사람' : '섬지기'}${i === me && p ? '<em>지금 나</em>' : ''}</h3><ul class="does">${i
    ? row(RES_ICON.fish, '고기잡이', cost('fish', 2, '+')) + row(ICON.trade, '교역', `${cost('fish', 2, '−')} → 다른 자원 ${trade}개`) + row(ICON.lamp, '등대 켜기', `${cost('oil', 1, '−')} → 이번 폭풍을 막음`)
    : row(RES_ICON.wood, '채집', `나무나 돌 +${gather}`) + row(ICON.hammer, '건설', `${cost('wood', 2, '−')}${cost('stone', 1, '−')} → 건물 1채`) + row(ICON.mend, '수리', '부서진 건물을 고침')}</ul></section>`;
  const pages = [
    () => `<p class="lead"><b>8라운드</b> 안에 목표를 모두 채우면 성공이에요.</p>${p
      ? `<ul class="aims">${p.goals.map((g) => { const [icon, text] = how(g); return `<li>${icon}<div><b>${esc(g.text)} <em>${g.have}/${g.n}</em></b><p>${text}</p></div></li>`; }).join('')}</ul>`
      : `<p>달마다 목표가 2개 있어요. 자원을 모아 보태거나, 건물을 짓고 지키는 일이에요.</p>`}<p class="soft">못 채워도 다시 하지 않아요. 이야기가 다르게 이어져요.</p>`,
    () => `<p class="lead">라운드마다 각자 <b>행동 3번</b>이에요. 순서는 자유예요.</p>${role(me)}${role(1 - me)}<div class="free"><b>행동을 쓰지 않는 일</b><p>목표에 보태기, 부탁 들어주기</p></div><p class="soft">잘못 눌렀다면 ‘되돌리기’로 방금 한 행동을 물릴 수 있어요. 부탁 들어주기처럼 물릴 수 없는 일도 있어요.</p>`,
    () => `<p class="lead">둘 다 ‘라운드 끝’을 누르면 차례로 일어나요.</p><ol class="steps"><li><span>${WEATHER_ICON.storm}</span><div><b>폭풍이 왔다면 건물 1채가 부서져요</b><p>이번 라운드에 등대를 켰다면 막아요. 부서진 건물은 고칠 때까지 효과가 없어요.</p></div></li><li><span>${RES_ICON.fish}${RES_ICON.oil}</span><div><b>${need.oil ? `물고기 ${need.fish}, 등유 ${need.oil}을 써요` : `이번에는 물고기 ${need.fish}만 써요`}</b><p>창고 칸에 ‘끝에 -${need.fish}’처럼 적혀 있어요.</p></div></li><li><span>${ICON.heart}</span><div><b>모자란 종류마다 희망이 1 줄어요</b><p>희망이 0이 되면 이달이 바로 끝나요.</p></div></li></ol>${v?.rule ? `<div class="rule"><b>${v.month}월의 규칙: ${esc(v.rule.title)}</b>${esc(v.rule.text)}</div>` : ''}`,
    () => `<p class="lead">무엇부터 할지 모르겠다면 이렇게 해 보세요.</p><ol class="steps"><li><span class="num">1</span><div><b>서로 아는 것부터 말해요</b><p>${KEEPER}만 날씨를, ${SAILOR}만 부탁을 봐요.</p></div></li><li><span class="num">2</span><div><b>${KEEPER} 건설 → 나무 → 돌</b><p>건물은 매 라운드 도움이 되니 일찍 지을수록 좋아요.</p></div></li><li><span class="num">3</span><div><b>${SAILOR} 고기잡이 → 고기잡이 → 교역</b><p>폭풍 소식을 들었다면 하나를 등대 켜기로 바꿔요.</p></div></li><li><span class="num">4</span><div><b>쓸 몫을 남기고 보태요</b><p>물고기 ${need.fish}, 등유 ${need.oil || 1}은 남겨 두고, 나머지를 목표에 보태요.</p></div></li></ol><p class="soft">정답은 아니에요. 한 번 틀려도 곧바로 지지 않으니 편하게 눌러 보세요.</p>`,
  ];
  const end = page === pages.length - 1;
  return `<div class="veil"></div><section class="sheet guide" role="dialog" aria-modal="true" aria-label="게임 방법" data-key="guide"><h2>게임 방법</h2><div class="tabs">${GUIDE.map((t, i) => `<button data-act="guide:${i}" class="${i === page ? 'on' : ''}" aria-pressed="${i === page}">${t}</button>`).join('')}</div><div class="page" data-key="g${page}">${pages[page]()}</div><div class="next"><button class="btn text" data-act="close">${end ? '' : '닫기'}</button><button class="btn main" data-act="${end ? 'close' : `guide:${page + 1}`}">${end ? '알겠어요' : '다음'}</button></div></section>`.replace('<button class="btn text" data-act="close"></button>', '');
}
