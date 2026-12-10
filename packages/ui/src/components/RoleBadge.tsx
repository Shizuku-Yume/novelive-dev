import type { CSSProperties } from 'react'
import { scoped } from '../i18n'
import styles from './RoleBadge.module.css'

const t = scoped('components')

export const CREW_ROLE_IDS = [
	'producer',
	'archivist',
	'writer',
	'reviewer',
	'director',
	'painter',
	'art_supervisor',
] as const

export type CrewRoleId = (typeof CREW_ROLE_IDS)[number]
export type RoleBadgeSize = 'sm' | 'md' | 'lg'

export interface CrewRoleMeta {
	readonly id: CrewRoleId
	readonly label: string
	readonly monogram: string
	readonly token: string
}

export const CREW_ROLE_META: Record<CrewRoleId, CrewRoleMeta> = {
	producer: {
		id: 'producer',
		get label() {
			return t('制片')
		},
		get monogram() {
			return t('制')
		},
		token: 'var(--role-producer)',
	},
	archivist: {
		id: 'archivist',
		get label() {
			return t('资料员')
		},
		get monogram() {
			return t('资')
		},
		token: 'var(--role-archivist)',
	},
	writer: {
		id: 'writer',
		get label() {
			return t('编剧')
		},
		get monogram() {
			return t('编')
		},
		token: 'var(--role-writer)',
	},
	reviewer: {
		id: 'reviewer',
		get label() {
			return t('审稿')
		},
		get monogram() {
			return t('审')
		},
		token: 'var(--role-reviewer)',
	},
	director: {
		id: 'director',
		get label() {
			return t('导演')
		},
		get monogram() {
			return t('导')
		},
		token: 'var(--role-director)',
	},
	painter: {
		id: 'painter',
		get label() {
			return t('画师')
		},
		get monogram() {
			return t('画')
		},
		token: 'var(--role-painter)',
	},
	art_supervisor: {
		id: 'art_supervisor',
		get label() {
			return t('美术监修')
		},
		get monogram() {
			return t('监')
		},
		token: 'var(--role-art-supervisor)',
	},
}

export interface RoleBadgeProps {
	role: CrewRoleId
	size?: RoleBadgeSize
	active?: boolean
	muted?: boolean
	showLabel?: boolean
	className?: string
	testId?: string
}

export function RoleBadge({
	role,
	size = 'md',
	active = false,
	muted = false,
	showLabel = false,
	className,
	testId,
}: RoleBadgeProps) {
	const meta = CREW_ROLE_META[role]
	const sizeClass = {
		sm: styles.sizeSm,
		md: styles.sizeMd,
		lg: styles.sizeLg,
	}[size]

	if (showLabel) {
		return (
			<span
				className={[styles.root, className].filter(Boolean).join(' ')}
				style={{ '--role-tone': meta.token } as CSSProperties}
				data-role={role}
				data-size={size}
				data-active={active ? 'true' : 'false'}
				data-muted={muted ? 'true' : 'false'}
				data-testid={testId}
			>
				<span
					className={[styles.badge, sizeClass].join(' ')}
					data-active={active ? 'true' : 'false'}
					data-muted={muted ? 'true' : 'false'}
					aria-hidden="true"
				>
					{meta.monogram}
				</span>
				<span className={styles.label}>{meta.label}</span>
			</span>
		)
	}

	return (
		<span
			className={[styles.root, className].filter(Boolean).join(' ')}
			style={{ '--role-tone': meta.token } as CSSProperties}
			role="img"
			aria-label={meta.label}
			title={meta.label}
			data-role={role}
			data-size={size}
			data-active={active ? 'true' : 'false'}
			data-muted={muted ? 'true' : 'false'}
			data-testid={testId}
		>
			<span
				className={[styles.badge, sizeClass].join(' ')}
				data-active={active ? 'true' : 'false'}
				data-muted={muted ? 'true' : 'false'}
				aria-hidden="true"
			>
				{meta.monogram}
			</span>
		</span>
	)
}
