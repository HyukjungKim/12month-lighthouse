import type { MonthStory } from '../../src/game/types';
import { bond, page, picked, placeOf, resultOf, scars } from '../kit';

export const march: MonthStory = {
  month: 3, title: '안개 속의 손님', season: '이른 봄',
  start: { wood: 2, stone: 1, fish: 2, oil: 2 }, relief: { wood: 1, stone: 1, fish: 2, oil: 1 },
  storms: { min: 3, max: 4, from: 2 },
  sky: { clear: 2, cloud: 2, fog: 5, rain: 2 },
  rule: { id: 'fog', title: '봄 안개', text: '안개 낀 라운드에는 교역으로 1개를 덜 받아요. 그 라운드에 등대를 먼저 켜 두면 그대로 받아요.' },
  opens: ['belfry', 'smithy'],
  goals: [
    { t: 'deposit', res: 'wood', n: 38, prop: 'boardwalk', text: '언덕까지 등불길 놓기' },
    { t: 'deposit', res: 'oil', n: 22, prop: 'lanterns', text: '언덕까지 등불길 놓기' },
    { t: 'guard', n: 3, text: '폭풍에서 섬을 3번 지키기' },
  ],
  folk: ['v1', 'v2', 'v3', 'v4', 'v5'],
  requests: [
    { id: 'r3-greens', by: 'v1', text: '봄나물 무칠 건데 생선도 있어야 밥상이지. 세 마리 다오.', cost: { fish: 3 }, thanks: { oil: 2 }, done: '복순할매와 봄 밥상을 차렸다' },
    { id: 'r3-shelf', by: 'v4', text: '섬의 기록을 꽂을 책장이 필요해요. 나무 셋이면 충분합니다.', cost: { wood: 3 }, thanks: { oil: 2 }, done: '미리내 선생의 책장을 짜 주었다' },
    { id: 'r3-night', by: 'v4', text: '밤새 옮겨 적을 것이 있어요. 등유 둘을 빌려주시겠어요?', cost: { oil: 2 }, thanks: { fish: 3 }, done: '미리내 선생의 밤을 밝혀 주었다' },
    { id: 'r3-wall', by: 'v2', text: '눈 녹은 물에 돌담이 내려앉았네. 돌 셋이면 다시 세우겠어.', cost: { stone: 3 }, thanks: { fish: 2, oil: 1 }, done: '곰솔아재와 돌담을 세웠다' },
    { id: 'r3-raft', by: 'v3', text: '웅덩이에 띄울 뗏목이요! 나무 둘이랑 돌 하나면 돼요.', cost: { wood: 2, stone: 1 }, thanks: { fish: 3 }, done: '해솔이의 뗏목을 띄웠다' },
    { id: 'r3-goat', by: 'v5', text: '염소 구름이가 새싹 대신 문패를 씹고 있어요. 나무 하나와 돌 둘로 울타리를 쳐 주세요.', cost: { wood: 1, stone: 2 }, thanks: { oil: 2 }, done: '염소 구름이의 울타리를 쳤다' },
  ],
  intro: (c) => [
    page('fog', 'keeper sailor', '얼음이 녹은 자리에 안개가 들어섰습니다. ' + (resultOf(c, 2) === 'success' ? '돌둑이 얼음을 막아 준 덕에 모두 무사히 겨울을 났습니다.' : '지난달의 빈자리는 이웃들이 조금씩 나누어 채워 주었습니다.')),
    page('dock', 'v4 keeper', '첫 배를 타고 미리내 선생이 돌아왔습니다. 섬의 기록을 맡은 사람이라고 했지요. ' + (picked(c, 2) === 'ask' ? '"그 이름을 물으셨다고요." 선생은 가방을 꼭 안았습니다. "조금만, 시간을 주세요."' : picked(c, 2) === 'polish' ? '선생은 염소의 반짝이는 종 앞에서 걸음을 멈추고, 오래 고개를 숙였습니다.' : '선생은 등대 불빛을 보더니 안경을 벗어 닦았습니다. "정말 켜졌네요. 편지로는 안 믿었어요."')),
    page('fog', 'sailor', `안개가 짙은 새벽, ${placeOf(c, 2)}에서 바라본 바다에 배 그림자 하나가 떠 있었습니다. 노 젓는 소리는 들리지 않았습니다.`),
  ],
  events: [
    { round: 3, pages: () => [page('boat', 'sailor keeper', '불빛을 따라 들어온 건 빈 나룻배였습니다. 그런데 노는 새로 깎은 것이고, 바닥에는 등유 한 통이 단단히 묶여 있었습니다.', 'creak')] },
    { round: 6, pages: () => [page('boat', 'v2 v4', '곰솔아재가 뱃머리를 쓰다듬다가 손을 멈추었습니다. "이 매듭은…" 미리내 선생이 고개를 저었고, 두 사람은 더 말하지 않았습니다.', 'creak')] },
  ],
  outcome: (c, r) => [
    r === 'success' ? page('hill', 'keeper sailor v1 v3 v4', '언덕까지 나뭇길이 이어졌습니다. 복순할매가 열두 해 만에 등대 앞까지 올라왔지요. "여기가 이렇게 가까웠나."')
      : r === 'partial' ? page('fog', 'keeper sailor v4', '안개에 묻혀 끝내지 못한 일들이 남았습니다. 미리내 선생이 등불을 들고 와 곁에 섰습니다. "혼자 켜는 불보다는, 둘이 낫죠. 셋은 더 낫고요."')
        : page('storm', 'keeper sailor v1', '안개 속에서 길을 잃은 저녁, 복순할매가 솥뚜껑을 두드려 두 사람을 불렀습니다. 그 소리를 따라 모두가 모였습니다.', 'clang'),
    page('boat', 'keeper sailor', scars(c) ? '부서진 자리 곁에서 새싹이 올라왔습니다. 빈 나룻배는 물결에 맞추어 가만히 고개를 끄덕입니다.' : '섬에 첫 새싹이 올라왔습니다. 빈 나룻배는 물결에 맞추어 가만히 고개를 끄덕입니다.', 'creak'),
  ],
  choice: {
    question: '주인 없는 나룻배를 어떻게 할까요?',
    options: [
      { id: 'keep', label: '선착장에 묶어 둔다', hint: '주인이 오면 돌려준다', gift: { oil: 1 }, bond: 'v4' },
      { id: 'float', label: '불빛 닿는 곳에 띄운다', hint: '돌아갈 길을 남겨 둔다', gift: { fish: 1 }, bond: 'v5' },
      { id: 'mend', label: '고쳐서 우리가 쓴다', hint: '섬에는 배가 더 필요하다', gift: { wood: 1 }, bond: 'v2' },
    ],
  },
  spot: { id: 'p3', text: '빈 나룻배가 들어온 조용한 물굽이입니다. 이곳을 뭐라고 부를까요?' },
  diary: (c, r) => [
    r === 'success' ? '안개가 짙을수록 불빛은 크게 번졌다. 나뭇길 끝에서 다 같이 바다를 보았다.'
      : r === 'partial' ? '안개 때문에 자주 길을 돌아갔다. 돌아간 길에서 만난 얼굴들이 있었다.'
        : '길을 잃었고, 솥뚜껑 소리가 우리를 찾았다. 그 소리를 오래 기억할 것이다.',
    bond(c, 'v4') > 0 ? '미리내 선생이 우리 일지를 빌려 갔다. "이번에는 한 장도 빠지지 않게 할게요."' : '빈 배는 아무 말이 없다. 새로 깎은 노에서 나무 냄새가 났다.',
  ],
};
