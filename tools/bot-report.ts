import { CLUMSY, playMonth, USUAL } from '../src/game/bot';
import { newCampaign } from '../src/game/engine';

const RUNS = Number(process.argv[2] ?? 500), BASE = Number(process.argv[3] ?? 20260101);
const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const TARGET = [90, 75, 65];
const run = (skill: typeof USUAL) => {
  const months = TARGET.map(() => ({ ok: 0, collapse: 0, afterFail: [0, 0], afterOk: [0, 0], goals: [0, 0] }));
  let done = 0;
  for (let i = 0; i < RUNS; i++) {
    const c = newCampaign(BASE + i * 7919), rnd = mulberry(BASE + i);
    while (playMonth(c, skill, rnd));
    if (c.diaries.length === TARGET.length && c.phase === 'waiting') done++;
    c.diaries.forEach((d, k) => {
      const ok = d.result === 'success' ? 1 : 0;
      months[k].ok += ok;
      if (d.result === 'collapse') months[k].collapse++;
      if (k) { const p = c.diaries[k - 1].result === 'success' ? months[k].afterOk : months[k].afterFail; p[0] += ok; p[1]++; }
    });
  }
  return { months, done };
};
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');
for (const [label, skill] of [['보통 봇', USUAL], ['말을 다 전하는 봇', { ...USUAL, miss: 0 }], ['말없이 등대를 안 켜는 봇', { ...USUAL, miss: 1 }], ['말없이 늘 등대를 켜는 봇', { ...USUAL, miss: 1, guess: 1 }], ['아주 서툰 봇', CLUMSY]] as const) {
  const { months, done } = run(skill);
  console.log(`\n${label}: ${RUNS}번 중 ${done}번이 3월 끝까지 진행`);
  months.forEach((m, i) => console.log(`  ${i + 1}월 성공 ${pct(m.ok, RUNS)}${skill === USUAL ? ` (목표 ${TARGET[i]}%)` : ''} · 희망 소진 ${pct(m.collapse, RUNS)}${i ? ` · 지난달 성공 뒤 ${pct(...(m.afterOk as [number, number]))}, 실패 뒤 ${pct(...(m.afterFail as [number, number]))}` : ''}`));
}
