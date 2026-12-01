import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import { PAGE_HTML, PAGE_JS } from '../src/main/projection-page'

// A DOM just big enough for the page script: elements with textContent,
// className, children, hidden and event listeners. No layout, so the fitting
// code sees a page that never overflows and every box sits at the origin.
// There is no innerHTML at all: a script that tried it would write nothing.
class Node {
  className = ''
  hidden = false
  title = ''
  style: Record<string, string> = {}
  children: Node[] = []
  offsetWidth = 200
  offsetHeight = 80
  listeners: Record<string, (() => void)[]> = {}
  private text = ''
  constructor(readonly tag: string) {}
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

function start(): Page {
  const byId: Record<string, Node> = {}
  for (const id of ['wait', 'view', 'm', 'live', 'title', 'tip', 'round']) byId[id] = new Node('div')
  byId.view.hidden = true
  byId.tip.hidden = true
  byId.round.hidden = true
  let next: Answer = { status: 200, body: { state: 'allowed', version: 1, snapshot: SNAPSHOT } }
  const fetch = async (): Promise<unknown> => {
    const a = next
    if (a === 'network-error') throw new TypeError('Failed to fetch')
    return { status: a.status, json: async () => a.body }
  }
  const document = {
    getElementById: (id: string) => byId[id],
    createElement: (tag: string) => new Node(tag),
    documentElement: { scrollWidth: 0, scrollHeight: 0, clientWidth: 1920, clientHeight: 1080 }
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
    expect(p.byId.round.textContent).toBe('Próxima vuelta en 04:32')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(p.byId.round.textContent).toBe('Próxima vuelta en 04:22')
    await vi.advanceTimersByTimeAsync(300_000)
    expect(p.byId.round.textContent).toBe('Empieza la vuelta…')
    p.answer({ status: 200, body: { state: 'allowed', version: 3, snapshot: { ...SNAPSHOT, round: { state: 'running', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.textContent).toBe('Corrigiendo vuelta 3…')
    p.answer({ status: 200, body: { state: 'allowed', version: 4, snapshot: { ...SNAPSHOT, round: { state: 'paused', pass: 3, left: null } } } })
    await vi.advanceTimersByTimeAsync(2_000)
    expect(p.byId.round.textContent).toBe('Examen en pausa')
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

  it('keeps the round clock slot beside the live indicator', () => {
    expect(PAGE_HTML).toContain('<h1 id="title"></h1><span id="round" class="round" hidden></span><span id="live" class="live"></span>')
  })

  it('has a legend for every cell', () => {
    for (const text of ['OK</span>Correcto', '✕</span>Incorrecto', '?</span>Sin evaluar (problema técnico, no cuenta como fallo)', '·</span>Sin dato']) {
      expect(PAGE_HTML).toContain(text)
    }
  })

  it('puts the grade row under the names, in the fixed header', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [head, body] = p.byId.m.children
    expect(head.tag).toBe('thead')
    expect(head.children.map((r) => r.children[0].textContent)).toEqual(['Comprobación', 'Nota sobre 10'])
    expect(head.children[1].textContent).toContain('7,5Provisional')
    expect(head.children[1].textContent).toContain('—Sin nota final')
    expect(body.children).toHaveLength(2)
    expect(body.children[1].textContent).toBe('Puerto abierto×2?·')
    expect(body.children[0].children[0].title).toBe('')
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
    expect(lit(p, 'hc')).toEqual(['th:Ana', 'th:7,5Provisional', 'td:OK', 'td:?'])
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
      .toEqual(['OKCorrecto', '✕Incorrecto', '·Sin dato (aún no hay resultado)'])
    expect(p.byId.tip.hidden).toBe(true)
  })

  it('lights up only the column over a name, with no tooltip', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const name = p.byId.m.children[0].children[0].children[2]
    name.fire('mouseenter')
    expect(p.byId.tip.hidden).toBe(true)
    expect(lit(p, 'hr')).toEqual([])
    expect(lit(p, 'hc')).toEqual(['th:Bruno', 'th:—Sin nota final', 'td:✕', 'td:·'])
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

  it('dims the table on a short cut and recovers without losing it', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    p.answer('network-error')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(shown(p)).toBe(true)
    expect(p.byId.view.className).toBe('offline')
    expect(p.byId.live.textContent).toBe('Sin conexión con el portátil · reintentando')
    expect(table(p)).toContain('Servicio activo')
    p.answer({ status: 204 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(p.byId.view.className).toBe('')
    expect(p.byId.live.textContent).toMatch(/^En directo · actualizado 10:42:1\d$/)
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

  it('keeps the cell colours at 4.5:1 or better', () => {
    const vars = new Map([...PAGE_HTML.matchAll(/--([a-z-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))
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
