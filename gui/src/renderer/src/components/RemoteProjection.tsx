import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { Cast, Copy } from 'lucide-react'
import { Button, ConfirmDialog } from '@/components/ui'
import { useRun } from '@/stores/run'
import { useResultsView } from '@/stores/results-view'
import { useApp, useScale } from '@/stores/app'
import { useBoundExam } from '@/lib/use-session-grade'
import { projectionRound, projectionSnapshot, roundProgress } from '@/lib/remote-projection'
import { useExamRecord } from '@/stores/exam-record'
import type { ProjectionStatus } from '../../../shared/projection'

/** Remote projection (ADR-0045): switch, approval and live feed. */

const OFF: ProjectionStatus = { on: false, url: null, error: null, requests: [], devices: [], viewers: 0 }

const useProjection = create<{ status: ProjectionStatus; set: (s: ProjectionStatus) => void }>((set) => ({
  status: OFF,
  set: (status) => set({ status })
}))

/** Mounted once at the root: keeps the status, sends the matrix, asks permission. */
export function RemoteProjectionHost() {
  const set = useProjection((s) => s.set)
  useEffect(() => {
    void window.heimdall.projectionGet().then(set)
    return window.heimdall.onProjectionStatus(set)
  }, [set])
  return <><Feed /><RequestDialog /></>
}

function Feed() {
  const on = useProjection((s) => s.status.on)
  const artifact = useRun((s) => s.artifact)
  const saved = useBoundExam()
  const hiddenIds = useResultsView((s) => s.hiddenIds)
  const scale = useScale()
  const projectName = useApp((s) => s.project?.name ?? null)
  const matrix = useMemo(
    () => (on && artifact ? projectionSnapshot(artifact, saved, hiddenIds, scale, projectName) : null),
    [on, artifact, saved, hiddenIds, scale, projectName]
  )
  const exam = useApp((s) => s.exam)
  const roundsDone = useApp((s) => s.examRounds.length)
  const phase = useRun((s) => s.phase)
  const recordState = useExamRecord((s) => s.saved?.record.state ?? null)
  const runStudents = useRun((s) => s.students)
  const progress = useMemo(() => roundProgress(runStudents, hiddenIds), [runStudents, hiddenIds])
  const round = projectionRound(exam, phase, roundsDone, recordState, progress)
  const roundKey = round ? `${round.state}:${round.pass}:${round.nextAt}:${round.progress?.done}/${round.progress?.total}` : ''
  const snapshot = useMemo(
    () => (matrix ? { ...matrix, round } : null),
    [matrix, roundKey]
  )
  useEffect(() => { if (snapshot) window.heimdall.projectionPush(snapshot) }, [snapshot])
  return null
}

function RequestDialog() {
  const request = useProjection((s) => s.status.requests[0])
  const set = useProjection((s) => s.set)
  const [remember, setRemember] = useState(false)
  useEffect(() => setRemember(false), [request?.id])
  if (!request) return null
  const decide = (allow: boolean): void => {
    void window.heimdall.projectionDecide(request.id, allow, allow && remember).then(set)
  }
  return (
    <ConfirmDialog open title="Petición de proyección" confirmLabel="Permitir" cancelLabel="Rechazar"
      onConfirm={() => decide(true)} onCancel={() => decide(false)}>
      <p>Un equipo ({request.ip}, {request.browser}) quiere ver la proyección.</p>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Recordar este equipo
      </label>
    </ConfirmDialog>
  )
}

/** The button in the results header and its panel. */
export function RemoteProjectionButton() {
  const status = useProjection((s) => s.status)
  const set = useProjection((s) => s.set)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const toggle = (): void => {
    void (status.on ? window.heimdall.projectionStop() : window.heimdall.projectionStart()).then(set)
  }
  const copy = (): void => {
    if (!status.url) return
    void navigator.clipboard.writeText(status.url).then(() => setCopied(true))
  }
  return (
    <>
      <Button variant={status.on ? 'default' : 'outline'} size="sm" onClick={() => setOpen(true)}>
        <Cast className="h-4 w-4" aria-hidden="true" />
        {status.on ? 'Proyectando' : 'Proyectar'}
      </Button>
      <ConfirmDialog open={open} title="Proyectar en otro equipo" cancelLabel="Cerrar" onCancel={() => { setOpen(false); setCopied(false) }}>
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="checkbox" role="switch" className="h-5 w-5" checked={status.on} onChange={toggle} />
          Proyectar en otro equipo
        </label>
        {status.error && <p role="alert" className="mt-3 text-sm text-destructive-strong">{status.error}</p>}
        {status.on && status.url && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-muted-foreground">Abre esta dirección en el navegador del PC del aula:</p>
            <div className="flex items-center gap-2">
              <span className="select-all break-all text-2xl font-semibold tabular-nums">{status.url}</span>
              <Button variant="outline" size="sm" onClick={copy} aria-label="Copiar dirección">
                <Copy className="h-4 w-4" aria-hidden="true" />{copied ? 'Copiada' : 'Copiar'}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Solo se envían nombres, comprobaciones, estados y notas. Equipos viendo ahora: {status.viewers}.
            </p>
          </div>
        )}
        {status.devices.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium">Equipos recordados</p>
            <ul className="mt-1 space-y-1">
              {status.devices.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>{d.ip} · {d.browser}</span>
                  <Button variant="ghost" size="sm" onClick={() => void window.heimdall.projectionForget(d.id).then(set)}>Olvidar</Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ConfirmDialog>
    </>
  )
}
