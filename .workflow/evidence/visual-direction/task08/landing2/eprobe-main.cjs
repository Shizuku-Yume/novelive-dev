const { app, BrowserWindow } = require('electron')
app.whenReady().then(async () => {
	const w = new BrowserWindow({ width: 1080, height: 720, frame: false, show: true })
	w.loadURL('about:blank')
	const log = []
	for (let i = 0; i < 14; i++) {
		await new Promise((r) => setTimeout(r, 100))
		log.push('t' + i + ' normal=' + JSON.stringify(w.getNormalBounds()) + ' max=' + w.isMaximized())
	}
	// second phase: resize small then create "relaunch" with saved bounds
	w.setBounds({ x: 40, y: 40, width: 700, height: 500 })
	await new Promise((r) => setTimeout(r, 800))
	log.push('after-setBounds normal=' + JSON.stringify(w.getNormalBounds()) + ' bounds=' + JSON.stringify(w.getBounds()))
	const w2 = new BrowserWindow({ width: 700, height: 500, x: 40, y: 40, frame: false, show: true })
	w2.loadURL('about:blank')
	for (let i = 0; i < 14; i++) {
		await new Promise((r) => setTimeout(r, 100))
		log.push('w2 t' + i + ' bounds=' + JSON.stringify(w2.getBounds()) + ' normal=' + JSON.stringify(w2.getNormalBounds()))
	}
	process.stdout.write(log.join('\n') + '\n')
	app.quit()
})
