import { expect, it } from 'vitest'
import { getAttempt } from '../../../packages/creator/src/domain'
import { bindDecision, replayScenario } from '../../fixtures/crew-decisions'
import {
	artTransport,
	assistant,
	failure,
	inspect,
	paint,
	pending,
	plan,
	scene,
	start,
	upload,
	workId,
} from '../../fixtures/v8-k6'
import { workB } from '../../fixtures/work-packages/series'

it('C21 / S38 / S39：两张失败图独立；原图与改画面只领一次，重试失败更换身份不换事项', async () => {
	await replayScenario(
		async (h, p) => {
			for (const id of ['cg-bridge', 'cg-tree']) pending(p, id)
			await scene(
				p,
				'@cg cg-bridge\n: 雨落。 #aaaa\n@cg cg-tree\n: 风停。 #bbbb',
			)
			await plan(h, p)
			await start(h)
			const left = await failure(h, 'cg-bridge')
			const right = await failure(h, 'cg-tree')
			expect(h.requests.length).toBeGreaterThan(1)
			expect(left.item.itemId).not.toBe(right.item.itemId)
			expect(left.item.groupId).toBe(right.item.groupId)
			expect(left.item.decisionRef?.decisionKind).toBe('change_visual')
			const old = left.binding
			const original = getAttempt(p, workId, old.failedAttemptId)
			expect(original).toMatchObject({
				status: 'failed',
				input: {
					assetId: old.assetId,
					inputChapterRevision: 1,
					assetRevision: 1,
				},
				groupId: left.item.groupId,
			})
			expect(
				p.database
					.prepare('SELECT state FROM model_request WHERE request_key=?')
					.get(original.requestKey!),
			).toEqual({ state: 'delivered' })
			await expect(
				h.call('workflow.asset.retry', { ...old, workId: workB, mode: 'same' }),
			).rejects.toThrow()
			const rejection = {
				...bindDecision(left.item.decisionRef!),
				decision: 'reject' as const,
			}
			await h.call('session.proposal.resolve', rejection)
			expect((await failure(h, old.assetId)).binding).toEqual(old)
			const proposal = await h.call('workflow.asset.proposeVisual', {
				...old,
				instruction: '保留提灯，改用远景。',
			})
			expect(proposal).toMatchObject({
				assetId: 'cg-bridge',
				failedAttemptId: old.failedAttemptId,
				previousVisual: original.input.description,
				planRevision: original.input.planRevision,
				proposedVisual: '改用雨幕中的远景石桥，保留提灯与人物轮廓。',
			})
			const ref = proposal.item.decisionRef!
			expect(ref).toMatchObject({
				itemId: old.itemId,
				proposalId: proposal.proposalId,
				decisionKind: 'change_visual',
			})
			const selection = {
				failedAttemptId: old.failedAttemptId,
				assetId: old.assetId,
				planRevision: proposal.planRevision,
			}
			await expect(
				h.call(
					'session.proposal.resolve',
					bindDecision(ref, { ...selection, planRevision: '失效方案' }),
				),
			).rejects.toThrow()
			const first = await h.call('workflow.asset.retry', {
				...old,
				mode: 'same',
			})
			expect(first.choice).toBe('same')
			await expect(
				h.call('session.proposal.resolve', bindDecision(ref, selection)),
			).rejects.toThrow()
			expect(p.store.getProposal(ref.proposalId)?.status).toBe('expired')
			expect(
				p.database
					.prepare('SELECT count(*) n FROM decision WHERE proposal_id=?')
					.get(ref.proposalId)?.n,
			).toBe(0)
			expect(
				(await h.call('workflow.asset.usePlaceholder', old)).receipt,
			).toMatchObject({
				choice: 'same',
				claimId: first.claimId,
				attemptId: first.attemptId,
			})
			expect((await h.call('workflow.asset.skip', old)).receipt).toMatchObject({
				choice: 'same',
				claimId: first.claimId,
				attemptId: first.attemptId,
			})
			expect(
				p.database
					.prepare(
						'SELECT placeholder_ref FROM asset WHERE work_id=? AND asset_id=?',
					)
					.get(workId, old.assetId),
			).toEqual({ placeholder_ref: null })
			await h.idle()
			const newer = await failure(h, old.assetId)
			expect(newer.binding).toEqual({
				...old,
				failedAttemptId: first.attemptId,
			})
			expect(first.attemptId).not.toBe(old.failedAttemptId)
			expect(getAttempt(p, workId, first.attemptId)).toMatchObject({
				status: 'failed',
				taskId: first.taskId,
				itemId: old.itemId,
			})
			const retry = await h.call('workflow.asset.retry', {
				...old,
				mode: 'rephrase',
			})
			expect(retry).toMatchObject({
				choice: 'same',
				attemptId: first.attemptId,
				claimId: first.claimId,
				taskId: first.taskId,
				status: 'failed',
			})
			expect((await failure(h, right.binding.assetId)).binding).toEqual(
				right.binding,
			)
			const rightRef = right.item.decisionRef!
			const uploaded = await upload(
				h,
				right.binding.assetId,
				'teal',
				right.binding.expectedRevision,
			)
			expect(p.store.getProposal(rightRef.proposalId)?.status).toBe('expired')
			expect(
				getAttempt(p, workId, right.binding.failedAttemptId),
			).toMatchObject({ status: 'adopted' })
			expect(
				(await h.call('crew.items', { workId })).items.some(
					(i) => i.itemId === right.binding.itemId,
				),
			).toBe(false)
			expect(
				h.events.some(
					(e) =>
						e.type === 'workflow.assetChanged' &&
						e.payload.attemptId === right.binding.failedAttemptId &&
						e.payload.status === 'adopted',
				),
			).toBe(true)
			expect(
				await h.call('workflow.asset.retry', {
					...right.binding,
					mode: 'same',
				}),
			).toMatchObject({
				choice: 'upload',
				attemptId: right.binding.failedAttemptId,
				status: 'adopted',
			})
			expect(
				(await h.call('workflow.asset.skip', right.binding)).receipt,
			).toMatchObject({
				choice: 'upload',
				attemptId: right.binding.failedAttemptId,
				status: 'adopted',
			})
			await expect(
				h.call(
					'session.proposal.resolve',
					bindDecision(rightRef, {
						assetId: right.binding.assetId,
						failedAttemptId: right.binding.failedAttemptId,
						planRevision: getAttempt(p, workId, right.binding.failedAttemptId)
							.input.planRevision,
					}),
				),
			).rejects.toThrow()
			expect(
				p.store.getAsset(workId, right.binding.assetId)?.currentContent,
			).toEqual(uploaded.currentContent)
			expect(
				p.database
					.prepare(
						'SELECT choice FROM asset_resolution WHERE failed_attempt_id=?',
					)
					.all(old.failedAttemptId),
			).toEqual([{ choice: 'same' }])
			expect(
				h.events.some(
					(e) =>
						e.type === 'workflow.assetChanged' &&
						e.payload.attemptId === first.attemptId &&
						e.payload.status === 'failed',
				),
			).toBe(true)
			expect(
				h.events.filter(
					(e) =>
						e.type === 'asset.changed' && e.payload.assetId === old.assetId,
				),
			).toHaveLength(0)
		},
		(p, _b, mode) => ({ ...artTransport(p, mode), offlineTurn: assistant }),
	)
})

