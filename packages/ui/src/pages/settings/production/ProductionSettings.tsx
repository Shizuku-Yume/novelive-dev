import type {
	ConfigUpdate,
	MaskedConfig,
	WriterSettings,
} from '@novelive/creator/contract'
import { Check, ChevronDown, PenLine } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/Button'
import { Collapse } from '../../../components/Collapse'
import { ErrorNotice } from '../../../components/Feedback'
import { TextInput } from '../../../components/Form'
import { useToast } from '../../../components/Toast'
import { type TestError, testError } from '../../../format/test-error'
import { scoped } from '../../../i18n'
import styles from '../SettingsPage.module.css'
import { ImageParamsCard } from './ImageParamsCard'
import { WriterDefaultsEditor } from './WriterDefaultsEditor'

const t = scoped('settings')

export function ProductionSettings({
	config,
	image,
	update,
}: {
	config: MaskedConfig['production']
	image: MaskedConfig['models']['image']
	update(patch: ConfigUpdate): Promise<MaskedConfig>
}) {
	const toast = useToast()
	const [open, setOpen] = useState(false)
	const [busy, setBusy] = useState(false)
	const [notice, setNotice] = useState<'saved' | 'failed'>()
	const [failureError, setFailureError] = useState<TestError>()
	const [editingWriter, setEditingWriter] = useState(false)
	const [textConcurrency, setTextConcurrency] = useState(
		String(config.textConcurrency ?? 6),
	)
	useEffect(() => {
		setTextConcurrency(String(config.textConcurrency ?? 6))
	}, [config.textConcurrency])
	const { writer } = config
	async function save(production: NonNullable<ConfigUpdate['production']>) {
		setBusy(true)
		setNotice(undefined)
		try {
			await update({ production })
			setNotice('saved')
			return true
		} catch (failure) {
			setNotice('failed')
			setFailureError(testError(failure))
			return false
		} finally {
			setBusy(false)
		}
	}

	function saveWriter(nextWriter: WriterSettings) {
		return save({ writer: nextWriter })
	}

	return (
		<section aria-labelledby="production-settings">
			<div className={`glass-panel ${styles.advancedGroup}`}>
				<h2 id="production-settings" className={styles.advanced}>
					<Button
						variant="unstyled"
						className={styles.expand}
						type="button"
						aria-expanded={open}
						aria-controls="production-settings-panel"
						onClick={() => setOpen((value) => !value)}
					>
						<span className={styles.advancedTitle}>{t('高级设置')}</span>{' '}
						<span className="nl-chevron" data-open={open}>
							<ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
						</span>
					</Button>
				</h2>
				<Collapse open={open}>
					<div className={styles.advancedBody} id="production-settings-panel">
						<div className={styles.cards}>
							<section
								className={`glass-panel ${styles.card} ${styles.concurrency}`}
								aria-label={t('文本并发')}
							>
								<label
									htmlFor="text-concurrency"
									className={styles.concurrencyMeta}
								>
									<strong>{t('文本并发')}</strong>
									<small>
										{t(
											'同时进行文本模型请求的数量上限，调高可加快制作，受供应商限速影响。',
										)}
									</small>
								</label>
								<TextInput
									id="text-concurrency"
									className={styles.concurrencyInput}
									type="number"
									min={1}
									max={64}
									step={1}
									value={textConcurrency}
									disabled={busy}
									onChange={setTextConcurrency}
									onBlur={() => {
										const parsed = Number(textConcurrency)
										if (
											Number.isSafeInteger(parsed) &&
											parsed >= 1 &&
											parsed <= 64 &&
											parsed !== (config.textConcurrency ?? 6)
										) {
											void save({ textConcurrency: parsed })
										} else {
											setTextConcurrency(String(config.textConcurrency ?? 6))
										}
									}}
								/>
							</section>
							<ImageParamsCard image={image} update={update} />
							<section
								className={`glass-panel ${styles.card} ${styles.presets}`}
								aria-label={t('全局编剧默认配置')}
							>
								<div className={styles.presetsHead}>
									<div className={styles.writerSummaryMeta}>
										<strong>{t('全局编剧默认配置')}</strong>
										<small className={styles.writerSummaryDetail}>
											{writer.style.trim() || t('未设置默认文风模板')}
										</small>
										<small className={styles.writerSummaryDetail}>
											{t('输出替换规则 {{count}} 条', {
												count: writer.replacements.length,
											})}
										</small>
									</div>
									<Button
										size="sm"
										icon={PenLine}
										disabled={busy || editingWriter}
										onClick={() => setEditingWriter(true)}
									>
										{t('编辑')}
									</Button>
								</div>
							</section>
							{notice === 'saved' && (
								<p role="status" className={styles.success}>
									{t('高级设置已保存')}
								</p>
							)}
							{notice === 'failed' && (
								<ErrorNotice
									message={
										failureError?.message ??
										t('无法保存高级设置，请检查输入后重试。')
									}
									detail={failureError?.detail}
								/>
							)}
						</div>
					</div>
				</Collapse>
			</div>
			{editingWriter && (
				<WriterDefaultsEditor
					writer={writer}
					busy={busy}
					cancel={() => setEditingWriter(false)}
					save={async (nextWriter) => {
						if (await saveWriter(nextWriter)) {
							setEditingWriter(false)
							toast(t('全局编剧默认配置已保存'), Check)
						}
					}}
				/>
			)}
		</section>
	)
}
