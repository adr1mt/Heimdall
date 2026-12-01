import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import { PAGE_HTML, PAGE_JS } from '../src/main/projection-page'

// A DOM just big enough for the page script: elements with textContent,
// className, children, hidden and event listeners. The fitting code receives
// fixed measurements here; the browser is what verifies actual layout.
// There is no innerHTML at all: a script that tried it would write nothing.
class Node {
  className = ''
  hidden = false
  title = ''
  style = { transform: '', setProperty: (key: string, value: string) => { this.css[key] = value } }
  css: Record<string, string> = {}
  attributes: Record<string, string> = {}
  children: Node[] = []
  offsetWidth = 200
  offsetHeight = 80
  clientHeight = 800
  scrollTop = 0
  scrollLeft = 0
  value = ''
  checked = false
  listeners: Record<string, (() => void)[]> = {}
  private text = ''
  constructor(readonly tag: string) {}
  get tHead(): Node { return this.children[0] }
  setAttribute(name: string, value: string): void { this.attributes[name] = value }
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

function start(fullscreen: 'unsupported' | 'allowed' | 'rejected' = 'unsupported'): Page {
  const byId: Record<string, Node> = {}
  for (const id of ['wait', 'view', 'matrix', 'm', 'live', 'title', 'tip', 'round', 'round-label', 'round-value',
    'round-progress', 'round-count', 'round-percent', 'round-bar', 'fullscreen', 'full-message', 'no-results',
    'legend', 'provisional-key', 'display-size', 'display-width', 'display-fit', 'display-contrast']) byId[id] = new Node('div')
  byId.view.hidden = true
  byId.tip.hidden = true
  byId.round.hidden = true
  byId.fullscreen.hidden = true
  byId['full-message'].hidden = true
  let next: Answer = { status: 200, body: { state: 'allowed', version: 1, snapshot: SNAPSHOT } }
  const fetch = async (): Promise<unknown> => {
    const a = next
    if (a === 'network-error') throw new TypeError('Failed to fetch')
    return { status: a.status, json: async () => a.body }
  }
  const events = new Node('document')
  const document = {
    getElementById: (id: string) => byId[id],
    createElement: (tag: string) => new Node(tag),
    fullscreenEnabled: fullscreen !== 'unsupported',
    fullscreenElement: null as object | null,
    documentElement: {
      requestFullscreen: async () => {
        if (fullscreen === 'rejected') throw new Error('Fullscreen not allowed')
        document.fullscreenElement = document.documentElement
        events.fire('fullscreenchange')
      }
    },
    exitFullscreen: async () => {
      document.fullscreenElement = null
      events.fire('fullscreenchange')
    },
    addEventListener: events.addEventListener.bind(events)
  }
  runInNewContext(PAGE_JS, {
    document, fetch, AbortController, Date, Object,
    setTimeout, clearTimeout, setInterval,
    window: { addEventListener: () => {}, innerWidth: 1920, innerHeight: 1080 }
  })
  return { byId, answer: (r) => { next = r } }
}

const table = (p: Page): string => p.byId.m.textContent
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
    expect(p.byId['round-value'].textContent).toBe('04:32')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(p.byId['round-value'].textContent).toBe('04:22')
    await vi.advanceTimersByTimeAsync(240_000)
    expect(p.byId['round-value'].textContent).toBe('00:22')
    expect(p.byId.round.classList.contains('soon')).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(p.byId['round-value'].textContent).toBe('A punto de empezar')
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Vuelta 3')
    expect(p.byId['round-value'].textContent).toBe('Corrigiendo…')
    p.answer({ status: 200, body: { state: 'allowed', version: 4, snapshot: { ...SNAPSHOT, round: { state: 'paused', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId['round-label'].textContent).toBe('Modo examen')
    expect(p.byId['round-value'].textContent).toBe('En pausa')
    p.answer({ status: 200, body: { state: 'allowed', version: 5, snapshot: { ...SNAPSHOT, round: null } } })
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

  it('shows real progress before results exist and removes it when the run finishes', async () => {
    const p = start()
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: {
      ...SNAPSHOT, students: [], checks: [], round: { state: 'running', pass: 1, progress: { done: 8, total: 15 } }
    } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.matrix.hidden).toBe(true)
    expect(p.byId['no-results'].hidden).toBe(false)
    expect(p.byId['round-count'].textContent).toBe('8 de 15 corregidos')
    expect(p.byId['round-percent'].textContent).toBe('53 %')
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: {
      ...SNAPSHOT, round: { state: 'waiting', pass: 1, left: 299 }
    } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId['round-progress'].hidden).toBe(true)
    expect(p.byId.matrix.hidden).toBe(false)
  })

  it('shows a single equipment notice and suppresses repeated question marks and hidden grades', async () => {
    const p = start()
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: {
      ...SNAPSHOT, showGrades: false, highlightChanges: false, students: [
        { ...SNAPSHOT.students[0], cells: ['UNEVALUATED', 'UNEVALUATED'], unavailable: true }, SNAPSHOT.students[1]
      ]
    } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.m.tHead.children).toHaveLength(1)
    expect(lit(p, 'unavailable')).toEqual(['span:Equipo no disponible'])
    expect(lit(p, 'no-equipment')).toEqual(['td:', 'td:'])
    expect(lit(p, 'changed')).toEqual([])
  })

  it('puts the round clock and fullscreen button in the header', () => {
    const header = PAGE_HTML.match(/<header[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? ''
    for (const id of ['title', 'live', 'round-label', 'round-value', 'fullscreen']) {
      expect(header).toContain('id="' + id + '"')
    }
  })

  it('has a legend for every cell', () => {
    for (const text of ['✓</span>Correcto', '✕</span>Incorrecto', '?</span>Sin evaluar (incidencia técnica)', '·</span>Sin dato']) {
      expect(PAGE_HTML).toContain(text)
    }
  })

  it('lets the classroom enter and leave fullscreen', async () => {
    const p = start('allowed')
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId.fullscreen.hidden).toBe(false)
    p.byId.fullscreen.fire('click')
    expect(p.byId.fullscreen.textContent).toBe('Salir de pantalla completa')
    p.byId.fullscreen.fire('click')
    expect(p.byId.fullscreen.textContent).toBe('Pantalla completa')
  })

  it('reports a rejected fullscreen request and omits the control on unsupported browsers', async () => {
    const p = start('rejected')
    const unsupported = start()
    await vi.advanceTimersByTimeAsync(0)
    expect(unsupported.byId.fullscreen.hidden).toBe(true)
    p.byId.fullscreen.fire('click')
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId['full-message'].hidden).toBe(false)
    expect(p.byId['full-message'].textContent).toContain('El navegador no ha permitido')
    expect(shown(p)).toBe(true)
  })

  it('puts the grade row under the names, in the fixed header', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [head, body] = p.byId.m.children
    expect(head.tag).toBe('thead')
    expect(head.children.map((r) => r.children[0].textContent)).toEqual(['Comprobación', 'Nota sobre 10 · Provisional'])
    expect(head.children[1].children[1].textContent).toBe('7,5')
    expect(head.children[1].textContent).toContain('—Sin nota final')
    expect(body.children).toHaveLength(2)
    expect(body.children[1].textContent).toBe('Puerto abierto×2?·')
    expect(body.children[0].children[0].title).toBe('Servicio activo')
    expect(body.children[0].children[1].attributes['aria-label']).toBe('Correcto')
  })