it('S39：批准改画面与普通重试共用一个失败回执，改写措辞不改原方案', async () => {
	await replayScenario(
		async (h, p) => {
			pending(p, 'cg-garden')
			await scene(p, '@cg cg-garden\n: 石桥笼在雨里。 #bbbb')
			await plan(h, p)
			await start(h)
			const { item, binding } = await failure(h, 'cg-garden')
			const old = getAttempt(p, workId, binding.failedAttemptId)
			const ref = item.decisionRef!
			const choice = bindDecision(ref, {
				assetId: binding.assetId,
				failedAttemptId: binding.failedAttemptId,
				planRevision: old.input.planRevision,
			})
			const proposal = p.store.getProposal(ref.proposalId)!
			const payload = proposal.summary.payload as Record<string, unknown>
			expect(payload).toMatchObject({
				previousVisual: old.input.description,
				failedAttemptId: old.attemptId,
				planRevision: old.input.planRevision,
			})
			const accepted = await h.call('session.proposal.resolve', choice)
			expect(accepted.proposal.status).toBe('approved')
			const receipt = await h.call('workflow.asset.retry', {
				...binding,
				mode: 'same',
			})
			expect(receipt).toMatchObject({
				choice: 'change_visual',
				claimId: choice.decisionId,
			})
			await h.idle()
			const revised = getAttempt(p, workId, receipt.attemptId)
			expect(revised.input.description).toBe(payload.proposedVisual)
			expect(revised.input.description).not.toEqual(old.input.description)
			expect(
				p.store.getAsset(workId, binding.assetId)?.metadata.description,
			).toBe(payload.proposedVisual)
			const echoed = await h.call(
				'session.proposal.resolve',
				bindDecision(ref, choice.selection),
			)
			expect(echoed.receipt).toMatchObject({
				decisionId: choice.decisionId,
				status: 'waiting',
			})
			await expect(
				h.call('session.proposal.resolve', {
					...bindDecision(ref),
					decision: 'reject',
				}),
			).rejects.toThrow()
			expect(
				(await h.call('workflow.asset.usePlaceholder', binding)).receipt,
			).toMatchObject({
				choice: 'change_visual',
				claimId: choice.decisionId,
				attemptId: receipt.attemptId,
			})
			expect(
				(await h.call('workflow.asset.skip', binding)).receipt,
			).toMatchObject({
				choice: 'change_visual',
				claimId: choice.decisionId,
				attemptId: receipt.attemptId,
			})
			expect(
				p.database
					.prepare('SELECT count(*) n FROM decision WHERE proposal_id=?')
					.get(ref.proposalId)?.n,
			).toBe(1)
			const again = await failure(h, 'cg-garden')
			expect(again.binding).toMatchObject({
				itemId: item.itemId,
				failedAttemptId: receipt.attemptId,
				expectedRevision: 2,
			})
			const before = h.requests.length
			const next = await h.call('workflow.asset.retry', {
				...again.binding,
				mode: 'rephrase',
				instruction: '强调人物站在岸边。',
			})
			await h.idle()
			expect(getAttempt(p, workId, next.attemptId)).toMatchObject({
				status: 'failed',
				input: { description: payload.proposedVisual },
			})
			expect(
				h.requests
					.slice(before)
					.some((body) =>
						body.includes('仅改写措辞，保持原画面内容不变。强调人物站在岸边。'),
					),
			).toBe(true)
			expect(
				p.database
					.prepare(
						"SELECT count(*) n FROM asset_attempt WHERE asset_id='cg-garden'",
					)
					.get()?.n,
			).toBe(3)
		},
		(p, _b, mode) => ({ ...artTransport(p, mode), offlineTurn: assistant }),
	)
})

