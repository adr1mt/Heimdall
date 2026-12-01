import { createHash, randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { dirname, join } from 'node:path'
import {
  cleanSnapshot,
  servedRound,
  MAX_PENDING,
  PENDING_MS,
  PROJECTION_PORT,
  type ProjectionDevice,
  type ProjectionRequest,
  type ProjectionSnapshot,
  type ProjectionStatus
} from '../shared/projection'
import { PAGE_HTML, PAGE_JS } from './projection-page'

/**
 * Remote projection server (ADR-0045).
 *
 * Off by default. While on, a browser on the same network gets a cookie and
 * waits until the teacher allows it; only then does it receive the snapshot,
 * which the renderer already reduced to the whitelist. Turning it off closes
 * the port, every open connection, every pending request and every permission
 * that was not remembered.
 */

const COOKIE = 'heimdall_projection'

interface Ticket {
  state: 'pending' | 'allowed' | 'rejected'
  ip: string
  browser: string
  id: string
  at: number
}

interface SavedDevice extends ProjectionDevice {
  hash: string
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** «Firefox en Linux»: enough to recognise a machine, nothing it did not send. */
export function browserLabel(ua: string | undefined): string {
  const s = ua ?? ''
  const name = /Edg\//.test(s) ? 'Edge' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Navegador'
  const os = /Windows/.test(s) ? 'Windows' : /Android/.test(s) ? 'Android' : /iPhone|iPad/.test(s) ? 'iOS' : /Mac OS/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : ''
  return os ? `${name} en ${os}` : name
}

/** The first private IPv4 address of the laptop, the one the classroom PC reaches. */
export function lanAddress(): string | null {
  for (const list of Object.values(networkInterfaces())) {
    for (const entry of list ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) return entry.address
    }
  }
  return null
}

function cookieOf(req: IncomingMessage): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, value] = part.trim().split('=')
    if (key === COOKIE && value && /^[A-Za-z0-9_-]{43}$/.test(value)) return value
  }
  return null
}

function ipOf(req: IncomingMessage): string {
  return (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '')
}

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
}

export class ProjectionServer {
  private server: Server | null = null
  private host: string | null = null
  private snapshot: ProjectionSnapshot | null = null
  private version = 0
  private tickets = new Map<string, Ticket>()
  private devices: SavedDevice[]
  private error: string | null = null
  private seen = new Map<string, number>()

  constructor(
    private readonly devicesFile: string,
    private readonly notify: () => void,
    private readonly address: () => string | null = lanAddress,
    private readonly port = PROJECTION_PORT,
    private readonly now: () => number = Date.now,
    private readonly bindAddress = '0.0.0.0'
  ) {
    this.devices = this.readDevices()
  }

  status(): ProjectionStatus {
    this.expire()
    const requests: ProjectionRequest[] = []
    for (const t of this.tickets.values()) if (t.state === 'pending') requests.push({ id: t.id, ip: t.ip, browser: t.browser })
    const since = this.now() - 10_000
    return {
      on: this.server !== null,
      url: this.host ? `http://${this.host}` : null,
      error: this.error,
      requests,
      devices: this.devices.map(({ id, ip, browser, since }) => ({ id, ip, browser, since })),
      viewers: [...this.seen.values()].filter((at) => at > since).length
    }
  }

