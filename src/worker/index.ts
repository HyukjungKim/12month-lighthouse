import { NewerSave, decode } from '../game/save';
import { Room } from './room';

export { Room };
export interface Env { ROOMS: DurableObjectNamespace<Room>; ASSETS: Fetcher }

// 방 번호 만들기와 접속 길은 paint-what-you-say와 landing-airport에서 복사해 고쳤다.
const random = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const fail = (message: string, status: number) => Response.json({ error: message }, { status });

async function open(env: Env, code?: string, solo = false): Promise<Response> {
  let campaign = null;
  if (code !== undefined) {
    try { campaign = await decode(code); } catch (e) {
      return fail(e instanceof NewerSave || (e instanceof Error && /[가-힣]/.test(e.message)) ? (e as Error).message : '복구 코드를 읽을 수 없어요', 400);
    }
  }
  for (let i = 0; i < 12; i++) {
    const room = String(100000 + random(900000));
    const token = await env.ROOMS.getByName(room).create(room, campaign, solo);
    if (token !== null) return Response.json({ code: room, token: token || undefined });
  }
  return fail('방을 만들지 못했어요. 다시 눌러 주세요', 503);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/rooms' && request.method === 'POST') return open(env);
    if (pathname === '/api/solo' && request.method === 'POST') return open(env, undefined, true);
    if (pathname === '/api/restore' && request.method === 'POST') {
      const text = await request.text();
      return text.length > 300_000 ? fail('복구 코드가 너무 커요', 413) : open(env, text);
    }
    const socket = pathname.match(/^\/api\/rooms\/([1-9]\d{5})\/ws$/);
    if (socket) {
      if (request.headers.get('Upgrade') !== 'websocket') return fail('잘못된 요청이에요', 426);
      return env.ROOMS.getByName(socket[1]).fetch(request);
    }
    if (pathname.startsWith('/api/')) return fail('없는 주소예요', 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