it('S38：请求已受理而回执不明，重启与显式点击均不得再次发图', async () => {
	let images: string[] = []
	await replayScenario(
		async (h, p) => {
			pending(p, 'cg-storm')
			await scene(p, '@cg cg-storm\n: 从远处传来雷声。 #aaaa')
			await plan(h, p)
			await start(h)
			const { item, binding } = await failure(h, 'cg-storm')
			const a = getAttempt(p, workId, binding.failedAttemptId)
			expect(a).toMatchObject({
				status: 'unknown',
				providerRef: 'pending-remote',
			})
			expect(item.actions).toEqual(['verify'])
			expect(
				p.database
					.prepare('SELECT state FROM model_request WHERE request_key=?')
					.get(a.requestKey!)?.state,
			).toBe('unknown')
			const calls = h.requests.length
			await h.restart()
			await expect(
				h.call('workflow.asset.retry', { ...binding, mode: 'same' }),
			).rejects.toThrow()
			await h.idle()
			expect(h.requests).toHaveLength(calls)
			expect(images).toHaveLength(1)
			expect(
				p.database.prepare('SELECT count(*) n FROM asset_resolution').get()?.n,
			).toBe(0)
		},
		(p, _b, mode) => {
			const transport = artTransport(p, mode, () => 'unknown')
			images = transport.requests
			return { ...transport, offlineTurn: assistant }
		},
	)
})

