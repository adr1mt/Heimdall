import type { ProjectionSnapshot, ProjectionStatus } from './projection'
// Types that cross the IPC boundary. The evaluation model itself lives in
// events.ts, which follows docs/design/09-CONTRATO-GUI.md.

import type { EngineEvent } from './events'
import type { RunResult } from './artifact'
import type { Description } from './describe'
import type { Consolidation } from './consolidation'
import type { Session } from './session'
import type { ExamRecord, SavedExam } from './exam-record'
import type { RunSummary } from './history'
import type { BackupEntry, RestoreReport } from './backup'
import type { ClassGroup } from './classes'

/** Result of locating the engine and asking it for its version. */
export interface EngineStatus {
  /** The binary exists, answers and identifies itself as Heimdall. */
  found: boolean
  /** The path it was called with. */
  path: string
  /** Engine version, when it could be read. */
  version: string | null
  /** Why it cannot be used, in Spanish and for the teacher. */
  problem: string | null
}

/** What the renderer asks for when the teacher presses «Corregir». */
export interface RunRequest {
  examPath: string
  passMark?: number
  /**
   * The class being corrected, by its identifier. The classroom the engine
   * reads is written from it before the run (ADR-0022): the interface never
   * names a classroom file.
   */
  classId: string
  /** Credential name → value. It is never written anywhere (ADR-0009). */
  secrets: Record<string, string>
  /**
   * Path of a previous artifact whose unevaluated checks are repeated. The
   * engine decides what that means; the interface only names the file
   * (ADR-0018).
   */
  retryFrom?: string
  /**
   * Artifacts of the earlier rounds of this exam session, oldest first. The
   * engine reads them to leave out whoever already finished; the interface
   * only names the files and never decides who is done (ADR-0020).
   */
  sessionRounds?: string[]
}

/** What the renderer asks for when exam mode is switched. */
export interface ExamModeRequest {
  active: boolean
  recordId?: string
  passMark?: number
  examPath?: string
  classId?: string
  /**
   * Credential name → value, sent once when the mode starts. It is never
   * written anywhere and it dies with the mode (ADR-0009).
   */
  secrets?: Record<string, string>
}

/**
 * The engine process is gone. A run that never saw `run.end` is unfinished,
 * whatever this says (contract §4).
 */
export interface RunClosed {
  /** null when the engine could not even be launched. */
  exitCode: number | null
  /** What the engine wrote on stderr, capped. Empty when it said nothing. */
  stderr: string
}

/** A project in the list of recents: a folder and what its exam is called. */
export interface RecentProject {
  dir: string
  name: string
}

/** The project that is open. The exam is resolved from the folder. */
export interface OpenProject {
  dir: string
  name: string
  /** The exam file inside the folder. The interface never shows it. */
  examPath: string
}

/** What the engine answered about an exam that is not saved yet. */
export interface ExamCheck {
  ok: boolean
  /** What the engine printed, with file and line. Empty when there is none. */
  message: string
}

export interface UpdateStatus {
  installedVersion: string
  latestVersion: string | null
  state: 'unsupported' | 'idle' | 'checking' | 'busy' | 'current' | 'ready' | 'failed'
}

