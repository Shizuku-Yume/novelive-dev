import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, type Page } from '@playwright/test'
import { projectDatabase, type RealEvidence, timelineEntries } from './evidence'

function counts(db: DatabaseSync) {
	const tables = db
		.prepare(
			"SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
		)
		.all()
	return new Map(
		tables.map(({ name }) => {
			const table = String(name)
			const quoted = `"${table.replaceAll('"', '""')}"`
			return [
				table,
				Number(db.prepare(`SELECT count(*) AS n FROM ${quoted}`).get()?.n),
			] as const
		}),
	)
}

export async function observeStop(
	page: Page,
	documents: string,
	evidence: RealEvidence,
) {
	const path = projectDatabase(join(documents, 'Novelive'))
	if (!path) throw new Error('停止探针没有找到新建工程的 project.db')
	const db = new DatabaseSync(path, { readOnly: true })
	const button = page.getByTestId('crew-stop-resume-btn')
	const baseline = new Map<string, number>()
	const newVisibleEntries = new Map<string, number>()
	try {
		const active = db.prepare(
			"SELECT 1 FROM session WHERE role = 'archivist' AND status = 'running' LIMIT 1",
		)
		await expect(button).toHaveText('停止')
		await expect
			.poll(() => Boolean(active.get()), { message: '资料员有正在运行的会话' })
			.toBe(true)
		for (const entry of (await timelineEntries(page)).rows) {
			baseline.set(entry, (baseline.get(entry) ?? 0) + 1)
		}
		const before = counts(db)
		evidence.probe.push(
			`点击停止前（资料员运行中）各表行数：${JSON.stringify(Object.fromEntries(before))}`,
		)
		await button.filter({ hasText: /^停止$/ }).click()
		const started = performance.now()
		const added = new Map<string, number>()
		let previous = before
		const deadline = started + 30_000
		try {
			for (let sample = 0; ; sample++) {
				const next = counts(db)
				const elapsed = ((performance.now() - started) / 1000).toFixed(1)
				const changes: string[] = []
				for (const [table, n] of next) {
					if (n !== (previous.get(table) ?? 0))
						changes.push(`${table} ${previous.get(table) ?? 0} → ${n}`)
					const delta = n - (before.get(table) ?? 0)
					if (delta > (added.get(table) ?? 0)) added.set(table, delta)
				}
				const observed = new Map<string, number>()
				for (const entry of (await timelineEntries(page)).rows) {
					const occurrence = (observed.get(entry) ?? 0) + 1
					observed.set(entry, occurrence)
					if (
						occurrence <=
						(baseline.get(entry) ?? 0) + (newVisibleEntries.get(entry) ?? 0)
					)
						continue
					newVisibleEntries.set(entry, (newVisibleEntries.get(entry) ?? 0) + 1)
					evidence.probe.push(`+${elapsed} 秒会话新增或变化：${entry}`)
				}
				if (changes.length)
					evidence.probe.push(`+${elapsed} 秒表行数变化：${changes.join('；')}`)
				previous = next
				if (performance.now() >= deadline) break
				await delay(
					Math.max(
						0,
						Math.min(started + (sample + 1) * 1000, deadline) -
							performance.now(),
					),
				)
			}
		} finally {
			evidence.probe.push(
				`停止后各表行数（最后一次采样）：${JSON.stringify(Object.fromEntries(previous))}`,
			)
			evidence.probe.push(
				added.size
					? `观察到行数增加：${JSON.stringify(Object.fromEntries(added))}`
					: '采样期间未观察到新增数据库行。',
			)
			if (!newVisibleEntries.size)
				evidence.probe.push('采样期间未观察到新增或变化的会话条目。')
		}
		await expect(page.getByTestId('crew-work-progress')).toContainText('已暂停')
		await expect(button).toHaveText('继续制作')
		return added.size > 0
	} finally {
		db.close()
	}
}
