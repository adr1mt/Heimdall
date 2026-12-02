/**
 * The classroom browser's matrix. Snapshot text is inserted with textContent.
 * Width and row height adapt separately, with the student and grade headers
 * pinned inside the scrolling matrix. A small class gets a larger scale
 * (--u), so the text grows with the room it has instead of stopping at the
 * size of a full class.
 *
 * Student names and grade labels stay horizontal and whole: one that does not
 * fit gets a smaller font of its own before it is ever cut, because two
 * students with the same first words must still tell their columns apart and
 * «Sin nota final» must read as one phrase. «Provisional» is never shown under
 * a grade: the row caption says it once for the class (T248).
 */
export const PAGE_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Heimdall · Proyección</title>
<style>
:root{
  color-scheme:light;font-family:Inter,system-ui,sans-serif;background:var(--bg);color:var(--ink);
  --bg:#f8fafc;--paper:#ffffff;--ink:#0f172a;--muted:#475569;--line:#dce4ec;--stripe:#f7f9fb;--grades:#edf2f7;--cross:#eaf1fa;--focus:#315b89;--clock:#204d80;
  --pass-bg:#e1f2e7;--fail-bg:#fbe5e5;--technical-bg:#fef0d5;--empty-bg:#f1f5f9;
  --pass:#15803d;--fail:#b91c1c;--technical:#92400e;--empty:#64748b;
  --grade-pass:#166534;--grade-fail:#991b1b;
  --flash-pass:#15803d;--flash-fail:#b91c1c;--flash-technical:#a04a09;--flash-empty:#475569
}
[hidden]{display:none!important}
body{margin:0;-webkit-font-smoothing:antialiased}
#wait{font-size:max(26px,2.6vw);font-weight:600;color:var(--muted);text-align:center;margin:30vh 5vw 0}
#view{
  --u:1;--gutter:clamp(12px,1.25vw,24px);--check-width:min(40vw,calc(clamp(150px,21vw,370px) * var(--u)));--student-min:clamp(56px,3.5vw,68px);
  --students:1;--row-height:32px;
  box-sizing:border-box;height:100vh;height:100dvh;width:100%;
  max-width:max(760px,calc(var(--check-width) + var(--students) * 178px * var(--u) + 2 * var(--gutter)));
  margin-inline:auto;padding:16px var(--gutter);display:flex;flex-direction:column;gap:10px
}
#top{display:flex;align-items:center;gap:clamp(8px,1.25vw,24px);flex:none;min-width:0}
.heading{flex:1;min-width:0}
.brand{font-size:14px;color:var(--muted)}
h1{font-size:clamp(23px,1.9vw,36px);line-height:1.12;font-weight:700;letter-spacing:-.02em;margin:2px 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live{display:block;color:var(--muted);font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pass);margin-right:7px;vertical-align:1px}
.live.lost{color:var(--technical)}
.live.lost::before{background:var(--technical)}
.round{text-align:right;white-space:nowrap;color:var(--muted);font-size:clamp(13px,1vw,17px)}
#round-time{display:block;color:var(--clock);font-size:clamp(30px,3vw,54px);line-height:1;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.025em}
.controls{display:flex;gap:2px;align-items:center}
.controls button{display:grid;place-items:center;width:40px;height:40px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer}
.controls button:is(:hover,[aria-pressed=true]){background:var(--grades);color:var(--clock)}
.controls button:focus-visible,#grid:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.controls svg{width:21px;height:21px}
#fullscreen[aria-pressed=true] .expand,#fullscreen[aria-pressed=false] .collapse,#fit[aria-pressed=true] .stretch,#fit[aria-pressed=false] .relax{display:none}
#grid{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable;border-radius:5px;transition:opacity .2s ease-out}
#view.offline #grid{opacity:.85}
#m{border-collapse:separate;border-spacing:0;table-layout:fixed;width:100%;min-width:calc(var(--check-width) + var(--students) * var(--student-min));background:var(--paper)}
.check-col{width:var(--check-width)}
th,td{text-align:center;vertical-align:middle;line-height:1.15;padding:0 4px}
thead{position:sticky;top:0;z-index:2}
thead th{background:var(--paper)}
thead .check{font-size:calc(16px * var(--u));color:var(--muted);font-weight:500;z-index:1}
th.name{font-size:calc(clamp(15px,1.05vw,19px) * var(--u));line-height:1.15;font-weight:700;padding:10px 5px}
th.name span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
th.name span.tight{-webkit-line-clamp:3;overflow-wrap:anywhere}
tr.grade>*{background:var(--grades);padding-block:5px;border-bottom:1px solid var(--line)}
tr.grade td{vertical-align:top}
tr.grade th.check{color:var(--ink);font-weight:700}
.check{position:sticky;left:0;text-align:left;padding-inline:12px}
tbody tr>*{height:var(--row-height);background:var(--paper)}
tbody tr:nth-child(even)>*{background:var(--stripe)}
tbody .check{font-size:clamp(16px,calc(var(--row-height) - 7px),calc(20px * var(--u)));font-weight:500}
.cn{display:flex;align-items:baseline;min-width:0}
.d{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.w{flex:none;color:var(--muted);font-size:.85em;margin-left:.4em}
.c,.k{
  display:inline-grid;place-items:center;vertical-align:middle;
  width:1.45em;height:1em;border-radius:4px;
  background:var(--state-bg);color:var(--state-ink);font-weight:700;line-height:1
}
.c{display:grid;margin-inline:auto;font-size:clamp(19px,calc(var(--row-height) - 4px),calc(26px * var(--u)));line-height:.95}
.k{font-size:calc(19px * var(--u));height:1.18em;margin-right:.35em}
.PASS{--state-ink:var(--pass);--state-bg:var(--pass-bg);--flash:var(--flash-pass)}
.FAIL{--state-ink:var(--fail);--state-bg:var(--fail-bg);--flash:var(--flash-fail)}
.UNEVALUATED{--state-ink:var(--technical);--state-bg:var(--technical-bg);--flash:var(--flash-technical)}
.EMPTY{--state-ink:var(--empty);--state-bg:var(--empty-bg);--flash:var(--flash-empty)}
.c.on{outline:2px solid var(--focus);outline-offset:1px}
.c.changed{animation:result-change 1.4s ease-out}
@keyframes result-change{0%,30%{background:var(--flash);color:var(--paper)}100%{background:var(--state-bg);color:var(--state-ink)}}
#m tr.hr>*,#m .hc{background:var(--cross)}
#m tr.hr>.check{box-shadow:inset 3px 0 var(--focus)}
#m th.name.hc{box-shadow:inset 0 -2px var(--focus)}
.g{display:block;font-size:calc(clamp(22px,1.5vw,29px) * var(--u));font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.l{display:block;margin-top:2px;font-size:calc(clamp(14px,1vw,18px) * var(--u));line-height:1.1;font-weight:600;overflow:hidden}
.l.tight{overflow-wrap:anywhere}
th.name .u{display:block;margin-top:3px;font-size:calc(clamp(13px,.9vw,16px) * var(--u));line-height:1.1;font-weight:600;color:var(--technical);overflow:hidden}
th.name .u.tight{overflow-wrap:anywhere}
td.down .c{opacity:.45}
.pass{color:var(--grade-pass)}.fail{color:var(--grade-fail)}.pending{color:var(--technical)}.neutral{color:var(--muted)}
#legend{display:flex;flex-wrap:wrap;gap:5px clamp(12px,1.3vw,25px);flex:none;font-size:calc(clamp(13px,.86vw,16px) * var(--u));color:var(--muted)}
#legend .i{white-space:nowrap}
#tip{position:fixed;left:0;top:0;z-index:5;pointer-events:none;max-width:min(30em,80vw);box-sizing:border-box;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:.55em .8em .6em;font-size:clamp(15px,1.15vw,22px);line-height:1.35}
#tip .tn{display:block;font-weight:700}
#tip .tc{display:block;color:var(--muted);margin:.1em 0 .4em;overflow-wrap:anywhere}
#tip .ts{display:block}
@media (max-width:560px){
  #top{flex-wrap:wrap}.heading{flex-basis:100%}.round{text-align:left}.controls{margin-left:auto}
}
@media (prefers-reduced-motion:reduce){
  #grid{transition:none}
  .c.changed{animation:none}
}
</style></head>
<body><div id="wait">Conectando…</div>
<div id="view" hidden>
<header id="top">
  <div class="heading"><span class="brand">Heimdall</span><h1 id="title"></h1><span id="live" class="live"></span></div>
  <div id="round" class="round" hidden><span id="round-label"></span><strong id="round-time" hidden></strong></div>
  <div class="controls">
    <button id="fit" type="button" aria-label="Ajustar vista" aria-pressed="true" title="Vista ajustada a la pantalla · pulsa para usar filas cómodas">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="relax" d="M4 6h16M4 12h16M4 18h16"/><path class="stretch" d="M4 3h16M4 21h16M12 7v10m-3-7 3-3 3 3m-6 4 3 3 3-3"/></svg>
    </button>
    <button id="fullscreen" type="button" aria-label="Pantalla completa" aria-pressed="false" title="Pantalla completa">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="expand" d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><path class="collapse" d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/></svg>
    </button>
  </div>
</header>
<div id="grid" tabindex="0" role="region" aria-label="Resultados de la corrección"><table id="m"></table></div>
<footer id="legend">
  <span class="i"><span class="k PASS" aria-hidden="true">✓</span>Correcto</span><span class="i"><span class="k FAIL" aria-hidden="true">×</span>Incorrecto</span><span class="i"><span class="k UNEVALUATED" aria-hidden="true">?</span>Incidencia técnica</span><span class="i"><span class="k EMPTY" aria-hidden="true">·</span>Sin datos</span>
</footer>
</div>
<div id="tip" role="tooltip" hidden></div>
<script src="/app.js"></script></body></html>`

export const PAGE_JS = `(() => {
const SIGN = { PASS: '✓', FAIL: '×', UNEVALUATED: '?', EMPTY: '·' }
const WORDS = { PASS: 'Correcto', FAIL: 'Incorrecto', UNEVALUATED: 'Sin evaluar (problema técnico, no cuenta como fallo)', EMPTY: 'Sin dato (aún no hay resultado)' }
const DOWN = 'Equipo no disponible'
const DOWN_WORDS = 'Sin evaluar: equipo no disponible (no cuenta como fallo)'
const TEXT = {
  pending: 'Esperando permiso del profesor…',
  rejected: 'El profesor no ha permitido esta conexión.',
  busy: 'Hay demasiadas peticiones pendientes. Inténtalo en un momento.',
  off: 'La proyección está apagada.',
  empty: 'Todavía no hay resultados que mostrar.'
}
const EVERY_MS = 2000, TIMEOUT_MS = 5000, LOST_MS = 30000
// Rows: 22 px at least, 42 px at most at scale 1. A scale above 1 needs
// ROW_PER_SCALE px of row per unit, the room its largest glyph takes.
// SNUG_ROW is the tightest row the 19 px glyph still fits: used only when it
// saves the matrix from scrolling by a few pixels.
const SNUG_ROW = 20, MIN_ROW = 22, MAX_ROW = 42, COMFORTABLE_ROW = 34, MAX_SCALE = 1.8, ROW_PER_SCALE = 30, MIN_TEXT_PX = 12
let version = -1, shown = false, failing = false, lastOk = 0, fitTimer = 0
let columns = [], names = [], labels = [], hover = null, previous = null, autoFit = true
const wait = document.getElementById('wait')
const view = document.getElementById('view')
const top = document.getElementById('top')
const grid = document.getElementById('grid')
const table = document.getElementById('m')
const legend = document.getElementById('legend')
const live = document.getElementById('live')
const title = document.getElementById('title')
const roundEl = document.getElementById('round')
const roundLabel = document.getElementById('round-label')
const roundTime = document.getElementById('round-time')
const fitButton = document.getElementById('fit')
const fullscreen = document.getElementById('fullscreen')
let round = null, roundAt = 0
const tip = document.getElementById('tip')
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function two(n) { return (n < 10 ? '0' : '') + n }
function clock(t) { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) }
function waiting(key) {
  leave()
  shown = false; previous = null; round = null; roundEl.hidden = true; failing = false
  view.hidden = true; table.replaceChildren(); columns = []; names = []; labels = []
  wait.hidden = false; wait.textContent = TEXT[key]
}
function mmss(sec) { return two(Math.floor(sec / 60)) + ':' + two(sec % 60) }
// The laptop sends seconds left, never its clock: the countdown runs on this
// PC's own elapsed time since the answer arrived. Without contact it stops at
// the last moment the laptop answered: nobody knows whether the round moved.
function showRound() {
  let label = '', time = ''
  if (round?.state === 'running') {
    label = round.pass > 0 ? 'Corrigiendo vuelta ' + round.pass + '…' : 'Corrigiendo…'
    const p = round.progress
    if (p && Number.isInteger(p.done) && Number.isInteger(p.total) && p.total > 0) time = p.done + ' de ' + p.total
  } else if (round?.state === 'paused') {
    label = 'Examen en pausa'
  } else if (typeof round?.left === 'number') {
    const now = failing ? Math.max(roundAt, lastOk) : Date.now()
    const left = Math.max(0, round.left - Math.floor((now - roundAt) / 1000))
    label = left > 0 ? 'Próxima corrección' : 'Empieza la vuelta…'
    if (left > 0) time = mmss(left)
  }
  roundEl.hidden = !label
  roundLabel.textContent = label
  roundTime.hidden = !time
  roundTime.textContent = time
}
function status() {
  view.className = failing ? 'offline' : ''
  live.className = failing ? 'live lost' : 'live'
  live.textContent = failing ? 'Sin conexión con el portátil · datos de las ' + clock(lastOk) + ' · reintentando' : 'En directo · actualizado ' + clock(lastOk)
  live.title = live.textContent
}
function contact() { lastOk = Date.now(); failing = false; if (shown) { status(); showRound() } }
function lost() {
  if (shown && Date.now() - lastOk <= LOST_MS) { failing = true; status(); showRound(); return }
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
function words(state, down) { return down && state === 'UNEVALUATED' ? DOWN_WORDS : WORDS[state] }
function show(anchor, name, check, state, down) {
  const k = el('span', 'k ' + state, SIGN[state])
  k.setAttribute('aria-hidden', 'true')
  const s = el('span', 'ts'); s.append(k, words(state, down))
  tip.replaceChildren(el('span', 'tn', name), el('span', 'tc', check), s)
  tip.hidden = false
  const r = anchor.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 10
  let x = r.right + gap, y = r.top + r.height / 2 - h / 2
  if (x + w > window.innerWidth - 4) x = r.left - gap - w
  x = Math.max(4, x); y = Math.max(4, Math.min(y, window.innerHeight - h - 4))
  tip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'
  tip.className = 'on'
}
// Compare only matching matrices. The projection protocol carries labels,
// so a change of title, roster, or checks starts a fresh comparison.
function comparable(a, b) {
  return a && a.title === b.title &&
    a.checks.length === b.checks.length && a.students.length === b.students.length &&
    a.checks.every((c, i) => c.description === b.checks[i].description && c.weight === b.checks[i].weight) &&
    a.students.every((st, j) => st.name === b.students[j].name)
}
function draw(s) {
  leave()
  const before = comparable(previous, s) ? previous : null
  previous = s
  round = s.round || null; roundAt = Date.now()
  title.textContent = s.title
  title.title = s.title
  view.style.setProperty('--students', s.students.length)
  table.replaceChildren()
  columns = s.students.map(() => [])
  names = []; labels = []
  const widths = el('colgroup'); widths.append(el('col', 'check-col'))
  table.append(widths)
  const head = el('thead'); const header = el('tr')
  header.append(el('th', 'check', 'Comprobación'))
  s.students.forEach((st, j) => {
    const th = el('th', 'name'); th.scope = 'col'; th.title = st.unreachable ? st.name + ' · ' + DOWN : st.name
    const name = el('span', '', st.name); names.push(name)
    th.append(name)
    // One notice under the name instead of a column that only says «?» (ADR-0048).
    if (st.unreachable) { const u = el('span', 'u', DOWN); labels.push(u); th.append(u) }
    header.append(th); columns[j].push(th)
    th.addEventListener('mouseenter', () => enter({ row: null, col: j, chip: null }))
    th.addEventListener('mouseleave', leave)
  })
  const gradeLabel = ['Mejor nota', 'Nota final'].find((label) => s.students.some((st) => st.label === label))
  const grades = el('tr', 'grade')
  const provisional = s.students.some((st) => st.label === 'Provisional')
  const caption = el('th', 'check', (gradeLabel || (provisional ? 'Nota provisional' : 'Nota')) + ' sobre ' + s.max)
  caption.scope = 'row'; grades.append(caption)
  s.students.forEach((st, j) => {
    const td = el('td')
    td.append(el('span', 'g ' + st.tone, st.grade || '—'))
    if (st.label && st.label !== gradeLabel && st.label !== 'Provisional') { const l = el('span', 'l ' + st.tone, st.label); labels.push(l); td.append(l) }
    grades.append(td); columns[j].push(td)
  })
  head.append(header, grades); table.append(head)
  const body = el('tbody')
  s.checks.forEach((c, i) => {
    const tr = el('tr'); const label = el('th', 'check'); label.scope = 'row'
    const text = c.description
    // The weight sits beside the ellipsis, never inside it.
    const line = el('span', 'cn'); line.append(el('span', 'd', text))
    if (c.weight !== 1) line.append(el('span', 'w', '×' + c.weight))
    label.append(line); tr.append(label)
    label.title = c.weight === 1 ? text : text + ' ×' + c.weight
    label.addEventListener('mouseenter', () => enter({ row: tr, col: -1, chip: null }))
    label.addEventListener('mouseleave', leave)
    s.students.forEach((st, j) => {
      const state = st.cells[i]
      const cell = el('td', st.unreachable ? 'down' : '')
      const changed = before && before.students[j].cells[i] !== state
      const chip = el('span', 'c ' + state + (changed ? ' changed' : ''), SIGN[state])
      chip.setAttribute('role', 'img'); chip.setAttribute('aria-label', words(state, st.unreachable))
      cell.append(chip); tr.append(cell); columns[j].push(cell)
      cell.addEventListener('mouseenter', () => { enter({ row: tr, col: j, chip }); show(cell, st.name, text, state, st.unreachable) })
      cell.addEventListener('mouseleave', leave)
    })
    body.append(tr)
  })
  table.append(body)
  shown = true; wait.hidden = true; view.hidden = false
  showRound(); status(); fit()
}
// Column widths come from the available width and student count in CSS.
// Fitting picks the largest scale at which every name fits and every row
// still has room for its glyph, then gives the rows the height left over.
// A full class stays at scale 1 with rows of at least MIN_ROW (SNUG_ROW if
// that is all it takes to fit), scrolling if
// it must; a small class grows to fill the projector.
function spare() {
  const frame = getComputedStyle(view)
  const tall = (e) => e.getBoundingClientRect().height
  const available = view.clientHeight - tall(top) - tall(legend) - tall(table.tHead)
    - (grid.offsetHeight - grid.clientHeight) - parseFloat(frame.paddingTop) - parseFloat(frame.paddingBottom) - 2 * parseFloat(frame.rowGap)
  // One pixel of slack for sub-pixel layout.
  return Math.floor((available - 1) / Math.max(1, previous.checks.length))
}
function clipped(n) { return n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1 }
function scaled(u) { view.style.setProperty('--u', String(u)); return spare() >= ROW_PER_SCALE * u && !names.some(clipped) && !labels.some(clipped) }
function fit() {
  if (!shown) return
  const fitted = names.concat(labels)
  for (const n of fitted) { n.style.fontSize = ''; n.classList.toggle('tight', false) }
  let u = 1
  if (autoFit && scaled(MAX_SCALE)) u = MAX_SCALE
  else if (autoFit) {
    let hi = MAX_SCALE
    for (let i = 0; i < 6; i++) { const mid = (u + hi) / 2; if (scaled(mid)) u = mid; else hi = mid }
  }
  u = Math.floor(u * 100) / 100
  view.style.setProperty('--u', String(u))
  // A name or label that still does not fit shrinks on its own, then may
  // break inside a word (a name also takes a third line) as a last resort.
  for (const n of fitted) {
    let px = parseFloat(getComputedStyle(n).fontSize)
    while (clipped(n) && px > MIN_TEXT_PX) { px -= 1; n.style.fontSize = px + 'px' }
    n.classList.toggle('tight', clipped(n))
  }
  const room = spare()
  const row = !autoFit ? COMFORTABLE_ROW : room >= SNUG_ROW && room < MIN_ROW ? room : Math.max(MIN_ROW, Math.min(Math.round(MAX_ROW * u), room))
  view.style.setProperty('--row-height', row + 'px')
}
fitButton.addEventListener('click', () => {
  autoFit = !autoFit
  fitButton.setAttribute('aria-pressed', String(autoFit))
  fitButton.title = autoFit ? 'Vista ajustada a la pantalla · pulsa para usar filas cómodas' : 'Filas cómodas · pulsa para ajustar a la pantalla'
  leave(); fit()
})
fullscreen.hidden = !document.fullscreenEnabled
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    fullscreen.title = 'Pantalla completa no disponible'
  }
})
document.addEventListener('fullscreenchange', () => {
  fullscreen.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)))
  fullscreen.title = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'
})
grid.addEventListener('scroll', leave)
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
