/**
 * Remote projection (ADR-0045): what may leave the teacher's laptop.
 *
 * The snapshot is a whitelist. It carries the names, the checks, the academic
 * state of each cell and the grade on show, and nothing else: no address, host,
 * user, command, output, technical cause or warning has a field to travel in.
 * The renderer builds it; the main process passes it through `cleanSnapshot`
 * again before serving it, so a mistake on one side cannot widen what is sent.
 */

export type CellState = 'PASS' | 'FAIL' | 'UNEVALUATED' | 'EMPTY'
export type GradeTone = 'pass' | 'fail' | 'pending' | 'neutral'

export interface ProjectionStudent {
  name: string
  grade: string
  /** «Mejor nota», «Provisional», «Sin evaluar»… */
  label: string
  tone: GradeTone
  cells: CellState[]
}

export interface ProjectionSnapshot {
  title: string
  /** Top of the teacher's scale, as text: «10», «100». */
  max: string
  /**
   * `description` is the wording shown on the row: the check's `label` when
   * the exam gives one (ADR-0046), its description otherwise. Never both.
   */
  checks: { description: string; weight: number }[]
  students: ProjectionStudent[]
}

export interface ProjectionRequest {
  id: string
  ip: string
  browser: string
}

export interface ProjectionDevice {
  id: string
  ip: string
  browser: string
  since: string
}

export interface ProjectionStatus {
  on: boolean
  url: string | null
  error: string | null
  requests: ProjectionRequest[]
  devices: ProjectionDevice[]
  viewers: number
}

export const PROJECTION_PORT = 8473
export const MAX_PENDING = 3
export const PENDING_MS = 2 * 60_000
const MAX_TEXT = 200
const MAX_STUDENTS = 200
const MAX_CHECKS = 300

const CELLS = new Set<CellState>(['PASS', 'FAIL', 'UNEVALUATED', 'EMPTY'])
const TONES = new Set<GradeTone>(['pass', 'fail', 'pending', 'neutral'])

function text(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

/** Rebuilds a snapshot field by field; anything not named here is dropped. */
export function cleanSnapshot(raw: unknown): ProjectionSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!Array.isArray(r.checks) || !Array.isArray(r.students)) return null
  const checks = r.checks.slice(0, MAX_CHECKS).map((c) => {
    const check = (c ?? {}) as Record<string, unknown>
    const weight = typeof check.weight === 'number' && Number.isFinite(check.weight) ? check.weight : 1
    return { description: text(check.description), weight }
  })
  const students = r.students.slice(0, MAX_STUDENTS).map((s) => {
    const student = (s ?? {}) as Record<string, unknown>
    const cells = Array.isArray(student.cells) ? student.cells : []
    return {
      name: text(student.name, 80),
      grade: text(student.grade, 12),
      label: text(student.label, 40),
      tone: TONES.has(student.tone as GradeTone) ? (student.tone as GradeTone) : 'neutral',
      cells: checks.map((_, i) => (CELLS.has(cells[i] as CellState) ? (cells[i] as CellState) : 'EMPTY'))
    }
  })
  return { title: text(r.title, 120), max: text(r.max, 8), checks, students }
}
