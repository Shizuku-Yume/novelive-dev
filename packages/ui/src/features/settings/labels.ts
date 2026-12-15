import { scoped } from '../../i18n'

const t = scoped('settings')
export function presetName(name: string) {
	switch (name) {
		case 'default':
			return t('默认')
		case 'full_auto':
			return t('全自动')
		case 'refined':
			return t('精修')
		case 'custom':
			return t('自定义')
		default:
			return name
	}
}
export function stepName(id: string) {
	const labels: Record<string, string> = {
		outline: t('大纲与资料'),
		first_chapter_visual: t('首章视觉'),
		ch1_playtest: t('首章试玩'),
		chapter_write: t('编写剧本'),
		chapter_review: t('审稿'),
		chapter_direct: t('分镜演出'),
		chapter_paint: t('绘制画面'),
		chapter_inspect: t('美术验收'),
		chapter_publish: t('发布章节'),
	}
	return labels[id] ?? t('自定义检查')
}
export function toolName(name: string) {
	const labels: Record<string, string> = {
		source_read: t('读取原文'),
		source_search: t('检索原文'),
		source_read_notes: t('读取笔记'),
		source_edit_volumes: t('编辑分卷'),
		source_screen_illustrations: t('筛选插图'),
		bible_read: t('读取设定'),
		bible_search: t('检索设定'),
		bible_write: t('编辑设定'),
		bible_resolve_conflict: t('解决设定冲突'),
		script_read_chapter: t('读取章节剧本'),
		script_read_context: t('读取相邻章节'),
		assets_read: t('读取素材'),
		art_direct: t('安排演出'),
		art_paint: t('绘图'),
		art_inspect: t('检查画面'),
		edit_scene: t('编辑场景'),
		review_submit: t('提交审稿'),
		review_return_to_writer: t('退回编剧'),
		rules_list: t('读取规则'),
		rules_write: t('编辑规则'),
		crew_sync_report: t('同步进度'),
		crew_propose_downstream: t('发起后续提案'),
		writer_config_read: t('读取编剧配置'),
		writer_config_write: t('编辑编剧配置'),
		workflow_read_plan: t('读取流程'),
		workflow_update_plan: t('编辑流程'),
		workflow_update_work_settings: t('编辑作品设置'),
		workflow_control: t('控制制作'),
		workflow_dispatch: t('分派任务'),
	}
	return labels[name] ?? t('职务工具')
}
