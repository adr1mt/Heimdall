/**
 * The page the classroom PC opens. Plain HTML and a small script, written with
 * textContent only: names come from the class list and are never parsed as
 * markup.
 *
 * It is made for a projector: the whole matrix is scaled to fit the window,
 * the cells are solid colours a washed-out projector still shows, the grade
 * sits under the names, and a short network cut dims the table instead of
 * wiping it.
 *
 * It borrows the look of the results matrix in Heimdall GUI: the light theme
 * palette, a bordered card, the OK / ✕ / ? chips and a row highlight on hover,
 * widened here into a cross with its own tooltip. The CSP allows no images, so
 * the brand is the name, not the logo.
 *
 * The header shows exam mode's round clock (#round) beside the live
 * indicator; a long title gives way to it.
 */

export const PAGE_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Heimdall · Proyección</title>
<style>
:root{color-scheme:light;font-family:Inter,system-ui,sans-serif;background:#f9fafb;color:#0f172a;
--bg:#f9fafb;--card:#ffffff;--ink:#0f172a;--soft:#4b5563;--border:#e5e7eb;--secondary:#f3f4f6;--stripe:#f8f9fb;--cross:#e8f0fe;--ring:#156af4;--brand:#0f172a;--on-brand:#e2e5ea;--round:#e8f0fe;--on-round:#1648b8;
--pass:#12823b;--on-pass:#ffffff;--fail:#dc2828;--on-fail:#ffffff;--unev:#f59f0a;--on-unev:#0f172a;--empty:#eceef2;--on-empty:#4b5563;
--tone-pass:#0d6d30;--tone-fail:#a91919;--tone-pending:#955104;--tone-neutral:#374151}
html{overflow:auto;background:var(--bg)}
[hidden]{display:none!important}
body{margin:0;-webkit-font-smoothing:antialiased}
#wait{font-size:max(26px,2.6vw);font-weight:600;color:var(--soft);text-align:center;margin-top:30vh;padding:0 5vw}
#view{padding:.5em .8em .4em;box-sizing:border-box;display:flex;flex-direction:column;gap:.4em;width:max-content;min-width:100%}
#top{display:flex;align-items:center;gap:.7em;contain:inline-size;position:sticky;left:.8em;max-width:calc(100vw - 1.6em);box-sizing:border-box}
.brand{white-space:nowrap;font-size:.8em;font-weight:700;letter-spacing:-.01em;background:var(--brand);color:var(--on-brand);padding:.25em .7em;border-radius:.5em}
h1{font-size:1.3em;font-weight:700;letter-spacing:-.015em;margin:0;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live{white-space:nowrap;font-size:.8em;font-weight:600;color:var(--ink);background:var(--card);border:1px solid var(--border);padding:.2em .75em;border-radius:999px;transition:background-color .15s ease-out,color .15s ease-out}
.live::before{content:'';display:inline-block;width:.6em;height:.6em;border-radius:50%;background:var(--pass);margin-right:.45em;vertical-align:.02em;animation:beat 2s ease-in-out infinite}
.round{white-space:nowrap;font-size:.8em;font-weight:700;font-variant-numeric:tabular-nums;color:var(--on-round);background:var(--round);border:1px solid var(--round);padding:.2em .75em;border-radius:999px}
.live.lost{background:var(--unev);border-color:var(--unev);color:var(--on-unev)}
.live.lost::before{background:var(--on-unev);animation:none}
@keyframes beat{50%{opacity:.35}}
#m{transition:opacity .2s ease-out}
#view.offline #m{opacity:.35}
#m{border-collapse:separate;border-spacing:0;line-height:1.2;width:100%;background:var(--card);border:1px solid var(--border);border-radius:.5rem}
th,td{padding:.1em .2em;text-align:center;vertical-align:middle;border-bottom:1px solid var(--border);transition:background-color .12s ease-out}
.check{position:sticky;left:0;text-align:left;max-width:42vw;padding:.1em .6em .1em .55em;border-right:1px solid var(--border);font-weight:500}
tbody tr:nth-child(odd)>*{background:var(--card)}
tbody tr:nth-child(even)>*{background:var(--stripe)}
tbody tr:last-child>*{border-bottom:0}
tbody tr:last-child>:first-child{border-bottom-left-radius:.5rem}
tbody tr:last-child>:last-child{border-bottom-right-radius:.5rem}
thead{position:sticky;top:0;z-index:2}
thead th{background:var(--card);font-weight:600}
thead tr:first-child>:first-child{border-top-left-radius:.5rem}
thead tr:first-child>:last-child{border-top-right-radius:.5rem}
thead th.check{z-index:1;font-size:.72em;font-weight:500;color:var(--soft);vertical-align:bottom}
th.name{vertical-align:bottom;padding:.3em .2em .25em;cursor:default}
#m.vert th.name span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
tr.grade>*{background:var(--secondary);border-bottom:2px solid var(--border);padding:.2em .2em .25em}
tr.grade th.check{font-size:1em;font-weight:700;color:var(--ink);vertical-align:middle}
.d{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.w{color:var(--soft);font-weight:600;margin-left:.35em}
td{cursor:default}
.c{display:inline-flex;align-items:center;justify-content:center;min-width:2em;height:1.55em;margin:.05em 0;padding:0 .15em;box-sizing:border-box;border-radius:.3em;font-size:.82em;font-weight:700;letter-spacing:.01em;transition:box-shadow .12s ease-out,transform .12s ease-out}
.c.on{box-shadow:0 0 0 .12em var(--card),0 0 0 .28em var(--ring);transform:scale(1.12)}
.k{display:inline-flex;align-items:center;justify-content:center;min-width:2em;height:1.45em;padding:0 .2em;box-sizing:border-box;border-radius:.3em;font-weight:700;font-size:.9em;margin-right:.4em;vertical-align:middle}
.PASS{background:var(--pass);color:var(--on-pass)}.FAIL{background:var(--fail);color:var(--on-fail)}
.UNEVALUATED{background:var(--unev);color:var(--on-unev)}.EMPTY{background:var(--empty);color:var(--on-empty)}
#m tr.hr>*,#m .hc{background:var(--cross)}
#m tr.hr>.check{box-shadow:inset .2em 0 0 var(--ring)}
#m th.name.hc{box-shadow:inset 0 -.2em 0 var(--ring)}
.g{display:block;font-size:1.5em;font-weight:700;line-height:1.1;letter-spacing:-.02em}
.l{display:block;font-size:.72em;font-weight:600;line-height:1.2}
#m.vert .l{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;margin:.15em auto 0;font-size:.68em}
#m.vert .g{font-size:1.3em}
.pass{color:var(--tone-pass)}.fail{color:var(--tone-fail)}.pending{color:var(--tone-pending)}.neutral{color:var(--tone-neutral)}
#legend{font-size:.78em;color:var(--soft);contain:inline-size;line-height:1.6;position:sticky;left:.8em;max-width:calc(100vw - 1.6em)}
#legend .i{white-space:nowrap;margin-right:1.4em;display:inline-block}
#tip{position:fixed;left:0;top:0;z-index:5;pointer-events:none;max-width:min(30em,80vw);box-sizing:border-box;background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:.5rem;box-shadow:0 10px 30px rgba(15,23,42,.2);padding:.55em .8em .6em;font-size:clamp(15px,1.15vw,28px);line-height:1.35;opacity:0;transition:opacity .12s ease-out}
#tip.on{opacity:1}
#tip .tn{display:block;font-weight:700}
#tip .tc{display:block;color:var(--soft);margin:.1em 0 .4em}
#tip .ts{display:block;font-weight:600}
@media (prefers-reduced-motion:reduce){*,::before{transition:none!important;animation:none!important}.c.on{transform:none}}
</style></head>
<body><div id="wait">Conectando…</div>
<div id="view" hidden>
<header id="top"><span class="brand">Heimdall</span><h1 id="title"></h1><span id="round" class="round" hidden></span><span id="live" class="live"></span></header>
<table id="m"></table>
<footer id="legend"><span class="i"><span class="k PASS">OK</span>Correcto</span><span class="i"><span class="k FAIL">✕</span>Incorrecto</span><span class="i"><span class="k UNEVALUATED">?</span>Sin evaluar (problema técnico, no cuenta como fallo)</span><span class="i"><span class="k EMPTY">·</span>Sin dato (aún no hay resultado de esa comprobación)</span></footer>
</div>
<div id="tip" role="tooltip" hidden></div>
<script src="/app.js"></script></body></html>`

export const PAGE_JS = `(() => {
const SIGN = { PASS: 'OK', FAIL: '✕', UNEVALUATED: '?', EMPTY: '·' }
const WORDS = { PASS: 'Correcto', FAIL: 'Incorrecto', UNEVALUATED: 'Sin evaluar (problema técnico, no cuenta como fallo)', EMPTY: 'Sin dato (aún no hay resultado)' }
const TEXT = {
  pending: 'Esperando permiso del profesor…',
  rejected: 'El profesor no ha permitido esta conexión.',
  busy: 'Hay demasiadas peticiones pendientes. Inténtalo en un momento.',
  off: 'La proyección está apagada.',
  empty: 'Todavía no hay resultados que mostrar.'
}
const EVERY_MS = 2000, TIMEOUT_MS = 5000, LOST_MS = 30000, MIN_PX = 12, MAX_PX = 72
let version = -1, shown = false, failing = false, lastOk = 0, fitTimer = 0
let columns = [], hover = null
const wait = document.getElementById('wait')
const view = document.getElementById('view')
const table = document.getElementById('m')
const live = document.getElementById('live')
const roundEl = document.getElementById('round')
let round = null, roundAt = 0
const tip = document.getElementById('tip')
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function two(n) { return (n < 10 ? '0' : '') + n }
function clock(t) { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) }
function waiting(key) { leave(); shown = false; round = null; roundEl.hidden = true; failing = false; view.hidden = true; table.replaceChildren(); columns = []; wait.hidden = false; wait.textContent = TEXT[key] }
function mmss(sec) { return two(Math.floor(sec / 60)) + ':' + two(sec % 60) }
// The laptop sends seconds left, never its clock: the countdown runs on this
// PC's own elapsed time since the answer arrived.
function roundText() {
  if (!round) return ''
  if (round.state === 'running') return round.pass > 0 ? 'Corrigiendo vuelta ' + round.pass + '…' : 'Corrigiendo…'
  if (round.state === 'paused') return 'Examen en pausa'
  if (typeof round.left !== 'number') return ''
  const left = Math.max(0, round.left - Math.floor((Date.now() - roundAt) / 1000))
  return left > 0 ? 'Próxima vuelta en ' + mmss(left) : 'Empieza la vuelta…'
}
function showRound() { const t = shown ? roundText() : ''; roundEl.hidden = !t; roundEl.textContent = t }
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
// Hover: the row, the column and the chip under the pointer light up, and a
// tooltip repeats the cell in words. Everything comes from the snapshot.
function mark(on) {
  if (!hover) return
  if (hover.row) hover.row.classList.toggle('hr', on)
  if (hover.col >= 0) for (const n of columns[hover.col] || []) n.classList.toggle('hc', on)
  if (hover.chip) hover.chip.classList.toggle('on', on)
}
function leave() { mark(false); hover = null; tip.className = ''; tip.hidden = true }
function enter(h) { leave(); hover = h; mark(true) }
function show(anchor, name, check, state) {
  const k = el('span', 'k ' + state, SIGN[state])
  const s = el('span', 'ts'); s.append(k, WORDS[state])
  tip.replaceChildren(el('span', 'tn', name), el('span', 'tc', check), s)
  tip.hidden = false
  const r = anchor.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 10
  let x = r.right + gap, y = r.top + r.height / 2 - h / 2
  if (x + w > window.innerWidth - 4) x = r.left - gap - w
  x = Math.max(4, x); y = Math.max(4, Math.min(y, window.innerHeight - h - 4))
  tip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
  tip.className = 'on'
}
function draw(s) {
  leave()
  round = s.round || null; roundAt = Date.now()
  document.getElementById('title').textContent = s.title
  table.replaceChildren()
  columns = s.students.map(() => [])
  const head = el('thead'); const names = el('tr')
  names.append(el('th', 'check', 'Comprobación'))
  s.students.forEach((st, j) => {
    const th = el('th', 'name'); th.append(el('span', '', st.name)); names.append(th); columns[j].push(th)
    th.addEventListener('mouseenter', () => enter({ row: null, col: j, chip: null }))
    th.addEventListener('mouseleave', leave)
  })
  const grades = el('tr', 'grade'); grades.append(el('th', 'check', 'Nota sobre ' + s.max))
  s.students.forEach((st, j) => {
    const th = el('th'); th.append(el('span', 'g ' + st.tone, st.grade || '—')); th.append(el('span', 'l ' + st.tone, st.label)); grades.append(th); columns[j].push(th)
  })
  head.append(names, grades); table.append(head)
  const body = el('tbody')
  s.checks.forEach((c, i) => {
    const tr = el('tr'); const td = el('td', 'check')
    const text = c.description
    const d = el('span', 'd', text)
    if (c.weight !== 1) d.append(el('span', 'w', '×' + c.weight))
    td.append(d); tr.append(td)
    td.addEventListener('mouseenter', () => enter({ row: tr, col: -1, chip: null }))
    td.addEventListener('mouseleave', leave)
    s.students.forEach((st, j) => {
      const state = st.cells[i]
      const cell = el('td'); const chip = el('span', 'c ' + state, SIGN[state]); cell.append(chip); tr.append(cell); columns[j].push(cell)
      cell.addEventListener('mouseenter', () => { enter({ row: tr, col: j, chip }); show(cell, st.name, text, state) })
      cell.addEventListener('mouseleave', leave)
    })
    body.append(tr)
  })
  table.append(body)
  shown = true; wait.hidden = true; view.hidden = false
  showRound(); status(); fit()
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
window.addEventListener('resize', () => { leave(); clearTimeout(fitTimer); fitTimer = setTimeout(fit, 100) })
setInterval(() => { if (failing && Date.now() - lastOk > LOST_MS) { version = -1; waiting('off') } else if (shown) showRound() }, 1000)
tick()
})()`
