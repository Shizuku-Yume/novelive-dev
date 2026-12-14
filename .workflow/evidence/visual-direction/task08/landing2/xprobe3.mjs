import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const req = createRequire('/home/shizuku/Project/Novelive-worktrees/vd-08/apps/desktop/package.json')
const electronPath = req('electron')
const script = `
const { app, BrowserWindow } = require('electron')
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1080, height: 720, frame: false, show: true })
  w.loadURL('about:blank')
  const log = []
  for (let i = 0; i < 14; i++) {
    await new Promise(r => setTimeout(r, 100))
    log.push('t' + i + ' normal=' + JSON.stringify(w.getNormalBounds()) + ' max=' + w.isMaximized())
  }
  process.stdout.write(log.join('\\n') + '\\n')
  app.quit()
})
`
const proc = spawn(electronPath, ['-e', script], { env: { ...process.env, DISPLAY: ':289' }, stdio: ['ignore','pipe','pipe'] })
let out=''
proc.stdout.on('data', d => { out += d })
proc.stderr.on('data', d => { out += '[stderr]' + d })
proc.on('exit', (code) => { console.log('exit', code); console.log(out); process.exit(0) })
setTimeout(() => { console.log('TIMEOUT'); console.log(out); process.exit(1) }, 15000)
