import { app, BrowserWindow, ipcMain } from 'electron'
import { IPC } from '../shared/ipc'
import { devicesFileIn, ProjectionServer } from './projection'

/** Wires the projection server (ADR-0045) to the window. Off until asked. */
export function registerProjectionIpc(
  createServer = (devicesFile: string, notify: () => void) => new ProjectionServer(devicesFile, notify)
): void {
  const broadcast = (): void => {
    const status = server.status()
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.projectionStatus, status)
  }
  const server = createServer(devicesFileIn(app.getPath('userData')), broadcast)
  // Pending requests expire on their own; the window learns it within seconds.
  setInterval(() => { if (server.status().on) broadcast() }, 5000).unref()

  ipcMain.handle(IPC.projectionStart, () => server.start())
  ipcMain.handle(IPC.projectionStop, () => server.stop())
  ipcMain.handle(IPC.projectionGet, () => server.status())
  ipcMain.on(IPC.projectionPush, (_event, snapshot: unknown) => server.push(snapshot))
  ipcMain.handle(IPC.projectionDecide, (_event, id: unknown, allow: unknown, remember: unknown) =>
    server.decide(String(id), allow === true, remember === true))
  ipcMain.handle(IPC.projectionForget, (_event, id: unknown) => server.forget(String(id)))
  app.on('before-quit', () => { void server.stop() })
}
