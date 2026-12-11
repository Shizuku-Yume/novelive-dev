import { defineConfig } from '@playwright/test'

/**
 * 0.2.0 并排截图专用配置：单 worker 串行（19 个界面共享同一条真实流水线
 * 产物与同一份 index.md），不重试以保证 index.md 行序确定。beforeAll 的
 * 流水线驱动最长约 10 分钟，单界面导航断言自带超时、失败会快速 surfaced，
 * 因此整体超时给足 12 分钟。
 */
export default defineConfig({
	testDir: './tests/e2e-parity',
	globalSetup: './tests/e2e-parity/global-setup.ts',
	// 逐轮唯一的 outputDir：Playwright 开跑前会清空 outputDir，固定路径下
	// 并发跑两轮 parity 会互相删掉对方进行中的产物目录。
	outputDir: `/tmp/ac-14/Parity/results-${process.pid}-${Date.now()}`,
	preserveOutput: 'failures-only',
	workers: 1,
	retries: 0,
	reporter: 'list',
	timeout: 720_000,
	expect: { timeout: 20_000 },
	use: { screenshot: 'off', trace: 'off', video: 'off' },
})
