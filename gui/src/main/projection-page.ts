/**
 * The page the classroom PC opens. Plain HTML and a small script, written with
 * textContent only: names come from the class list and are never parsed as
 * markup.
 */

export const PAGE_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Heimdall · Proyección</title>
<style>
:root{color-scheme:light;font-family:system-ui,sans-serif;background:#f6f7f9;color:#1b1f24}
body{margin:0;padding:24px}
h1{font-size:28px;margin:0 0 16px}
#wait{font-size:28px;text-align:center;margin-top:20vh}
table{border-collapse:separate;border-spacing:0;font-size:18px;background:#fff;border:1px solid #d5d9de;border-radius:8px}
th,td{padding:6px 8px;border-bottom:1px solid #e6e9ed;text-align:center}
th.check,td.check{text-align:left;max-width:28vw}
thead th{position:sticky;top:0;background:#fff;font-weight:600}
.c{display:inline-block;width:34px;height:30px;line-height:30px;border-radius:5px;font-weight:700}
.PASS{background:#d8f0de;color:#13602b}.FAIL{background:#fbdcdc;color:#9b1c1c}.UNEVALUATED{background:#fdefc8;color:#7a5200}.EMPTY{color:#999}
.g{font-size:22px;font-weight:700}.pass{color:#13602b}.fail{color:#9b1c1c}.pending{color:#7a5200}.neutral{color:#666}
.l{display:block;font-size:12px;font-weight:400;color:#555}
.w{color:#666;font-size:14px;margin-left:6px}
</style></head>
<body><div id="wait">Conectando…</div><div id="view" hidden><h1 id="title"></h1><table id="m"></table></div>
<script src="/app.js"></script></body></html>`

export const PAGE_JS = `(() => {
const SIGN = { PASS: '✓', FAIL: '✗', UNEVALUATED: '?', EMPTY: '·' }
const TEXT = {
  pending: 'Esperando permiso del profesor…',
  rejected: 'El profesor no ha permitido esta conexión.',
  busy: 'Hay demasiadas peticiones pendientes. Inténtalo en un momento.',
  off: 'La proyección está apagada.',
  empty: 'Todavía no hay resultados que mostrar.'
}
let version = -1
const wait = document.getElementById('wait')
const view = document.getElementById('view')
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function waiting(key) { view.hidden = true; wait.hidden = false; wait.textContent = TEXT[key] }
function draw(s) {
  wait.hidden = true; view.hidden = false
  document.getElementById('title').textContent = s.title
  const table = document.getElementById('m'); table.replaceChildren()
  const head = el('thead'); const hr = el('tr'); hr.append(el('th', 'check', 'Comprobación'))
  for (const st of s.students) hr.append(el('th', '', st.name))
  head.append(hr); table.append(head)
  const body = el('tbody')
  s.checks.forEach((c, i) => {
    const tr = el('tr'); const th = el('td', 'check', c.description)
    if (c.weight !== 1) th.append(el('span', 'w', '×' + c.weight))
    tr.append(th)
    for (const st of s.students) { const td = el('td'); td.append(el('span', 'c ' + st.cells[i], SIGN[st.cells[i]])); tr.append(td) }
    body.append(tr)
  })
  const gr = el('tr'); gr.append(el('td', 'check', 'Nota sobre ' + s.max))
  for (const st of s.students) { const td = el('td'); const g = el('span', 'g ' + st.tone, st.grade || '—'); td.append(g); td.append(el('span', 'l', st.label)); gr.append(td) }
  body.append(gr); table.append(body)
}
async function tick() {
  try {
    const r = await fetch('/state?v=' + version, { credentials: 'same-origin', cache: 'no-store' })
    if (r.status === 204) return
    const b = await r.json()
    if (b.state === 'allowed') { version = b.version; if (b.snapshot) draw(b.snapshot); else waiting('empty') }
    else { version = -1; waiting(b.state in TEXT ? b.state : 'pending') }
  } catch { version = -1; waiting('off') }
}
tick(); setInterval(tick, 2000)
})()`
