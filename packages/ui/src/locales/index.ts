import en_format from './en/format.json'
import en_hooks from './en/hooks.json'
import en_kit from './en/kit.json'
import en_library from './en/library.json'
import en_main from './en/main.json'
import en_queue from './en/queue.json'
import en_settings from './en/settings.json'
import en_shell from './en/shell.json'
import en_studio from './en/studio.json'
import en_welcome from './en/welcome.json'
import ja_format from './ja/format.json'
import ja_hooks from './ja/hooks.json'
import ja_kit from './ja/kit.json'
import ja_library from './ja/library.json'
import ja_main from './ja/main.json'
import ja_queue from './ja/queue.json'
import ja_settings from './ja/settings.json'
import ja_shell from './ja/shell.json'
import ja_studio from './ja/studio.json'
import ja_welcome from './ja/welcome.json'
import zhCN_format from './zh-CN/format.json'
import zhCN_hooks from './zh-CN/hooks.json'
import zhCN_kit from './zh-CN/kit.json'
import zhCN_library from './zh-CN/library.json'
import zhCN_main from './zh-CN/main.json'
import zhCN_queue from './zh-CN/queue.json'
import zhCN_settings from './zh-CN/settings.json'
import zhCN_shell from './zh-CN/shell.json'
import zhCN_studio from './zh-CN/studio.json'
import zhCN_welcome from './zh-CN/welcome.json'
import zhTW_format from './zh-TW/format.json'
import zhTW_hooks from './zh-TW/hooks.json'
import zhTW_kit from './zh-TW/kit.json'
import zhTW_library from './zh-TW/library.json'
import zhTW_main from './zh-TW/main.json'
import zhTW_queue from './zh-TW/queue.json'
import zhTW_settings from './zh-TW/settings.json'
import zhTW_shell from './zh-TW/shell.json'
import zhTW_studio from './zh-TW/studio.json'
import zhTW_welcome from './zh-TW/welcome.json'

export const locales = ['zh-CN', 'zh-TW', 'en', 'ja'] as const
export type Locale = (typeof locales)[number]
export const namespaces = [
	'format',
	'hooks',
	'kit',
	'main',
	'library',
	'queue',
	'settings',
	'studio',
	'welcome',
	'shell',
] as const

export const resources = {
	'zh-CN': {
		format: zhCN_format,
		hooks: zhCN_hooks,
		kit: zhCN_kit,
		main: zhCN_main,
		library: zhCN_library,
		queue: zhCN_queue,
		settings: zhCN_settings,
		studio: zhCN_studio,
		welcome: zhCN_welcome,
		shell: zhCN_shell,
	},
	'zh-TW': {
		format: zhTW_format,
		hooks: zhTW_hooks,
		kit: zhTW_kit,
		main: zhTW_main,
		library: zhTW_library,
		queue: zhTW_queue,
		settings: zhTW_settings,
		studio: zhTW_studio,
		welcome: zhTW_welcome,
		shell: zhTW_shell,
	},
	en: {
		format: en_format,
		hooks: en_hooks,
		kit: en_kit,
		main: en_main,
		library: en_library,
		queue: en_queue,
		settings: en_settings,
		studio: en_studio,
		welcome: en_welcome,
		shell: en_shell,
	},
	ja: {
		format: ja_format,
		hooks: ja_hooks,
		kit: ja_kit,
		main: ja_main,
		library: ja_library,
		queue: ja_queue,
		settings: ja_settings,
		studio: ja_studio,
		welcome: ja_welcome,
		shell: ja_shell,
	},
}
