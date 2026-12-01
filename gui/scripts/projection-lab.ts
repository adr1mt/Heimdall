// The built teacher UI, real preload and IPC, native engine and a separate
// Chromium browser connected to the actual projection server on loopback.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'
import { writeClasses } from '../src/main/classes'
import { finishCorrections, registerIpc } from '../src/main/ipc'
import { registerProjectionIpc } from '../src/main/projection-ipc'
import { ProjectionServer } from '../src/main/projection'
import { writeSettings } from '../src/main/store'
import { openExamAndClass } from './lab-flow'

const sshPort = Number(process.env.PDI_SSH_PORT)
assert(Number.isInteger(sshPort) && sshPort > 0 && sshPort <= 65535, 'PDI_SSH_PORT must point to the disposable lab')
const root = mkdtempSync(join(tmpdir(), 'heimdall-pdi-app-'))
const profile = join(root, 'profile')
const project = join(root, 'RA2 · DNS en xarxa')
const out = resolve(process.env.PDI_CAPTURE_DIR ?? '../var/capturas-proyeccion')
mkdirSync(profile)
mkdirSync(project)
app.setPath('userData', profile)
app.disableHardwareAcceleration()

dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [project] })) as never

const checks = [
  'Servei DNS actiu', 'Sintaxi de BIND', 'Zona directa carregada', 'Zona inversa carregada',
  'Registre NS · directa', 'Registre A · www', 'Registre MX · correu', 'Registre PTR · www',
  'Resolució local', 'Resolució remota', 'Reenviament DNS', 'Resposta autoritativa',
  'Registre SOA', 'Registre AAAA', 'Àlies CNAME', 'Consulta inversa',
  'Servidor secundari', 'Transferència de zona', 'Serial de zona', 'Fitxer de configuració',
  'Permisos de la zona', 'Consulta externa', 'Accés per UDP', 'Accés per TCP',
  'Entrada del client', 'Cerca del domini', 'Consulta sense recursió', 'Prova de memòria cau',
  'Registre TXT', 'Última comprovació'
]
const names = ['Abril', 'Biel', 'Clàudia', 'Dídac', 'Èlia', 'Ferran', 'Gina', 'Helena', 'Iu', 'Jana', 'Kai', 'Lluc', 'Mireia', 'Nora', 'Zoè']
const correct = [28, 26, 30, 21, 28, 27, 24, 25, 30, 29, 22, 27, 26, 30, 0]
const fields = checks.map((_check, i) => 'resposta' + (i + 1))
const host = '127.1.2.3'