it('S38 / R:613：只中止所选单图，下一张意见绑定另一尝试；不打断整批', async () => {
	let release = Promise.withResolvers<void>()
	await replayScenario(
		async (h, p) => {
			for (const id of ['cg-left', 'cg-right']) pending(p, id)
			await scene(p, '@cg cg-left\n: 雪。 #aaaa\n@cg cg-right\n: 雨。 #bbbb')
			await plan(h, p)
			await h.call('crew.start', { workId })
			const running = () =>
				h.events.flatMap((e) =>
					e.type === 'workflow.assetChanged' && e.payload.status === 'painting'
						? [e.payload]
						: [],
				)
			try {
				await expect.poll(() => running().length, { timeout: 5000 }).toBe(2)
				const left = running().find((e) => e.assetId === 'cg-left')!
				const right = running().find((e) => e.assetId === 'cg-right')!
				expect(left.sessionId).toBe(right.sessionId)
				const { session: other } = await h.call('session.open', {
					workId,
					role: 'producer',
					anchorKind: 'work',
					anchorId: workId,
				})
				await expect(
					h.call('session.send', {
						workId,
						sessionId: other.sessionId,
						assetAttemptId: left.attemptId,
						imageTiming: 'interrupt_one',
						text: '不要误停左图',
					}),
				).rejects.toThrow()
				const stopped = await h.call('session.send', {
					workId,
					sessionId: left.sessionId!,
					assetAttemptId: left.attemptId,
					imageTiming: 'interrupt_one',
					text: '只停左边这张。',
				})
				const later = await h.call('session.send', {
					workId,
					sessionId: right.sessionId!,
					assetAttemptId: right.attemptId,
					imageTiming: 'next_image',
					text: '下次保留桥上的石灯。',
				})
				expect(stopped).toMatchObject({
					affectedAttemptId: left.attemptId,
					mode: 'steered',
					effectiveAt: 'now',
				})
				expect(later).toMatchObject({
					affectedAttemptId: right.attemptId,
					mode: 'queued',
					effectiveAt: 'next_turn',
				})
			} finally {
				release.resolve()
			}
			await h.idle()
			const left = await failure(h, 'cg-left')
			const right = await failure(h, 'cg-right')
			expect(getAttempt(p, workId, left.binding.failedAttemptId)).toMatchObject(
				{
					status: 'interrupted',
					instruction: '只停左边这张。',
					requestKey: null,
				},
			)
			expect(
				getAttempt(p, workId, right.binding.failedAttemptId),
			).toMatchObject({
				status: 'failed',
				instruction: '下次保留桥上的石灯。',
				requestKey: expect.any(String),
			})
			const before = h.requests.length
			await h.call('workflow.asset.retry', { ...right.binding, mode: 'same' })
			await h.idle()
			expect(
				h.requests
					.slice(before)
					.some((body) => body.includes('下次保留桥上的石灯。')),
			).toBe(true)
			expect(
				h.requests
					.slice(before)
					.some((body) => body.includes('只停左边这张。')),
			).toBe(false)
		},
		(p, _b, mode) => {
			release = Promise.withResolvers<void>()
			return {
				...artTransport(p, mode),
				offlineTurn: assistant,
				beforeModel: async (_work, role) => {
					if (role === 'painter') await release.promise
				},
			}
		},
	)
})

it('C21 / R:610 / S43：直聊只发候选，在监修方保存新旧方案，按组预览、采用后才发正式变更', async () => {
	await replayScenario(
		async (h, p) => {
			const assetId = 'cg-island'
			pending(p, assetId)
			const { session: painter } = await h.call('session.open', {
				workId,
				role: 'painter',
				anchorKind: 'cg',
				anchorId: assetId,
			})
			await h.call('session.send', {
				workId,
				sessionId: painter.sessionId,
				text: '请画孤岛。',
			})
			await h.settled()
			const candidates = h.events.flatMap((e) =>
				e.type === 'asset.candidateCreated' ? [e.payload] : [],
			)
			expect(candidates).toHaveLength(1)
			const { candidateId, groupId } = candidates[0]
			expect(candidates[0]).toMatchObject({
				workId,
				assetId,
				sessionId: painter.sessionId,
			})
			expect(h.events.some((e) => e.type === 'asset.changed')).toBe(false)
			const { session: supervisor } = await h.call('session.open', {
				workId,
				role: 'art_supervisor',
				anchorKind: 'cg',
				anchorId: assetId,
			})
			await h.call('session.send', {
				workId,
				sessionId: supervisor.sessionId,
				text: '请提交新画面方案。候选图 ' + candidateId,
			})
			await h.settled()
			expect(
				p.store.listProposals(workId).map((p) => p.actionKind),
				JSON.stringify({
					requests: h.requests.length,
					history: p.store
						.listSessionEntries(supervisor.sessionId)
						.map((e) => e.content),
				}),
			).toEqual(['art.desensitize'])
			const { item, binding } = await failure(h, assetId)
			expect(item).toMatchObject({
				groupId,
				decisionRef: { decisionKind: 'change_visual' },
			})
			const a = getAttempt(p, workId, binding.failedAttemptId)
			expect(
				p.store.getProposal(item.proposalId!)?.summary.payload,
			).toMatchObject({
				previousVisual: '石桥近景',
				proposedVisual: '调整为带灯笼的远景',
				failedAttemptId: a.attemptId,
				groupId,
				planRevision: a.input.planRevision,
			})
			const page = await h.call('bibleAssets.candidates', {
				workId,
				assetId,
				groupId,
				limit: 1,
			})
			expect(page.candidates).toMatchObject([
				{
					candidateId,
					state: 'pending',
					cachePath: expect.stringMatching(/\.webp$/u),
				},
			])
			await expect(
				h.call('workflow.asset.adoptCandidate', {
					...binding,
					groupId: '另一组',
					candidateId,
				}),
			).rejects.toThrow()
			const selected = await h.call('workflow.asset.adoptCandidate', {
				...binding,
				groupId,
				candidateId,
			})
			expect(selected.receipt).toMatchObject({
				choice: 'candidate',
				status: 'adopted',
				itemId: item.itemId,
			})
			const formal = p.store.getAsset(workId, assetId)!
			expect(
				h.events.flatMap((e) =>
					e.type === 'asset.changed' ? [e.payload] : [],
				),
			).toEqual([
				expect.objectContaining({
					assetId,
					activeRef: formal.currentContent,
					reason: 'adopted',
					chapterIds: [],
				}),
			])
			expect(formal.currentContent?.contentId).toMatch(/^[a-f0-9]{64}$/u)
			await expect(
				h.call('bibleAssets.candidates', { workId, assetId, groupId }),
			).rejects.toThrow()
			const stale = await h.call('workflow.asset.skip', binding)
			expect(stale.receipt).toEqual(selected.receipt)
			expect(p.store.getAsset(workId, assetId)).toEqual(formal)
		},
		(p, _b, mode) => ({
			...artTransport(p, mode, () => 'draw'),
			offlineTurn: (n) => {
				if (n === 1) return paint('cg-island')
				if (n === 3) {
					const id = p.database
						.prepare(
							"SELECT candidate_id FROM asset_candidate WHERE asset_id='cg-island'",
						)
						.get()?.candidate_id
					if (!id) throw new Error('缺少真实候选')
					return inspect('cg-island', String(id))
				}
			},
		}),
	)
})

