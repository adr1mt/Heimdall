import { afterEach, describe, expect, it } from 'vitest'
import { request } from 'node:http'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validRun } from './fixtures/valid-run'
import { projectionRound, projectionSnapshot, roundProgress } from '../src/renderer/src/lib/remote-projection'
import { EXAM_OFF, type ExamMode } from '../src/renderer/src/lib/exam'
import { scaleOf } from '../src/renderer/src/lib/scale'
import { cleanSnapshot, MAX_PENDING, servedRound } from '../src/shared/projection'
import { ProjectionServer } from '../src/main/projection'
import type { RunResult } from '../src/shared/artifact'
import type { SavedExam } from '../src/shared/exam-record'
import type { StudentProgress } from '../src/renderer/src/lib/run-state'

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

  it('marca «equipo no disponible» solo si nada conectó, sin que viaje la causa (ADR-0048)', () => {
    const run = classRun()
    // As the engine writes them: no execution when the connection never
    // opened, an SSH execution for every other cause.
    const unev = (cause: string) => (c: RunResult['students'][0]['checks'][0]) => ({ ...c, status: 'UNEVALUATED', cause, detail: 'dial tcp 192.168.50.2:22: no route to host', assertion: null,
      execution: cause === 'CONNECT_FAILED' ? null : { ...c.execution!, transport: 'ssh' } })
    run.students[1].checks = run.students[1].checks.map(unev('CONNECT_FAILED')) as typeof run.students[1]['checks']
    const snap = projectionSnapshot(run, null, [], scaleOf('10'), null)
    expect(snap.students.map((s) => s.unreachable)).toEqual([false, true])
    const text = JSON.stringify(snap)
    for (const leak of ['CONNECT_FAILED', 'no route', 'conectar', '192.168']) expect(text).not.toContain(leak)
    expect(Object.keys(snap.students[1]).sort()).toEqual(['cells', 'grade', 'label', 'name', 'tone', 'unreachable'])

    for (const cause of ['AUTH_FAILED', 'TIMEOUT', 'CONNECTION_LOST', 'NOT_RUN']) {
      run.students[1].checks = run.students[1].checks.map(unev(cause)) as typeof run.students[1]['checks']
      expect(projectionSnapshot(run, null, [], scaleOf('10'), null).students[1].unreachable).toBe(false)
    }
    // One check that did connect is enough to rule it out.
    const base = classRun().students[1].checks[0]
    run.students[1].checks = [{ ...base, check_id: 'otra', execution: { ...base.execution!, transport: 'ssh' } }, ...run.students[1].checks.map(unev('CONNECT_FAILED'))] as typeof run.students[1]['checks']
    expect(projectionSnapshot(run, null, [], scaleOf('10'), null).students[1].unreachable).toBe(false)
  })

  it('en un examen mixto, las respuestas del cuestionario no impiden el aviso (ADR-0050)', () => {
    const run = classRun()
    const base = run.students[1].checks[0]
    const down = { ...base, check_id: 'maquina', status: 'UNEVALUATED', cause: 'CONNECT_FAILED', execution: null, assertion: null }
    const answer = (status: string) => ({ ...base, check_id: 'respuesta-' + status, status, cause: 'NONE', execution: { ...base.execution!, transport: 'inventory', host: '', address: '', user: '', command: [] } })
    for (const status of ['PASS', 'FAIL']) {
      run.students[1].checks = [down, answer(status)] as typeof run.students[1]['checks']
      expect(projectionSnapshot(run, null, [], scaleOf('10'), null).students[1].unreachable, status).toBe(true)
    }
    // A questionnaire alone never says anything about a machine.
    run.students[1].checks = [answer('PASS')] as typeof run.students[1]['checks']
    expect(projectionSnapshot(run, null, [], scaleOf('10'), null).students[1].unreachable).toBe(false)
  })

  it('el proceso principal solo acepta unreachable como true literal', () => {
    const one = (unreachable: unknown) => cleanSnapshot({ title: 't', max: '10', checks: [], students: [{ name: 'A', grade: '', label: '', tone: 'neutral', unreachable, cells: [] }] })?.students[0].unreachable
    expect([one(true), one('true'), one(1), one('CONNECT_FAILED'), one(undefined)]).toEqual([true, false, false, false, false])
  })

  it('el proceso principal descarta cualquier campo fuera de la lista blanca', () => {
    const clean = cleanSnapshot({ title: 't', max: '10', extra: 'x', checks: [{ description: 'd', weight: 1, command: 'ssh' }],
      students: [{ name: 'A', grade: '5', label: 'l', tone: 'evil', cells: ['PASS', 'host'], address: '1.2.3.4' }] })
    expect(JSON.stringify(clean)).not.toMatch(/extra|ssh|1\.2\.3\.4|evil|host/)
    expect(clean?.students[0].cells).toEqual(['PASS'])
  })
})

