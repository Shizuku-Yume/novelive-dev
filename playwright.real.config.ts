import { defineConfig } from '@playwright/test'

// 失败资料由实跑脚本统一脱敏，禁止 Playwright 另存当前页面快照。
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

export default defineConfig({
	testDir: './tests/e2e-real',
	testMatch: process.env.NL_REAL === '1' ? '**/*.spec.ts' : [],
	outputDir: '/tmp/ac-14/RealPath/results',
	preserveOutput: 'never',
	workers: 1,
	retries: 0,
	reporter: 'list',
	timeout: 0,
	expect: { timeout: 15_000 },
	use: { screenshot: 'off', trace: 'off', video: 'off' },
})
