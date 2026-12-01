/**
 * The page the classroom PC opens. Plain HTML and a small script, written with
 * textContent only: names come from the class list and are never parsed as
 * markup.
 *
 * It is made for a projector: the whole matrix is scaled to fit the window,
 * the cells are solid colours a washed-out projector still shows, the grade
 * sits under the names, and a short network cut dims the table instead of
 * wiping it.
 */

export const PAGE_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Heimdall · Proyección</title>
<style>
:root{color-scheme:light;font-family:system-ui,sans-serif;background:#fff;color:#1b1f24;
--pass:#15803d;--on-pass:#ffffff;--fail:#b91c1c;--on-fail:#ffffff;--unev:#f59e0b;--on-unev:#1b1f24;--empty:#e5e7eb;--on-empty:#374151;
--stripe:#eef1f5;--ink:#1b1f24;--soft:#374151;--tone-pass:#166534;--tone-fail:#b91c1c;--tone-pending:#92400e;--tone-neutral:#374151}
html{overflow:auto}
[hidden]{display:none!important}
body{margin:0}
#wait{font-size:max(28px,3vw);text-align:center;margin-top:30vh;padding:0 5vw}
#view{padding:.4em .8em;box-sizing:border-box;display:flex;flex-direction:column;gap:.3em;width:max-content;min-width:100%}
#top{display:flex;align-items:center;gap:1em;contain:inline-size;position:sticky;left:.8em;max-width:calc(100vw - 1.6em);box-sizing:border-box}
h1{font-size:1.35em;margin:0;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live{white-space:nowrap;font-size:.9em;font-weight:600;color:var(--ink)}
.live::before{content:'';display:inline-block;width:.7em;height:.7em;border-radius:50%;background:var(--pass);margin-right:.45em;vertical-align:-.05em}
.live.lost{background:var(--unev);color:var(--on-unev);padding:.1em .6em;border-radius:.3em}
.live.lost::before{background:var(--on-unev)}
#view.offline #m{opacity:.35}
#m{border-collapse:separate;border-spacing:0;line-height:1.15;width:100%}
th,td{padding:.02em .2em;text-align:center;vertical-align:middle}
.check{position:sticky;left:0;text-align:left;max-width:42vw;padding:.02em .5em .02em .3em}
tbody tr:nth-child(odd) td{background:#fff}
tbody tr:nth-child(even) td{background:var(--stripe)}
thead{position:sticky;top:0;z-index:1}
thead th{background:#fff;font-weight:700}
thead th.check{z-index:1}
th.name{vertical-align:bottom;padding-bottom:.15em}
#m.vert th.name span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
tr.grade th{border-bottom:.15em solid var(--ink);padding:.15em .2em .2em}
tr.grade th.check{font-size:1.1em}
.d{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.w{color:var(--soft);font-weight:600;margin-left:.3em}
.c{display:block;min-width:1.7em;margin:.03em 0;border-radius:.18em;font-weight:800;line-height:1.2em}
.k{display:inline-block;min-width:1.5em;border-radius:.18em;font-weight:800;text-align:center;margin-right:.3em}
.PASS{background:var(--pass);color:var(--on-pass)}.FAIL{background:var(--fail);color:var(--on-fail)}
.UNEVALUATED{background:var(--unev);color:var(--on-unev)}.EMPTY{background:var(--empty);color:var(--on-empty)}
.g{display:block;font-size:1.5em;font-weight:800;line-height:1.15}
.l{display:block;font-size:.78em;font-weight:600;line-height:1.15}
#m.vert .l{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;margin:.15em auto 0;font-size:.7em}
#m.vert .g{font-size:1.3em}
.pass{color:var(--tone-pass)}.fail{color:var(--tone-fail)}.pending{color:var(--tone-pending)}.neutral{color:var(--tone-neutral)}
#legend{font-size:.85em;color:var(--soft);contain:inline-size;line-height:1.35;position:sticky;left:.8em;max-width:calc(100vw - 1.6em)}
#legend .sep{margin:0 .6em}
#legend .i{white-space:nowrap}
</style></head>
<body><div id="wait">Conectando…</div>
<div id="view" hidden>
<header id="top"><h1 id="title"></h1><span id="live" class="live"></span></header>
<table id="m"></table>
<footer id="legend"><span class="i"><span class="k PASS">✓</span>Correcto</span><span class="sep">·</span><span class="i"><span class="k FAIL">✗</span>Incorrecto</span><span class="sep">·</span><span class="i"><span class="k UNEVALUATED">?</span>Sin evaluar (problema técnico, no cuenta como fallo)</span><span class="sep">·</span><span class="i"><span class="k EMPTY">·</span>Sin dato (aún no hay resultado de esa comprobación)</span></footer>
</div>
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
const EVERY_MS = 2000, TIMEOUT_MS = 5000, LOST_MS = 30000, MIN_PX = 12, MAX_PX = 72
let version = -1, shown = false, failing = false, lastOk = 0, fitTimer = 0
const wait = document.getElementById('wait')
const view = document.getElementById('view')
const table = document.getElementById('m')
const live = document.getElementById('live')
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function two(n) { return (n < 10 ? '0' : '') + n }
function clock(t) { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) }
function waiting(key) { shown = false; failing = false; view.hidden = true; table.replaceChildren(); wait.hidden = false; wait.textContent = TEXT[key] }
function status() {
  view.className = failing ? 'offline' : ''
  live.className = failing ? 'live lost' : 'live'
  live.textContent = failing ? 'Sin conexión con el portátil · reintentando' : 'En directo · actualizado ' + clock(lastOk)
}
function contact() { lastOk = Date.now(); failing = false; if (shown) status() }
function lost() {
  if (shown && Date.now() - lastOk <= LOST_MS) { failing = true; status(); return }
  version = -1; waiting('off')
}
function draw(s) {
  document.getElementById('title').textContent = s.title
  table.replaceChildren()
  const head = el('thead'); const names = el('tr')
  names.append(el('th', 'check', ''))
  for (const st of s.students) { const th = el('th', 'name'); th.append(el('span', '', st.name)); names.append(th) }
  const grades = el('tr', 'grade'); grades.append(el('th', 'check', 'Nota sobre ' + s.max))
  for (const st of s.students) {
    const th = el('th'); th.append(el('span', 'g ' + st.tone, st.grade || '—')); th.append(el('span', 'l ' + st.tone, st.label)); grades.append(th)
  }
  head.append(names, grades); table.append(head)
  const body = el('tbody')
  s.checks.forEach((c, i) => {
    const tr = el('tr'); const td = el('td', 'check'); td.title = c.description
    const d = el('span', 'd', c.description)
    if (c.weight !== 1) d.append(el('span', 'w', '×' + c.weight))
    td.append(d); tr.append(td)
    for (const st of s.students) { const cell = el('td'); cell.append(el('span', 'c ' + st.cells[i], SIGN[st.cells[i]])); tr.append(cell) }
    body.append(tr)
  })
  table.append(body)
  shown = true; wait.hidden = true; view.hidden = false
  status(); fit()
}
// Largest whole font size at which the page needs no scrolling, trying names
// across and names upright; below MIN_PX it stays at MIN_PX and scrolls.
function overflow() { const r = document.documentElement; return Math.max(0, r.scrollWidth - r.clientWidth) + Math.max(0, r.scrollHeight - r.clientHeight) }
function fit() {
  if (!shown) return
  const tries = []
  for (const vert of [false, true]) {
    table.className = vert ? 'vert' : ''
    view.style.fontSize = MIN_PX + 'px'
    const spill = overflow()
    let lo = spill > 0 ? 0 : MIN_PX, hi = MAX_PX
    while (lo && lo < hi) { const mid = Math.ceil((lo + hi) / 2); view.style.fontSize = mid + 'px'; if (overflow() > 0) hi = mid - 1; else lo = mid }
    tries.push({ vert, px: lo, spill })
  }
  const [across, upright] = tries
  let pick = across
  if (!across.px && !upright.px) pick = upright.spill < across.spill ? upright : across
  else if (upright.px > across.px * 1.2) pick = upright
  table.className = pick.vert ? 'vert' : ''
  view.style.fontSize = (pick.px || MIN_PX) + 'px'
}
async function tick() {
  const abort = new AbortController(); const timer = setTimeout(() => abort.abort(), TIMEOUT_MS)
  try {
    const r = await fetch('/state?v=' + version, { credentials: 'same-origin', cache: 'no-store', signal: abort.signal })
    if (r.status === 204) { contact(); return }
    const b = await r.json()
    if (b.state === 'allowed') { version = b.version; contact(); if (b.snapshot) draw(b.snapshot); else waiting('empty') }
    else { version = -1; waiting(Object.hasOwn(TEXT, b.state) ? b.state : 'pending') }
  } catch { lost() } finally { clearTimeout(timer); setTimeout(tick, EVERY_MS) }
}
window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fit, 100) })
setInterval(() => { if (failing && Date.now() - lastOk > LOST_MS) { version = -1; waiting('off') } }, 1000)
tick()
})()`
