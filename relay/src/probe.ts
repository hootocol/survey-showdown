/**
 * The relay's test page (PLAN Phase 10): a laptop starts a room, two phones
 * scan in and tap, and each screen shows who got there first and how long a
 * message takes there and back. No game: it checks the relay on real Wi-Fi.
 */
export const PROBE_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<title>Buzzer test</title>
<style>
  :root { color-scheme: dark; font-family: system-ui, sans-serif; }
  body { margin: 0; background: #14161f; color: #f4f4f6; }
  main { max-width: 40rem; margin: 0 auto; padding: 1.5rem; }
  h1 { font-size: 1.6rem; margin: 0 0 1rem; }
  button { font: inherit; font-size: 1.2rem; padding: 0.8rem 1.4rem; border-radius: 0.6rem;
    border: 0; background: #ffd86b; color: #14161f; font-weight: 700; cursor: pointer; }
  .row { display: flex; gap: 1rem; flex-wrap: wrap; margin: 1rem 0; }
  .note { color: #b9bccb; }
  .qr { background: #fff; padding: 1rem; width: 14rem; border-radius: 0.6rem; }
  .qr img { width: 100%; display: block; }
  ol { padding-left: 1.4rem; font-size: 1.2rem; }
  #pad { position: fixed; inset: 0; display: grid; place-items: center; text-align: center;
    font-size: 2.4rem; font-weight: 800; user-select: none; -webkit-user-select: none;
    touch-action: manipulation; padding: 1.5rem; }
  #pad small { display: block; font-size: 1.1rem; font-weight: 400; margin-top: 1rem; }
  .fam-A { background: #2f6fde; } .fam-B { background: #e0702f; }
  .dim { filter: saturate(0.25) brightness(0.6); }
</style>
</head>
<body>
<main id="app"></main>
<script>
const app = document.getElementById('app')
const params = new URLSearchParams(location.search)
let roomId = params.get('room')
const wsBase = location.origin.replace(/^http/, 'ws') + '/room/'
const rand = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join('')
let state = null, rtt = null, ws = null, role = null, family = null, arms = 0, lastPress = 0

function connect(url, onOpen) {
  ws = new WebSocket(url())
  ws.onopen = onOpen
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.t === 'state') { state = m; draw() }
    if (m.t === 'pong') { rtt = Math.round(performance.now() - m.n); draw() }
  }
  ws.onclose = () => { state = null; draw(); setTimeout(() => connect(url, onOpen), 1000) }
}
const send = (m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m))
setInterval(() => send({ t: 'ping', n: performance.now() }), 2000)
// Anything from the room or the address goes into the page as text.
const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';')
const names = () => state ? { A: esc(state.names.A), B: esc(state.names.B) } : { A: 'Family A', B: 'Family B' }

function draw() {
  if (role === 'host') return drawHost()
  if (role === 'phone') return drawPhone()
}

function drawHost() {
  const link = location.origin + '/?room=' + encodeURIComponent(roomId)
  const s = state
  const presses = s ? s.presses.map((p, i) => '<li>' + names()[p.family] + ' at ' + p.ms + ' ms' + (i ? ' (' + (p.ms - s.presses[0].ms) + ' ms after)' : '') + '</li>').join('') : ''
  app.innerHTML = '<h1>Buzzer test: the laptop</h1>' +
    '<p class="note">Scan this with each phone, then pick a family on it.</p>' +
    '<div class="qr"><img alt="QR code for the phones" src="/qr?text=' + encodeURIComponent(link) + '"></div>' +
    '<p class="note">' + esc(link) + '</p>' +
    '<p>' + (s ? 'Phones here: ' + names().A + ' ' + s.phones.A + ', ' + names().B + ' ' + s.phones.B : 'Connecting…') +
    (rtt !== null ? '. There and back: ' + rtt + ' ms' : '') + '</p>' +
    '<div class="row"><button id="arm">Turn the buttons on</button><button id="off">Turn them off</button></div>' +
    '<p>' + (!s ? '' : s.live ? 'Buttons on: waiting for a press.' : s.winner ? names()[s.winner] + ' got there first.' : 'Buttons off: a press now is ignored.') + '</p>' +
    '<ol>' + presses + '</ol>'
  document.getElementById('arm').onclick = () => send({ t: 'arm', id: 'test-' + ++arms })
  document.getElementById('off').onclick = () => send({ t: 'disarm' })
}

function drawPhone() {
  if (!family) {
    app.innerHTML = '<h1>Buzzer test: a phone</h1><p>Which family is this phone for?</p>' +
      '<div class="row"><button id="fa">' + names().A + '</button><button id="fb">' + names().B + '</button></div>'
    document.getElementById('fa').onclick = () => pick('A')
    document.getElementById('fb').onclick = () => pick('B')
    return
  }
  const s = state
  let text = 'Connecting…'
  if (s && !s.host) text = 'Waiting for the laptop'
  else if (s && s.live) text = 'Press!'
  else if (s && s.winner === family) text = 'You were first!'
  else if (s && s.winner) text = names()[s.winner] + ' got there first'
  else if (s) text = 'Wait for the question'
  const mine = s && s.presses.find((p) => p.family === family)
  app.innerHTML = '<div id="pad" class="fam-' + family + (s && s.live ? '' : ' dim') + '"><div>' + names()[family] + '<br>' + text +
    '<small>' + (mine ? 'Your press arrived ' + mine.ms + ' ms after the buttons went on. ' : '') +
    (rtt !== null ? 'There and back: ' + rtt + ' ms' : '') + '</small></div></div>'
  document.getElementById('pad').onpointerdown = () => { lastPress = performance.now(); send({ t: 'press' }) }
}

function pick(f) {
  family = f
  localStorage.setItem('buzz-test-family', f)
  send({ t: 'join', family: f })
  keepAwake()
  draw()
}
function keepAwake() {
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {})
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && family) keepAwake() })

if (roomId) {
  role = 'phone'
  family = localStorage.getItem('buzz-test-family')
  connect(() => wsBase + roomId + '?role=phone' + (family ? '&family=' + family : ''), draw)
  draw()
} else {
  app.innerHTML = '<h1>Buzzer test</h1><p>Open this on the laptop, then scan in with two phones.</p><button id="go">Start a test room</button>'
  document.getElementById('go').onclick = () => {
    role = 'host'
    const id = sessionStorage.getItem('buzz-test-room') || rand(22)
    const key = sessionStorage.getItem('buzz-test-key') || rand(32)
    sessionStorage.setItem('buzz-test-room', id)
    sessionStorage.setItem('buzz-test-key', key)
    history.replaceState(null, '', '/')
    roomId = id
    connect(() => wsBase + id + '?role=host&key=' + key, () => draw())
    drawHost()
  }
}
</script>
</body>
</html>
`