  async start(): Promise<ProjectionStatus> {
    if (this.server) return this.status()
    this.error = null
    const ip = this.address()
    if (!ip) {
      this.error = 'Este equipo no está conectado a ninguna red.'
      return this.status()
    }
    const server = createServer((req, res) => this.handle(req, res))
    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(this.port, this.bindAddress, () => resolve())
      })
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      this.error = code === 'EADDRINUSE'
        ? `El puerto ${this.port} ya está en uso en este equipo.`
        : 'No se ha podido abrir la proyección en este equipo.'
      return this.status()
    }
    this.server = server
    const port = (server.address() as { port: number }).port
    this.host = `${ip}:${port}`
    return this.status()
  }

  async stop(): Promise<ProjectionStatus> {
    const server = this.server
    this.server = null
    this.host = null
    this.tickets.clear()
    this.seen.clear()
    this.snapshot = null
    this.version++
    this.error = null
    if (server) {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    return this.status()
  }

  push(raw: unknown): void {
    if (!this.server) return
    const snapshot = cleanSnapshot(raw)
    if (!snapshot) return
    this.snapshot = snapshot
    this.version++
  }

  decide(id: string, allow: boolean, remember: boolean): ProjectionStatus {
    for (const [token, ticket] of this.tickets) {
      if (ticket.id !== id || ticket.state !== 'pending') continue
      ticket.state = allow ? 'allowed' : 'rejected'
      if (allow && remember) {
        this.devices.push({ id: ticket.id, ip: ticket.ip, browser: ticket.browser, since: new Date(this.now()).toISOString(), hash: hashToken(token) })
        this.writeDevices()
      }
    }
    return this.status()
  }

  forget(id: string): ProjectionStatus {
    const device = this.devices.find((d) => d.id === id)
    this.devices = this.devices.filter((d) => d.id !== id)
    this.writeDevices()
    if (device) {
      for (const [token] of this.tickets) if (hashToken(token) === device.hash) this.tickets.delete(token)
    }
    return this.status()
  }

  private expire(): void {
    const limit = this.now() - PENDING_MS
    for (const [token, t] of this.tickets) if (t.state === 'pending' && t.at < limit) this.tickets.delete(token)
  }

  private allowed(token: string | null): boolean {
    if (!token) return false
    if (this.tickets.get(token)?.state === 'allowed') return true
    const hash = hashToken(token)
    return this.devices.some((d) => d.hash === hash)
  }

  private handle(req: IncomingMessage, res: ServerResponse): void {
    if (req.headers.host !== this.host) return this.send(res, 421, 'text/plain', 'Dirección incorrecta.')
    if (req.method !== 'GET') return this.send(res, 405, 'text/plain', '')
    const path = (req.url ?? '/').split('?')[0]
    if (path === '/') return this.send(res, 200, 'text/html; charset=utf-8', PAGE_HTML)
    if (path === '/app.js') return this.send(res, 200, 'text/javascript; charset=utf-8', PAGE_JS)
    if (path === '/state') return this.state(req, res)
    return this.send(res, 404, 'text/plain', '')
  }

  private state(req: IncomingMessage, res: ServerResponse): void {
    this.expire()
    let token = cookieOf(req)
    if (this.allowed(token)) {
      this.seen.set(token as string, this.now())
      const since = Number(new URL(req.url ?? '/', 'http://x').searchParams.get('v'))
      if (since === this.version) return this.send(res, 204, 'text/plain', '')
      const snapshot = this.snapshot && { ...this.snapshot, round: servedRound(this.snapshot.round, this.now()) }
      return this.json(res, 200, { state: 'allowed', version: this.version, snapshot })
    }
    const ticket = token ? this.tickets.get(token) : undefined
    if (ticket) return this.json(res, ticket.state === 'rejected' ? 403 : 202, { state: ticket.state })

    const ip = ipOf(req)
    const pending = [...this.tickets.values()].filter((t) => t.state === 'pending')
    if (pending.length >= MAX_PENDING || pending.some((t) => t.ip === ip)) {
      return this.json(res, 429, { state: 'busy' })
    }
    token = randomBytes(32).toString('base64url')
    this.tickets.set(token, { state: 'pending', ip, browser: browserLabel(req.headers['user-agent']), id: randomBytes(8).toString('hex'), at: this.now() })
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`)
    this.json(res, 202, { state: 'pending' })
    this.notify()
  }

  private json(res: ServerResponse, code: number, body: unknown): void {
    this.send(res, code, 'application/json; charset=utf-8', JSON.stringify(body))
  }

  private send(res: ServerResponse, code: number, type: string, body: string): void {
    res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': type })
    res.end(body)
  }

  private readDevices(): SavedDevice[] {
    try {
      const raw = JSON.parse(readFileSync(this.devicesFile, 'utf-8'))
      return Array.isArray(raw)
        ? raw.filter((d) => d && typeof d.hash === 'string' && typeof d.id === 'string')
        : []
    } catch {
      return []
    }
  }

  private writeDevices(): void {
    mkdirSync(dirname(this.devicesFile), { recursive: true })
    const tmp = `${this.devicesFile}.tmp`
    writeFileSync(tmp, `${JSON.stringify(this.devices, null, 2)}\n`, { encoding: 'utf-8', mode: 0o600 })
    renameSync(tmp, this.devicesFile)
  }
}

export function devicesFileIn(dir: string): string {
  return join(dir, 'projection-devices.json')
}