export interface HeimdallApi {
  projectionStart: () => Promise<ProjectionStatus>
  projectionStop: () => Promise<ProjectionStatus>
  projectionGet: () => Promise<ProjectionStatus>
  /** The whitelisted snapshot; the main process cleans it again before serving it. */
  projectionPush: (snapshot: ProjectionSnapshot) => void
  projectionDecide: (id: string, allow: boolean, remember: boolean) => Promise<ProjectionStatus>
  projectionForget: (id: string) => Promise<ProjectionStatus>
  onProjectionStatus: (listener: (status: ProjectionStatus) => void) => () => void
  getUpdateStatus: () => Promise<UpdateStatus>
  checkForUpdates: () => Promise<void>
  onUpdateStatus: (listener: (status: UpdateStatus) => void) => () => void
  detectEngine: () => Promise<EngineStatus>
  getEnginePath: () => Promise<string>
  setEnginePath: (path: string) => Promise<EngineStatus>
  pickFile: (kind: 'exam' | 'engine' | 'result') => Promise<string | null>
  /** The folder of a project, for «Abrir» and «Nuevo». */
  pickDirectory: () => Promise<string | null>
  /** The projects opened before, newest first. They survive the app closing. */
  recentProjects: () => Promise<RecentProject[]>
  /** Opens the project of a folder: the exam is found inside it, not chosen. */
  openProject: (dir: string) => Promise<OpenProject>
  /** Starts a project in a folder. It never overwrites an exam already there. */
  createProject: (dir: string) => Promise<OpenProject>
  /** Takes a project off the recents. The folder on disk is not touched. */
  removeRecent: (dir: string) => Promise<RecentProject[]>
  /** The YAML of the open project's exam, as it is on disk. */
  readExam: (examPath: string) => Promise<string>
  /** Writes the exam, atomically. Only called once the engine said it is valid. */
  writeExam: (examPath: string, yaml: string) => Promise<void>
  /** Select a verified source copy; return a draft without touching the exam. */
  recoverExam: (examPath: string) => Promise<string | null>
  /** Explicit native confirmation; the original class file is preserved. */
  recoverClasses: () => Promise<boolean>
  /**
   * Asks the engine whether this exam is valid, without saving it and without
   * touching a single machine or reading classes. Student data is checked by
   * the full PLAN before correction.
   */
  validateExam: (request: {
    examPath: string
    yaml: string
  }) => Promise<ExamCheck>
  openExternal: (url: string) => Promise<void>
  /** Credential names the classroom of this class will ask for. */
  secretRefs: (classId: string) => Promise<string[]>
  /**
   * The name the teacher gave the exam, for the screen. A file that cannot be
   * read has no name here and its error, whole, when the correction starts.
   */
  describe: (paths: { examPath: string | null }) => Promise<Description>
  /** Opens the folder a chosen file lives in, in the system file manager. */
  openFolder: (path: string) => Promise<void>
  startRun: (request: RunRequest) => Promise<void>
  /** Reads the canonical artifact of a finished run. */
  readArtifact: (path: string) => Promise<RunResult>
  /**
   * Asks the engine what the chain this artifact belongs to looks like as a
   * whole. It is read-only, and the grade in it is the engine's (ADR-0019).
   */
  consolidate: (path: string) => Promise<Consolidation>
  /**
   * Asks the engine what the rounds of an exam session are worth: the best
   * whole round of each student, which round it was and who has finished. It
   * is read-only and the grades in it are the engine's (ADR-0020).
   */
  session: (roundPaths: string[]) => Promise<Session>
  savedExam: (examPath: string, classId: string, id?: string) => Promise<SavedExam | null>
  examRecords: (examPath: string, classId: string) => Promise<ExamRecord[]>
  finishExam: (examPath: string, classId: string, passMark?: number, id?: string) => Promise<SavedExam>
  moodleParticipants: () => Promise<{ id: string; name: string }[] | null>
  exportFinalReports: (path: string, classId: string, id: string, scale: string, mapping?: Record<string, string>) => Promise<import('./exam-record').ReportExport | null>
  sendFinalReports: (examPath: string, classId: string, id: string, scale: { id: 'ten' | 'hundred'; passMark: number }) => Promise<Delivery>
  /** The past runs of the project the exam belongs to, newest first. */
  listRuns: (examPath: string) => Promise<RunSummary[]>
  /**
   * The safety copies of this exam's grades, kept outside its folder. They
   * hold the grade of every student and none of the machines' output.
   */
  listBackups: (examPath: string) => Promise<BackupEntry[]>
  /**
   * Puts the copies back into the exam's folder. A correction already there
   * is left untouched, so restoring never lowers a grade already saved.
   */
  restoreBackups: (examPath: string) => Promise<RestoreReport>
  /**
   * Writes the grades the renderer already built where the teacher says.
   * Returns the path, or null if they cancelled the dialog.
   */
  saveCsv: (name: string, text: string) => Promise<string | null>
  /**
   * Leaves each student's report, `file`, in the home directory of their own
   * machine, through the engine (ADR-0031). `reports` is keyed by student_id.
   * The class password never crosses to the renderer: the main process takes
   * it from the class the correction was made with.
   */
  sendReports: (artifactPath: string, file: string, reports: Record<string, string>) => Promise<Delivery>
  /**
   * The teacher's classes, as they were last saved. It throws when the file
   * cannot be read: an empty list would look like «you have no classes»
   * (ADR-0021 §5).
   */
  listClasses: () => Promise<ClassGroup[]>
  /** Saves the whole list of classes. It never writes a password (ADR-0009). */
  saveClasses: (classes: ClassGroup[]) => Promise<void>
  /**
   * Turns exam mode on or off in the main process: it keeps the computer
   * awake, makes closing the window ask first, and holds the credentials of
   * the class for as long as the chain lasts so each pass does not have to
   * ask for them again. Turning it off wipes them.
   */
  setExamMode: (request: ExamModeRequest) => Promise<void>
  cancelRun: () => Promise<void>
  /** Subscribes to the stream. Returns the unsubscribe function. */
  onBackupWarning: (listener: (message: string) => void) => () => void
  onRunEvent: (listener: (event: EngineEvent) => void) => () => void
  onRunClosed: (listener: (closed: RunClosed) => void) => () => void
  /** A new version is on disk; it installs itself when the teacher closes. */
  onUpdateReady: (listener: (version: string) => void) => () => void
}

/** To whom a report arrived, and why not (ADR-0031). */
export interface Delivery {
  file: string
  students: { student_id: string; name: string; delivered: boolean; reason?: string }[]
}
