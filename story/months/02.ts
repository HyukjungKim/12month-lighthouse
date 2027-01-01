import type { MonthStory } from '../../src/game/types';
import { bond, page, picked, placeOf, resultOf, scars } from '../kit';

export const february: MonthStory = {
  month: 2, title: '얼음이 우는 밤', season: '늦겨울',
  start: { wood: 2, stone: 1, fish: 2, oil: 2 }, relief: { wood: 1, fish: 2, oil: 1 },
  storms: { min: 3, max: 3, from: 2 },
  sky: { clear: 2, cloud: 2, snow: 4, wind: 2 },
  rule: { id: 'ice', title: '언 바다', text: '눈이 오는 라운드에는 고기잡이로 물고기를 1마리만 얻어요. 섬지기는 눈 소식을 알 수 있어요.' },
  opens: ['cellar', 'pier'],
  goals: [
    { t: 'deposit', res: 'stone', n: 24, prop: 'seawall', text: '얼음 막을 돌둑과 길잡이등' },
    { t: 'deposit', res: 'oil', n: 17, prop: 'beacon', text: '얼음 막을 돌둑과 길잡이등' },
    { t: 'guard', n: 2, text: '폭풍에서 섬을 2번 지키기' },
  ],
  folk: ['v1', 'v2', 'v3', 'v5'],
  requests: [
    { id: 'r2-porridge', by: 'v1', text: '뱃길이 얼어 장도 못 봤어. 생선죽이라도 쑤게 세 마리 다오.', cost: { fish: 3 }, thanks: { oil: 2 }, done: '복순할매와 생선죽을 쑤었다' },
    { id: 'r2-stove', by: 'v1', text: '난로가 자꾸 꺼져. 등유 둘이면 이 추위는 넘기겠다.', cost: { oil: 2 }, thanks: { fish: 3 }, done: '복순할매의 난로를 살려 냈다' },
    { id: 'r2-boat', by: 'v2', text: '얼음에 배 옆구리가 상했네. 나무 세 개를 대야겠어.', cost: { wood: 3 }, thanks: { fish: 2, oil: 1 }, done: '곰솔아재의 배를 함께 고쳤다' },
    { id: 'r2-steps', by: 'v2', text: '언덕길이 얼어 미끄러워. 돌 셋이면 디딤돌을 놓겠는데.', cost: { stone: 3 }, thanks: { oil: 2 }, done: '언덕길에 디딤돌을 놓았다' },
    { id: 'r2-shed', by: 'v5', text: '염소 구름이가 우리 문을 자꾸 들이받습니다. 나무 둘과 돌 하나로 바람을 막아 달라는 것 같아요.', cost: { wood: 2, stone: 1 }, thanks: { oil: 1, fish: 1 }, done: '염소 구름이의 우리를 손보았다' },
    { id: 'r2-kite', by: 'v3', text: '얼음 위에서 연을 날릴래요! 나무 하나랑, 등불 켤 등유 하나요.', cost: { wood: 1, oil: 1 }, thanks: { fish: 3 }, done: '해솔이와 밤 연을 날렸다' },
  ],
  intro: (c) => [
    page('ice', 'keeper sailor', '2월이 되자 바다가 소리를 멈추었습니다. ' + (resultOf(c, 1) === 'success' ? '섬 사람들은 이제 아침마다 등대 쪽을 한 번씩 올려다봅니다.' : '지난달을 힘겹게 넘긴 두 사람의 문 앞에, 주민들이 모은 먹을거리가 놓여 있었습니다.')),
    picked(c, 1) === 'open' ? page('lamp', 'keeper sailor', '부표 속 종이에는 한 줄뿐이었습니다. "불빛이 보이면, 돌아가겠습니다." 이름은 번져서 읽을 수 없었습니다.')
      : picked(c, 1) === 'show' ? page('hearth', 'v1 v2', '부표를 본 어른들은 서로 눈을 피했습니다. 복순할매는 국을 푸다 말고 한참 서 있었지요. "그런 건 도로 바다에 띄우는 거야."')
        : page('lamp', 'keeper v3', '창가의 유리 부표는 밤이면 등대 불빛을 받아 초록으로 빛났습니다. 해솔이는 그걸 "작은 달"이라고 불렀습니다.'),
    page('ice', 'v5', `그날부터 밤마다 ${placeOf(c, 1)} 너머에서 종소리가 들렸습니다. 얼음이 우는 소리 사이로, 딸랑, 딸랑.`, 'jingle'),
  ],
  events: [
    { round: 3, pages: () => [page('ice', 'v5 sailor', '종소리의 주인은 염소였습니다. 얼음 끝에 서서 바다만 보고 있네요. 불러도 돌아보지 않다가, 등대가 켜지자 천천히 걸어 돌아왔습니다.', 'jingle')] },
    { round: 6, pages: () => [page('hill', 'v5 keeper', '염소 구름이의 목에 걸린 종에서 닳은 글자를 보았습니다. 두 글자, "여울". 섬에 그런 이름을 가진 사람은 없습니다.', 'jingle')] },
  ],
  outcome: (c, r) => [
    r === 'success' ? page('dock', 'keeper sailor v2 v3', '밀려온 얼음이 돌둑 앞에서 멈추었습니다. 곰솔아재가 맨 윗돌을 툭툭 두드렸지요. "이만하면, 봄까지 버티겠군."', 'pick')
      : r === 'partial' ? page('ice', 'keeper sailor v2', '돌둑도 불빛도 다 이어 놓지는 못했습니다. 곰솔아재는 말없이 와서 돌 하나를 얹고 갔습니다. 다음 날에도 하나, 그다음 날에도.', 'pick')
        : page('storm', 'keeper sailor v5', '가장 추운 밤, 난로가 꺼졌습니다. 염소 구름이가 문을 밀고 들어와 두 사람 사이에 누웠지요. 셋은 그렇게 아침을 기다렸습니다.', 'jingle'),
    page('hill', 'v5 keeper sailor', scars(c) ? '부서진 곳마다 고드름이 자랐습니다. 그 아래에서 종소리가 납니다. 이제는 어디서 나는지 아는 소리입니다.' : '얼음이 풀리는 소리가 종소리와 섞입니다. 이제는 어디서 나는지 아는 소리입니다.', 'jingle'),
  ],
  choice: {
    question: '종에 새겨진 이름을 어떻게 할까요?',
    options: [
      { id: 'ask', label: '어른들에게 묻는다', hint: '피하더라도 물어야 한다', gift: { oil: 1 }, bond: 'v2' },
      { id: 'silent', label: '못 본 척 기다린다', hint: '말하고 싶을 때가 올 것이다', gift: { fish: 1 }, bond: 'v1' },
      { id: 'polish', label: '종을 깨끗이 닦아 준다', hint: '누구나 읽을 수 있게', gift: { stone: 1 }, bond: 'v5' },
    ],
  },
  spot: { id: 'p2', text: '염소 구름이가 밤마다 바다를 보던 언덕입니다. 이곳을 뭐라고 부를까요?' },
  diary: (c, r) => [
    r === 'success' ? '바다가 얼었고, 우리는 얼지 않았다. 돌둑의 돌마다 누가 날랐는지 다 기억난다.'
      : r === 'partial' ? '얼음 앞에서 자주 빈손이었다. 그래도 아침마다 돌둑에 돌이 하나씩 늘어 있었다.'
        : '난로가 꺼진 밤, 염소의 등이 그렇게 따뜻한 줄 처음 알았다.',
    bond(c, 'v5') > 0 ? '염소 구름이가 등대 문 앞에서 잔다. 종소리가 가까워졌다.' : '종소리는 오늘도 멀리서 들린다. 무엇을 기다리는지 묻고 싶다.',
  ],
};
