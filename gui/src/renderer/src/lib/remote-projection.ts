import type { RunResult, StudentResult } from '../../../shared/artifact'
import type { SavedExam } from '../../../shared/exam-record'
import type { CellState, GradeTone, ProjectionRound, ProjectionSnapshot, RoundProgress } from '../../../shared/projection'
import type { ExamMode } from './exam'
import type { RunPhase, StudentProgress } from './run-state'
import { buildMatrix } from './matrix'
import { exploreResults, filterRun, NO_FILTERS, scoreView } from './results'
import { gradeAppearance } from './grade-appearance'
import { sessionGrade } from './session-grade'
import { studentShortNames } from './summary'
import { machineLiterals, maskMachines, projectedWording } from './projector'
import type { Scale } from './scale'

/**
 * What the classroom PC may see (ADR-0045), decided here on the laptop.
 *
 * Every field is copied by name into the whitelist: names, check wording and
 * weight, the academic state of each cell, the grade on show and whether the
 * machine could be reached at all. Hidden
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
  projectName: string | null
): ProjectionSnapshot {
  const literals = machineLiterals(artifact.students.flatMap((s) =>
    s.checks.flatMap((c) => [c.execution?.host, c.execution?.address, c.execution?.user])))
  const mask = (text: string): string => maskMachines(text, literals)
  const names = studentShortNames(artifact.students)
  const rows = exploreResults(filterRun(artifact, NO_FILTERS), 'all', 'name', scale.passMark, hiddenIds)
  const matrix = buildMatrix(rows)

  const students = matrix.students.map((student, column) => {
    const best = sessionGrade(student, saved)
    const score = scoreView(best.student.score, scale)
    const look = gradeAppearance(best.student, scale.passMark)
    const tone: GradeTone = look.tone === 'warning' ? 'pending' : look.tone
    return {
      name: mask(names.get(student.student_id) ?? student.name),
      grade: score.value === null ? '' : score.text,
      label: best.label || (score.kind === 'provisional' ? 'Provisional' : look.label),
      tone,
      unreachable: unreachable(student),
      cells: matrix.rows.map((row): CellState => row.cells[column]?.status ?? 'EMPTY')
    }
  })

  return {
    title: mask(projectionTitle(artifact, saved, projectName)),
    max: String(scale.max),
    checks: matrix.rows.map((row) => ({ description: mask(projectedWording(row)), weight: row.weight })),
    students,
    round: null
  }
}

/**
 * The round clock the classroom sees, from exam mode and the run in progress.
 * `roundsDone` counts the rounds of this exam session already saved.
 * `progress` travels only while the engine is correcting (ADR-0049).
 */
export function projectionRound(
  exam: ExamMode,
  phase: RunPhase,
  roundsDone: number,
  recordState: string | null,
  progress: RoundProgress | null = null
): ProjectionRound | null {
  const inExam = exam.active || recordState === 'ACTIVE'
  if (phase === 'starting' || phase === 'running') return { state: 'running', pass: inExam ? roundsDone + 1 : 0, nextAt: null, progress }
  if (exam.active && exam.nextAt !== null) return { state: 'waiting', pass: roundsDone, nextAt: exam.nextAt, progress: null }
  if (exam.active) return { state: 'running', pass: roundsDone + 1, nextAt: null, progress: null }
  if (recordState === 'PAUSED') return { state: 'paused', pass: roundsDone, nextAt: null, progress: null }
  return null
}

/**
 * Students finished out of the students on show (ADR-0049). Excluded and
 * hidden students count on neither side: the classroom does not see them, and
 * a total that included them would tell it they exist. Null until the PLAN has
 * announced someone to correct.
 */
export function roundProgress(students: readonly StudentProgress[], hiddenIds: readonly string[]): RoundProgress | null {
  const hidden = new Set(hiddenIds)
  const shown = students.filter((s) => !s.excluded && !hidden.has(s.studentId))
  if (shown.length === 0) return null
  return { done: shown.filter((s) => s.status !== null).length, total: shown.length }
}

/**
 * The machine never answered in this run (ADR-0048, ADR-0050): every check
 * that needs the machine is unevaluated because the connection could not be
 * opened. Questionnaire answers read from the class (`inventory` transport)
 * never touch the machine and do not count either way. Refused credentials,
 * timeouts and cuts halfway do not count: the machine was there.
 */
function unreachable(student: StudentResult): boolean {
  const machine = student.checks.filter((c) => c.execution?.transport !== 'inventory')
  return machine.length > 0 &&
    machine.every((c) => c.status === 'UNEVALUATED' && c.cause === 'CONNECT_FAILED')
}

function projectionTitle(artifact: RunResult, saved: SavedExam | null, projectName: string | null): string {
  const file = (artifact.exam.path.split(/[\\/]/).pop() ?? '').replace(/\.ya?ml$/i, '')
  const project = projectName?.trim() || file
  const group = saved?.record.className.trim()
  return group ? `${project} · ${group}` : project
}
