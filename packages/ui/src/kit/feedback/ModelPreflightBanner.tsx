import { Settings2 } from 'lucide-react'
import { scoped } from '../../i18n'
import { Banner } from './Banner'
import { ButtonLink, Details } from './Feedback'

const t = scoped('kit')

/**
 * 模型配置预检横幅（纯展示）：无法运行的角色名单与「前往模型设置」深链。
 * 数据（预检表读取、角色点名、文案组装）由 `hooks/usePreflight` 提供。
 */
export function ModelPreflightBanner({
	summary,
	details,
	ctaLabel,
	ctaTo,
	testId,
	ctaTestId,
}: {
	/** 单行摘要：1 个职务指名带原因，多个职务只报数。 */
	summary: string
	/** 分组明细文本，收进折叠的「查看明细」区。 */
	details: string
	ctaLabel: string
	/** 「前往模型设置」深链路由（如 `/settings/models?tab=roles`）。 */
	ctaTo: string
	testId?: string
	ctaTestId?: string
}) {
	return (
		<Banner
			kind="warning"
			action={
				<ButtonLink
					size="sm"
					variant="secondary"
					to={ctaTo}
					icon={Settings2}
					data-testid={ctaTestId}
				>
					{ctaLabel}
				</ButtonLink>
			}
			testId={testId}
		>
			{summary}
			<Details summary={t('查看明细')} maxHeight={160}>
				{details}
			</Details>
		</Banner>
	)
}
