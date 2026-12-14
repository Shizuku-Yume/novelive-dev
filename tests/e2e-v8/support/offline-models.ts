import { once } from 'node:events'
import { createServer } from 'node:http'
import { buffer } from 'node:stream/consumers'
import { expect } from '@playwright/test'
import { startW4OfflineModelServer } from '../../e2e/support/agent-crew-w4-mock-server'

/** 只在本地图片端点拒绝 W4 的唯一 CG（第二章）；重试、落占位图和章节状态
 * 由真实 creator 决定。文本、主视觉、角色及地点仍走原 W4 服务。 */
export async function withOfflineModels<T>(
	run: (urls: { text: string; image: string }) => Promise<T>,
): Promise<T> {
	const w4 = await startW4OfflineModelServer()
	let refused = 0
	let failure: Error | undefined
	const images = createServer(async (req, res) => {
		if (
			req.method !== 'POST' ||
			(req.url !== '/v1/images/generations' && req.url !== '/v1/images/edits')
		) {
			res.writeHead(404).end()
			return
		}
		try {
			const body = await buffer(req)
			if (body.includes('Draw a full scene illustration.')) {
				refused++
				res.writeHead(400, { 'content-type': 'application/json' })
				res.end(
					JSON.stringify({
						error: {
							code: 'invalid_image',
							message: '第二章插图生成失败，请重新绘制。',
						},
					}),
				)
				return
			}
			const response = await fetch(w4.baseUrl + req.url, {
				method: 'POST',
				headers: {
					'content-type': req.headers['content-type'] ?? 'application/json',
				},
				body: new Uint8Array(body),
				redirect: 'error',
			})
			res.writeHead(response.status, { 'content-type': 'application/json' })
			res.end(Buffer.from(await response.arrayBuffer()))
		} catch (error) {
			failure = error instanceof Error ? error : new Error(String(error))
			res.destroy(failure)
		}
	})
	try {
		images.listen(0, '127.0.0.1')
		await once(images, 'listening')
		const address = images.address()
		if (!address || typeof address === 'string')
			throw new Error('无法获取离线图片服务端口')
		const result = await run({
			text: `${w4.baseUrl}/v1`,
			image: `http://127.0.0.1:${address.port}/v1`,
		})
		if (failure) throw failure
		expect(refused).toBeGreaterThan(0)
		expect(w4.requests.map(({ roleHint }) => roleHint)).toEqual(
			expect.arrayContaining(['painter', 'image', 'art_supervisor']),
		)
		return result
	} finally {
		await Promise.all([images[Symbol.asyncDispose](), w4.close()])
	}
}
