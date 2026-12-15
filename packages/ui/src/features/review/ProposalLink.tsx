import type { DecisionRef } from '@novelive/creator/contract'
import { useTranslation } from 'react-i18next'
import { Button } from '../../kit'
import { useSessions } from '../sessions'
import type { ReviewData, ReviewDraft } from './api'

export function ProposalLink({
	decision,
	item,
	draft,
}: {
	decision?: DecisionRef
	item: ReviewData['item']
	draft: ReviewDraft
}) {
	const { t } = useTranslation('review')
	const { open } = useSessions()
	if (!decision || !item) return null
	const { workId, proposalId } = decision
	return (
		<Button
			size="sm"
			disabled={draft.busy || !draft.content}
			onClick={() =>
				void draft.run(async () => {
					await draft.flush()
					open({
						workId,
						role: 'producer',
						sessionId: item.sessionId,
						proposalId,
						decisionRef: decision,
						item,
					})
				})
			}
		>
			{t('查看提案')}
		</Button>
	)
}
