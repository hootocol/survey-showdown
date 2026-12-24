/**
 * A WebSocket that never touches the network: every test gets this one (see
 * setup.ts), so nothing reaches the real buzzer relay. A test opens it, feeds it
 * messages from the "relay", and reads what was sent.
 */
export class FakeWebSocket {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSING = 2
  static readonly CLOSED = 3
  static instances: FakeWebSocket[] = []

  readyState = FakeWebSocket.CONNECTING
  sent: unknown[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  onerror: (() => void) | null = null

  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    if (this.readyState !== FakeWebSocket.OPEN) {
      throw new Error('Not open')
    }
    this.sent.push(JSON.parse(data))
  }

  close() {
    this.closeWith(1005)
  }

  private closeWith(code: number) {
    if (this.readyState === FakeWebSocket.CLOSED) return
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.({ code })
  }

  /** The relay accepts the connection. */
  open() {
    this.readyState = FakeWebSocket.OPEN
    this.onopen?.()
  }

  /** A message arrives from the relay. */
  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }

  /** The connection drops, as when a phone locks, or the relay ends it with a code. */
  drop(code = 1006) {
    this.closeWith(code)
  }

  static last(): FakeWebSocket {
    const ws = FakeWebSocket.instances.at(-1)
    if (!ws) throw new Error('No WebSocket was opened')
    return ws
  }

  static reset() {
    FakeWebSocket.instances = []
  }
}
