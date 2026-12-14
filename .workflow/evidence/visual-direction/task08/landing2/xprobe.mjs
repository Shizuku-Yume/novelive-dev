import { createRequire } from 'node:module'
const require = createRequire('/home/shizuku/Project/Novelive-worktrees/vd-08/apps/desktop/package.json')
const electronPath = require('electron')
const { spawn } = await import('node:child_process')
const proc = spawn(electronPath, ['-e', `
const { app, screen, BrowserWindow } = require('electron')
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1080, height: 720 })
  await new Promise(r => setTimeout(r, 300))
  console.log('before-move normal:', JSON.stringify(w.getNormalBounds()))
  w.setBounds({ x: 40, y: 40, width: 700, height: 500 })
  await new Promise(r => setTimeout(r, 600))
  console.log('after-move normal:', JSON.stringify(w.getNormalBounds()))
  console.log('after-move bounds:', JSON.stringify(w.getBounds()))
  const w2state = { width: 700, height: 500 }
  app.quit()
}`], { env: { ...process.env, DISPLAY: ':289' }, stdio: ['ignore','pipe','pipe'] })
let out=''
proc.stdout.on('data', d => { out += d; })
proc.stderr.on('data', d => { out += d; })
proc.on('exit', () => { console.log(out); process.exit(0) })
setTimeout(() => { console.log(out); process.exit(1) }, 15000)
