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
#view{--size:1;height:100vh;height:100dvh;padding:clamp(8px,.5vw,10px) clamp(8px,.65vw,12px);display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:5px;background:var(--bg)}
#view.strong{--bg:#ffffff;--soft:#182230;--border:#8793a2;--secondary:#e2e8f0;--stripe:#f1f5f9;--pass:#00652e;--fail:#ac1010;--unev:#ffbb32;--empty:#dce1e8;--on-empty:#263345}
#top{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px clamp(8px,1.3vw,25px);padding:6px clamp(12px,1.25vw,24px);background:var(--brand);color:var(--on-brand);border-radius:8px}
.identity{min-width:0;line-height:1.15}
.brand{font-size:clamp(12px,1.05vw,17px);font-weight:750;letter-spacing:.08em;text-transform:uppercase}
h1{font-size:clamp(21px,2.1vw,40px);font-weight:800;line-height:1.07;letter-spacing:-.025em;margin:.12em 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.live{font-size:clamp(13px,1.05vw,17px);font-weight:650;font-variant-numeric:tabular-nums}
.live::before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;background:#56e39f;margin-right:.45em;vertical-align:.05em}
.live.lost{color:#ffdc91}
.live.lost::before{background:#ffbc46}
.round{min-width:min(26vw,250px);background:var(--round);color:var(--on-round);padding:4px 16px 5px;border-radius:6px;line-height:1.15;text-align:center}
#round-label{display:block;font-size:clamp(12px,1.05vw,17px);font-weight:800;letter-spacing:.035em;text-transform:uppercase}
#round-value{display:block;font-size:clamp(30px,3.5vw,64px);font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.round.inactive #round-value{font-size:clamp(21px,2.2vw,37px)}
.round.soon,.offline .round{background:#ffdc91;color:var(--ink)}
#round-progress{display:grid;grid-template-columns:1fr auto;column-gap:12px;align-items:center;margin-top:4px;text-align:left;font-size:clamp(12px,1.1vw,17px);font-weight:700}
#round-percent{font-variant-numeric:tabular-nums}
#round-bar{grid-column:1/-1;width:100%;height:8px;accent-color:currentColor}
#actions{grid-column:3;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px}
#fullscreen,#appearance summary{background:transparent;color:inherit;font:inherit;font-size:clamp(13px,1vw,16px);font-weight:700;border:1px solid #94a3b8;border-radius:5px;padding:8px 12px;cursor:pointer;white-space:nowrap}
#fullscreen:hover,#appearance summary:hover,#appearance[open] summary{background:#27364a}
#fullscreen:focus-visible,#appearance summary:focus-visible,#matrix:focus-visible{outline:2px solid #4086ff;outline-offset:2px}
#appearance{position:relative}
#view-options{position:absolute;z-index:4;right:0;top:calc(100% + 6px);display:grid;gap:10px;width:min(17rem,84vw);padding:12px;background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:6px;font-size:14px}
#view-options label{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:650}
#view-options label:has(input){justify-content:start}
#view-options select{font:inherit;color:inherit;background:var(--card);border:1px solid var(--border);border-radius:4px;padding:3px}
#full-message{grid-column:1/-1;font-size:14px;color:#ffdc91;margin:0}
#matrix{overflow:auto;border:1px solid var(--border);border-radius:6px;background:var(--card)}
#no-results{display:grid;place-items:center;margin:0;border:1px solid var(--border);border-radius:6px;background:var(--card);color:var(--soft);font-size:clamp(17px,1.7vw,23px);font-weight:700;padding:16px;text-align:center}
#m{--check-width:clamp(160px,var(--wording-width,21vw),var(--wording-limit,390px));border-collapse:separate;border-spacing:0;table-layout:fixed;width:100%;min-width:calc(var(--check-width) + var(--students-min,0px));line-height:1.15}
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
th.name{padding:3px 4px;font-size:calc(clamp(16px,1.25vw,25px) * var(--size));font-weight:780;cursor:default}
.unavailable{display:block;font-size:calc(clamp(10px,.8vw,15px) * var(--size));line-height:1.12;font-weight:750;color:var(--tone-pending);overflow-wrap:normal}
.name .unavailable{padding-top:2px}
.name span,.d{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}
.name span{-webkit-line-clamp:2;overflow-wrap:anywhere}
.wording{display:flex;align-items:baseline;font-size:calc(clamp(15px,1.08vw,21px) * var(--size))}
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
#m tbody td.no-equipment:not(.hc){background:var(--empty)}
#m tr.hr>*,#m .hc{background:var(--cross)}
#m tr.hr>.check{box-shadow:inset 4px 0 0 var(--ring)}
#m th.name.hc{box-shadow:inset 0 -4px 0 var(--ring)}
.g{display:inline-block;padding:0 3px;border-radius:3px;font-size:calc(clamp(23px,1.85vw,34px) * var(--size));font-variant-numeric:tabular-nums;font-weight:850;line-height:1;letter-spacing:-.03em}
.l{display:block;font-size:clamp(10px,.8vw,15px);font-weight:680;line-height:1.15}
.grade .check .l{display:inline}
.grade-mark{position:relative;top:-.28em;vertical-align:baseline;font-size:.52em;margin-left:.13em}
#provisional-key{color:var(--tone-pending)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.pass{color:var(--tone-pass)}.fail{color:var(--tone-fail)}.pending{color:var(--tone-pending)}.neutral{color:var(--tone-neutral)}
#legend{display:flex;flex-wrap:wrap;gap:4px clamp(12px,1.5vw,26px);font-size:clamp(13px,.95vw,17px);color:var(--soft);font-weight:650}
#tip{position:fixed;left:0;top:0;z-index:5;pointer-events:none;max-width:min(30em,80vw);box-sizing:border-box;background:var(--card);color:var(--ink);border:1px solid var(--border);border-radius:.5rem;box-shadow:0 10px 30px rgba(15,23,42,.2);padding:.55em .8em .6em;font-size:clamp(15px,1.15vw,28px);line-height:1.35;opacity:0;transition:opacity .12s ease-out}
#tip.on{opacity:1}
#tip .tn{display:block;font-weight:700}
#tip .tc{display:block;color:var(--soft);margin:.1em 0 .4em}
#tip .ts{display:block;font-weight:600}
@media (max-width:640px){#top{grid-template-columns:minmax(0,1fr) auto}.identity{grid-column:1/-1}#actions{grid-column:2}.round{min-width:0;padding-inline:5px}}
@media (prefers-reduced-motion:reduce){*,::before{transition:none!important;animation:none!important}.c.on{transform:none}}
</style></head>
<body><div id="wait">Conectando…</div>
<main id="view" hidden>
<header id="top">
  <div class="identity"><div class="brand">Heimdall</div><h1 id="title"></h1><div id="live" class="live"></div></div>
  <div id="round" class="round" hidden><span id="round-label"></span><strong id="round-value"></strong>
    <div id="round-progress" hidden><span id="round-count"></span><strong id="round-percent"></strong>
      <progress id="round-bar" aria-label="Progreso de la corrección"></progress>
    </div>
  </div>
  <div id="actions">
    <button id="fullscreen" type="button" hidden>Pantalla completa</button>
    <details id="appearance"><summary>Ajustar vista</summary>
      <div id="view-options">
        <label>Tamaño <select id="display-size"><option value="0.85">85 %</option><option value="1" selected>100 %</option><option value="1.15">115 %</option><option value="1.3">130 %</option></select></label>
        <label>Columna de comprobaciones <select id="display-width"><option value="18">Estrecha</option><option value="21" selected>Normal</option><option value="31">Ancha</option></select></label>
        <label><input id="display-fit" type="checkbox" checked> Ajustar filas al alto disponible</label>
        <label><input id="display-contrast" type="checkbox"> Contraste adicional</label>
      </div>
    </details>
  </div>
  <p id="full-message" role="status" hidden></p>
</header>
<div id="matrix" role="region" aria-label="Matriz de resultados" tabindex="0"><table id="m"></table></div>
<p id="no-results" hidden></p>
<footer id="legend"><span><span class="k PASS" aria-hidden="true">✓</span>Correcto</span><span><span class="k FAIL" aria-hidden="true">✕</span>Incorrecto</span><span><span class="k UNEVALUATED" aria-hidden="true">?</span>Sin evaluar (incidencia técnica)</span><span><span class="k EMPTY" aria-hidden="true">·</span>Sin dato</span><span id="provisional-key" hidden>* Nota provisional</span></footer>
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
const roundProgress = document.getElementById('round-progress')
const roundCount = document.getElementById('round-count')
const roundPercent = document.getElementById('round-percent')
const roundBar = document.getElementById('round-bar')
const fullscreen = document.getElementById('fullscreen')
const fullMessage = document.getElementById('full-message')
const noResults = document.getElementById('no-results')
const legend = document.getElementById('legend')
const provisionalKey = document.getElementById('provisional-key')
const displaySize = document.getElementById('display-size')
const displayWidth = document.getElementById('display-width')
const displayFit = document.getElementById('display-fit')
const displayContrast = document.getElementById('display-contrast')
const preferencesKey = 'heimdall-projection-display'
const displayDefaults = { size: '1', width: '21', fit: true, contrast: false }
let display = displayDefaults
let round = null, roundAt = 0
const tip = document.getElementById('tip')
const UNAVAILABLE = 'Equipo no disponible'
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
  const progress = round.state === 'running' ? round.progress : null
  roundProgress.hidden = !progress
  if (progress) {
    const count = progress.done + ' de ' + progress.total + ' corregidos'
    const percent = Math.round(progress.done * 100 / progress.total) + ' %'
    if (roundCount.textContent !== count) roundCount.textContent = count
    if (roundPercent.textContent !== percent) roundPercent.textContent = percent
    roundBar.max = progress.total
    roundBar.value = progress.done
  }
}
function status() {
  view.classList.toggle('offline', failing)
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
function show(anchor, name, check, state, unavailable) {
  const s = el('span', 'ts')
  if (unavailable) s.textContent = UNAVAILABLE
  else s.append(el('span', 'k ' + state, SIGN[state]), WORDS[state])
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
  const compare = s.highlightChanges !== false ? before : null
  const checkKeys = s.checks.map((c) => JSON.stringify([c.description, c.weight]))
  const ambiguousChecks = duplicates(checkKeys)
  const ambiguousNames = duplicates(s.students.map((st) => st.name))
  const changed = []
  const highlight = (node) => { node.classList.toggle('changed', true); changed.push(node) }
  const { scrollTop, scrollLeft } = matrix
  table.replaceChildren()
  matrix.hidden = !(s.students.length && s.checks.length)
  legend.hidden = matrix.hidden
  provisionalKey.hidden = true
  noResults.hidden = !matrix.hidden
  noResults.textContent = s.round?.state === 'running' ? 'Los resultados aparecerán al terminar la corrección.' : 'No hay resultados visibles.'
  columns = s.students.map(() => [])
  const head = el('thead'); const names = el('tr')
  const checkHeader = el('th', 'check', 'Comprobación')
  checkHeader.scope = 'col'; names.append(checkHeader)
  s.students.forEach((st, j) => {
    const th = el('th', 'name')
    th.scope = 'col'; th.title = st.name
    th.append(el('span', '', st.name))
    if (st.unavailable && (s.showGrades === false || st.grade)) th.append(el('span', 'unavailable', UNAVAILABLE))
    names.append(th); columns[j].push(th)
    th.addEventListener('mouseenter', () => enter({ row: null, col: j, chip: null }))
    th.addEventListener('mouseleave', leave)
  })
  head.append(names)
  if (s.showGrades !== false) head.append(drawGrades(s, compare, ambiguousNames, highlight))
  table.append(head)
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
      const cell = el('td', st.unavailable ? 'no-equipment' : '')
      const chip = st.unavailable ? null : el('span', 'c ' + state, SIGN[state])
      cell.setAttribute('aria-label', st.unavailable ? UNAVAILABLE : WORDS[state])
      if (chip) cell.append(chip)
      if (compare && !ambiguousNames.has(st.name) && !ambiguousChecks.has(checkKeys[i]) && compare.students[j].cells[i] !== state) highlight(chip || cell)
      tr.append(cell); columns[j].push(cell)
      cell.addEventListener('mouseenter', () => { enter({ row: tr, col: j, chip }); show(cell, st.name, text, state, st.unavailable) })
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
function drawGrades(s, before, ambiguousNames, highlight) {
  const grades = el('tr', 'grade')
  const gradeHeader = el('th', 'check', 'Nota sobre ' + s.max)
  gradeHeader.scope = 'row'; grades.append(gradeHeader)
  const graded = s.students.filter((st) => st.grade)
  const final = graded.filter((st) => st.label !== 'Provisional')
  const group = final.length ? final : graded.length ? graded : s.students
  const commonLabel = gradeDetails(group[0]?.label || '')
  const sharedLabel = commonLabel && group.every((st) => st.label === commonLabel) ? commonLabel : ''
  if (sharedLabel) gradeHeader.append(el('span', 'l', ' · ' + sharedLabel))
  s.students.forEach((st, j) => {
    const td = el('td')
    const grade = el('span', 'g ' + st.tone, st.grade || '—')
    const old = before && before.showGrades !== false ? before.students[j] : null
    const showEquipment = st.unavailable && !st.grade
    const marked = st.grade && st.label === 'Provisional' && sharedLabel !== 'Provisional'
    if (marked) {
      grade.append(el('sup', 'grade-mark', '*'))
      provisionalKey.hidden = false
    }
    if (old && !ambiguousNames.has(st.name) && (old.grade !== st.grade || old.tone !== st.tone || old.label !== st.label)) highlight(grade)
    td.title = showEquipment ? UNAVAILABLE + ' · ' + st.label : st.label
    td.append(showEquipment ? el('span', 'unavailable', UNAVAILABLE) : grade)
    if (st.label && st.label !== sharedLabel) {
      td.append(el('span', gradeDetails(st.label) && !marked && !showEquipment ? 'l ' + st.tone : 'sr', st.label))
    }
    grades.append(td); columns[j].push(td)
  })
  return grades
}
function fit() {
  if (!shown || matrix.hidden) return
  const size = Number(display.size)
  table.style.setProperty('--students-min', Math.ceil(previous.students.length * MIN_STUDENT * size) + 'px')
  const available = matrix.clientHeight - table.tHead.offsetHeight
  const min = Math.round(MIN_ROW * size), max = Math.round(MAX_ROW * size)
  const height = display.fit ? Math.floor(available / previous.checks.length) : Math.round(38 * size)
  table.style.setProperty('--row-height', Math.max(min, Math.min(max, height)) + 'px')
}
function chooseDisplay(raw) {
  display = {
    size: ['0.85', '1', '1.15', '1.3'].includes(raw?.size) ? raw.size : displayDefaults.size,
    width: ['18', '21', '31'].includes(raw?.width) ? raw.width : displayDefaults.width,
    fit: raw?.fit !== false,
    contrast: raw?.contrast === true
  }
  displaySize.value = display.size
  displayWidth.value = display.width
  displayFit.checked = display.fit
  displayContrast.checked = display.contrast
  view.style.setProperty('--size', display.size)
  table.style.setProperty('--wording-width', display.width + 'vw')
  table.style.setProperty('--wording-limit', display.width === '31' ? '600px' : '390px')
  view.classList.toggle('strong', display.contrast)
  leave(); fit()
}
try { chooseDisplay(JSON.parse(localStorage.getItem(preferencesKey))) } catch { chooseDisplay(displayDefaults) }
for (const control of [displaySize, displayWidth, displayFit, displayContrast]) control.addEventListener('change', () => {
  chooseDisplay({ size: displaySize.value, width: displayWidth.value, fit: displayFit.checked, contrast: displayContrast.checked })
  try { localStorage.setItem(preferencesKey, JSON.stringify(display)) } catch { /* Display still works without storage. */ }
})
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
