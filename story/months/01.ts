import type { MonthStory } from '../../src/game/types';
import { bond, page, scars } from '../kit';

export const january: MonthStory = {
  month: 1, title: '불을 켜는 사람들', season: '한겨울',
  start: { wood: 2, stone: 1, fish: 4, oil: 3 }, relief: {},
  storms: { min: 2, max: 2, from: 5 },
  sky: { clear: 3, cloud: 3, snow: 4, wind: 2 },
  rule: null,
  opens: ['dryer', 'workshop', 'shelter'],
  goals: [
    { t: 'deposit', res: 'stone', n: 12, prop: 'footing', text: '낡은 등대 손보기' },
    { t: 'deposit', res: 'oil', n: 10, prop: 'tank', text: '낡은 등대 손보기' },
    { t: 'stand', n: 3, text: '달이 끝날 때 멀쩡한 건물 3채' },
  ],
  folk: ['v1', 'v2', 'v3'],
  requests: [
    { id: 'r1-soup', by: 'v1', text: '국솥은 큰데 넣을 게 없어. 생선 두 마리만 다오.', cost: { fish: 2 }, thanks: { oil: 1, stone: 1 }, done: '복순할매의 국솥을 채워 주었다' },
    { id: 'r1-door', by: 'v1', text: '문짝이 밤새 덜컹거려 잠을 못 자겠어. 나무 두 개면 돼.', cost: { wood: 2 }, thanks: { fish: 2 }, done: '복순할매의 문짝을 고쳐 주었다' },
    { id: 'r1-chimney', by: 'v2', text: '굴뚝에 금이 갔네. 돌 두 개만 얹으면 겨울은 나겠어.', cost: { stone: 2 }, thanks: { oil: 1 }, done: '곰솔아재의 굴뚝을 메워 주었다' },
    { id: 'r1-sled', by: 'v3', text: '언덕에서 탈 썰매를 만들고 싶어요! 나무 두 개랑 돌 하나요.', cost: { wood: 2, stone: 1 }, thanks: { fish: 2 }, done: '해솔이의 썰매를 함께 만들었다' },
    { id: 'r1-lamp', by: 'v3', text: '밤에 책 읽을 등불이 꺼졌어요. 등유 하나만 나눠 주세요.', cost: { oil: 1 }, thanks: { fish: 2 }, done: '해솔이의 등불을 다시 밝혔다' },
  ],
  intro: () => [
    page('sea', 'keeper sailor', '한 해의 첫날, 작은 배 한 척이 달무리섬에 닿았습니다. 짐은 가방 두 개와 등대 열쇠 하나뿐이었지요.'),
    page('dock', 'v1 v2 v3', '"등대지기가 왔다고?" 선착장에 나온 사람은 셋이었습니다. 열두 해 동안, 이 섬의 등대는 한 번도 켜진 적이 없었습니다.'),
    page('lamp', 'keeper sailor', '등실에는 낡은 일지가 놓여 있었습니다. 마지막 장은 누군가 조심스럽게 뜯어 갔고요. 두 사람은 새 장을 펴고 적었습니다. "1월. 불을 켠다."', 'page'),
  ],
  events: [
    { round: 3, pages: () => [page('village', 'v2 keeper', '"저 불, 정말 켤 건가?" 곰솔아재가 등대 쪽을 보지 않은 채 물었습니다. 그러고는 대답도 듣지 않고 톱을 빌려주었지요.', 'saw')] },
    { round: 6, pages: () => [page('shore', 'v3 sailor', '해솔이가 바닷가에서 둥근 유리 부표를 주웠습니다. 속에 돌돌 말린 종이가 비칩니다. "이거, 어디서 온 걸까요?"', 'splash')] },
  ],
  outcome: (c, r) => [
    r === 'success' ? page('village', 'keeper sailor v1 v2 v3', '1월의 마지막 저녁, 굴뚝마다 연기가 올랐습니다. 복순할매는 국그릇 두 개를 더 꺼냈습니다. "거기 섰지 말고 앉아. 식는다."')
      : r === 'partial' ? page('hearth', 'keeper sailor v1', '하고 싶던 일을 다 하지는 못했습니다. 그래도 복순할매가 문을 두드렸지요. "처음 겨울은 다 그래. 이거나 먹고 자."', 'door')
        : page('storm', 'keeper sailor', '불씨도 말도 바닥난 밤이었습니다. 두 사람이 짐을 싸려 할 때, 문 앞에 누가 두고 간 장작 한 단이 있었습니다. 쪽지에는 "봄까지만 있어 봐."', 'put'),
    page('lamp', 'keeper sailor', scars(c) ? '창밖으로 부서진 지붕이 보였습니다. 그 자리에도 눈은 똑같이 내려앉았습니다. 창가에는 유리 부표가 놓여 있고요.' : '눈 덮인 지붕들이 가만히 빛났습니다. 창가에는 해솔이가 맡기고 간 유리 부표가 놓여 있습니다.', 'match'),
  ],
  choice: {
    question: '유리 부표 속 종이를 어떻게 할까요?',
    options: [
      { id: 'open', label: '마개를 열어 본다', hint: '지금 알고 싶다', gift: { oil: 1 } },
      { id: 'window', label: '창가에 그대로 둔다', hint: '주인이 찾아올지도 모른다', gift: { fish: 1 }, bond: 'v3' },
      { id: 'show', label: '주민들에게 보여 준다', hint: '아는 사람이 있을 것이다', gift: { wood: 1 }, bond: 'v1' },
    ],
  },
  spot: { id: 'p1', text: '부표가 떠밀려 온 작은 바닷가입니다. 아직 이름이 없대요. 이곳을 뭐라고 부를까요?' },
  diary: (c, r) => [
    r === 'success' ? '열두 해 만에 등대에 불이 들어왔다. 섬 사람들은 아무 말도 하지 않았지만, 그날 밤 아무도 덧창을 닫지 않았다.'
      : r === 'partial' ? '서툰 첫 달이었다. 못다 한 일이 남았지만, 등대에는 불이 들어왔다.'
        : '1월은 우리보다 힘이 셌다. 그래도 떠나지 않기로 했다. 문 앞의 장작은 따뜻했다.',
    bond(c, 'v3') > 0 ? '해솔이는 날마다 등대 계단을 세러 온다. 아직 한 번도 같은 수가 나온 적이 없다.' : '해솔이가 멀리서 손을 흔들다가, 눈이 마주치면 숨는다.',
  ],
};
