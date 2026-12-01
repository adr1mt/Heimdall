import { afterEach, describe, expect, it } from 'vitest'
import { request } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validRun } from './fixtures/valid-run'
import { DEFAULT_PROJECTION_OPTIONS, projectionProgress, projectionRound, projectionSnapshot } from '../src/renderer/src/lib/remote-projection'
import type { StudentProgress } from '../src/renderer/src/lib/run-state'
import { EXAM_OFF, type ExamMode } from '../src/renderer/src/lib/exam'
import { scaleOf } from '../src/renderer/src/lib/scale'
import { cleanSnapshot, MAX_PENDING, servedRound } from '../src/shared/projection'
import { ProjectionServer } from '../src/main/projection'
import type { RunResult } from '../src/shared/artifact'
import type { SavedExam } from '../src/shared/exam-record'

function classRun(): RunResult {
  const run = validRun()
  const base = run.students[0]
  const make = (id: string, name: string, n: number) => ({
    ...base, student_id: id, name,
    checks: base.checks.map((c) => ({
      ...c, description: 'ping 10.0.0.9 desde alu' + n + '.aula',
      execution: { ...c.execution!, host: `alu${n}.aula`, address: `192.168.50.${n}`, user: 'alumno', command: ['ssh', `192.168.50.${n}`], stdout: { ...c.execution!.stdout, text: 'SALIDA-SECRETA' } }
    }))
  })
  return { ...run, exam: { ...run.exam, path: '/home/profe/examen-redes.yaml' }, students: [make('a', 'Ana Ficticia', 1), make('b', 'Bea Ficticia', 2)], warnings: [{ code: 'HOST_KEY_ACCEPTED', message: 'huella 192.168.50.1' }] } as RunResult
}

