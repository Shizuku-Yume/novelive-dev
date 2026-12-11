import type { WorkSettings } from '@novelive/format/model'
import { Clock3, Gauge } from 'lucide-react'
import { Tooltip } from '../../components/Extended'
import { scoped } from '../../i18n'
import { parseRich } from './sentence-lines'

const t = scoped('editor')

function segClass(
	mark: string,
	customMarks: WorkSettings['customMarks'],
): string {
	switch (mark) {
		case 'em':
			return 'editor-rt editor-rt-em'
		case 'b':
			return 'editor-rt editor-rt-b'
		case 'dim':
			return 'editor-rt editor-rt-dim'
		case 'whisper':
			return 'editor-rt editor-rt-whisper'
		case 'shout':
			return 'editor-rt editor-rt-shout'
		case 'glitch':
			return 'editor-rt editor-rt-glitch'
		case 'hl':
			return 'editor-rt editor-rt-hl'
		default:
			return mark in customMarks
				? 'editor-rt editor-rt-custom'
				: 'editor-rt editor-rt-plain'
	}
}

export function RichText({
	src,
	base = 'list',
	customMarks,
}: {
	src: string
	base?: 'stage' | 'list'
	customMarks: WorkSettings['customMarks']
}) {
	return (
		<>
			{parseRich(src).map((s, i) => {
				const key = `${s.kind}-${i}`
				if (s.kind === 'text') return <span key={key}>{s.text}</span>
				if (s.kind === 'mark') {
					const isCustom = s.mark in customMarks
					const inner = s.text.includes('{') ? (
						<RichText src={s.text} base={base} customMarks={customMarks} />
					) : (
						s.text
					)
					const styled = (
						<span
							key={key}
							className={segClass(s.mark, customMarks)}
							data-base={base}
						>
							{inner}
						</span>
					)
					if (isCustom)
						return (
							<Tooltip key={key} text={t('「{{name}}」标记', { name: s.mark })}>
								{styled}
							</Tooltip>
						)
					return styled
				}
				if (s.kind === 'ruby')
					return (
						<ruby key={key}>
							{s.text}
							<rt className="editor-rt editor-rt-reading" data-base={base}>
								{s.reading}
							</rt>
						</ruby>
					)
				if (s.kind === 'wait')
					return (
						<Tooltip
							key={key}
							text={t('停顿 {{seconds}} 秒', { seconds: s.seconds })}
						>
							<Clock3
								size={13}
								aria-hidden="true"
								className="editor-rt editor-rt-icon"
								data-base={base}
							/>
						</Tooltip>
					)
				// speed
				return (
					<Tooltip key={key} text={t('变速 ×{{factor}}', { factor: s.factor })}>
						<span className="editor-rt editor-rt-speed" data-base={base}>
							<Gauge
								size={12}
								aria-hidden="true"
								className="editor-rt editor-rt-icon"
								data-base={base}
							/>
							{s.text}
						</span>
					</Tooltip>
				)
			})}
		</>
	)
}