describe('reloj de vuelta del modo examen', () => {
  const on = (nextAt: number | null): ExamMode => ({ active: true, everyMinutes: 10, nextAt, passes: 2 })

  it('esperando: lleva cuándo toca la próxima y cuántas vueltas van', () => {
    expect(projectionRound(on(90_000), 'finished', 2, 'ACTIVE')).toEqual({ state: 'waiting', pass: 2, nextAt: 90_000, progress: null })
  })
  it('corrigiendo: numera la vuelta en curso', () => {
    expect(projectionRound(on(null), 'running', 2, 'ACTIVE')).toEqual({ state: 'running', pass: 3, nextAt: null, progress: null })
    expect(projectionRound(on(null), 'finished', 2, 'ACTIVE')).toEqual({ state: 'running', pass: 3, nextAt: null, progress: null })
  })
  it('una corrección suelta, fuera del modo examen, no lleva número', () => {
    expect(projectionRound(EXAM_OFF, 'running', 0, null)).toEqual({ state: 'running', pass: 0, nextAt: null, progress: null })
  })
  it('en pausa y fuera del modo examen', () => {
    expect(projectionRound({ ...EXAM_OFF, pausedRemaining: 5000 }, 'finished', 4, 'PAUSED')).toEqual({ state: 'paused', pass: 4, nextAt: null, progress: null })
    expect(projectionRound(EXAM_OFF, 'finished', 4, 'FINALIZED')).toBeNull()
    expect(projectionRound(EXAM_OFF, 'idle', 0, null)).toBeNull()
  })
  it('el proceso principal valida el reloj y descarta lo que no encaja', () => {
    const base = { title: 't', max: '10', checks: [], students: [] }
    expect(cleanSnapshot({ ...base, round: { state: 'waiting', pass: 2, nextAt: 5, extra: 'x' } })?.round).toEqual({ state: 'waiting', pass: 2, nextAt: 5, progress: null })
    expect(cleanSnapshot({ ...base, round: { state: 'evil', pass: 1, nextAt: 5 } })?.round).toBeNull()
    expect(cleanSnapshot({ ...base, round: { state: 'waiting', pass: 1, nextAt: 'mañana' } })?.round).toBeNull()
    expect(cleanSnapshot({ ...base, round: { state: 'running', pass: -3, nextAt: 99 } })?.round).toEqual({ state: 'running', pass: 0, nextAt: null, progress: null })
    expect(cleanSnapshot(base)?.round).toBeNull()
  })
  it('al aula le llegan segundos restantes, nunca la hora del portátil', () => {
    expect(servedRound({ state: 'waiting', pass: 1, nextAt: 100_500, progress: null }, 10_000)).toEqual({ state: 'waiting', pass: 1, left: 91, progress: null })
    expect(servedRound({ state: 'waiting', pass: 1, nextAt: 1_000, progress: null }, 10_000)).toEqual({ state: 'waiting', pass: 1, left: 0, progress: null })
    expect(servedRound({ state: 'paused', pass: 1, nextAt: null, progress: null }, 10_000)).toEqual({ state: 'paused', pass: 1, left: null, progress: null })
    expect(servedRound(null, 0)).toBeNull()
  })
})