describe('instantánea de la proyección remota', () => {
  it('solo lleva nombres, comprobaciones, estados y notas', () => {
    const snap = projectionSnapshot(classRun(), null, [], scaleOf('10'), null)
    const text = JSON.stringify(snap)
    for (const leak of ['192.168', '10.0.0.9', 'alu1.aula', 'alumno', 'ssh', 'SALIDA-SECRETA', 'huella', '/home/profe'])
      expect(text).not.toContain(leak)
    expect(snap.title).toBe('examen-redes')
    expect(snap.students.map((s) => s.name)).toEqual(['Ana', 'Bea'])
    expect(snap.students[0].cells).toEqual(['PASS'])
    expect(snap.students[0].grade).not.toBe('')
  })

  it('titula con el proyecto abierto y la clase de la corrección', () => {
    const saved = { record: { className: '2n SMX A', rounds: [] }, session: null } as unknown as SavedExam
    expect(projectionSnapshot(classRun(), saved, [], scaleOf('10'), 'DNS i DHCP').title).toBe('DNS i DHCP · 2n SMX A')
  })

  it('sin corrección guardada, el título es solo el proyecto', () => {
    expect(projectionSnapshot(classRun(), null, [], scaleOf('10'), 'DNS i DHCP').title).toBe('DNS i DHCP')
  })

  it('sin proyecto ni clase, vuelve al nombre del fichero del examen', () => {
    expect(projectionSnapshot(classRun(), null, [], scaleOf('10'), '  ').title).toBe('examen-redes')
  })

  it('enmascara las máquinas que aparezcan en el nombre del proyecto', () => {
    const title = projectionSnapshot(classRun(), null, [], scaleOf('10'), 'Servidor 192.168.50.1 y alu2.aula').title
    expect(title).not.toMatch(/192\.168|alu2\.aula/)
    expect(title).toContain('Servidor')
  })

  it('deja fuera a los alumnos ocultos', () => {
    const snap = projectionSnapshot(classRun(), null, ['b'], scaleOf('10'), null)
    expect(snap.students.map((s) => s.name)).toEqual(['Ana'])
    expect(JSON.stringify(snap)).not.toContain('Bea')
  })

  it('con label, la fila lleva solo el nombre corto y la descripción no viaja (ADR-0046)', () => {
    const run = classRun()
    for (const s of run.students) s.checks = s.checks.map((c) => ({ ...c, description: 'BIND no escolta a puigcastellar1', label: 'Escucha de BIND' }))
    const snap = projectionSnapshot(run, null, [], scaleOf('10'), null)
    expect(snap.checks.map((c) => c.description)).toEqual(['Escucha de BIND'])
    const text = JSON.stringify(snap)
    expect(text).not.toContain('puigcastellar1')
    expect(text).not.toContain('BIND no escolta')
    expect(JSON.stringify(cleanSnapshot(snap))).not.toContain('puigcastellar1')
  })

  it('sin label, la instantánea es la de siempre', () => {
    const run = classRun()
    const before = projectionSnapshot(run, null, [], scaleOf('10'), null)
    expect(before.checks[0].description).toContain('ping')
    expect(Object.keys(before.checks[0]).sort()).toEqual(['description', 'weight'])
    expect(JSON.stringify(before)).not.toContain('label":"Escucha')
  })

  it('el proceso principal descarta cualquier campo fuera de la lista blanca', () => {
    const clean = cleanSnapshot({ title: 't', max: '10', extra: 'x', checks: [{ description: 'd', weight: 1, command: 'ssh' }],
      students: [{ name: 'A', grade: '5', label: 'l', tone: 'evil', cells: ['PASS', 'host'], address: '1.2.3.4' }] })
    expect(JSON.stringify(clean)).not.toMatch(/extra|ssh|1\.2\.3\.4|evil|host/)
    expect(clean?.students[0].cells).toEqual(['PASS'])
  })

  it('solo resume a nivel de equipo si todas las comprobaciones quedaron sin conexión', () => {
    const run = classRun()
    const failed = { ...run.students[0].checks[0], status: 'UNEVALUATED', cause: 'CONNECT_FAILED', execution: null } as const
    run.students[0].status = 'NOT_EVALUATED'
    run.students[0].checks = [failed]
    run.students[1].checks = [{ ...failed, cause: 'TIMEOUT' }]
    const snap = projectionSnapshot(run, null, [], scaleOf('10'), null)
    expect(snap.students.map(s => s.unavailable)).toEqual([true, undefined])
    expect(JSON.stringify(cleanSnapshot(snap))).not.toMatch(/CONNECT_FAILED|TIMEOUT/)
    const mixed = { ...snap.students[0], cells: ['PASS'] }
    expect(cleanSnapshot({ ...snap, students: [mixed] })?.students[0].unavailable).toBeUndefined()
    run.students[0].checks.push({ ...failed, check_id: 'p2', cause: 'NOT_RUN' })
    expect(projectionSnapshot(run, null, [], scaleOf('10'), null).students[0].unavailable).toBeUndefined()
  })

  it('omite las notas ocultas también al sanear la respuesta y filtra máximos completos', () => {
    const run = classRun()
    run.students[1].score = { ...run.students[1].score, status: 'INCOMPLETE', final_score: null, provisional_score: 100 }
    const regular = projectionSnapshot(run, null, [], scaleOf('100'), null)
    const hidden = projectionSnapshot(run, null, [], scaleOf('100'), null,
      { ...DEFAULT_PROJECTION_OPTIONS, showGrades: false, highlightChanges: false, showPerfect: false })
    expect(hidden.students.map(s => s.name)).toEqual(['Bea'])
    expect(hidden.students[0]).toMatchObject({ grade: '', label: '', tone: 'neutral' })
    expect(hidden.highlightChanges).toBe(false)
    expect(cleanSnapshot({ ...regular, showGrades: false })?.students.map(s => [s.grade, s.label, s.tone]))
      .toEqual([['', '', 'neutral'], ['', '', 'neutral']])
  })
})

