import { DurableObject } from 'cloudflare:workers'
import { renderSVG } from 'uqr'
import { allowedOrigin, isRoomId } from './origin'
import { PROBE_PAGE } from './probe'
import type { Client, FamilyId, RoomState } from './room'
import { FAMILIES, handle, newRoom, NOT_HOST_CODE, parseMessage } from './room'

interface Env {
  ROOMS: DurableObjectNamespace<Room>
}

/** A room nobody has used for this long is cleared. */
const IDLE_MS = 2 * 24 * 60 * 60 * 1000
const Tag = { HOST: 'host', PHONE: 'phone' } as const

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const room = url.pathname.match(/^\/room\/([^/]+)$/)
    if (room) {
      if (!isRoomId(room[1])) return new Response('Bad room', { status: 400 })
      if (request.headers.get('Upgrade') !== 'websocket') {
        return new Response('Expected a WebSocket', { status: 426 })
      }
      if (!allowedOrigin(request.headers.get('Origin'), url.origin)) {
        return new Response('Forbidden', { status: 403 })
      }
      return env.ROOMS.getByName(room[1]).fetch(request)
    }
    if (url.pathname === '/qr') {
      const text = url.searchParams.get('text') ?? ''
      if (text.length === 0 || text.length > 300) {
        return new Response('Bad text', { status: 400 })
      }
      return new Response(renderSVG(text), {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'max-age=86400',
        },
      })
    }
    if (url.pathname === '/') {
      return new Response(PROBE_PAGE, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    }
    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>

/** One game's room. The state lives in storage, so it survives hibernation. */
export class Room extends DurableObject<Env> {
  private room: RoomState = newRoom()
  private hostKey: string | null = null

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    void ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<RoomState>('room')) ?? newRoom()
      this.hostKey = (await ctx.storage.get<string>('hostKey')) ?? null
    })
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const role = url.searchParams.get('role')
    let client: Client
    if (role === 'host') {
      // The first host to connect claims the room; only that key can again.
      const key = url.searchParams.get('key') ?? ''
      if (key.length < 16 || key.length > 64)
        return new Response('Bad key', { status: 400 })
      if (this.hostKey === null) {
        this.hostKey = key
        await this.ctx.storage.put('hostKey', key)
      } else if (this.hostKey !== key) {
        // Say so in a way a browser can read (a refused upgrade reads as a
        // plain drop), so the host's laptop makes a new room, not try forever.
        const [socket, server] = Object.values(new WebSocketPair())
        server.accept()
        server.close(NOT_HOST_CODE, "Not this room's host")
        return new Response(null, { status: 101, webSocket: socket })
      }
      client = { role: 'host' }
    } else if (role === 'phone') {
      const family = url.searchParams.get('family')
      client = {
        role: 'phone',
        family: FAMILIES.includes(family as FamilyId)
          ? (family as FamilyId)
          : null,
      }
    } else {
      return new Response('Bad role', { status: 400 })
    }
    const [socket, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server, [
      client.role === 'host' ? Tag.HOST : Tag.PHONE,
    ])
    server.serializeAttachment(client)
    await this.touch()
    this.broadcast()
    return new Response(null, { status: 101, webSocket: socket })
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== 'string') return
    const msg = parseMessage(data)
    if (!msg) return
    const client = ws.deserializeAttachment() as Client
    const hostHere = this.ctx
      .getWebSockets(Tag.HOST)
      .some((s) => s.readyState === WebSocket.OPEN)
    const result = handle(this.room, client, msg, Date.now(), hostHere)
    if (result.join && client.role === 'phone') {
      ws.serializeAttachment({ ...client, family: result.join })
    }
    if (result.state !== this.room) {
      this.room = result.state
      await this.ctx.storage.put('room', this.room)
      await this.touch()
    }
    for (const out of result.out) {
      if (out.msg.t === 'changed') this.broadcast()
      else if (out.to === 'self') ws.send(JSON.stringify(out.msg))
      else this.send(this.ctx.getWebSockets(Tag.HOST), out.msg)
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 ? 1000 : code)
    } catch {
      // Already closed.
    }
    this.broadcast()
  }

  async alarm() {
    await this.ctx.storage.deleteAll()
    this.room = newRoom()
    this.hostKey = null
  }

  private async touch() {
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS)
  }

  /** Everyone's view of the room: names, live or not, who won, who's here. */
  private broadcast() {
    const sockets = this.ctx.getWebSockets()
    const phones = { A: 0, B: 0 }
    let host = false
    for (const ws of sockets) {
      if (ws.readyState !== WebSocket.OPEN) continue
      const client = ws.deserializeAttachment() as Client | null
      if (client?.role === 'host') host = true
      else if (client?.family) phones[client.family]++
    }
    const { names, armed, winner, presses } = this.room
    this.send(sockets, {
      t: 'state',
      names,
      armed,
      live: armed !== null && winner === null,
      winner,
      presses,
      phones,
      host,
    })
  }

  private send(sockets: WebSocket[], msg: unknown) {
    const text = JSON.stringify(msg)
    for (const ws of sockets) {
      try {
        ws.send(text)
      } catch {
        // A socket closing as we send: the close handler tidies up.
      }
    }
  }
}
