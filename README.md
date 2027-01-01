# 등대섬의 열두 달

둘이 각자 폰으로 접속해, 한 달에 한 판씩 이어 가는 협동 웹게임입니다. 지금은 1월부터 3월까지 할 수 있습니다.

> **스포일러 주의:** `story/` 폴더에는 앞으로의 이야기가 모두 적혀 있습니다. 직접 플레이할 사람은 열지 마세요.

## 실행과 검사

```bash
npm install
npm run dev        # http://localhost:8787
npm test           # 규칙, 500번 이어 하기, 저장과 복구, 비밀 정보
npm run bot        # 월별 성공률 보고
npm run test:e2e   # 브라우저 창 2개로 1월 끝까지 (Playwright 1.63 필요)
node tests/e2e/comfort.mjs  # 뒤로 가기, 연타, 되돌리기, 작은 화면
node tests/e2e/solo.mjs     # 혼자 하는 연습 섬으로 1월 끝까지
node tools/cover.mjs         # 섬 그림을 바꾼 뒤 첫 화면 그림 다시 굽기
node tools/sounds.mjs <폴더>  # 위키미디어 공용의 원본을 받아 소리 다시 만들기 (ffmpeg 필요)
```

## Cloudflare 배포

1. Cloudflare의 **Workers & Pages**에서 새 Worker를 만들며 이 GitHub 저장소를 가져옵니다.
2. Worker 이름은 `12month-lighthouse`로 적습니다. `wrangler.jsonc`의 `name`과 같아야 합니다.
3. 배포 명령은 `npx wrangler deploy`, 운영 브랜치는 `main`으로 둡니다. 빌드 명령은 비워 둡니다.

이후 `main`에 올릴 때마다 자동으로 배포됩니다.

## 구조

| 위치 | 역할 |
|---|---|
| `src/game/` | 규칙, 저장, 봇. 서버와 테스트가 함께 사용 |
| `src/worker/` | 방 만들기와 실시간 접속 (Durable Object 하나가 방 하나) |
| `src/client/` | 화면. 그림은 `art/`에서 코드로 그립니다 |
| `story/` | 이야기와 달마다의 수치. 서버에만 있고 지금 장면만 폰으로 보냅니다 |

방/접속 코드는 `paint-what-you-say`와 `landing-airport`에서 복사해 고쳤습니다.

## 혼자 연습하기

첫 화면의 "혼자 연습하기"는 한 사람이 두 역할을 번갈아 맡는 섬을 만듭니다. 규칙과 이야기는 둘이 할 때와 같고, 상대를 기다리는 일만 `src/game/solo.ts`가 대신합니다. 이어하기 기록은 둘이 하는 섬과 따로 둡니다.

## 소리

소리는 [위키미디어 공용](https://commons.wikimedia.org/)의 퍼블릭 도메인과 CC0 녹음을 자르고 다듬은 것이고, 음악은 [PeriTune](https://peritune.com/)의 CC BY 4.0 곡입니다(PeriTune은 2026년 3월부터 조건이 바뀌었으니 그 전에 공개된 곡만 씁니다). 만든 사람과 원본 링크는 `src/client/sound/credits.json`에 있고, 게임 메뉴의 "소리를 만든 사람들"에도 나옵니다. 소리를 더할 때는 `tools/sounds.mjs`의 목록에 넣어 라이선스를 함께 적습니다.

이야기 장면의 소리는 장면 배경(`SCENES`)이 정하고, 한 장에서 따로 낼 소리는 `story/`에서 `page(..., '소리')`로 적습니다.

배경 소리와 폭풍 장면은 이미 지나간 날씨만 따릅니다. 이번 라운드 날씨는 섬지기의 비밀이라 소리로도 새면 안 됩니다.

## 저장을 지키는 규칙

- 방은 자동으로 지우지 않습니다.
- `wrangler.jsonc`의 `migrations`에 이미 있는 줄은 고치지 않습니다.
- 저장 모양을 바꾸면 `SAVE_VERSION`을 올리고 `src/game/save.ts`의 `STEPS`에 변환을 더합니다. `tests/fixtures`의 견본은 지우지 않습니다.
- 달마다 '말로 전하면 성공률이 확실히 높다'는 테스트를 통과해야 합니다.
- 달을 추가할 때는 `story/index.ts`의 `MONTHS`에 더합니다. 기다리던 방은 저절로 이어집니다.