describe('reloj de vuelta del modo examen', () => {
  const on = (nextAt: number | null): ExamMode => ({ active: true, everyMinutes: 10, nextAt, passes: 2 })

  it('esperando: lleva cuándo toca la próxima y cuántas vueltas van', () => {
    expect(projectionRound(on(90_000), 'finished', 2, 'ACTIVE')).toEqual({ state: 'waiting', pass: 2, nextAt: 90_000 })
  })
  it('corrigiendo: numera la vuelta en curso', () => {
    expect(projectionRound(on(null), 'running', 2, 'ACTIVE')).toEqual({ state: 'running', pass: 3, nextAt: null })
    expect(projectionRound(on(null), 'finished', 2, 'ACTIVE')).toEqual({ state: 'running', pass: 3, nextAt: null })
  })
  it('una corrección suelta, fuera del modo examen, no lleva número', () => {
    expect(projectionRound(EXAM_OFF, 'running', 0, null)).toEqual({ state: 'running', pass: 0, nextAt: null })
  })
  it('en pausa y fuera del modo examen', () => {
    expect(projectionRound({ ...EXAM_OFF, pausedRemaining: 5000 }, 'finished', 4, 'PAUSED')).toEqual({ state: 'paused', pass: 4, nextAt: null })
    expect(projectionRound(EXAM_OFF, 'finished', 4, 'FINALIZED')).toBeNull()
    expect(projectionRound(EXAM_OFF, 'idle', 0, null)).toBeNull()
  })
  it('cuenta alumnos terminados sin incluir excluidos ni ocultos y muestra progreso con el reloj oculto', () => {
    const student = (studentId: string, status: StudentProgress['status'], excluded = false): StudentProgress =>
      ({ studentId, name: studentId, status, excluded, done: 0, pass: 0, fail: 0, unevaluated: 0, score: null })
    const progress = projectionProgress([
      student('a', 'OK'), student('b', null), student('c', 'NOT_EVALUATED'), student('d', 'EXCLUDED', true), student('e', 'OK')
    ], ['e'])
    expect(progress).toEqual({ done: 2, total: 3 })
    expect(projectionRound(on(90_000), 'finished', 2, 'ACTIVE', progress, false)).toBeNull()
    expect(projectionRound(on(null), 'running', 2, 'ACTIVE', progress, false)).toMatchObject({ state: 'running', progress })
  })
  it('el proceso principal valida el reloj y descarta lo que no encaja', () => {
    const base = { title: 't', max: '10', checks: [], students: [] }
    expect(cleanSnapshot({ ...base, round: { state: 'waiting', pass: 2, nextAt: 5, extra: 'x' } })?.round).toEqual({ state: 'waiting', pass: 2, nextAt: 5 })
    expect(cleanSnapshot({ ...base, round: { state: 'evil', pass: 1, nextAt: 5 } })?.round).toBeNull()
    expect(cleanSnapshot({ ...base, round: { state: 'waiting', pass: 1, nextAt: 'mañana' } })?.round).toBeNull()
    expect(cleanSnapshot({ ...base, round: { state: 'running', pass: -3, nextAt: 99 } })?.round).toEqual({ state: 'running', pass: 0, nextAt: null })
    expect(cleanSnapshot(base)?.round).toBeNull()
  })
  it('al aula le llegan segundos restantes, nunca la hora del portátil', () => {
    expect(servedRound({ state: 'waiting', pass: 1, nextAt: 100_500 }, 10_000)).toEqual({ state: 'waiting', pass: 1, left: 91 })
    expect(servedRound({ state: 'waiting', pass: 1, nextAt: 1_000 }, 10_000)).toEqual({ state: 'waiting', pass: 1, left: 0 })
    expect(servedRound({ state: 'paused', pass: 1, nextAt: null }, 10_000)).toEqual({ state: 'paused', pass: 1, left: null })
    expect(servedRound(null, 0)).toBeNull()
  })
  it('solo sirve progreso entero, coherente y en curso', () => {
    const base = { title: 't', max: '10', checks: [], students: [] }
    const running = { state: 'running', pass: 1, nextAt: 123 }
    const snap = cleanSnapshot({ ...base, round: { ...running, progress: { done: 3, total: 8, name: 'Ficticio' } } })
    expect(servedRound(snap!.round, 0)).toEqual({ state: 'running', pass: 1, left: null, progress: { done: 3, total: 8 } })
    for (const progress of [{ done: 9, total: 8 }, { done: 0, total: 0 }, { done: -1, total: 8 }, { done: 1.5, total: 8 }]) {
      expect(cleanSnapshot({ ...base, round: { ...running, progress } })?.round?.progress).toBeUndefined()
    }
    expect(cleanSnapshot({ ...base, round: { ...running, state: 'waiting', progress: { done: 1, total: 8 } } })?.round?.progress)
      .toBeUndefined()
  })
})

interface Reply { status: number; body: string; cookie: string | null }

function get(port: number, path: string, opts: { cookie?: string | null; host?: string; ip?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, localAddress: opts.ip, headers: {
      host: opts.host ?? `127.0.0.1:${port}`, 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0',
      ...(opts.cookie ? { cookie: opts.cookie } : {}) } }, (res) => {
      let body = ''
      res.on('data', (d) => (body += d))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body, cookie: res.headers['set-cookie']?.[0]?.split(';')[0] ?? null }))
    })
    req.on('error', reject)
    req.end()
  })
}

