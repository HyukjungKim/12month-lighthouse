import { DurableObject } from 'cloudflare:workers';
import { act, newCampaign, Refusal, SAVE_VERSION, wake } from '../game/engine';
import { actAlone } from '../game/solo';
import { encode, migrate, NewerSave } from '../game/save';
import type { Campaign } from '../game/types';
import { viewFor } from '../game/view';
import { CLOSE_REFUSED, CLOSE_REPLACED, NETWORK, PING, PONG, type ClientMessage, type RefuseReason, type ServerMessage } from '../shared/protocol';
import type { Action } from '../shared/types';
import type { Env } from './index';

/** 한 자리에 자리표를 여러 개 둔다. 폰을 바꿔도 예전 폰의 자리를 빼앗지 않는다. */
interface Seat { tokens: string[] }
interface Saved { code: string; seats: [Seat, Seat]; c: Campaign; touchedAt: number; /** 연습 섬에서 지금 맡은 역할 */ hand?: 0 | 1 }
/** 소켓마다 붙여 두는 정보. 객체가 잠들었다 깨어나도 남는다. */
interface Tag { token: string | null; waiting: boolean; since: number }
const seed = () => crypto.getRandomValues(new Int32Array(1))[0];

/**
 * 방 하나 = 객체 하나. 접속 처리는 paint-what-you-say에서 복사해 고쳤다.
 * 몇 달 뒤에도 이어 하는 게임이라 오래된 방을 지우는 코드는 일부러 넣지 않았다.
 */
