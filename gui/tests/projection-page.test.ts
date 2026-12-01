import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import { PAGE_HTML, PAGE_JS } from '../src/main/projection-page'

// A DOM just big enough for the page script: elements with textContent,
// className, children and hidden. No layout, so the fitting code sees a page
// that never overflows.
class Node {
  className = ''
  hidden = false
  title = ''
  style: Record<string, string> = {}
  children: Node[] = []
  private text = ''
  constructor(readonly tag: string) {}
  get textContent(): string { return this.text + this.children.map((c) => c.textContent).join('') }
  set textContent(value: string) { this.text = value; this.children = [] }
  append(...nodes: Node[]): void { this.children.push(...nodes) }
  replaceChildren(): void { this.children = []; this.text = '' }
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
  for (const id of ['wait', 'view', 'm', 'live', 'title']) byId[id] = new Node('div')
  byId.view.hidden = true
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
    window: { addEventListener: () => {} }
  })
  return { byId, answer: (r) => { next = r } }
}

const table = (p: Page): string => p.byId.m.textContent
const shown = (p: Page): boolean => !p.byId.view.hidden && p.byId.m.children.length > 0

describe('projection page', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 1, 10, 42, 7)) })
  afterEach(() => { vi.useRealTimers() })

  it('never writes markup', () => {
    expect(PAGE_JS).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/)
    expect(PAGE_HTML).not.toMatch(/innerHTML|<script>[^<]/)
  })

  it('has a legend for every cell', () => {
    for (const text of ['✓</span>Correcto', '✗</span>Incorrecto', '?</span>Sin evaluar (problema técnico, no cuenta como fallo)', '·</span>Sin dato']) {
      expect(PAGE_HTML).toContain(text)
    }
  })

  it('puts the grade row under the names, in the fixed header', async () => {
    const p = start()
    await vi.advanceTimersByTimeAsync(0)
    const [head, body] = p.byId.m.children
    expect(head.tag).toBe('thead')
    expect(head.children.map((r) => r.children[0].textContent)).toEqual(['', 'Nota sobre 10'])
    expect(head.children[1].textContent).toContain('7,5Provisional')
    expect(head.children[1].textContent).toContain('—Sin nota final')
    expect(body.children).toHaveLength(2)
    expect(body.children[1].textContent).toBe('Puerto abierto×2?·')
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
    for (const tone of ['tone-pass', 'tone-fail', 'tone-pending', 'tone-neutral', 'soft']) {
      for (const bg of ['#ffffff', vars.get('stripe')!]) expect(ratio(vars.get(tone)!, bg), tone).toBeGreaterThanOrEqual(4.5)
    }
    // Not evaluated is a technical problem: amber, never the red of a fail.
    expect(vars.get('unev')).not.toBe(vars.get('fail'))
  })
})
