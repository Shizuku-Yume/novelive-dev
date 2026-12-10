import en_bible from './en/bible.json'
import en_components from './en/components.json'
import en_crew from './en/crew.json'
import en_editor from './en/editor.json'
import en_format from './en/format.json'
import en_import from './en/import.json'
import en_library from './en/library.json'
import en_main from './en/main.json'
import en_player from './en/player.json'
import en_settings from './en/settings.json'
import en_shared_dossier from './en/shared-dossier.json'
import en_shell from './en/shell.json'
import en_styles from './en/styles.json'
import en_usage from './en/usage.json'
import en_welcome from './en/welcome.json'
import en_work from './en/work.json'
import ja_bible from './ja/bible.json'
import ja_components from './ja/components.json'
import ja_crew from './ja/crew.json'
import ja_editor from './ja/editor.json'
import ja_format from './ja/format.json'
import ja_import from './ja/import.json'
import ja_library from './ja/library.json'
import ja_main from './ja/main.json'
import ja_player from './ja/player.json'
import ja_settings from './ja/settings.json'
import ja_shared_dossier from './ja/shared-dossier.json'
import ja_shell from './ja/shell.json'
import ja_styles from './ja/styles.json'
import ja_usage from './ja/usage.json'
import ja_welcome from './ja/welcome.json'
import ja_work from './ja/work.json'
import zhCN_bible from './zh-CN/bible.json'
import zhCN_components from './zh-CN/components.json'
import zhCN_crew from './zh-CN/crew.json'
import zhCN_editor from './zh-CN/editor.json'
import zhCN_format from './zh-CN/format.json'
import zhCN_import from './zh-CN/import.json'
import zhCN_library from './zh-CN/library.json'
import zhCN_main from './zh-CN/main.json'
import zhCN_player from './zh-CN/player.json'
import zhCN_settings from './zh-CN/settings.json'
import zhCN_shared_dossier from './zh-CN/shared-dossier.json'
import zhCN_shell from './zh-CN/shell.json'
import zhCN_styles from './zh-CN/styles.json'
import zhCN_usage from './zh-CN/usage.json'
import zhCN_welcome from './zh-CN/welcome.json'
import zhCN_work from './zh-CN/work.json'
import zhTW_bible from './zh-TW/bible.json'
import zhTW_components from './zh-TW/components.json'
import zhTW_crew from './zh-TW/crew.json'
import zhTW_editor from './zh-TW/editor.json'
import zhTW_format from './zh-TW/format.json'
import zhTW_import from './zh-TW/import.json'
import zhTW_library from './zh-TW/library.json'
import zhTW_main from './zh-TW/main.json'
import zhTW_player from './zh-TW/player.json'
import zhTW_settings from './zh-TW/settings.json'
import zhTW_shared_dossier from './zh-TW/shared-dossier.json'
import zhTW_shell from './zh-TW/shell.json'
import zhTW_styles from './zh-TW/styles.json'
import zhTW_usage from './zh-TW/usage.json'
import zhTW_welcome from './zh-TW/welcome.json'
import zhTW_work from './zh-TW/work.json'

export const locales = ['zh-CN', 'zh-TW', 'en', 'ja'] as const
export type Locale = (typeof locales)[number]
export const namespaces = [
	'bible',
	'components',
	'crew',
	'editor',
	'format',
	'import',
	'library',
	'main',
	'player',
	'settings',
	'shared-dossier',
	'shell',
	'styles',
	'usage',
	'welcome',
	'work',
] as const

export const resources = {
	'zh-CN': {
		bible: zhCN_bible,
		components: zhCN_components,
		crew: zhCN_crew,
		editor: zhCN_editor,
		format: zhCN_format,
		import: zhCN_import,
		library: zhCN_library,
		main: zhCN_main,
		player: zhCN_player,
		settings: zhCN_settings,
		'shared-dossier': zhCN_shared_dossier,
		shell: zhCN_shell,
		styles: zhCN_styles,
		usage: zhCN_usage,
		welcome: zhCN_welcome,
		work: zhCN_work,
	},
	'zh-TW': {
		bible: zhTW_bible,
		components: zhTW_components,
		crew: zhTW_crew,
		editor: zhTW_editor,
		format: zhTW_format,
		import: zhTW_import,
		library: zhTW_library,
		main: zhTW_main,
		player: zhTW_player,
		settings: zhTW_settings,
		'shared-dossier': zhTW_shared_dossier,
		shell: zhTW_shell,
		styles: zhTW_styles,
		usage: zhTW_usage,
		welcome: zhTW_welcome,
		work: zhTW_work,
	},
	en: {
		bible: en_bible,
		components: en_components,
		crew: en_crew,
		editor: en_editor,
		format: en_format,
		import: en_import,
		library: en_library,
		main: en_main,
		player: en_player,
		settings: en_settings,
		'shared-dossier': en_shared_dossier,
		shell: en_shell,
		styles: en_styles,
		usage: en_usage,
		welcome: en_welcome,
		work: en_work,
	},
	ja: {
		bible: ja_bible,
		components: ja_components,
		crew: ja_crew,
		editor: ja_editor,
		format: ja_format,
		import: ja_import,
		library: ja_library,
		main: ja_main,
		player: ja_player,
		settings: ja_settings,
		'shared-dossier': ja_shared_dossier,
		shell: ja_shell,
		styles: ja_styles,
		usage: ja_usage,
		welcome: ja_welcome,
		work: ja_work,
	},
}