it('S39：通用 bibleAssets.adoptCandidate 认领同一失败并使旧改画面提案失效', async () => {
	await replayScenario(
		async (h, p) => {
			const assetId = 'cg-lantern'
			pending(p, assetId)
			const { session: painter } = await h.call('session.open', {
				workId,
				role: 'painter',
				anchorKind: 'cg',
				anchorId: assetId,
			})
			await h.call('session.send', {
				workId,
				sessionId: painter.sessionId,
				text: '请画灯笼。',
			})
			await h.settled()
			const created = h.events.find((e) => e.type === 'asset.candidateCreated')
			if (created?.type !== 'asset.candidateCreated')
				throw new Error('缺少候选事件')
			const { candidateId } = created.payload
			const { session: supervisor } = await h.call('session.open', {
				workId,
				role: 'art_supervisor',
				anchorKind: 'cg',
				anchorId: assetId,
			})
			await h.call('session.send', {
				workId,
				sessionId: supervisor.sessionId,
				text: '请提交新画面方案。候选图 ' + candidateId,
			})
			await h.settled()
			const { item, binding } = await failure(h, assetId)
			const proposalRef = item.decisionRef!
			const adopted = await h.call('bibleAssets.adoptCandidate', {
				workId,
				assetId,
				candidateId,
				targetRevision: binding.expectedRevision,
			})
			expect(p.store.getProposal(proposalRef.proposalId)?.status).toBe(
				'expired',
			)
			expect(getAttempt(p, workId, binding.failedAttemptId)).toMatchObject({
				status: 'adopted',
			})
			expect(
				(await h.call('workflow.asset.skip', binding)).receipt,
			).toMatchObject({
				choice: 'candidate',
				attemptId: binding.failedAttemptId,
				status: 'adopted',
			})
			expect(
				await h.call('workflow.asset.retry', { ...binding, mode: 'same' }),
			).toMatchObject({
				choice: 'candidate',
				attemptId: binding.failedAttemptId,
				status: 'adopted',
			})
			const failed = getAttempt(p, workId, binding.failedAttemptId)
			await expect(
				h.call(
					'session.proposal.resolve',
					bindDecision(proposalRef, {
						assetId,
						failedAttemptId: binding.failedAttemptId,
						planRevision: failed.input.planRevision,
					}),
				),
			).rejects.toThrow()
			expect(p.store.getAsset(workId, assetId)?.currentContent).toEqual(
				adopted.currentContent,
			)
		},
		(p, _b, mode) => ({
			...artTransport(p, mode, () => 'draw'),
			offlineTurn: (n) => {
				if (n === 1) return paint('cg-lantern')
				if (n === 3) {
					const id = p.database
						.prepare(
							"SELECT candidate_id FROM asset_candidate WHERE asset_id='cg-lantern'",
						)
						.get()?.candidate_id
					if (!id) throw new Error('缺少真实候选')
					return inspect('cg-lantern', String(id))
				}
			},
		}),
	)
})
