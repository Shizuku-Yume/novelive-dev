const { app, BrowserWindow } = require('electron')
// Mimic the test: launch big, immediately resize to 700x500 (like the test does
// right after firstWindow), watch geometry settle, then simulate what the
// debounced capture would write at various times.
app.whenReady().then(async () => {
	const log = []
	const w = new BrowserWindow({ width: 1080, height: 720, frame: false, show: true })
	w.loadURL('about:blank')
	// test resizes immediately after firstWindow
	w.setBounds({ x: 40, y: 40, width: 700, height: 500 })
	const samples = []
	for (let i = 0; i < 30; i++) {
		await new Promise((r) => setTimeout(r, 50))
		samples.push(JSON.stringify(w.getNormalBounds()))
	}
	log.push('post-resize settle: ' + samples.join(' '))
	// now simulate relaunch: new window with the resized bounds
	const w2 = new BrowserWindow({ width: 700, height: 500, x: 40, y: 40, frame: false, show: true })
	w2.loadURL('about:blank')
	const s2 = []
	for (let i = 0; i < 30; i++) {
		await new Promise((r) => setTimeout(r, 50))
		s2.push(JSON.stringify(w2.getBounds()).replace(/"x":40,"y":40,/, ''))
	}
	log.push('relaunch settle: ' + s2.join(' '))
	process.stdout.write(log.join('\n') + '\n')
	app.quit()
})
