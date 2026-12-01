import type { RunResult } from '../../../shared/artifact'
import type { SavedExam } from '../../../shared/exam-record'
import type { CellState, GradeTone, ProjectionProgress, ProjectionRound, ProjectionSnapshot } from '../../../shared/projection'
import type { ExamMode } from './exam'
import type { RunPhase, StudentProgress } from './run-state'
import { buildMatrix } from './matrix'
import { exploreResults, filterRun, NO_FILTERS, scoreView } from './results'
import { gradeAppearance } from './grade-appearance'
import { sessionGrade } from './session-grade'
import { studentShortNames } from './summary'
import { machineLiterals, maskMachines, projectedWording } from './projector'
import type { Scale } from './scale'

export const DEFAULT_PROJECTION_OPTIONS = {
  showGrades: true, showClock: true, highlightChanges: true, showPerfect: true
}
export type ProjectionOptions = typeof DEFAULT_PROJECTION_OPTIONS

/**
 * What the classroom PC may see (ADR-0045), decided here on the laptop.
 *
 * Every field is copied by name into the whitelist: names, check wording and
 * weight, the academic state of each cell, the grade on show and the generic
 * device availability notice (ADR-0047). Hidden
 * students are left out, not hidden later. Check wording goes through the same
 * machine masking as the projector mode, because a teacher may have written
 * an address into it. When the exam gives a check a short name (`label`,
 * ADR-0046) that is the wording, and the description never leaves the laptop:
 * in an exam it can give the answer away.
 *
 * The title is what the teacher sees on the laptop: the open project's name
 * and, when this run is bound to a saved correction, the class it belongs to.
 * The exam file's name is only the last resort, because it is almost always
 * «examen». It goes through the same masking as everything else.
 */
export function projectionSnapshot(
  artifact: RunResult,
  saved: SavedExam | null,
  hiddenIds: readonly string[],
  scale: Scale,
  projectName: string | null,
  options: ProjectionOptions = DEFAULT_PROJECTION_OPTIONS
): ProjectionSnapshot {
  const literals = machineLiterals(artifact.students.flatMap((s) =>
    s.checks.flatMap((c) => [c.execution?.host, c.execution?.address, c.execution?.user])))
  const mask = (text: string): string => maskMachines(text, literals)
  const names = studentShortNames(artifact.students)
  const visible = exploreResults(filterRun(artifact, NO_FILTERS), 'all', 'name', scale.passMark, hiddenIds)
  const rows = options.showPerfect ? visible : visible.filter(({ student }) =>
    sessionGrade(student, saved).student.score.final_score !== 100)
  const matrix = buildMatrix(rows)

  const students = matrix.students.map((student, column) => {
    const best = sessionGrade(student, saved)
    const score = scoreView(best.student.score, scale)
    const look = gradeAppearance(best.student, scale.passMark)
    const tone: GradeTone = options.showGrades ? (look.tone === 'warning' ? 'pending' : look.tone) : 'neutral'
    const unavailable = student.status === 'NOT_EVALUATED' && student.checks.length > 0 &&
      student.checks.every((c) => c.status === 'UNEVALUATED' && c.cause === 'CONNECT_FAILED')
    return {
      name: mask(names.get(student.student_id) ?? student.name),
      grade: options.showGrades ? score.text : '',
      label: options.showGrades ? (score.kind === 'provisional' ? 'Provisional' : best.label || look.label) : '',
      tone,
      cells: matrix.rows.map((row): CellState => row.cells[column]?.status ?? 'EMPTY'),
      ...(unavailable ? { unavailable: true as const } : {})
    }
  })

  return {
    title: mask(projectionTitle(artifact, saved, projectName)),
    max: String(scale.max),
    checks: matrix.rows.map((row) => ({ description: mask(projectedWording(row)), weight: row.weight })),
    students,
    round: null,
    ...projectionDisplay(options)
  }
}

export function projectionDisplay(options: ProjectionOptions): Pick<ProjectionSnapshot, 'showGrades' | 'highlightChanges'> {
  return {
    ...(options.showGrades ? {} : { showGrades: false }),
    ...(options.highlightChanges ? {} : { highlightChanges: false })
  }
}

export function projectionProgress(students: StudentProgress[], hiddenIds: readonly string[]): ProjectionProgress | undefined {
  const hidden = new Set(hiddenIds)
  const visible = students.filter((s) => !s.excluded && !hidden.has(s.studentId))
  if (visible.length === 0) return undefined
  return { total: visible.length, done: visible.filter((s) => s.status !== null).length }
}

/**
 * The round clock the classroom sees, from exam mode and the run in progress.
 * `roundsDone` counts the rounds of this exam session already saved.
 */
export function projectionRound(
  exam: ExamMode,
  phase: RunPhase,
  roundsDone: number,
  recordState: string | null,
  progress?: ProjectionProgress,
  showClock = true
): ProjectionRound | null {
  const inExam = exam.active || recordState === 'ACTIVE'
  if (phase === 'starting' || phase === 'running') {
    return { state: 'running', pass: inExam ? roundsDone + 1 : 0, nextAt: null, ...(progress ? { progress } : {}) }
  }
  if (exam.active && exam.nextAt !== null) return showClock ? { state: 'waiting', pass: roundsDone, nextAt: exam.nextAt } : null
  if (exam.active) return { state: 'running', pass: roundsDone + 1, nextAt: null }
  if (recordState === 'PAUSED') return { state: 'paused', pass: roundsDone, nextAt: null }
  return null
}

function projectionTitle(artifact: RunResult, saved: SavedExam | null, projectName: string | null): string {
  const file = (artifact.exam.path.split(/[\\/]/).pop() ?? '').replace(/\.ya?ml$/i, '')
  const project = projectName?.trim() || file
  const group = saved?.record.className.trim()
  return group ? `${project} · ${group}` : project
}
