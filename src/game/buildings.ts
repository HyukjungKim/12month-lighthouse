/** 건물 이름과 효과. 이름은 세 글자 이상이어야 한다. 이미 나온 id는 지우지 않는다. */
export const BUILDINGS: Record<string, { name: string; effect: string }> = {
  dryer: { name: '생선 말림막', effect: '라운드 끝에 물고기를 1 덜 먹어요' },
  workshop: { name: '솔바람 목공방', effect: '채집할 때 1개를 더 얻어요' },
  shelter: { name: '모닥불 쉼터', effect: '부탁을 들어주면 희망이 1 올라요' },
  cellar: { name: '등유 갈무리집', effect: '짝수 라운드에는 등유를 쓰지 않아요' },
  pier: { name: '조약돌 선착장', effect: '교역할 때 1개를 더 받아요' },
  belfry: { name: '바람 종탑집', effect: '이달 첫 폭풍을 혼자서도 막아 줘요' },
  smithy: { name: '망치 대장간', effect: '수리할 때 나무가 들지 않아요' },
};