describe('progreso de la vuelta en curso (ADR-0049)', () => {
  const student = (i: number, finished: boolean, excluded = false): StudentProgress => ({
    studentId: 's' + i, name: 'Alumno ' + i, excluded, done: 0, pass: 0, fail: 0, unevaluated: 0,
    status: excluded ? 'EXCLUDED' : finished ? 'OK' : null, score: null
  })
  const fifteen = Array.from({ length: 15 }, (_, i) => student(i, i < 8))
  const on = (nextAt: number | null): ExamMode => ({ active: true, everyMinutes: 10, nextAt, passes: 2 })

  it('cuenta los alumnos terminados de los que se ven: 8 de 15', () => {
    expect(roundProgress(fifteen, [])).toEqual({ done: 8, total: 15 })
  })
  it('los excluidos y los ocultos no cuentan en ningún lado', () => {
    const run = [...fifteen, student(20, false, true)]
    expect(roundProgress(run, ['s0', 's14'])).toEqual({ done: 7, total: 13 })
    expect(roundProgress([], [])).toBeNull()
    expect(roundProgress([student(1, false, true)], [])).toBeNull()
  })
  it('solo viaja mientras corrige', () => {
    const p = { done: 8, total: 15 }
    expect(projectionRound(on(null), 'running', 2, 'ACTIVE', p)?.progress).toEqual(p)
    expect(projectionRound(EXAM_OFF, 'starting', 0, null, p)?.progress).toEqual(p)
    expect(projectionRound(on(90_000), 'finished', 2, 'ACTIVE', p)?.progress).toBeNull()
    expect(projectionRound(on(null), 'finished', 2, 'ACTIVE', p)?.progress).toBeNull()
    expect(projectionRound({ ...EXAM_OFF, pausedRemaining: 5000 }, 'finished', 4, 'PAUSED', p)?.progress).toBeNull()
  })
  it('lista blanca: el progreso son dos enteros y nada más', () => {
    const base = { title: 't', max: '10', checks: [], students: [] }
    const progress = (raw: unknown, state = 'running') =>
      cleanSnapshot({ ...base, round: { state, pass: 1, nextAt: 5, progress: raw } })?.round?.progress
    const clean = progress({ done: 8, total: 15, names: ['Ana'], host: '10.0.0.1' })
    expect(clean).toEqual({ done: 8, total: 15 })
    expect(Object.keys(clean ?? {})).toEqual(['done', 'total'])
    expect(progress({ done: 8, total: 15 }, 'waiting')).toBeNull()
    expect(progress({ done: 8, total: 15 }, 'paused')).toBeNull()
  })
  it('el proceso principal revalida los enteros y sus límites', () => {
    const base = { title: 't', max: '10', checks: [], students: [] }
    const progress = (raw: unknown) => cleanSnapshot({ ...base, round: { state: 'running', pass: 1, nextAt: null, progress: raw } })?.round?.progress
    expect(progress({ done: 0, total: 1 })).toEqual({ done: 0, total: 1 })
    expect(progress({ done: 200, total: 200 })).toEqual({ done: 200, total: 200 })
    for (const bad of [null, 'x', { done: 9, total: 8 }, { done: -1, total: 8 }, { done: 1.5, total: 8 }, { done: '8', total: 15 },
      { done: 0, total: 0 }, { done: 1, total: 201 }, { done: 8 }, { done: NaN, total: 15 }, { done: 8, total: Infinity }]) {
      expect(progress(bad)).toBeNull()
    }
  })
  it('el servidor lo entrega tal cual junto al reloj', () => {
    expect(servedRound({ state: 'running', pass: 3, nextAt: null, progress: { done: 8, total: 15 } }, 0))
      .toEqual({ state: 'running', pass: 3, left: null, progress: { done: 8, total: 15 } })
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
    s.push({ ...projectionSnapshot(classRun(), null, [], scaleOf('10'), null), round: { state: 'waiting', pass: 2, nextAt: now + 300_000, progress: null } })
    const a = await get(port, '/state')
    s.decide(s.status().requests[0].id, true, false)
    now += 60_000
    const ok = await get(port, '/state', { cookie: a.cookie })
    const round = JSON.parse(ok.body).snapshot.round
    expect(round).toEqual({ state: 'waiting', pass: 2, left: 240, progress: null })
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