describe('servidor de proyección remota', () => {
  let server: ProjectionServer | null = null
  afterEach(async () => { await server?.stop(); server = null })

  async function open(dir = mkdtempSync(join(tmpdir(), 'proj-'))): Promise<{ s: ProjectionServer; port: number; dir: string }> {
    const s = new ProjectionServer(join(dir, 'devices.json'), () => {}, () => '127.0.0.1', 0)
    server = s
    const status = await s.start()
    expect(status.on).toBe(true)
    const port = Number(status.url!.split(':').pop())
    s.push(projectionSnapshot(classRun(), null, [], scaleOf('10'), null))
    return { s, port, dir }
  }

  it('está apagado por defecto y no da datos sin permiso', async () => {
    const s = new ProjectionServer(join(mkdtempSync(join(tmpdir(), 'proj-')), 'd.json'), () => {}, () => '127.0.0.1', 0)
    expect(s.status().on).toBe(false)
    const { s: on, port } = await open()
    const first = await get(port, '/state')
    expect(first.status).toBe(202)
    expect(first.body).not.toContain('Ana')
    expect((await get(port, '/state', { cookie: first.cookie })).body).not.toContain('Ana')
    expect(on.status().requests).toHaveLength(1)
    expect(on.status().requests[0]).toMatchObject({ ip: '127.0.0.1', browser: 'Firefox en Linux' })
  })

  it('permitir da la matriz; rechazar da 403', async () => {
    const { s, port } = await open()
    const a = await get(port, '/state')
    s.decide(s.status().requests[0].id, true, false)
    const ok = await get(port, '/state', { cookie: a.cookie })
    expect(ok.status).toBe(200)
    expect(ok.body).toContain('Ana')
    const b = await get(port, '/state', { ip: '127.0.0.2' })
    s.decide(s.status().requests[0].id, false, false)
    expect((await get(port, '/state', { cookie: b.cookie, ip: '127.0.0.2' })).status).toBe(403)
  })

  it('sirve el reloj como segundos restantes calculados al responder', async () => {
    let now = 1_000_000
    const s = new ProjectionServer(join(mkdtempSync(join(tmpdir(), 'proj-')), 'd.json'), () => {}, () => '127.0.0.1', 0, () => now)
    server = s
    const port = Number((await s.start()).url!.split(':').pop())
    s.push({ ...projectionSnapshot(classRun(), null, [], scaleOf('10'), null), round: { state: 'waiting', pass: 2, nextAt: now + 300_000 } })
    const a = await get(port, '/state')
    s.decide(s.status().requests[0].id, true, false)
    now += 60_000
    const ok = await get(port, '/state', { cookie: a.cookie })
    const round = JSON.parse(ok.body).snapshot.round
    expect(round).toEqual({ state: 'waiting', pass: 2, left: 240 })
    expect(ok.body).not.toContain(String(1_300_000))
  })

  it('limita las peticiones pendientes: una por IP y como mucho tres', async () => {
    const { s, port } = await open()
    expect((await get(port, '/state')).status).toBe(202)
    expect((await get(port, '/state')).status).toBe(429)
    for (let i = 2; i <= MAX_PENDING; i++) expect((await get(port, '/state', { ip: `127.0.0.${i}` })).status).toBe(202)
    expect((await get(port, '/state', { ip: '127.0.0.9' })).status).toBe(429)
    expect(s.status().requests).toHaveLength(MAX_PENDING)
  })

  it('rechaza una cabecera Host distinta de la anunciada', async () => {
    const { port } = await open()
    expect((await get(port, '/state', { host: 'evil.example' })).status).toBe(421)
  })

  it('apagar cierra el puerto y anula los permisos no recordados', async () => {
    const { s, port } = await open()
    const a = await get(port, '/state')
    s.decide(s.status().requests[0].id, true, false)
    await s.stop()
    await expect(get(port, '/state', { cookie: a.cookie })).rejects.toThrow()
    const again = await s.start()
    const p2 = Number(again.url!.split(':').pop())
    expect((await get(p2, '/state', { cookie: a.cookie })).status).toBe(202)
  })

  it('un equipo recordado vuelve a entrar sin aviso hasta que se olvida', async () => {
    const { s, port, dir } = await open()
    const a = await get(port, '/state')
    s.decide(s.status().requests[0].id, true, true)
    const token = a.cookie!.split('=')[1]
    expect(readFileSync(join(dir, 'devices.json'), 'utf-8')).not.toContain(token)
    await s.stop()
    const p2 = Number((await s.start()).url!.split(':').pop())
    s.push(projectionSnapshot(classRun(), null, [], scaleOf('10'), null))
    expect((await get(p2, '/state', { cookie: a.cookie })).status).toBe(200)
    expect(s.status().requests).toHaveLength(0)
    s.forget(s.status().devices[0].id)
    expect((await get(p2, '/state', { cookie: a.cookie })).status).toBe(202)
  })
})
