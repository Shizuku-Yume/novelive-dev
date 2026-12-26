import { once } from 'node:events'
import { createServer } from 'node:http'
import { expect, type Page } from '@playwright/test'
import { kernelSse, textSse } from '../../fixtures/kernel-sse'
import { callCreator } from './project'
import { configureCrew } from './studio'

export async function withArchivist(
	page: Page,
	workId: string,
	importId: string,
	run: (
		write: (
			collection: string,
			entry: { id: string } & Record<string, unknown>,
		) => Promise<void>,
	) => Promise<void>,
) {
	const replies: Response[] = []
	const server = createServer(async (req, res) => {
		req.resume()
		const next = replies.shift()
		if (!next) {
			res.writeHead(500).end()
			return
		}
		res
			.writeHead(200, { 'Content-Type': 'text/event-stream' })
			.end(await next.text())
	})
	try {
		server.listen(0, '127.0.0.1')
		await once(server, 'listening')
		const address = server.address()
		if (!address || typeof address === 'string')
			throw new Error('No local reference endpoint')
		await configureCrew(page, 'http://127.0.0.1:' + address.port)
		const { session } = await callCreator(page, 'session.open', {
			workId,
			role: 'archivist',
			anchorKind: 'import',
			anchorId: importId,
			origin: 'user',
		})
		const write = async (
			collection: string,
			entry: { id: string } & Record<string, unknown>,
		) => {
			const text = '已核对：' + entry.id
			replies.push(
				kernelSse('bible_write', { collection, entry }),
				textSse(text),
			)
			await callCreator(page, 'session.send', {
				workId,
				sessionId: session.sessionId,
				text: '核对设定：' + entry.id,
			})
			await expect
				.poll(
					async () =>
						(
							await callCreator(page, 'session.get', {
								workId,
								sessionId: session.sessionId,
							})
						).entries.at(-1)?.text,
				)
				.toBe(text)
		}
		await run(write)
	} finally {
		await server[Symbol.asyncDispose]()
	}
}
