import type { Res, Weather } from '../../shared/types';

const wrap = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const S = 'stroke="#3a2c36" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
export const RES_ICON: Record<Res, string> = {
  wood: wrap(`<g ${S}><path d="M9 30L31 17L37 27L15 40Z" fill="#a8703f"/><ellipse cx="12" cy="35" rx="5" ry="6" transform="rotate(-30 12 35)" fill="#e3b880"/><path d="M12 22L33 9L38 18L18 30Z" fill="#c08a55"/><ellipse cx="15" cy="26" rx="4.600" ry="5.600" transform="rotate(-30 15 26)" fill="#eecb9a"/></g><ellipse cx="15" cy="26" rx="2" ry="2.600" transform="rotate(-30 15 26)" fill="none" stroke="#a8703f" stroke-width="1.200"/><path d="M23 20L33 14" stroke="#8a5a33" stroke-width="1.300" stroke-linecap="round"/>`),
  stone: wrap(`<g ${S}><path d="M5 36L10 23L20 19L29 26L30 38L8 39Z" fill="#8f94a3"/><path d="M22 38L25 21L34 14L43 24L43 37L33 40Z" fill="#b4b6bd"/></g><path d="M10 23L20 19L23 27L13 29Z" fill="#c6c9d0"/><path d="M25 21L34 14L37 24L29 28Z" fill="#dcdcdc"/>`),
  fish: wrap(`<g ${S}><path d="M4 25Q15 9 33 21L43 12L42 34L33 28Q17 41 4 25Z" fill="#7fb0bd"/><path d="M5 26Q17 37 33 27Q20 31 5 26Z" fill="#e4eee6" stroke="none"/><path d="M18 16Q22 9 28 14L26 18Z" fill="#5f8f9f"/></g><circle cx="12" cy="22.500" r="2" fill="#3a2c36"/><path d="M19 20Q22 25 19 30M25 20Q28 25 25 29" fill="none" stroke="#4f8292" stroke-width="1.500" stroke-linecap="round"/>`),
  oil: wrap(`<g ${S}><path d="M13 18H35L38 41H10Z" fill="#c4523f"/><path d="M28 18H35L38 41H30Z" fill="#9d3f35"/><path d="M17 18V12H31V18" fill="#dfae4f"/><path d="M18 12Q24 4 31 12" fill="none" stroke-width="2.600"/><path d="M36 22Q44 22 43 31" fill="none" stroke-width="2.400"/></g><path d="M24 23Q31 31 24 36Q17 31 24 23Z" fill="#ffe08a"/>`),
};
const cloud = (c: string) => `<path d="M12 29Q4 28 7 21Q9 16 15 18Q17 9 26 11Q33 12 33 19Q42 18 42 25Q42 30 35 29Z" fill="${c}" ${S}/>`;
export const WEATHER_ICON: Record<Weather, string> = {
  clear: wrap(`<circle cx="24" cy="24" r="10" fill="#f5c64f" ${S}/><path d="M24 4V9M24 39V44M4 24H9M39 24H44M10 10L13 13M35 35L38 38M38 10L35 13M13 35L10 38" stroke="#dc9c35" stroke-width="3" stroke-linecap="round"/>`),
  cloud: wrap(`<circle cx="33" cy="14" r="7" fill="#f5c64f"/>${cloud('#dfe5e6')}`),
  wind: wrap(`<path d="M5 18H29Q37 18 36 12Q34 7 29 10M5 26H37Q45 26 44 33Q41 39 36 35M9 34H25Q31 34 30 39Q28 43 24 41" fill="none" stroke="#6f98a5" stroke-width="3.400" stroke-linecap="round"/>`),
  snow: wrap(`${cloud('#e8edf1')}<g stroke="#6f98b5" stroke-width="2.200" stroke-linecap="round"><path d="M14 34V42M10.500 36L17.500 40M17.500 36L10.500 40M31 35V43M27.500 37L34.500 41M34.500 37L27.500 41"/></g>`),
  rain: wrap(`${cloud('#b9c8d0')}<path d="M14 33L11 41M23 33L20 42M32 33L29 41" stroke="#4f88a5" stroke-width="3" stroke-linecap="round"/>`),
  fog: wrap(`${cloud('#ece8da')}<path d="M8 35H36M13 41H42" stroke="#a7b3ae" stroke-width="3.400" stroke-linecap="round"/>`),
  storm: wrap(`${cloud('#5c6784')}<path d="M25 27L17 37H23L20 45L31 33H25L29 27Z" fill="#f5c64f" ${S}/>`),
};
export const WEATHER_NAME: Record<Weather, string> = { clear: '맑음', cloud: '구름', wind: '바람', snow: '눈', rain: '비', fog: '안개', storm: '폭풍' };
export const ICON = {
  hammer: wrap(`<g ${S}><path d="M22 20L10 40L15 43L27 23Z" fill="#c08a55"/><path d="M16 12L33 21L37 14L30 9Q23 5 16 12Z" fill="#8f94a3"/></g>`),
  mend: wrap(`<g ${S}><rect x="8" y="10" width="32" height="28" rx="4" fill="#d9a441"/><rect x="13" y="15" width="22" height="18" rx="2" fill="none" stroke="#fff3d6" stroke-dasharray="3 3"/></g><path d="M18 30L31 17M31 17L35 13" stroke="#3a2c36" stroke-width="2.600" stroke-linecap="round"/>`),
  trade: wrap(`<g ${S}><path d="M7 25H41L37 36H12Z" fill="#3f7478"/><path d="M23 25V6L37 22H23" fill="#f6ead2"/><path d="M20 22V11L10 22Z" fill="#c4523f"/></g><path d="M5 41Q12 37 18 41T31 41T44 41" fill="none" stroke="#6f98a5" stroke-width="2.600" stroke-linecap="round"/>`),
  lamp: wrap(`<g ${S}><path d="M18 20H30L33 43H15Z" fill="#f5ecda"/><path d="M17.300 26H30.700L31.500 33H16.300Z" fill="#c4523f"/><rect x="18" y="11" width="12" height="9" fill="#ffe08a"/><path d="M16 11Q24 1 32 11Z" fill="#c4523f"/></g><path d="M13 15L3 12M13 18L4 21M35 15L45 12M35 18L44 21" stroke="#e8ad35" stroke-width="2.600" stroke-linecap="round"/>`),
  heart: wrap(`<path d="M24 41Q6 29 7 17Q10 7 19 10Q23 12 24 16Q26 11 31 9Q41 8 41 18Q41 30 24 41Z" fill="#d9583f" ${S}/><path d="M13 17Q14 13 18 14" stroke="#ffc9a8" stroke-width="2.600" fill="none" stroke-linecap="round"/>`),
  menu: wrap(`<path d="M10 15H38M10 24H38M10 33H38" stroke="#3a2c36" stroke-width="3.400" stroke-linecap="round"/>`),
};
