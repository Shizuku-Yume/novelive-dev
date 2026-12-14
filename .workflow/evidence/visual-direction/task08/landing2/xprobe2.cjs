const { createRequire } = require('node:module')
const req = createRequire('/home/shizuku/Project/Novelive-worktrees/vd-08/apps/desktop/package.json')
const electronPath = req('electron')
const { spawn } = require('node:child_process')
const proc = spawn(electronPath, ['-e', `
const { app, BrowserWindow } = require('electron')
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1080, height: 720, frame: false, show: true })
  w.loadURL('about:blank')
  const log = []
  for (let i = 0; i < 14; i++) {
    await new Promise(r => setTimeout(r, 100))
    log.push('t' + i + ' normal=' + JSON.stringify(w.getNormalBounds()) + ' maximized=' + w.isMaximized())
  }
  console.log(log.join('\\n'))
  app.quit()
}`], { env: { ...process.env, DISPLAY: ':289' }, stdio: ['ignore','pipe','pipe'] })
let out=''
proc.stdout.on('data', d => { out += d })
proc.stderr.on('data', d => {})
proc.on('exit', () => { console.log(out); process.exit(0) })
setTimeout(() => { console.log('TIMEOUT\n'+out); process.exit(1) }, 15000)
