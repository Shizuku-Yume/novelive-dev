import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, type Page } from '@playwright/test'
import { projectDatabase, type RealEvidence, timelineEntries } from './evidence'

type SettledState = {
	version: number
	counts: Map<string, number>
	entries: string[]
}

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

function dataVersion(db: DatabaseSync) {
	return Number(db.prepare('PRAGMA data_version').get()?.data_version)
}

function entrySequences(db: DatabaseSync) {
	return db
		.prepare(
			'SELECT session_id, seq FROM session_entry ORDER BY session_id, seq',
		)
		.all()
		.map(({ session_id, seq }) => `${String(session_id)}:${Number(seq)}`)
}

function archivistStatuses(db: DatabaseSync) {
	return db
		.prepare(
			"SELECT status, count(*) AS count FROM session WHERE role = 'archivist' GROUP BY status ORDER BY status",
		)
		.all()
}

function stableState(db: DatabaseSync): SettledState {
	return {
		version: dataVersion(db),
		counts: counts(db),
		entries: entrySequences(db),
	}
}

function sameState(left: SettledState, right: SettledState) {
	return (
		left.version === right.version &&
		left.entries.length === right.entries.length &&
		left.entries.every((entry, index) => entry === right.entries[index]) &&
		[...left.counts].every(
			([table, count]) => count === right.counts.get(table),
		)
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
	try {
		const active = db.prepare(
			"SELECT session_id FROM session WHERE role = 'archivist' AND status = 'running' ORDER BY updated_at DESC LIMIT 1",
		)
		await expect(button).toHaveText('停止')
		await expect
			.poll(() => active.get()?.session_id ?? '', {
				message: '资料员有正在运行的会话',
			})
			.toBeTruthy()
		const before = counts(db)
		const sessionsBefore = archivistStatuses(db)
		evidence.probe.push(
			`点击停止前各表行数：${JSON.stringify(Object.fromEntries(before))}`,
		)
		evidence.probe.push(
			`点击停止前资料员 session 状态计数：${JSON.stringify(sessionsBefore)}`,
		)
		const versionBeforeClick = dataVersion(db)
		await button.filter({ hasText: /^停止$/ }).click()
		await expect(page.getByTestId('crew-work-progress')).toContainText('已暂停')
		await expect(button).toHaveText('继续制作')
		const acknowledged = counts(db)
		const statusesAcknowledged = archivistStatuses(db)
		const versionAcknowledged = dataVersion(db)
		evidence.probe.push(
			'Stop acknowledgement：crew.stop 返回，工作状态已暂停、按钮为继续制作。',
		)
		evidence.probe.push(
			`确认时 session 状态计数：${JSON.stringify(sessionsBefore)} → ${JSON.stringify(statusesAcknowledged)}；PRAGMA data_version ${versionBeforeClick} → ${versionAcknowledged}；确认前后各表行数：${JSON.stringify(Object.fromEntries(before))} → ${JSON.stringify(Object.fromEntries(acknowledged))}。`,
		)

		let previous = stableState(db)
		let stableSamples = 0
		const settleStarted = performance.now()
		while (performance.now() - settleStarted < 10_000 && stableSamples < 2) {
			await delay(500)
			const next = stableState(db)
			stableSamples =
				!active.get() && sameState(previous, next) ? stableSamples + 1 : 0
			previous = next
		}
		const settled = stableState(db)
		const statusesSettled = archivistStatuses(db)
		const settleDiff = [...settled.counts].flatMap(([table, count]) =>
			count === acknowledged.get(table)
				? []
				: [`${table} ${acknowledged.get(table)} → ${count}`],
		)
		evidence.probe.push(
			`Stop acknowledgement 后的预期状态写入（session 状态计数、表行数）：${JSON.stringify(statusesAcknowledged)} → ${JSON.stringify(statusesSettled)}；${settleDiff.length ? settleDiff.join('；') : '表行数未变化'}；data_version ${versionAcknowledged} → ${settled.version}。`,
		)
		if (stableSamples < 2)
			evidence.probe.push('停止后 10 秒内 session/DB 未稳定；该探针记为失败。')
		const settledRows = (await timelineEntries(page)).rows
		const postStopWrites: string[] =
			stableSamples < 2 ? ['Stop acknowledgement 后 session/DB 未稳定'] : []
		const started = performance.now()
		while (performance.now() - started < 30_000) {
			await delay(Math.min(500, 30_000 - (performance.now() - started)))
			const next = stableState(db)
			if (!sameState(settled, next))
				postStopWrites.push(
					`数据库从 data_version ${settled.version} 变化为 ${next.version}，或表行数/会话序列变化`,
				)
			const rows = (await timelineEntries(page)).rows
			if (
				rows.length > settledRows.length ||
				rows.some((entry, index) => entry !== settledRows[index])
			) {
				evidence.probe.push(
					evidence.secrets.redact(
						`Stop settled 后时间线新增或变化：${rows.slice(settledRows.length).join('\n').slice(0, 300) || '既有条目内容变化'}`,
					),
				)
				postStopWrites.push('persisted timeline entry changed')
			}
		}
		const after = counts(db)
		evidence.probe.push(
			`Stop settled 后 30 秒各表行数：${JSON.stringify(Object.fromEntries(after))}`,
		)
		evidence.probe.push(
			postStopWrites.length
				? `Stop settled 后仍有写入/条目变化：${[...new Set(postStopWrites)].join('；')}`
				: 'Stop settled 后 30 秒内未观察到数据库写入或新的时间线条目。',
		)
		return postStopWrites.length > 0
	} finally {
		db.close()
	}
}
