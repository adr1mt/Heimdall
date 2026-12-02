import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import { PAGE_HTML, PAGE_JS } from '../src/main/projection-page'

// A DOM just big enough for the page script: elements with textContent,
// className, children, hidden and event listeners. Layout measurements are
// supplied here; the projected geometry is exercised in Chromium.
// There is no innerHTML at all: a script that tried it would write nothing.
class Node {
  className = ''
  hidden = false
  title = ''
  style = {
    transform: '',
    fontSize: '',
    properties: new Map<string, string>(),
    setProperty(name: string, value: string): void { this.properties.set(name, String(value)) }
  }
  attributes = new Map<string, string>()
  clientHeight = 80
  children: Node[] = []
  offsetWidth = 200
  offsetHeight = 80
  listeners: Record<string, (() => void)[]> = {}
  private text = ''
  constructor(readonly tag: string) {}
  get tHead(): Node | undefined { return this.children.find((child) => child.tag === 'thead') }
  setAttribute(name: string, value: string): void { this.attributes.set(name, value) }
  get textContent(): string { return this.text + this.children.map((c) => c.textContent).join('') }
  set textContent(value: string) { this.text = value; this.children = [] }
  append(...nodes: (Node | string)[]): void {
    for (const n of nodes) { if (typeof n === 'string') { const t = new Node('#text'); t.textContent = n; this.children.push(t) } else this.children.push(n) }
  }
  replaceChildren(...nodes: Node[]): void { this.children = []; this.text = ''; this.append(...nodes) }
  get classList(): { toggle: (c: string, on: boolean) => void; contains: (c: string) => boolean } {
    const list = (): string[] => this.className.split(' ').filter(Boolean)
    return {
      contains: (c) => list().includes(c),
      toggle: (c, on) => { const rest = list().filter((x) => x !== c); this.className = (on ? [...rest, c] : rest).join(' ') }
    }
  }
  addEventListener(type: string, fn: () => void): void { (this.listeners[type] ??= []).push(fn) }
  fire(type: string): void { for (const fn of this.listeners[type] ?? []) fn() }
  getBoundingClientRect(): { left: number; right: number; top: number; height: number } { return { left: 100, right: 140, top: 300, height: 30 } }
}

interface Page { byId: Record<string, Node>; answer: (r: Answer) => void }
type Answer = { status: number; body?: unknown } | 'network-error'

const SNAPSHOT = {
  title: 'Práctica 3',
  max: '10',
  checks: [{ description: 'Servicio activo', weight: 1 }, { description: 'Puerto abierto', weight: 2 }],
  students: [
    { name: 'Ana', grade: '7,5', label: 'Provisional', tone: 'pending', cells: ['PASS', 'UNEVALUATED'] },
    { name: 'Bruno', grade: '', label: 'Sin nota final', tone: 'neutral', cells: ['FAIL', 'EMPTY'] }
  ]
}

function start(snapshot: unknown = SNAPSHOT): Page {
  const byId: Record<string, Node> = {}
  for (const id of ['wait', 'view', 'top', 'grid', 'm', 'legend', 'live', 'title', 'tip', 'round', 'round-label', 'round-time', 'fit', 'fullscreen']) byId[id] = new Node('div')
  byId.view.hidden = true
  byId.view.clientHeight = 1080
  byId.tip.hidden = true
  byId.round.hidden = true
  let next: Answer = { status: 200, body: { state: 'allowed', version: 1, snapshot } }
  const fetch = async (): Promise<unknown> => {
    const a = next
    if (a === 'network-error') throw new TypeError('Failed to fetch')
    return { status: a.status, json: async () => a.body }
  }
  const document = {
    getElementById: (id: string) => byId[id],
    createElement: (tag: string) => new Node(tag),
    fullscreenEnabled: true,
    addEventListener: () => {}
  }
  runInNewContext(PAGE_JS, {
    document, fetch, AbortController, Date, Object,
    setTimeout, clearTimeout, setInterval,
    getComputedStyle: () => ({ paddingTop: '16px', paddingBottom: '16px', rowGap: '10px', fontSize: '19px' }),
    window: { addEventListener: () => {}, innerWidth: 1920, innerHeight: 1080 }
  })
  return { byId, answer: (r) => { next = r } }
}