  it('shows a shared grade label just once and preserves individual meanings', async () => {
    const p = start()
    const students = SNAPSHOT.students.map((st) => ({ ...st, label: 'Provisional', tone: 'pending', grade: '7,5' }))
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, students } } })
    await vi.advanceTimersByTimeAsync(2000)
    const gradeRow = () => p.byId.m.tHead.children[1].children
    expect(gradeRow().map((cell) => cell.textContent)).toEqual(['Nota sobre 10 · Provisional', '7,5', '7,5'])
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: {
      ...SNAPSHOT, students: [{ ...students[0], label: 'Aprobado', tone: 'pass' }, students[1]]
    } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(gradeRow()[1].children[1].className).toBe('sr')
    expect(gradeRow()[1].children[1].textContent).toBe('Aprobado')
    expect(gradeRow()[2].textContent).toBe('7,5*Provisional')
    expect(p.byId['provisional-key'].hidden).toBe(false)
  })

  it('briefly highlights only changed results and preserves scroll on new data', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    expect(lit(p, 'changed')).toEqual([])
    p.byId.matrix.scrollTop = 300
    p.byId.matrix.scrollLeft = 100
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: {
      ...SNAPSHOT, students: [{ ...SNAPSHOT.students[0], grade: '8,5', cells: ['PASS', 'PASS'] }, SNAPSHOT.students[1]]
    } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual(['span:8,5', 'span:✓'])
    expect(p.byId.matrix.scrollTop).toBe(300)
    expect(p.byId.matrix.scrollLeft).toBe(100)
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual([])
  })

  it('does not highlight a different matrix or the first result after permission is lost', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const different = { ...SNAPSHOT, title: 'Práctica 4', students: [
      { ...SNAPSHOT.students[0], grade: '8,5', cells: ['FAIL', 'PASS'] }, SNAPSHOT.students[1]
    ] }
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: different } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual([])
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2000)
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, title: different.title } } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(lit(p, 'changed')).toEqual([])
  })

  it('lights up the row and column of a cell and explains it in a tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const row = p.byId.m.children[1].children[1]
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
    const [first, second] = p.byId.m.children[1].children
    const said = (cell: Node): string => { cell.fire('mouseenter'); const t = parts(p)[2]; cell.fire('mouseleave'); return t }
    expect([said(first.children[1]), said(first.children[2]), said(second.children[2])])
      .toEqual(['✓Correcto', '✕Incorrecto', '·Sin dato (aún no hay resultado)'])
    expect(p.byId.tip.hidden).toBe(true)
  })

  it('lights up only the column over a name, with no tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const name = p.byId.m.children[0].children[0].children[2]
    name.fire('mouseenter')
    expect(p.byId.tip.hidden).toBe(true)
    expect(lit(p, 'hr')).toEqual([])
    expect(lit(p, 'hc')).toEqual(['th:Bruno', 'td:—Sin nota final', 'td:✕', 'td:·'])
    name.fire('mouseleave')
    expect(lit(p, 'hc')).toEqual([])
  })

  it('drops the tooltip when the table goes away', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.byId.m.children[1].children[0].children[1].fire('mouseenter')
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.tip.hidden).toBe(true)
  })

  it('keeps still when the browser asks for less motion', () => {
    const rule = PAGE_HTML.match(/@media \(prefers-reduced-motion:reduce\)\{(.*)\}/)?.[1] ?? ''
    expect(rule).toContain('transition:none!important')
    expect(rule).toContain('animation:none!important')
    expect(rule).toContain('.c.on{transform:none}')
    // Short transitions only: nothing a projector would show as lag.
    for (const ms of PAGE_HTML.matchAll(/transition:[^;}]*?\.(\d+)s/g)) expect(Number('0.' + ms[1])).toBeLessThanOrEqual(0.2)
  })

  it('shows when it last heard from the laptop, counting unchanged answers', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.byId.live.textContent).toBe('En directo · actualizado 10:42:07')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.live.textContent).toBe('En directo · actualizado 10:42:09')
  })

  it('keeps the table readable and freezes the clock during a short cut', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer({ status: 200, body: { state: 'allowed', version: 2, snapshot: { ...SNAPSHOT, round: { state: 'waiting', pass: 1, left: 90 } } } })
    await vi.advanceTimersByTimeAsync(2000)
    p.answer('network-error')
    await vi.advanceTimersByTimeAsync(2200)
    const frozen = p.byId['round-value'].textContent
    await vi.advanceTimersByTimeAsync(8000)
    expect(shown(p)).toBe(true)
    expect(p.byId.view.className).toBe('offline')
    expect(p.byId.live.textContent).toBe('Sin conexión · último contacto 10:42:09')
    expect(p.byId['round-value'].textContent).toBe(frozen)
    expect(table(p)).toContain('Servicio activo')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.view.className).toBe('')
    expect(p.byId.live.textContent).toBe('En directo · actualizado 10:42:21')
    expect(p.byId['round-value'].textContent).toBe('01:18')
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
    expect(p.byId.wait.textContent).toBe('Sin conexión con el portátil. Reintentando…')
  })

  it('drops the table at once when the laptop no longer allows it', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer({ status: 403, body: { state: 'rejected' } })
    await vi.advanceTimersByTimeAsync(2000)
    expect(shown(p)).toBe(false)
    expect(p.byId.wait.textContent).toBe('El profesor no ha permitido esta conexión.')
  })

  it.each([false, true])('keeps the cell colours at 4.5:1 or better (strong contrast: %s)', (strong) => {
    const defaults = PAGE_HTML.match(/:root\{[^}]+\}/)?.[0] ?? ''
    const overrides = strong ? PAGE_HTML.match(/#view\.strong\{[^}]+\}/)?.[0] ?? '' : ''
    const vars = new Map([...(defaults + overrides).matchAll(/--([a-z-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
    const lum = (hex: string): number => [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0)
    const ratio = (a: string, b: string): number => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
    const pairs: [string, string][] = [['pass', 'on-pass'], ['fail', 'on-fail'], ['unev', 'on-unev'], ['empty', 'on-empty']]
    for (const [bg, fg] of pairs) expect(ratio(vars.get(bg)!, vars.get(fg)!), bg).toBeGreaterThanOrEqual(4.5)
    // Every text colour on every surface it can sit on, hover included.
    const surfaces = ['card', 'bg', 'stripe', 'secondary', 'cross']
    for (const tone of ['ink', 'soft', 'tone-pass', 'tone-fail', 'tone-pending', 'tone-neutral']) {
      for (const bg of surfaces) expect(ratio(vars.get(tone)!, vars.get(bg)!), tone + ' on ' + bg).toBeGreaterThanOrEqual(4.5)
    }
    expect(ratio(vars.get('on-brand')!, vars.get('brand')!), 'brand').toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars.get('on-round')!, vars.get('round')!), 'round clock').toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars.get('on-unev')!, vars.get('unev')!), 'lost connection').toBeGreaterThanOrEqual(4.5)
    // The hover ring is not text: 3:1 against the card is the bar for it.
    expect(ratio(vars.get('ring')!, vars.get('card')!), 'ring').toBeGreaterThanOrEqual(3)
    // Not evaluated is a technical problem: amber, never the red of a fail.
    expect(vars.get('unev')).not.toBe(vars.get('fail'))
  })
})