async function unusedPort(): Promise<number> {
  const socket = createServer()
  await new Promise<void>((ok, fail) => socket.once('error', fail).listen(0, host, ok))
  const address = socket.address()
  assert(address && typeof address !== 'string')
  await new Promise<void>((ok, fail) => socket.close(error => error ? fail(error) : ok()))
  return address.port
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
async function until(win: BrowserWindow, expression: string, label: string): Promise<void> {
  for (let i = 0; i < 160; i++) {
    if (await win.webContents.executeJavaScript(expression)) return
    await delay(250)
  }
  const visible = await win.webContents.executeJavaScript('document.body.innerText')
  throw new Error(label + '\n' + visible.slice(0, 1100))
}
async function click(win: BrowserWindow, label: string): Promise<void> {
  const button = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)} && !b.disabled && b.getClientRects().length)`
  await until(win, '!!(' + button + ')', 'Missing button: ' + label)
  await win.webContents.executeJavaScript(button + '.click()')
}
async function capture(win: BrowserWindow, file: string): Promise<void> {
  await delay(100)
  const image = await win.capturePage({ x: 0, y: 0, width: 1920, height: 1080 }, { stayAwake: true })
  assert.deepEqual(image.getSize(), { width: 1920, height: 1080 })
  writeFileSync(join(out, file), image.toPNG())
}
async function option(win: BrowserWindow, label: string): Promise<void> {
  const input = `[...document.querySelectorAll('label')].find(e => e.textContent.trim() === ${JSON.stringify(label)})?.querySelector('input')`
  await until(win, '!!(' + input + ')', 'Missing option: ' + label)
  await win.webContents.executeJavaScript(input + '.click()')
}

void app.whenReady().then(async () => {
  let teacher: BrowserWindow | undefined, viewer: BrowserWindow | undefined
  try {
    mkdirSync(out, { recursive: true })
    const down = await unusedPort()
    writeSettings(profile, { enginePath: resolve('../bin/heimdall') })
    writeClasses(profile, [{ id: 'pdi', name: 'SMX2C · Aula de prueba', password: 'HEIMDALL_SECRET_TEST_12345', columns: fields, students:
      names.map((name, j) => ({ id: 'alu' + (j + 1), name, contact: '', host,
        port: String(j === names.length - 1 ? down : sshPort), user: 'alumno', fields: Object.fromEntries(fields.map((f, i) =>
          [f, j === 6 && i === 9 ? 'incidencia' : (i * 11 + j * 7) % checks.length < correct[j] ? 'correcte' : 'incorrecte']
        )) }))
    }])
    const yaml = ['exam: RA2 · DNS en xarxa', 'version: 1', 'hosts: [host1]', 'defaults: { weight: 1, timeout: 2s }', 'groups:', '  - group: DNS', '    checks:']
    for (const [i, check] of checks.entries()) {
      yaml.push('      - id: ' + fields[i], '        description: ' + JSON.stringify(check),
        '        label: ' + JSON.stringify(check), '        on: host1',
        '        cmd: ["/usr/local/bin/pdi-probe", "${student.' + fields[i] + '}"]', '        equals: correcte')
    }
    writeFileSync(join(project, 'examen.yaml'), yaml.join('\n') + '\n')

    registerIpc()
    registerProjectionIpc((file, notify) => new ProjectionServer(file, notify, () => '127.0.0.1', 0, Date.now, '127.0.0.1'))
    teacher = new BrowserWindow({ width: 1280, height: 820, show: false, webPreferences: {
      preload: resolve('out/preload/index.cjs'), sandbox: true, contextIsolation: true, backgroundThrottling: false
    } })
    viewer = new BrowserWindow({ width: 1920, height: 1080, useContentSize: true, frame: false, show: true, webPreferences: {
      partition: 'pdi-remote-viewer', sandbox: true, contextIsolation: true, backgroundThrottling: false, offscreen: true
    } })
    await teacher.loadFile(resolve('out/renderer/index.html'))
    await until(teacher, "[...document.querySelectorAll('header button')].some(b=>b.textContent.includes('Abrir'))", 'Heimdall did not open')
    await openExamAndClass((code) => teacher!.webContents.executeJavaScript(code), 'pdi')
    await click(teacher, 'Proyectar')
    await teacher.webContents.executeJavaScript("document.querySelector('input[role=switch]').click()")
    await until(teacher, 'window.heimdall.projectionGet().then(s => s.on)', 'Projection did not start')
    const url = await teacher.webContents.executeJavaScript('window.heimdall.projectionGet().then(s => s.url)')
    await viewer.loadURL(url)
    await until(viewer, "document.querySelector('#wait').textContent.includes('Esperando permiso')", 'Browser did not request permission')
    assert.equal(await viewer.webContents.executeJavaScript("document.querySelector('#view').hidden"), true)
    await click(teacher, 'Permitir')
    await until(viewer, "!document.querySelector('#view').hidden", 'Browser was not authorized')
    await click(teacher, 'Cerrar')

    await click(teacher, 'Iniciar modo examen')
    await until(viewer, "(() => {const p=document.querySelector('#round-bar'); return p.value>0 && p.value<p.max && p.max===15 && !p.parentElement.hidden})()", 'No real intermediate progress')
    assert.equal(await viewer.webContents.executeJavaScript("document.querySelector('#matrix').hidden"), true)
    await until(viewer, "document.querySelectorAll('#m tbody tr').length === 30 && document.querySelectorAll('th.name').length === 15 && /^\\d{2}:\\d{2}$/.test(document.querySelector('#round-value').textContent)", 'Missing completed matrix or countdown')
    const result = await viewer.webContents.executeJavaScript(`(() => {
      const t = document.querySelector('#m')
      const headers = [...t.tHead.rows[0].cells]
      const notices = [...t.tHead.rows[1].cells]
      const unavailable = notices.findIndex(c => c.querySelector('.unavailable'))
      const region = t.parentElement
      return { unavailable: headers[unavailable]?.textContent + notices[unavailable]?.querySelector('.unavailable')?.textContent,
        collapsed: [...t.tBodies[0].rows].every(row => row.cells[unavailable].matches('.no-equipment:not(:has(.c))')),
        amber: t.querySelectorAll('.c.UNEVALUATED').length,
        correct: t.querySelectorAll('.c.PASS').length, incorrect: t.querySelectorAll('.c.FAIL').length,
        rowHeight: t.tBodies[0].rows[0].offsetHeight, scroll: region.scrollHeight - region.clientHeight,
        headerHeight: t.tHead.offsetHeight }
    })()`)
    assert.equal(result.unavailable, 'ZoèEquipo no disponible')
    assert.equal(result.collapsed, true)
    assert.equal(result.amber, 1)
    assert.ok(result.correct > 0 && result.incorrect > 0 && result.rowHeight >= 28)
    await capture(viewer, 'proyeccion-en-red.png')
    assert.equal(result.scroll, 0, JSON.stringify(result))

    await click(teacher, 'Proyectando')
    await option(teacher, 'Mostrar calificaciones')
    await option(teacher, 'Mostrar reloj de próxima corrección')
    await option(teacher, 'Resaltar cambios de resultados')
    await until(viewer, "!document.querySelector('.grade') && document.querySelector('#round').hidden", 'Grades or clock still visible')
    const snapshot = await viewer.webContents.executeJavaScript("fetch('/state').then(r=>r.json()).then(b=>b.snapshot)")
    assert.equal(snapshot.round, null)
    assert.equal(snapshot.highlightChanges, false)
    assert.ok(snapshot.students.every((s: { grade: string; label: string; tone: string }) => !s.grade && !s.label && s.tone === 'neutral'))
    await option(teacher, 'Mostrar alumnos con la nota máxima')
    await until(viewer, "document.querySelectorAll('th.name').length === 12", 'Perfect grades were not filtered')
    await option(teacher, 'Mostrar alumnos con la nota máxima')
    await option(teacher, 'Mostrar calificaciones')
    await option(teacher, 'Mostrar reloj de próxima corrección')
    await option(teacher, 'Resaltar cambios de resultados')
    await until(viewer, "document.querySelectorAll('th.name').length === 15 && !!document.querySelector('.grade')", 'Results did not return')

    await click(teacher, 'Cerrar')
    await click(teacher, 'Corregir')
    await click(teacher, 'Pausar')
    await until(viewer, "document.querySelector('#round-value').textContent === 'En pausa'", 'Exam did not pause')
    await click(teacher, 'Corregir otra vez')
    await until(viewer, "(() => {const p=document.querySelector('#round-bar');return !p.parentElement.hidden && p.value>0 && p.value<p.max && document.querySelectorAll('#m tbody tr').length===30})()", 'Previous results were not kept alongside progress')
    await capture(viewer, 'proyeccion-corrigiendo.png')
    await until(viewer, "document.querySelector('#round-value').textContent === 'En pausa'", 'Repeated correction did not finish')
    await click(teacher, 'Proyectando')

    await viewer.webContents.executeJavaScript(`(() => {
      document.querySelector('#appearance summary').click()
      for (const [id, value] of [['display-size', '1.15'], ['display-width', '31']]) {
        const input = document.getElementById(id); input.value = value; input.dispatchEvent(new Event('change'))
      }
      document.querySelector('#display-fit').click()
      document.querySelector('#display-contrast').click()
    })()`)
    const display = await viewer.webContents.executeJavaScript(`(() => {
      const view = document.querySelector('#view'), table = document.querySelector('#m')
      return [view.classList.contains('strong'), view.style.getPropertyValue('--size'),
        table.style.getPropertyValue('--wording-width'), table.style.getPropertyValue('--row-height')]
    })()`)
    assert.deepEqual(display, [true, '1.15', '31vw', '44px'])
    await viewer.reload()
    await until(viewer, "!document.querySelector('#matrix').hidden && document.querySelector('#view').classList.contains('strong')", 'Display preferences did not survive reloading')
    await teacher.webContents.executeJavaScript("document.querySelector('input[role=switch]').click()")
    await until(viewer, "document.querySelector('#view').classList.contains('offline')", 'Lost connection was not shown')
    console.log(JSON.stringify({ url, ...result, approval: 'verified', progress: 'verified', settings: 'verified', captures: out }))
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    await finishCorrections()
    viewer?.destroy()
    teacher?.destroy()
    rmSync(root, { recursive: true, force: true })
    app.exit(process.exitCode ?? 0)
  }
})
