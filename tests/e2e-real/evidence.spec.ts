import { expect, test } from '@playwright/test'
import { visibleLeaks } from './evidence'

test('泄漏扫描识别审计原文与截断 JSON', () => {
	for (const [literal, hits] of [
		['ENOENT: realpath .../Documents/Novelive', ['内部错误码 ENOENT']],
		['ch0004', ['内部 ID ch0004']],
		[
			'source_read / source_search / bible_write',
			['工具名 source_read', '工具名 source_search', '工具名 bible_write'],
		],
		[
			'The work is paused because the archivist was interrupted during import…',
			[
				'英文段落 The work is paused because the archivist was interrupted during import',
			],
		],
		['详情：[true,null]', ['JSON 详情：[true']],
		['{"chapterId"', ['JSON {"chapterId"']],
		[
			'ec94e98f-0cc1-4da1-954a-603ba3988022',
			['内部 ID ec94e98f-0cc1-4da1-954a-603ba3988022'],
		],
	] as const) {
		expect([...visibleLeaks(literal)], literal).toEqual(hits)
	}
	expect([...visibleLeaks('第一章　渡口\n已选 1 张插图\nHTTP 404')]).toEqual([])
})
