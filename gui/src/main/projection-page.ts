/**
 * The page the classroom PC opens. Plain HTML and a small script, written with
 * textContent only: names come from the class list and are never parsed as
 * markup.
 *
 * The classroom display fills the viewport. The matrix scrolls at a readable
 * minimum row height and keeps the names, grades and check labels in view.
 */

export const PAGE_HTML = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Heimdall · Proyección</title>
<style>
:root{color-scheme:light;font-family:system-ui,sans-serif;background:#f1f5f9;color:#0f172a;
--bg:#f1f5f9;--card:#ffffff;--ink:#0f172a;--soft:#374151;--border:#cbd5e1;--secondary:#edf2f8;--stripe:#f4f7fa;--cross:#e2ecfc;--ring:#1653b6;--brand:#0f172a;--on-brand:#ffffff;--round:#e0eafe;--on-round:#163c8e;
--pass:#12823b;--on-pass:#ffffff;--fail:#dc2828;--on-fail:#ffffff;--unev:#f59f0a;--on-unev:#0f172a;--empty:#eceef2;--on-empty:#4b5563;
--tone-pass:#0d6d30;--tone-fail:#a91919;--tone-pending:#955104;--tone-neutral:#374151}
[hidden]{display:none!important}
*{box-sizing:border-box}
body{margin:0}
#wait{font-size:clamp(22px,3vw,42px);font-weight:700;color:var(--soft);text-align:center;margin:30vh 0 0;padding:0 5vw}
#view{height:100vh;height:100dvh;padding:clamp(8px,.5vw,10px) clamp(8px,.65vw,12px);display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:5px}
#top{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px clamp(8px,1.3vw,25px);padding:6px clamp(12px,1.25vw,24px);background:var(--brand);color:var(--on-brand);border-radius:8px}
.identity{min-width:0;line-height:1.15}
.brand{font-size:clamp(12px,1.05vw,17px);font-weight:750;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(21px,2.1vw,40px);font-weight:800;line-height:1.07;letter-spacing:-.025em;margin:.12em 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live{font-size:clamp(13px,1.05vw,17px);font-weight:650;font-variant-numeric:tabular-nums}
.live::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;background:#56e39f;margin-right:.45em;vertical-align:.05em}
.live.lost{color:#ffdc91}
.live.lost::before{background:#ffbc46}
.round{min-width:min(26vw,250px);background:var(--round);color:var(--on-round);padding:4px 16px 5px;border-radius:6px;line-height:1.15;text-align:center}
.round[hidden]+button{grid-column:3}
#round-label{display:block;font-size:clamp(12px,1.05vw,17px);font-weight:800;letter-spacing:.035em;text-transform:uppercase}
#round-value{display:block;font-size:clamp(30px,3.5vw,64px);font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.round.inactive #round-value{font-size:clamp(21px,2.2vw,37px)}
.round.soon,.offline .round{background:#ffdc91;color:var(--ink)}
#fullscreen{background:transparent;color:inherit;font:inherit;font-size:clamp(13px,1vw,16px);font-weight:700;border:1px solid #94a3b8;border-radius:5px;padding:8px 12px;cursor:pointer}
#fullscreen:hover{background:#27364a}
#fullscreen:focus-visible,#matrix:focus-visible{outline:2px solid #4086ff;outline-offset:2px}
#full-message{grid-column:1/-1;font-size:14px;color:#ffdc91;margin:0}
#matrix{overflow:auto;border:1px solid var(--border);border-radius:6px;background:var(--card)}
#m{--check-width:clamp(160px,21vw,390px);border-collapse:separate;border-spacing:0;table-layout:fixed;width:100%;min-width:calc(var(--check-width) + var(--students-min,0px));line-height:1.15}
th,td{padding:2px 4px;text-align:center;vertical-align:middle;border-bottom:1px solid var(--border)}
.check{position:sticky;left:0;text-align:left;width:var(--check-width);padding:2px 9px;border-right:1px solid var(--border);font-weight:720}
tbody tr:nth-child(odd)>*{background:var(--card)}
tbody tr:nth-child(even)>*{background:var(--stripe)}
tbody tr:last-child>*{border-bottom:0}
tbody th,tbody td{height:var(--row-height,28px)}
tbody .check{padding-block:1px}
thead{position:sticky;top:0;z-index:2}
thead th{background:var(--card)}
thead th.check{z-index:1;font-size:clamp(13px,1.05vw,18px);color:var(--soft)}
th.name{padding:3px 4px;font-size:clamp(16px,1.25vw,25px);font-weight:780;cursor:default}
.name span,.d{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}
.name span{-webkit-line-clamp:2;overflow-wrap:anywhere}
.wording{display:flex;align-items:baseline;font-size:clamp(15px,1.08vw,21px)}
.d{-webkit-line-clamp:1;overflow-wrap:anywhere}
tr.grade>*{background:var(--secondary);border-bottom:2px solid var(--border);padding-block:3px}
.w{color:var(--soft);font-weight:600;margin-left:.35em;white-space:nowrap}
td{cursor:default}
.c{display:flex;margin-inline:auto;align-items:center;justify-content:center;width:92%;max-width:9rem;height:calc(var(--row-height,28px) - 7px);max-height:2.25rem;border-radius:4px;font-size:clamp(19px,calc(var(--row-height,28px) - 7px),31px);font-weight:850;line-height:1;vertical-align:middle;transition:box-shadow .12s,transform .12s}
.c.on{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--ring);transform:scale(1.04)}
.changed{outline:3px solid var(--ring);outline-offset:1px}
.k{display:inline-flex;align-items:center;justify-content:center;min-width:1.65em;height:1.35em;border-radius:3px;font-weight:800;margin-right:.4em;vertical-align:middle}
.PASS{background:var(--pass);color:var(--on-pass)}.FAIL{background:var(--fail);color:var(--on-fail)}
.UNEVALUATED{background:var(--unev);color:var(--on-unev)}.EMPTY{background:var(--empty);color:var(--on-empty)}
#m tr.hr>*,#m .hc{background:var(--cross)}
#m tr.hr>.check{box-shadow:inset 4px 0 0 var(--ring)}
#m th.name.hc{box-shadow:inset 0 -4px 0 var(--ring)}
.g{display:inline-block;padding:0 3px;border-radius:3px;font-size:clamp(23px,1.85vw,34px);font-variant-numeric:tabular-nums;font-weight:850;line-height:1;letter-spacing:-.03em}
.l{display:block;font-size:clamp(10px,.8vw,15px);font-weight:680;line-height:1.15}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.pass{color:var(--tone-pass)}.fail{color:var(--tone-fail)}.pending{color:var(--tone-pending)}.neutral{color:var(--tone-neutral)}
#legend{display:flex;flex-wrap:wrap;gap:4px clamp(12px,1.5vw,26px);font-size:clamp(13px,.95vw,17px);color:var(--soft);font-weight:650}
#tip{position:fixed;left:0;top:0;z-index:5;pointer-events:none;max-width:min(30em,80vw);box-sizing:border-box;background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:.5rem;box-shadow:0 10px 30px rgba(15,23,42,.2);padding:.55em .8em .6em;font-size:clamp(15px,1.15vw,28px);line-height:1.35;opacity:0;transition:opacity .12s ease-out}
#tip.on{opacity:1}
#tip .tn{display:block;font-weight:700}
#tip .tc{display:block;color:var(--soft);margin:.1em 0 .4em}
#tip .ts{display:block;font-weight:600}
@media (max-width:640px){#top{grid-template-columns:minmax(0,1fr) auto}.identity{grid-column:1/-1}#fullscreen,.round[hidden]+button{grid-column:2}.round{min-width:0}}
@media (prefers-reduced-motion:reduce){*,::before{transition:none!important;animation:none!important}.c.on{transform:none}}
</style></head>
<body><div id="wait">Conectando…</div>
<main id="view" hidden>
<header id="top">
  <div class="identity"><div class="brand">Heimdall</div><h1 id="title"></h1><div id="live" class="live"></div></div>
  <div id="round" class="round" hidden><span id="round-label"></span><strong id="round-value"></strong></div>
  <button id="fullscreen" type="button" hidden>Pantalla completa</button>
  <p id="full-message" role="status" hidden></p>
</header>
<div id="matrix" role="region" aria-label="Matriz de resultados" tabindex="0"><table id="m"></table></div>
<footer id="legend"><span><span class="k PASS" aria-hidden="true">✓</span>Correcto</span><span><span class="k FAIL" aria-hidden="true">✕</span>Incorrecto</span><span><span class="k UNEVALUATED" aria-hidden="true">?</span>Sin evaluar (incidencia técnica)</span><span><span class="k EMPTY" aria-hidden="true">·</span>Sin dato</span></footer>
</main>
<div id="tip" role="tooltip" hidden></div>
<script src="/app.js"></script></body></html>`

export const PAGE_JS = `(() => {
const SIGN = { PASS: '✓', FAIL: '✕', UNEVALUATED: '?', EMPTY: '·' }
const WORDS = { PASS: 'Correcto', FAIL: 'Incorrecto', UNEVALUATED: 'Sin evaluar (problema técnico, no cuenta como fallo)', EMPTY: 'Sin dato (aún no hay resultado)' }
const TEXT = {
  pending: 'Esperando permiso del profesor…',
  rejected: 'El profesor no ha permitido esta conexión.',
  busy: 'Hay demasiadas peticiones pendientes. Inténtalo en un momento.',
  off: 'La proyección está apagada.',
  disconnected: 'Sin conexión con el portátil. Reintentando…',
  empty: 'Todavía no hay resultados que mostrar.'
}
const EVERY_MS = 2000, TIMEOUT_MS = 5000, LOST_MS = 30000, CHANGE_MS = 2000
const MIN_ROW = 28, MAX_ROW = 46, MIN_STUDENT = 64
let version = -1, shown = false, failing = false, lastOk = 0, fitTimer = 0, changeTimer = 0
let previous = null
let columns = [], hover = null
const wait = document.getElementById('wait')
const view = document.getElementById('view')
const matrix = document.getElementById('matrix')
const table = document.getElementById('m')
const live = document.getElementById('live')
const roundEl = document.getElementById('round')
const roundLabel = document.getElementById('round-label')
const roundValue = document.getElementById('round-value')
const fullscreen = document.getElementById('fullscreen')
const fullMessage = document.getElementById('full-message')
let round = null, roundAt = 0
const tip = document.getElementById('tip')
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e }
function two(n) { return (n < 10 ? '0' : '') + n }
function clock(t) { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) }
function waiting(key) {
  leave()
  clearTimeout(changeTimer)
  shown = false; previous = null; round = null; roundEl.hidden = true; failing = false
  view.hidden = true; table.replaceChildren(); columns = []
  matrix.scrollTop = 0; matrix.scrollLeft = 0
  wait.hidden = false; wait.textContent = TEXT[key]
}
function mmss(sec) { return two(Math.floor(sec / 60)) + ':' + two(sec % 60) }
// The laptop sends seconds left, never its clock: the countdown runs on this
// PC's own elapsed time since the answer arrived.
function showRound() {
  roundEl.hidden = !shown || !round || (round.state === 'waiting' && typeof round.left !== 'number')
  if (roundEl.hidden || failing) return
  let label = '', value = '', left = 0
  if (round.state === 'running') {
    label = round.pass > 0 ? 'Vuelta ' + round.pass : 'Corrección manual'
    value = 'Corrigiendo…'
  } else if (round.state === 'paused') {
    label = 'Modo examen'; value = 'En pausa'
  } else {
    left = Math.max(0, round.left - Math.floor((Date.now() - roundAt) / 1000))
    label = left ? 'Próxima corrección' : 'Modo examen'
    value = left ? mmss(left) : 'A punto de empezar'
  }
  roundEl.classList.toggle('inactive', left === 0)
  roundEl.classList.toggle('soon', left > 0 && left <= 30)
  if (roundLabel.textContent !== label) roundLabel.textContent = label
  if (roundValue.textContent !== value) roundValue.textContent = value
}
function status() {
  view.className = failing ? 'offline' : ''
  live.className = failing ? 'live lost' : 'live'
  live.textContent = failing ? 'Sin conexión · último contacto ' + clock(lastOk) : 'En directo · actualizado ' + clock(lastOk)
}
function contact() {
  lastOk = Date.now(); failing = false
  if (shown) status()
}
function lost() {
  if (shown && Date.now() - lastOk <= LOST_MS) { failing = true; status(); return }
  version = -1; waiting('disconnected')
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
function sameMatrix(before, after) {
  return before && before.title === after.title && before.max === after.max &&
    before.students.length === after.students.length && before.checks.length === after.checks.length &&
    after.students.every((s, j) => s.name === before.students[j].name) &&
    after.checks.every((c, i) => c.description === before.checks[i].description && c.weight === before.checks[i].weight)
}
// Identical display names or check labels can refer to distinct records. The
// classroom only has display data, so it cannot attribute their changes.
function duplicates(keys) {
  const seen = new Set(), repeated = new Set()
  for (const key of keys) {
    if (seen.has(key)) repeated.add(key)
    seen.add(key)
  }
  return repeated
}
function gradeDetails(label) {
  return label === 'Aprobado' || label === 'Suspenso' ? '' : label
}
function draw(s) {
  leave()
  clearTimeout(changeTimer)
  round = s.round || null; roundAt = Date.now()
  const title = document.getElementById('title')
  title.textContent = s.title; title.title = s.title
  const before = sameMatrix(previous, s) ? previous : null
  const checkKeys = s.checks.map((c) => JSON.stringify([c.description, c.weight]))
  const ambiguousChecks = duplicates(checkKeys)
  const ambiguousNames = duplicates(s.students.map((st) => st.name))
  const changed = []
  const highlight = (node) => { node.classList.toggle('changed', true); changed.push(node) }
  const { scrollTop, scrollLeft } = matrix
  table.replaceChildren()
  table.style.setProperty('--students-min', (s.students.length * MIN_STUDENT) + 'px')
  columns = s.students.map(() => [])
  const head = el('thead'); const names = el('tr')
  const checkHeader = el('th', 'check', 'Comprobación')
  checkHeader.scope = 'col'; names.append(checkHeader)
  s.students.forEach((st, j) => {
    const th = el('th', 'name')
    th.scope = 'col'; th.title = st.name
    th.append(el('span', '', st.name)); names.append(th); columns[j].push(th)
    th.addEventListener('mouseenter', () => enter({ row: null, col: j, chip: null }))
    th.addEventListener('mouseleave', leave)
  })
  const grades = el('tr', 'grade')
  const gradeHeader = el('th', 'check', 'Nota sobre ' + s.max)
  gradeHeader.scope = 'row'; grades.append(gradeHeader)
  const commonLabel = gradeDetails(s.students[0]?.label || '')
  const sharedLabel = commonLabel && s.students.every((st) => st.label === commonLabel) ? commonLabel : ''
  if (sharedLabel) gradeHeader.append(el('span', 'l', sharedLabel))
  s.students.forEach((st, j) => {
    const td = el('td')
    const grade = el('span', 'g ' + st.tone, st.grade || '—')
    const old = before && before.students[j]
    if (old && !ambiguousNames.has(st.name) && (old.grade !== st.grade || old.tone !== st.tone || old.label !== st.label)) highlight(grade)
    td.title = st.label
    td.append(grade)
    if (st.label && st.label !== sharedLabel) {
      td.append(el('span', gradeDetails(st.label) ? 'l ' + st.tone : 'sr', st.label))
    }
    grades.append(td); columns[j].push(td)
  })
  head.append(names, grades); table.append(head)
  const body = el('tbody')
  s.checks.forEach((c, i) => {
    const tr = el('tr'); const th = el('th', 'check')
    const text = c.description
    th.scope = 'row'; th.title = text
    const wording = el('span', 'wording')
    wording.append(el('span', 'd', text))
    if (c.weight !== 1) wording.append(el('span', 'w', '×' + c.weight))
    th.append(wording); tr.append(th)
    th.addEventListener('mouseenter', () => enter({ row: tr, col: -1, chip: null }))
    th.addEventListener('mouseleave', leave)
    s.students.forEach((st, j) => {
      const state = st.cells[i]
      const cell = el('td'); const chip = el('span', 'c ' + state, SIGN[state])
      cell.setAttribute('aria-label', WORDS[state])
      if (before && !ambiguousNames.has(st.name) && !ambiguousChecks.has(checkKeys[i]) && before.students[j].cells[i] !== state) highlight(chip)
      cell.append(chip); tr.append(cell); columns[j].push(cell)
      cell.addEventListener('mouseenter', () => { enter({ row: tr, col: j, chip }); show(cell, st.name, text, state) })
      cell.addEventListener('mouseleave', leave)
    })
    body.append(tr)
  })
  table.append(body)
  previous = s
  if (changed.length) changeTimer = setTimeout(() => {
    for (const node of changed) node.classList.toggle('changed', false)
  }, CHANGE_MS)
  shown = true; wait.hidden = true; view.hidden = false
  showRound(); status(); fit()
  matrix.scrollTop = scrollTop; matrix.scrollLeft = scrollLeft
}
function fit() {
  if (!shown) return
  const available = matrix.clientHeight - table.tHead.offsetHeight
  const height = Math.floor(available / Math.max(1, previous.checks.length))
  table.style.setProperty('--row-height', Math.max(MIN_ROW, Math.min(MAX_ROW, height)) + 'px')
}
function updateFullscreen() {
  fullscreen.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa'
  fullMessage.hidden = true
  leave(); fit()
}
if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
  fullscreen.hidden = false
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      fullMessage.textContent = 'El navegador no ha permitido cambiar la pantalla completa.'
      fullMessage.hidden = false
      fit()
    }
  })
  document.addEventListener('fullscreenchange', updateFullscreen)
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
matrix.addEventListener('scroll', leave)
window.addEventListener('resize', () => { leave(); clearTimeout(fitTimer); fitTimer = setTimeout(fit, 100) })
setInterval(() => {
  if (failing && Date.now() - lastOk > LOST_MS) { version = -1; waiting('disconnected') }
  else if (shown) showRound()
}, 1000)
tick()
})()`
