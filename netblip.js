// TCP proxy on 127.0.0.1:3011 forwarding to HedgeDoc on 127.0.0.1:3010.
//
// Cut mode leaves both TCP connections open and drops every byte in each direction, which
// is what a flaky link looks like to the browser. A clean close will not do: HedgeDoc
// detects that at once and makes the editor read only.
//
// Buttons at http://127.0.0.1:3012/

const net = require('net')
const http = require('http')

let cut = false
const pairs = new Set()

net.createServer((client) => {
  const upstream = net.connect(3010, '127.0.0.1')
  const pair = { client, upstream }
  pairs.add(pair)

  const close = () => {
    client.destroy()
    upstream.destroy()
    pairs.delete(pair)
  }
  for (const s of [client, upstream]) {
    s.on('error', close)
    s.on('close', close)
  }

  client.on('data', (chunk) => { if (!cut) upstream.write(chunk) })
  upstream.on('data', (chunk) => { if (!cut) client.write(chunk) })
}).listen(3011, '127.0.0.1', () => {
  console.log('proxy    http://127.0.0.1:3011 -> http://127.0.0.1:3010')
  console.log('buttons  http://127.0.0.1:3012/')
})

const PAGE = `<!doctype html>
<meta charset="utf-8">
<title>netblip</title>
<style>
  body { font: 16px system-ui, sans-serif; margin: 2rem; }
  button { font-size: 1.2rem; padding: 1rem 2rem; margin-right: 1rem; cursor: pointer; }
  #state { margin-top: 1.5rem; font-size: 1.4rem; font-weight: bold; }
  .up { color: #128a12 }
  .down { color: #b00 }
</style>
<h1>netblip</h1>
<p>Drops packets between the first browser window and HedgeDoc, without closing the
   connection.</p>
<button onclick="go('/cut')">Cut Alice's network</button>
<button onclick="go('/heal')">Restore</button>
<div id="state">...</div>
<script>
  async function go (p) { await fetch(p); refresh() }
  async function refresh () {
    const s = await (await fetch('/state')).json()
    const el = document.getElementById('state')
    el.textContent = s.cut ? 'CUT, packets are being dropped' : 'OK, traffic flowing'
    el.className = s.cut ? 'down' : 'up'
  }
  refresh(); setInterval(refresh, 1000)
</script>
`

http.createServer((req, res) => {
  if (req.url === '/cut') {
    cut = true
    console.log('cut')
    res.end('cut')
  } else if (req.url === '/heal') {
    cut = false
    console.log('restored')
    res.end('restored')
  } else if (req.url === '/state') {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ cut, connections: pairs.size }))
  } else {
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end(PAGE)
  }
}).listen(3012, '127.0.0.1')