export class Room extends DurableObject<Env> {
  private saved: Saved | null = null;
  private newer = false;
  private shown = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      const raw = await ctx.storage.get<Saved>('room');
      if (!raw) return;
      try {
        if (raw.c.v !== SAVE_VERSION) await ctx.storage.put(`before-v${raw.c.v}`, raw);
        this.saved = { ...raw, c: migrate(raw.c) as Campaign };
        if (wake(this.saved.c) || raw.c.v !== SAVE_VERSION) await this.save();
      } catch (e) {
        // 새 버전의 저장을 옛 코드가 덮어쓰지 않게 그대로 둔다.
        if (!(e instanceof NewerSave)) throw e;
        this.newer = true;
      }
    });
  }

  /** 비어 있는 번호면 방을 만든다. 새 방은 첫 자리표를, 불러온 방은 빈 글자를 돌려준다. */
  async create(code: string, campaign: Campaign | null, solo = false): Promise<string | null> {
    if (this.saved || this.newer) return null;
    this.saved = { code, seats: [{ tokens: [] }, { tokens: [] }], c: campaign ?? newCampaign(seed(), solo), touchedAt: Date.now() };
    wake(this.saved.c);
    if (solo) act(this.saved.c, 0, { t: 'start' });
    const token = campaign && !campaign.solo ? '' : this.addToken(0);
    await this.save();
    return token;
  }

  async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.tag(server, { token: null, waiting: false, since: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > 4_000) return;
    let message: ClientMessage;
    try { message = JSON.parse(raw); } catch { return; }
    if (!message || typeof message !== 'object') return;
    if (message.t === 'join') return this.join(ws, message.token, message.seat);

    const seat = this.seatOf(ws);
    if (seat === null || !this.saved) return;
    this.tag(ws, { ...this.tagOf(ws), since: Date.now() });
    if (message.t === 'admit') return this.admit((1 - seat) as 0 | 1, message.ok === true);
    if (message.t === 'backup') return this.send(ws, { t: 'backup', code: await encode(this.saved.c) });
    if (message.t === 'hand') {
      if (!this.saved.c.solo || (message.seat !== 0 && message.seat !== 1)) return;
      this.saved.hand = message.seat;
      await this.save();
      return this.tell();
    }
    if (message.t !== 'act' || !message.action || typeof message.action !== 'object') return;
    // 두 번 눌렀거나 늦게 도착한 행동에는 지금 상태만 다시 알려 준다.
    // 역할을 바꾸는 사이에 누른 행동은 다른 역할이 하지 않는다. (seat가 없으면 예전 화면)
    if (message.seq !== this.saved.c.seq[seat] || (message.seat !== undefined && message.seat !== seat)) return this.tell(ws);
    try {
      const next = structuredClone(this.saved.c);
      let hand = this.saved.hand;
      if (next.solo) hand = actAlone(next, seat, message.action);
      else this.apply(next, seat, message.action);
      next.seq[message.action.t === 'swap' ? 1 - seat : seat]++;
      this.saved.c = next; this.saved.hand = hand;
      this.saved.touchedAt = Date.now();
      await this.save();
      this.tell();
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      this.send(ws, { t: 'error', message: e.message });
      this.tell(ws);
    }
  }

  private apply(c: Campaign, seat: 0 | 1, action: Action): void {
    if (c.phase === 'lobby' && action.t === 'swap') {
      this.saved!.seats.reverse();
      c.names.reverse(); c.seq.reverse();
      const plain = ['섬지기', '뱃사람'];
      c.names = c.names.map((n, i) => (plain.includes(n) ? plain[i] : n)) as [string, string];
      return;
    }
    if (action.t === 'start' && !this.presence().every(Boolean)) throw new Refusal('두 사람이 모두 들어와야 시작할 수 있어요');
    act(c, seat, action);
  }

  async webSocketClose(ws: WebSocket): Promise<void> { this.dropped(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { this.dropped(ws); }
  private dropped(ws: WebSocket): void {
    this.tag(ws, { token: null, waiting: false, since: 0 });
    this.tell();
  }

  /** 말없이 끊긴 사람을 상대에게 알리려고, 누가 있는 동안에만 깨어난다. */
  async alarm(): Promise<void> {
    if (!this.saved) return;
    if (this.stamp() !== this.shown) this.tell();
    await this.watch();
  }
  private async watch(): Promise<void> {
    if (this.saved && this.presence().some(Boolean)) await this.ctx.storage.setAlarm(Date.now() + NETWORK.staleMs);
  }

  private addToken(seat: 0 | 1): string {
    const token = crypto.randomUUID(), s = this.saved!.seats[seat];
    s.tokens = [token, ...s.tokens].slice(0, 6);
    return token;
  }

  private async join(ws: WebSocket, token?: string, want?: 0 | 1): Promise<void> {
    if (this.newer) return this.refuse(ws, 'newer');
    if (!this.saved) return this.refuse(ws, 'missing');
    const { seats, c } = this.saved;
    if (this.seatOf(ws) !== null || this.tagOf(ws).waiting) return;
    const known = typeof token === 'string' ? seats.findIndex((s) => s.tokens.includes(token)) : -1;
    if (known >= 0) return this.sit(ws, token!);
    // 연습 섬은 자리가 하나다. 비어 있을 때 번호를 아는 사람이 이어 한다.
    if (c.solo) return this.presence().some(Boolean) ? this.refuse(ws, 'solo') : this.sit(ws, this.addToken(0));
    const online = this.presence(), empty = seats.findIndex((s) => !s.tokens.length) as 0 | 1 | -1;
    const both = seats.every((s) => !s.tokens.length);
    if (empty >= 0 && !both) return this.sit(ws, this.addToken(empty as 0 | 1));
    if (online.every(Boolean)) return this.refuse(ws, 'full');
    if (!online.some(Boolean)) {
      // 아무도 없으면 방 번호를 아는 사람이 자기 자리를 골라 앉는다.
      if (want === 0 || want === 1) return this.sit(ws, this.addToken(want));
      return this.send(ws, { t: 'pick', names: c.names });
    }
    // 한 사람이 있으면 그 사람에게 물어본다.
    if (this.sockets().some((s) => this.tagOf(s).waiting)) return this.refuse(ws, 'full');
    this.tag(ws, { token: null, waiting: true, since: Date.now() });
    this.send(ws, { t: 'waiting' });
    this.tell();
  }

  private async sit(ws: WebSocket, token: string): Promise<void> {
    const seat = this.saved!.seats.find((s) => s.tokens.includes(token))!;
    for (const old of this.sockets()) {
      if (old !== ws && seat.tokens.includes(this.tagOf(old).token ?? '')) {
        this.tag(old, { token: null, waiting: false, since: 0 });
        old.close(CLOSE_REPLACED, 'replaced');
      }
    }
    this.tag(ws, { token, waiting: false, since: Date.now() });
    this.saved!.touchedAt = Date.now();
    this.send(ws, { t: 'joined', token, solo: this.saved!.c.solo });
    await this.save();
    this.tell();
    await this.watch();
  }

  private async admit(seat: 0 | 1, ok: boolean): Promise<void> {
    const ws = this.sockets().find((s) => this.tagOf(s).waiting);
    if (ws && ok && !this.presence()[seat]) return this.sit(ws, this.addToken(seat));
    if (ws) this.refuse(ws, 'denied');
    this.tell();
  }

  private refuse(ws: WebSocket, reason: RefuseReason): void {
    this.send(ws, { t: 'refused', reason });
    this.tag(ws, { token: null, waiting: false, since: 0 });
    ws.close(CLOSE_REFUSED, reason);
  }
  private sockets(): WebSocket[] { return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN); }
  private seatOf(ws: WebSocket): 0 | 1 | null {
    const { token } = this.tagOf(ws);
    const i = token && this.saved ? this.saved.seats.findIndex((s) => s.tokens.includes(token)) : -1;
    if (i >= 0 && this.saved!.c.solo) return this.saved!.hand ?? 0;
    return i < 0 ? null : (i as 0 | 1);
  }
  private presence(): [boolean, boolean] {
    const here: [boolean, boolean] = [false, false];
    for (const ws of this.sockets()) {
      const seat = this.seatOf(ws), heard = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
      if (seat !== null && Date.now() - Math.max(heard, this.tagOf(ws).since) < NETWORK.staleMs) here[seat] = true;
    }
    return here;
  }
  private rejoin(): boolean { return this.sockets().some((s) => this.tagOf(s).waiting); }
  private stamp(): string { return JSON.stringify([this.presence(), this.rejoin()]); }

  /** 각 자리에 맞는 화면을 보낸다. */
  private tell(only?: WebSocket): void {
    if (!this.saved) return;
    this.shown = this.stamp();
    const link = { code: this.saved.code, online: this.saved.c.solo ? ([true, true] as [boolean, boolean]) : this.presence(), joined: this.saved.seats.map((s) => s.tokens.length > 0) as [boolean, boolean], rejoin: this.rejoin() };
    for (const ws of only ? [only] : this.sockets()) {
      const seat = this.seatOf(ws);
      if (seat !== null) this.send(ws, { t: 'view', view: viewFor(this.saved.c, seat, link) });
    }
  }
  private async save(): Promise<void> { await this.ctx.storage.put('room', this.saved!); }
  private send(ws: WebSocket, message: ServerMessage): void {
    try { ws.send(JSON.stringify(message)); } catch { /* 이미 닫힌 연결. 다시 들어오면 최신 화면을 받는다. */ }
  }
  private tag(ws: WebSocket, tag: Tag): void { ws.serializeAttachment(tag); }
  private tagOf(ws: WebSocket): Tag { return (ws.deserializeAttachment() as Tag | null) ?? { token: null, waiting: false, since: 0 }; }
}
