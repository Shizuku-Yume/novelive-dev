import { dirname, join } from 'node:path'
import { defineConfig } from '@playwright/test'
import {
	ramDirectory,
	realOutputDirectory,
} from './tests/e2e-real/credential-safety'

const outputDir = realOutputDirectory()
// Playwright's own temporary files also belong to the verified RAM run.
process.env.TMPDIR = ramDirectory(join(dirname(outputDir), 'tmp'))
process.env.TMP = process.env.TMPDIR
process.env.TEMP = process.env.TMPDIR
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

export default defineConfig({
	testDir: './tests/e2e-real',
	testMatch: '**/*.spec.ts',
	outputDir,
	globalTeardown: './tests/e2e-real/ram-teardown.ts',
	preserveOutput: 'never',
	workers: 1,
	retries: 0,
	reporter: 'list',
	timeout: 0,
	expect: { timeout: 15_000 },
	use: { screenshot: 'off', trace: 'off', video: 'off' },
})
