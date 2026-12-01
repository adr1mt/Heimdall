import type { RunResult } from '../../../shared/artifact'
import type { SavedExam } from '../../../shared/exam-record'
import type { CellState, GradeTone, ProjectionSnapshot } from '../../../shared/projection'
import { buildMatrix } from './matrix'
import { exploreResults, filterRun, NO_FILTERS, scoreView } from './results'
import { gradeAppearance } from './grade-appearance'
import { sessionGrade } from './session-grade'
import { studentShortNames } from './summary'
import { machineLiterals, maskMachines } from './projector'
import type { Scale } from './scale'

/**
 * What the classroom PC may see (ADR-0045), decided here on the laptop.
 *
 * Every field is copied by name into the whitelist: names, check wording and
 * weight, the academic state of each cell and the grade on show. Hidden
 * students are left out, not hidden later. Check wording goes through the same
 * machine masking as the projector mode, because a teacher may have written
 * an address into it.
 */
export function projectionSnapshot(
  artifact: RunResult,
  saved: SavedExam | null,
  hiddenIds: readonly string[],
  scale: Scale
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
      cells: matrix.rows.map((row): CellState => row.cells[column]?.status ?? 'EMPTY')
    }
  })

  const file = artifact.exam.path.split(/[\\/]/).pop() ?? ''
  return {
    title: mask(file.replace(/\.ya?ml$/i, '')),
    max: String(scale.max),
    checks: matrix.rows.map((row) => ({ description: mask(row.description), weight: row.weight })),
    students
  }
}

