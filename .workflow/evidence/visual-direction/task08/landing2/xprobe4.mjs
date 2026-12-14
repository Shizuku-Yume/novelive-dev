import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const req = createRequire('/home/shizuku/Project/Novelive-worktrees/vd-08/apps/desktop/package.json')
const electronPath = req('electron')
const proc = spawn(electronPath, ['/tmp/vd-08/landing2/eprobe-main.cjs'], { env: { ...process.env, DISPLAY: ':289' }, stdio: ['ignore','pipe','pipe'] })
let out=''
proc.stdout.on('data', d => { out += d })
proc.stderr.on('data', () => {})
proc.on('exit', (code) => { console.log('exit', code); console.log(out); process.exit(0) })
setTimeout(() => { console.log('TIMEOUT'); console.log(out); process.exit(1) }, 20000)
