const { app, BrowserWindow } = require('electron')
app.whenReady().then(async () => {
	const log = []
	// first "launch": create, maximize
	const w = new BrowserWindow({ width: 1080, height: 720, frame: false, show: true })
	w.loadURL('about:blank')
	w.maximize()
	await new Promise((r) => setTimeout(r, 800))
	log.push('first isMaximized=' + w.isMaximized())
	const normal = w.getNormalBounds()
	log.push('first normal=' + JSON.stringify(normal))
	w.close()
	// second "launch": restore per app logic — create with normal bounds then maximize()
	const w2 = new BrowserWindow({ width: normal.width, height: normal.height, x: normal.x, y: normal.y, frame: false, show: true })
	w2.loadURL('about:blank')
	w2.maximize()
	for (let i = 0; i < 20; i++) {
		await new Promise((r) => setTimeout(r, 100))
		log.push('w2 t' + i + ' isMax=' + w2.isMaximized() + ' bounds=' + JSON.stringify(w2.getBounds()))
		if (w2.isMaximized() && i > 2) break
	}
	process.stdout.write(log.join('\n') + '\n')
	app.quit()
})
