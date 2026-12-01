/**
 * Remote projection (ADR-0045): what may leave the teacher's laptop.
 *
 * The snapshot is a whitelist. It carries the names, the checks, the academic
 * state of each cell, the grade on show and generic display signals: no address, host,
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
  unavailable?: true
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
  /** Round status; null when there is no state to show. */
  round: ProjectionRound | null
  showGrades?: false
  highlightChanges?: false
}

export type RoundState = 'waiting' | 'running' | 'paused'

export interface ProjectionProgress {
  done: number
  total: number
}

/**
 * Exam mode as the laptop knows it. `nextAt` is the laptop's clock and never
 * leaves it: the server turns it into seconds left (`ServedRound`) when it
 * answers, so a classroom PC with a wrong clock still counts down right.
 */
export interface ProjectionRound {
  state: RoundState
  /** Round being corrected (running) or already done (waiting, paused); 0 when unknown. */
  pass: number
  /** When the next round is due, epoch ms on the laptop. Only while waiting. */
  nextAt: number | null
  progress?: ProjectionProgress
}

/** What the classroom PC receives for the round clock. */
export interface ServedRound {
  state: RoundState
  pass: number
  /** Whole seconds until the next round at the moment of the answer. */
  left: number | null
  progress?: ProjectionProgress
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

const ROUND_STATES = new Set<RoundState>(['waiting', 'running', 'paused'])
const MAX_PASS = 10_000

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
  const showGrades = r.showGrades !== false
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
      grade: showGrades ? text(student.grade, 12) : '',
      label: showGrades ? text(student.label, 40) : '',
      tone: showGrades && TONES.has(student.tone as GradeTone) ? (student.tone as GradeTone) : 'neutral',
      cells: checks.map((_, i) => (CELLS.has(cells[i] as CellState) ? (cells[i] as CellState) : 'EMPTY')),
      ...(student.unavailable === true && checks.length > 0 && checks.every((_, i) => cells[i] === 'UNEVALUATED')
        ? { unavailable: true as const }
        : {})
    }
  })
  return {
    title: text(r.title, 120), max: text(r.max, 8), checks, students, round: cleanRound(r.round),
    ...(r.showGrades === false ? { showGrades: false } : {}),
    ...(r.highlightChanges === false ? { highlightChanges: false } : {})
  }
}

function cleanRound(raw: unknown): ProjectionRound | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!ROUND_STATES.has(r.state as RoundState)) return null
  const state = r.state as RoundState
  const pass = Number.isInteger(r.pass) && (r.pass as number) >= 0 && (r.pass as number) <= MAX_PASS ? (r.pass as number) : 0
  const nextAt = state === 'waiting' && typeof r.nextAt === 'number' && Number.isFinite(r.nextAt) ? r.nextAt : null
  if (state === 'waiting' && nextAt === null) return null
  const progress = state === 'running' ? cleanProgress(r.progress) : undefined
  return { state, pass, nextAt, ...(progress ? { progress } : {}) }
}

function cleanProgress(raw: unknown): ProjectionProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { done, total } = raw as Record<string, unknown>
  if (typeof total !== 'number' || typeof done !== 'number' || !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(done) || total < 1 || done < 0 || done > total) return undefined
  return { done, total }
}

/** The round clock as served at `now`: seconds left instead of a laptop timestamp. */
export function servedRound(round: ProjectionRound | null, now: number): ServedRound | null {
  if (!round) return null
  const left = round.nextAt === null ? null : Math.max(0, Math.ceil((round.nextAt - now) / 1000))
  return { state: round.state, pass: round.pass, left, ...(round.progress ? { progress: round.progress } : {}) }
}