const table = (p: Page): string => p.byId.m.textContent
const checkRows = (p: Page): Node[] => p.byId.m.children[2].children
const shown = (p: Page): boolean => !p.byId.view.hidden && p.byId.m.children.length > 0
// Every node of the table, flattened, to see which ones a hover lit up.
const all = (n: Node): Node[] => [n, ...n.children.flatMap(all)]
const lit = (p: Page, cls: string): string[] => all(p.byId.m).filter((n) => n.classList.contains(cls)).map((n) => n.tag + ':' + n.textContent)
const parts = (p: Page): string[] => p.byId.tip.children.map((n) => n.textContent)

describe('projection page', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 1, 10, 42, 7)) })
  afterEach(() => { vi.useRealTimers() })

  it('never writes markup', () => {
    expect(PAGE_JS).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/)
    expect(PAGE_HTML).not.toMatch(/innerHTML|<script>[^<]/)
  })

  it('loads nothing from anywhere: no links, images, fonts or remote URLs', () => {
    expect(PAGE_HTML).not.toMatch(/https?:|url\(|@import|@font-face|<link|<img|<iframe/i)
    expect(PAGE_JS).not.toMatch(/https?:|new Image|import\(/)
    expect(PAGE_HTML.match(/<script[^>]*>/g)).toEqual(['<script src="/app.js">'])
  })

  it('counts down to the next round on its own clock and names the round in progress', async () => {
    const p = start()
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, round: { state: 'waiting', pass: 2, left: 272 } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.hidden).toBe(false)
    expect(p.byId['round-label'].textContent).toBe('Próxima corrección')
    expect(p.byId['round-time'].hidden).toBe(false)
    expect(p.byId['round-time'].textContent).toBe('04:32')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(p.byId['round-time'].textContent).toBe('04:22')
    await vi.advanceTimersByTimeAsync(300_000)
    expect(p.byId['round-label'].textContent).toBe('Empieza la vuelta…')
    expect(p.byId['round-time'].hidden).toBe(true)
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Corrigiendo vuelta 3…')
    expect(p.byId['round-time'].hidden).toBe(true)
    p.answer({ status: 200, body: { state: 'allowed', version: 4, snapshot: { ...SNAPSHOT, round: { state: 'paused', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Examen en pausa')
    expect(p.byId['round-time'].hidden).toBe(true)
    p.answer({ status: 200, body: { state: 'allowed', version: 5, snapshot: { ...SNAPSHOT, round: null } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.hidden).toBe(true)
  })

  it('shows how many students the running round has finished, and only while it runs (ADR-0049)', async () => {
    const p = start()
    const progress = { done: 8, total: 15 }
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 3, left: null, progress } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Corrigiendo vuelta 3…')
    expect(p.byId['round-time'].hidden).toBe(false)
    expect(p.byId['round-time'].textContent).toBe('8 de 15')
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, round: { state: 'paused', pass: 3, left: null, progress } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Examen en pausa')
    expect(p.byId['round-time'].hidden).toBe(true)
    p.answer({ status: 200, body: { state: 'allowed', version: 4, snapshot: { ...SNAPSHOT, round: { state: 'waiting', pass: 3, left: 272, progress } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-time'].textContent).toBe('04:32')
    p.answer({ status: 200, body: { state: 'allowed', version: 5, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 4, left: null, progress: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Corrigiendo vuelta 4…')
    expect(p.byId['round-time'].hidden).toBe(true)
    p.answer({ status: 200, body: { state: 'allowed', version: 6, snapshot: { ...SNAPSHOT, round: null } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.hidden).toBe(true)
  })

  it('hides the round clock when the page stops showing the matrix', async () => {
    const p = start()
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 1, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.hidden).toBe(false)
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.hidden).toBe(true)
  })

  it('gives the clock its own slot with tabular digits and labels the icon controls', () => {
    expect(PAGE_HTML).toMatch(/#round-time\{[^}]*font-variant-numeric:tabular-nums/)
    expect(PAGE_HTML).toMatch(/<strong id="round-time" hidden>/)
    expect(PAGE_HTML).toMatch(/<button id="fit"[^>]+aria-label="Ajustar vista"[^>]+title=/)
    expect(PAGE_HTML).toMatch(/<button id="fullscreen"[^>]+aria-label="Pantalla completa"[^>]+title=/)
  })

  it('has a legend for every cell', () => {
    for (const text of ['✓</span>Correcto', '×</span>Incorrecto', '?</span>Incidencia técnica', '·</span>Sin datos']) {
      expect(PAGE_HTML).toContain(text)
    }
  })

  it('puts the grade row under the names, in the fixed header', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [, head, body] = p.byId.m.children
    expect(head.tag).toBe('thead')
    expect(head.children.map((r) => r.children[0].textContent)).toEqual(['Comprobación', 'Nota provisional sobre 10'])
    // «Provisional» once, in the row caption, never under each grade (T248).
    expect(head.children[1].children[1].textContent).toBe('7,5')
    expect(head.children[1].textContent).toContain('—Sin nota final')
    expect(body.children).toHaveLength(2)
    expect(body.children[1].textContent).toBe('Puerto abierto×2?·')
    expect(body.children[0].children[0].title).toBe('Servicio activo')
  })

  it('moves a shared best-grade label to the row and keeps unfinished grades explicit', async () => {
    const p = start()
    p.answer({
      status: 200, body: { state: 'allowed', version: 2, snapshot: {
        ...SNAPSHOT,
        students: [
          { ...SNAPSHOT.students[0], grade: '0,0', label: 'Mejor nota', tone: 'fail' },
          SNAPSHOT.students[0], SNAPSHOT.students[1],
          { ...SNAPSHOT.students[0], grade: '10,0', label: 'Mejor nota', tone: 'pass' }
        ]
      } }
    })
    await vi.advanceTimersByTimeAsync(2000)
    const grades = p.byId.m.tHead!.children[1]
    expect(grades.children.map((c) => c.textContent)).toEqual(['Mejor nota sobre 10', '0,0', '7,5', '—Sin nota final', '10,0'])
  })

  it('says «Nota sobre 10» when nobody is provisional', async () => {
    const p = start({ ...SNAPSHOT, students: [{ ...SNAPSHOT.students[0], label: 'Nota final', tone: 'pass' }, SNAPSHOT.students[1]] })
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId.m.tHead!.children[1].children[0].textContent).toBe('Nota final sobre 10')
    const q = start({ ...SNAPSHOT, students: [SNAPSHOT.students[1]] })
    await vi.advanceTimersByTimeAsync(2000)
    expect(q.byId.m.tHead!.children[1].children[0].textContent).toBe('Nota sobre 10')
  })

  it('accentuates only cells whose status changed in the same matrix', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    expect(lit(p, 'changed')).toEqual([])
    const students = [SNAPSHOT.students[0], { ...SNAPSHOT.students[1], cells: ['PASS', 'EMPTY'] }]
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, students } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual(['span:✓'])
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, students } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual([])
    p.answer({ status: 200, body: { state: 'allowed', version: 4, snapshot: { ...SNAPSHOT, title: 'Otro examen' } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual([])
  })

  it('grows a small matrix to fill the screen and switches to comfortable rows', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const prop = (name: string) => p.byId.view.style.properties.get(name)
    // Two checks in 1080 px: the largest scale, rows at 42 × 1.8.
    expect(prop('--u')).toBe('1.8')
    expect(prop('--row-height')).toBe('76px')
    p.byId.fit.fire('click')
    expect(p.byId.fit.attributes.get('aria-pressed')).toBe('false')
    expect(p.byId.fit.title).toMatch(/^Filas cómodas/)
    expect(prop('--u')).toBe('1')
    expect(prop('--row-height')).toBe('34px')
    p.byId.fit.fire('click')
    expect(p.byId.fit.attributes.get('aria-pressed')).toBe('true')
    expect(p.byId.fit.title).toMatch(/^Vista ajustada/)
    expect(prop('--u')).toBe('1.8')
    expect(prop('--row-height')).toBe('76px')
  })

  it('keeps a full matrix at scale 1 with rows that share the height', async () => {
    const checks = Array.from({ length: 35 }, (_, i) => ({ description: 'Comprobación ' + i, weight: 1 }))
    const students = SNAPSHOT.students.map((st) => ({ ...st, cells: checks.map(() => 'FAIL') }))
    const p = start({ ...SNAPSHOT, checks, students })
    await vi.advanceTimersByTimeAsync(0)
    // 1080 − 3 × 30 measured − 32 padding − 20 gaps − 1 slack, over 35 rows.
    expect(p.byId.view.style.properties.get('--u')).toBe('1')
    expect(p.byId.view.style.properties.get('--row-height')).toBe('26px')
  })

  it('tightens rows to 20 px only when that saves the matrix from scrolling', async () => {
    const rowsFor = async (n: number): Promise<string | undefined> => {
      const checks = Array.from({ length: n }, (_, i) => ({ description: 'Comprobación ' + i, weight: 1 }))
      const students = SNAPSHOT.students.map((st) => ({ ...st, cells: checks.map(() => 'UNEVALUATED') }))
      const p = start({ ...SNAPSHOT, checks, students })
      await vi.advanceTimersByTimeAsync(0)
      return p.byId.view.style.properties.get('--row-height')
    }
    // 937 px of room: 45 rows fit at 20 px; 50 would not fit even at 20 px.
    expect(await rowsFor(45)).toBe('20px')
    expect(await rowsFor(50)).toBe('22px')
  })

  it('shrinks only the names and labels that do not fit, and lets the last resort wrap', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [ana, bruno] = p.byId.m.tHead!.children[0].children.slice(1).map((th) => th.children[0])
    // Ana needs 6 px of width per px of font in an 89 px column; Bruno never fits.
    Object.defineProperty(ana, 'scrollWidth', { get: () => parseFloat(ana.style.fontSize || '19') * 6 })
    Object.defineProperty(ana, 'clientWidth', { value: 89 })
    Object.defineProperty(bruno, 'scrollWidth', { value: 500 })
    Object.defineProperty(bruno, 'clientWidth', { value: 89 })
    const label = p.byId.m.tHead!.children[1].children[2].children[1]
    expect(label.textContent).toBe('Sin nota final')
    Object.defineProperty(label, 'scrollWidth', { get: () => parseFloat(label.style.fontSize || '19') * 6 })
    Object.defineProperty(label, 'clientWidth', { value: 89 })
    p.byId.fit.fire('click'); p.byId.fit.fire('click')
    expect(p.byId.view.style.properties.get('--u')).toBe('1')
    expect(label.style.fontSize).toBe('15px')
    expect(label.className).toBe('l neutral')
    expect(ana.style.fontSize).toBe('15px') // 90 px: within the 1 px rounding allowance
    expect(ana.className).toBe('')
    expect(bruno.style.fontSize).toBe('12px')
    expect(bruno.className).toBe('tight')
    expect(PAGE_HTML).toMatch(/th\.name span\{[^}]*-webkit-line-clamp:2/)
    expect(PAGE_HTML).not.toMatch(/th\.name span\{[^}]*overflow-wrap:anywhere/)
    expect(PAGE_HTML).toMatch(/th\.name span\.tight\{-webkit-line-clamp:3;overflow-wrap:anywhere\}/)
  })

  it('keeps the weight outside the part of a check name that can be cut', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const line = checkRows(p)[1].children[0].children[0]
    expect(line.className).toBe('cn')
    expect(line.children.map((n) => n.className + ':' + n.textContent)).toEqual(['d:Puerto abierto', 'w:×2'])
    expect(PAGE_HTML).toMatch(/\.d\{[^}]*text-overflow:ellipsis/)
    expect(PAGE_HTML).toMatch(/\.w\{flex:none;/)
  })

  it('shows the action of the fit control as its icon, like full screen', () => {
    expect(PAGE_HTML).toContain('#fit[aria-pressed=true] .stretch,#fit[aria-pressed=false] .relax{display:none}')
    expect(PAGE_HTML).toMatch(/<path class="relax"/)
    expect(PAGE_HTML).toMatch(/<path class="stretch"/)
  })

  it('lights up the row and column of a cell and explains it in a tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const row = checkRows(p)[1]
    const cell = row.children[1]
    cell.fire('mouseenter')
    expect(p.byId.tip.hidden).toBe(false)
    expect(p.byId.tip.className).toBe('on')
    expect(parts(p)).toEqual(['Ana', 'Puerto abierto', '?Sin evaluar (problema técnico, no cuenta como fallo)'])
    expect(p.byId.tip.title).toBe('')
    expect(lit(p, 'hr')).toEqual(['tr:Puerto abierto×2?·'])
    expect(lit(p, 'hc')).toEqual(['th:Ana', 'td:7,5', 'td:✓', 'td:?'])
    expect(lit(p, 'on')).toEqual(['span:?'])
    // Right of the cell, centred on it, as a transform: no layout change.
    expect(p.byId.tip.style.transform).toBe('translate(150px,275px)')
    cell.fire('mouseleave')
    expect(p.byId.tip.hidden).toBe(true)
    expect([...lit(p, 'hr'), ...lit(p, 'hc'), ...lit(p, 'on')]).toEqual([])
  })

  it('names each state in words in the tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [first, second] = checkRows(p)
    const said = (cell: Node): string => { cell.fire('mouseenter'); const t = parts(p)[2]; cell.fire('mouseleave'); return t }
    expect([said(first.children[1]), said(first.children[2]), said(second.children[2])])
      .toEqual(['✓Correcto', '×Incorrecto', '·Sin dato (aún no hay resultado)'])
    expect(p.byId.tip.hidden).toBe(true)
  })

  it('says «Equipo no disponible» once under the name and dims that column (ADR-0048)', async () => {
    const down = { ...SNAPSHOT, students: [SNAPSHOT.students[0], { name: 'Carla', grade: '', label: 'Sin nota final', tone: 'neutral', unreachable: true, cells: ['UNEVALUATED', 'UNEVALUATED'] }] }
    const p = start(down)
    await vi.advanceTimersByTimeAsync(0)
    const [ana, carla] = p.byId.m.tHead!.children[0].children.slice(1)
    expect(carla.textContent).toBe('CarlaEquipo no disponible')
    expect(carla.title).toBe('Carla · Equipo no disponible')
    expect(ana.textContent).toBe('Ana')
    const rows = checkRows(p)
    // Still unevaluated, still shown: only dimmed, with the reason in words.
    expect(rows.map((r) => r.children[2].className)).toEqual(['down', 'down'])
    expect(rows.map((r) => r.children[2].textContent)).toEqual(['?', '?'])
    expect(rows.map((r) => r.children[1].className)).toEqual(['', ''])
    rows[1].children[2].fire('mouseenter')
    expect(parts(p)[2]).toBe('?Sin evaluar: equipo no disponible (no cuenta como fallo)')
    rows[1].children[2].fire('mouseleave')
    // Ana's own «?» keeps the usual wording.
    rows[1].children[1].fire('mouseenter')
    expect(parts(p)[2]).toBe('?Sin evaluar (problema técnico, no cuenta como fallo)')
  })

  it('lights up only the column over a name, with no tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const name = p.byId.m.tHead!.children[0].children[2]
    name.fire('mouseenter')
    expect(p.byId.tip.hidden).toBe(true)
    expect(lit(p, 'hr')).toEqual([])
    expect(lit(p, 'hc')).toEqual(['th:Bruno', 'td:—Sin nota final', 'td:×', 'td:·'])
    name.fire('mouseleave')
    expect(lit(p, 'hc')).toEqual([])
  })

  it('drops the tooltip when the table goes away', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    checkRows(p)[0].children[1].fire('mouseenter')
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.tip.hidden).toBe(true)
  })

  it('keeps still when the browser asks for less motion', () => {
    expect(PAGE_HTML).toMatch(/prefers-reduced-motion:reduce[\s\S]*\.c\.changed\{animation:none\}/)
    expect(PAGE_HTML).toMatch(/prefers-reduced-motion:reduce[\s\S]*#grid\{transition:none\}/)
  })

  it('shows when it last heard from the laptop, counting unchanged answers', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId.live.textContent).toBe('En directo · actualizado 10:42:07')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.live.textContent).toBe('En directo · actualizado 10:42:09')
  })

  it('dims the table on a short cut and recovers without losing it', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer('network-error')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(shown(p)).toBe(true)
    expect(p.byId.view.className).toBe('offline')
    expect(p.byId.live.textContent).toBe('Sin conexión con el portátil · datos de las 10:42:07 · reintentando')
    expect(table(p)).toContain('Servicio activo')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.view.className).toBe('')
    expect(p.byId.live.textContent).toMatch(/^En directo · actualizado 10:42:1\d$/)
  })

  it('dims the table only slightly on a cut, so it still reads (T245)', () => {
    const dim = Number(PAGE_HTML.match(/#view\.offline #grid\{opacity:([.\d]+)\}/)?.[1])
    expect(dim).toBeGreaterThanOrEqual(0.8)
    expect(dim).toBeLessThan(1)
  })

  it('stops the countdown while the laptop is out of reach and resumes with it', async () => {
    const p = start({ ...SNAPSHOT, round: { state: 'waiting', pass: 2, left: 272 } })
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId['round-time'].textContent).toBe('04:32')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(4_000)
    expect(p.byId['round-time'].textContent).toBe('04:28')
    p.answer('network-error')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(p.byId.view.className).toBe('offline')
    // Frozen at the last answer (10:42:11), not running on in the dark.
    expect(p.byId['round-time'].textContent).toBe('04:28')
    expect(p.byId.live.textContent).toBe('Sin conexión con el portátil · datos de las 10:42:11 · reintentando')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.view.className).toBe('')
    // Back in touch, the laptop's time is the truth again.
    expect(p.byId['round-time'].textContent).toMatch(/^04:0\d$/)
  })

  it('gives up after 30 seconds without contact', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer('network-error')
    await vi.advanceTimersByTimeAsync(29_000)
    expect(shown(p)).toBe(true)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(shown(p)).toBe(false)
    expect(table(p)).toBe('')
    expect(p.byId.wait.textContent).toBe('La proyección está apagada.')
  })

  it('drops the table at once when the laptop no longer allows it', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(shown(p)).toBe(false)
    expect(p.byId.wait.textContent).toBe('El profesor no ha permitido esta conexión.')
  })

  it('keeps projection text and glyphs legible on their surfaces', () => {
    const vars = new Map([...PAGE_HTML.matchAll(/--([a-z-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
    const lum = (hex: string): number => [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0)
    const contrast = (fg: string, bg: string): number => {
      const x = lum(vars.get(fg)!), y = lum(vars.get(bg)!)
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
    }
    for (const tone of ['ink', 'muted', 'grade-pass', 'grade-fail', 'technical', 'clock']) {
      for (const bg of ['paper', 'bg', 'stripe', 'grades', 'cross']) {
        expect(contrast(tone, bg), tone + ' on ' + bg).toBeGreaterThanOrEqual(4.5)
      }
    }
    for (const state of ['pass', 'fail', 'technical', 'empty']) {
      for (const bg of ['paper', 'stripe']) {
        expect(contrast(state, bg), state + ' on ' + bg).toBeGreaterThanOrEqual(4.5)
      }
      for (const bg of ['cross', state + '-bg']) {
        expect(contrast(state, bg), state + ' on ' + bg).toBeGreaterThanOrEqual(3)
      }
      expect(contrast('paper', 'flash-' + state), state + ' flash').toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast('focus', 'cross')).toBeGreaterThanOrEqual(3)
  })
})
