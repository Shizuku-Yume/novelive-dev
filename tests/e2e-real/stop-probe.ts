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
		const sessionId = String(active.get()?.session_id ?? '')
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
		await expect(page.getByTestId('crew-timeline')).toContainText('恢复会话')
		const acknowledged = stableState(db)
		const interrupted = db
			.prepare('SELECT status FROM session WHERE session_id = ?')
			.get(sessionId)
		if (interrupted?.status !== 'interrupted') {
			evidence.probe.push(
				`Stop 后资料员会话状态异常：${String(interrupted?.status ?? '不存在')}`,
			)
		}
		evidence.probe.push(
			`Stop 后资料员会话状态：${String(interrupted?.status ?? '不存在')}；时间线显示恢复入口。`,
		)
		const statusesAcknowledged = archivistStatuses(db)
		evidence.probe.push(
			'Stop acknowledgement：crew.stop 返回，工作状态已暂停、按钮为继续制作。',
		)
		evidence.probe.push(
			`确认时 session 状态计数：${JSON.stringify(sessionsBefore)} → ${JSON.stringify(statusesAcknowledged)}；PRAGMA data_version ${versionBeforeClick} → ${acknowledged.version}；确认前后各表行数：${JSON.stringify(Object.fromEntries(before))} → ${JSON.stringify(Object.fromEntries(acknowledged.counts))}。`,
		)

		// 从 Stop acknowledgement 这一刻起一律不许再有提交：界面已确认停止
		// 生效（含 interrupted 标记落库），之后的任何写入都是迟到写入。
		// PRAGMA data_version 是整库提交计数，不改行数的 UPDATE（状态翻转、
		// 进度字段等）同样推高它；行数与会话条目序列只用于描述差异明细。
		const postStopWrites: string[] = []
		if (interrupted?.status !== 'interrupted')
			postStopWrites.push('停止后资料员会话未标记为中断')
		if (active.get()) postStopWrites.push('停止确认时资料员会话仍为 running')
		const settledRows = (await timelineEntries(page)).rows
		const started = performance.now()
		while (performance.now() - started < 30_000) {
			await delay(Math.min(500, 30_000 - (performance.now() - started)))
			const next = stableState(db)
			if (!sameState(acknowledged, next)) {
				const detail: string[] = []
				if (next.version !== acknowledged.version)
					detail.push(`data_version ${acknowledged.version} → ${next.version}`)
				const countDiff = [...next.counts].flatMap(([table, count]) =>
					count === acknowledged.counts.get(table)
						? []
						: [`${table} ${acknowledged.counts.get(table)} → ${count}`],
				)
				if (countDiff.length) detail.push(`表行数变化：${countDiff.join('；')}`)
				if (
					next.entries.length !== acknowledged.entries.length ||
					next.entries.some(
						(entry, index) => entry !== acknowledged.entries[index],
					)
				)
					detail.push('session_entry 序列新增或变化')
				const statusesNow = archivistStatuses(db)
				if (
					JSON.stringify(statusesNow) !== JSON.stringify(statusesAcknowledged)
				)
					detail.push(
						`session 状态计数 ${JSON.stringify(statusesAcknowledged)} → ${JSON.stringify(statusesNow)}`,
					)
				postStopWrites.push(
					`停止确认后数据库仍有提交：${detail.join('；') || '快照内容变化'}`,
				)
			}
			const rows = (await timelineEntries(page)).rows
			if (
				rows.length > settledRows.length ||
				rows.some((entry, index) => entry !== settledRows[index])
			) {
				evidence.probe.push(
					evidence.secrets.redact(
						`Stop acknowledged 后时间线新增或变化：${rows.slice(settledRows.length).join('\n').slice(0, 300) || '既有条目内容变化'}`,
					),
				)
				postStopWrites.push('persisted timeline entry changed')
			}
		}
		const after = counts(db)
		evidence.probe.push(
			`Stop acknowledged 后 30 秒各表行数：${JSON.stringify(Object.fromEntries(after))}`,
		)
		evidence.probe.push(
			postStopWrites.length
				? `停止确认后仍有写入/条目变化：${[...new Set(postStopWrites)].join('；')}`
				: '停止确认后 30 秒内未观察到数据库提交或新的时间线条目。',
		)
		return postStopWrites.length > 0
	} finally {
		db.close()
	}
}
