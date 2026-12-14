import { spawnSync } from 'node:child_process'
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

interface BoundaryViolation {
	rule: string
	file: string
	line: number
	message: string
	specifier?: string
	category?: 'static-runtime' | 'dynamic-runtime' | 'all-edge'
	kind?: 'static' | 'dynamic'
	typeOnly?: boolean
	mode?: 'pure-type-only' | 'mixed' | 'runtime-only'
	edgeCount?: number
	dynamicEdgeCount?: number
	files?: string[]
	crossPage?: boolean
	lines?: number
	limit?: number
}

interface CycleEntry {
	category: 'static-runtime' | 'dynamic-runtime' | 'all-edge'
	files: string[]
	kind: 'static' | 'dynamic'
	typeOnly: boolean
	mode?: 'pure-type-only' | 'mixed' | 'runtime-only'
	edgeCount: number
	dynamicEdgeCount?: number
	line: number
}

interface CycleGroup {
	staticRuntime: CycleEntry[]
	dynamicRuntime: CycleEntry[]
	allEdge: CycleEntry[]
}

interface CreatorLayerRow {
	entry: string
	kind: 'dir' | 'file'
	layer: string | null
}

interface BaselineComparisonRow {
	metric: string
	hard: boolean
	baseline: number
	actual: number
	passed: boolean
}

interface BoundaryResult {
	ok: boolean
	violations: BoundaryViolation[]
	creatorLayerTable: CreatorLayerRow[]
	cycles: {
		creator: CycleGroup
		ui: CycleGroup
		creatorAllEdgeCycleFiles: number
	}
	uiCrossPagePrivateImports: Array<{
		file: string
		line: number
		fromPage: string
		toPage: string
		specifier: string
	}>
	oversizedFiles: Array<{ file: string; lines: number }>
	metrics: Record<string, number>
	hardRuleCounts: Record<string, number>
	baseline: {
		exists: boolean
		path: string | null
		comparison: BaselineComparisonRow[]
	}
	baselineFailures: BaselineComparisonRow[]
}

interface CheckBoundariesModule {
	checkBoundaries(options?: {
		rootDir?: string
		baselinePath?: string
		useBaseline?: boolean
	}): BoundaryResult
	MAX_FILE_LINES: number
	TRACKED_METRICS: string[]
	HARD_RULES: Set<string>
	CREATOR_TOP_DIR_LAYERS: Map<string, string>
	CREATOR_ROOT_FILE_LAYERS: Map<string, string>
}

const scriptUrl = new URL('../../scripts/check-boundaries.mjs', import.meta.url)
const scriptPath = fileURLToPath(scriptUrl)
const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

// Strict tsc runs without allowJs, so a static .mjs import cannot be typed;
// annotating the dynamic module load keeps this test inside those compiler settings.
const boundaryModule: CheckBoundariesModule = await import(scriptUrl.href)
const checkBoundaries = boundaryModule.checkBoundaries

const tempDirs: string[] = []

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()
		if (dir) rmSync(dir, { recursive: true, force: true })
	}
})

function createFixture(files: Record<string, string>): string {
	const rootDir = mkdtempSync(join(tmpdir(), 'novelive-boundaries-'))
	tempDirs.push(rootDir)
	for (const [file, contents] of Object.entries(files)) {
		const target = join(rootDir, file)
		mkdirSync(dirname(target), { recursive: true })
		writeFileSync(target, contents)
	}
	return rootDir
}

function packageManifest(name: string): string {
	return `{
	"name": "${name}"
}
`
}

function importFrom(specifier: string): string {
	return `import { value } from '${specifier}'
`
}

function baselineJson(metrics: Record<string, number>): string {
	const defaults = Object.fromEntries(
		boundaryModule.TRACKED_METRICS.map((key) => [key, 0]),
	)
	return `${JSON.stringify(
		{ version: 2, maxFileLines: 1500, metrics: { ...defaults, ...metrics } },
		null,
		'\t',
	)}\n`
}

const creatorSkeleton: Record<string, string> = {
	'packages/creator/package.json': packageManifest('@novelive/creator'),
	'packages/creator/src/infra/index.ts': '',
	'packages/creator/src/infra/config/index.ts': '',
	'packages/creator/src/domain/index.ts': '',
	'packages/creator/src/domain/project/index.ts': '',
	'packages/creator/src/agent-runtime/index.ts': '',
	'packages/creator/src/crew/index.ts': '',
	'packages/creator/src/contract/index.ts': '',
	'packages/creator/src/app/index.ts': '',
}

const uiSkeleton: Record<string, string> = {
	'packages/ui/package.json': packageManifest('@novelive/ui'),
	'packages/ui/src/features/crew/index.ts': '',
	'packages/ui/src/features/editor/index.ts': '',
}

interface ExpectedViolation {
	rule: string
	file: string
	line: number
	specifier?: string
}

function expectViolations(
	result: BoundaryResult,
	expected: ExpectedViolation[],
): void {
	expect(result.ok).toBe(false)
	expect(result.violations).toHaveLength(expected.length)
	for (const [index, expectedViolation] of expected.entries()) {
		const actual = result.violations[index]
		expect(actual.rule).toBe(expectedViolation.rule)
		expect(actual.file).toBe(expectedViolation.file)
		expect(actual.line).toBe(expectedViolation.line)
		expect(actual.specifier).toBe(expectedViolation.specifier)
		expect(actual.message).toBeTruthy()
		if (expectedViolation.specifier) {
			expect(actual.message).toContain(expectedViolation.specifier)
		}
	}
}

function expectClean(result: BoundaryResult): void {
	expect(result.ok).toBe(true)
	expect(result.violations).toEqual([])
}

describe('no-cross-package-relative', () => {
	const crossPackageCases: Array<{
		name: string
		source: string
		specifier: string
	}> = [
		{
			name: 'static player import',
			source: `import { playback } from '../../../player/src/contract/playback'
`,
			specifier: '../../../player/src/contract/playback',
		},
		{
			name: 'static format type import',
			source: `import type { Grammar } from '../../../format/src/script/grammar'
`,
			specifier: '../../../format/src/script/grammar',
		},
		{
			name: 're-export',
			source: `export { playback } from '../../../player/src/contract/playback'
`,
			specifier: '../../../player/src/contract/playback',
		},
		{
			name: 'dynamic import',
			source: `export const load = () => import('../../../player/src/contract/playback')
`,
			specifier: '../../../player/src/contract/playback',
		},
		{
			name: 'import type node',
			source: `export type Playback = import('../../../player/src/contract/playback').Playback
`,
			specifier: '../../../player/src/contract/playback',
		},
		{
			name: 'require call',
			source: `const playback = require('../../../player/src/contract/playback')
`,
			specifier: '../../../player/src/contract/playback',
		},
		{
			name: 'import equals require',
			source: `import playback = require('../../../player/src/contract/playback')
`,
			specifier: '../../../player/src/contract/playback',
		},
	]

	for (const testCase of crossPackageCases) {
		it(`rejects a ${testCase.name} escaping its package root`, () => {
			const file = 'packages/creator/src/share/installed.ts'
			const rootDir = createFixture({
				'packages/creator/package.json': packageManifest('@novelive/creator'),
				[file]: testCase.source,
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'no-cross-package-relative',
					file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows a relative import that remains inside the package root', () => {
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			'packages/creator/src/app/runtime.ts': importFrom('../contract/playback'),
			'packages/creator/src/contract/playback.ts': '',
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('package-dag', () => {
	const sourceCases: Array<{
		name: string
		packageDir: string
		packageName: string
		file: string
		specifier: string
	}> = [
		{
			name: 'player importing creator',
			packageDir: 'player',
			packageName: '@novelive/player',
			file: 'packages/player/src/index.ts',
			specifier: '@novelive/creator',
		},
		{
			name: 'player importing the creator contract',
			packageDir: 'player',
			packageName: '@novelive/player',
			file: 'packages/player/src/index.ts',
			specifier: '@novelive/creator/contract',
		},
		{
			name: 'format importing player',
			packageDir: 'format',
			packageName: '@novelive/format',
			file: 'packages/format/src/index.ts',
			specifier: '@novelive/player',
		},
		{
			name: 'format importing creator',
			packageDir: 'format',
			packageName: '@novelive/format',
			file: 'packages/format/src/index.ts',
			specifier: '@novelive/creator',
		},
		{
			name: 'creator importing player',
			packageDir: 'creator',
			packageName: '@novelive/creator',
			file: 'packages/creator/src/runtime.ts',
			specifier: '@novelive/player',
		},
		{
			name: 'ui importing bare creator',
			packageDir: 'ui',
			packageName: '@novelive/ui',
			file: 'packages/ui/src/main.ts',
			specifier: '@novelive/creator',
		},
		{
			name: 'ui importing a creator non-contract subpath',
			packageDir: 'ui',
			packageName: '@novelive/ui',
			file: 'packages/ui/src/main.ts',
			specifier: '@novelive/creator/src/runtime',
		},
		{
			name: 'ui importing desktop',
			packageDir: 'ui',
			packageName: '@novelive/ui',
			file: 'packages/ui/src/main.ts',
			specifier: '@novelive/desktop',
		},
	]

	for (const testCase of sourceCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				[`packages/${testCase.packageDir}/package.json`]: packageManifest(
					testCase.packageName,
				),
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'package-dag',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	for (const dependencyField of [
		'dependencies',
		'devDependencies',
		'peerDependencies',
		'optionalDependencies',
	]) {
		it(`rejects a forbidden player dependency in ${dependencyField}`, () => {
			const file = 'packages/player/package.json'
			const rootDir = createFixture({
				[file]: `{
	"name": "@novelive/player",
	"${dependencyField}": {
		"@novelive/creator": "workspace:*"
	}
}
`,
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'package-dag',
					file,
					line: 4,
					specifier: '@novelive/creator',
				},
			])
		})
	}

	it('allows ui to depend on and import only the creator contract plus lower packages', () => {
		const rootDir = createFixture({
			'packages/ui/package.json': `{
	"name": "@novelive/ui",
	"dependencies": {
		"@novelive/creator": "workspace:*"
	}
}
`,
			'packages/ui/src/main.ts': `import type { CreatorContract } from '@novelive/creator/contract'
import { Player } from '@novelive/player'
import { workSchema } from '@novelive/format'
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('creator-unmapped-layer', () => {
	it('rejects an unmapped top-level directory in packages/creator/src', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/mystery-dir/index.ts': '',
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/mystery-dir',
				line: 1,
			},
		])
	})

	it('rejects an unmapped root source file in packages/creator/src', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/orphan.ts': 'export const x = 1\n',
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/orphan.ts',
				line: 1,
			},
		])
	})

	it('never exempts unmapped directories even when a baseline file exists', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/unmapped-feature/index.ts': '',
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-unmapped-layer': 99,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.baselineFailures).toContainEqual(
			expect.objectContaining({
				metric: 'creator-unmapped-layer',
				hard: true,
				baseline: 0,
				actual: 1,
				passed: false,
			}),
		)
	})

	it('does not let a src/runtime/ directory inherit runtime.ts root-file mapping', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/runtime/index.ts': 'export const r = 1\n',
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/runtime',
				line: 1,
			},
		])
	})

	it('does not let a src/config.ts root file inherit config/ directory mapping', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config.ts': 'export const c = 1\n',
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/config.ts',
				line: 1,
			},
		])
	})

	it('rejects a src/coverage/ directory inside packages/creator/src while ignoring package-root coverage/', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/coverage/report.js': 'export const ignored = 1\n',
			'packages/creator/src/coverage/index.ts': 'export const x = 1\n',
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/coverage',
				line: 1,
			},
		])
	})

	it('rejects an unmapped root .d.ts file in packages/creator/src and enforces max-file-lines on it', () => {
		const oversizedDts = `${'export type T = string\n'.repeat(1501)}`
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/unmapped.d.ts': oversizedDts,
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.hardRuleCounts['creator-unmapped-layer']).toBe(1)
		expect(result.metrics['max-file-lines']).toBe(1)
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/unmapped.d.ts',
				line: 1,
			}),
			expect.objectContaining({
				rule: 'max-file-lines',
				file: 'packages/creator/src/unmapped.d.ts',
				lines: 1501,
				limit: 1500,
			}),
		])
	})

	it('scans src/dist, src/out, and src/.turbo for unmapped layers and max-file-lines while ignoring package-root build dirs', () => {
		const oversizedSource = `${'export const line = 1\n'.repeat(1501)}`
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/dist/ignored.js': oversizedSource,
			'packages/creator/out/ignored.js': oversizedSource,
			'packages/creator/.turbo/ignored.js': oversizedSource,
			'packages/creator/src/dist/index.ts': oversizedSource,
			'packages/creator/src/out/index.ts': 'export const outVal = 1\n',
			'packages/creator/src/.turbo/index.ts': 'export const turboVal = 1\n',
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.hardRuleCounts['creator-unmapped-layer']).toBe(3)
		expect(result.metrics['max-file-lines']).toBe(1)
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/.turbo',
				line: 1,
			}),
			expect.objectContaining({
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/dist',
				line: 1,
			}),
			expect.objectContaining({
				rule: 'creator-unmapped-layer',
				file: 'packages/creator/src/out',
				line: 1,
			}),
			expect.objectContaining({
				rule: 'max-file-lines',
				file: 'packages/creator/src/dist/index.ts',
				lines: 1501,
				limit: 1500,
			}),
		])
	})
})

describe('creator-contract-isolation', () => {
	const forbiddenContractCases: Array<{
		name: string
		specifier: string
		targetFiles?: Record<string, string>
	}> = [
		{ name: 'contract importing app', specifier: '../app' },
		{ name: 'contract importing agent-runtime', specifier: '../agent-runtime' },
		{ name: 'contract importing crew', specifier: '../crew' },
		{ name: 'contract importing domain', specifier: '../domain' },
		{ name: 'contract importing infra', specifier: '../infra/import' },
		{
			name: 'contract importing config (infra)',
			specifier: '../config',
			targetFiles: { 'packages/creator/src/config/index.ts': '' },
		},
		{
			name: 'contract importing usage (domain)',
			specifier: '../usage',
			targetFiles: { 'packages/creator/src/usage/index.ts': '' },
		},
		{
			name: 'contract self-importing @novelive/creator',
			specifier: '@novelive/creator/share/installed',
		},
		{ name: 'contract importing node:fs', specifier: 'node:fs' },
		{ name: 'contract importing openai', specifier: 'openai' },
		{
			name: 'contract importing outside src/ within packages/creator',
			specifier: '../../helper.ts',
			targetFiles: { 'packages/creator/helper.ts': 'export const value = 1\n' },
		},
	]

	for (const testCase of forbiddenContractCases) {
		it(`rejects ${testCase.name}`, () => {
			const file = 'packages/creator/src/contract/index.ts'
			const rootDir = createFixture({
				...creatorSkeleton,
				...testCase.targetFiles,
				[file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'creator-contract-isolation',
					file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows contract to import its own shards, @novelive/format, and @earendil-works/pi-schema', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/contract/shared.ts': `import { str } from '@earendil-works/pi-schema'
import { workSchema } from '@novelive/format'
import type { Character } from '@novelive/format/model'
export const id = str()
export type { Character }
export { workSchema }
`,
			'packages/creator/src/contract/index.ts': `import { id } from './shared'
export { id }
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('creator-layer-dag', () => {
	const reverseLayerCases: Array<{
		name: string
		file: string
		specifier: string
		targetFiles?: Record<string, string>
	}> = [
		{
			name: 'infra importing domain',
			file: 'packages/creator/src/infra/config/index.ts',
			specifier: '../../domain',
		},
		{
			name: 'config (infra) importing usage (domain)',
			file: 'packages/creator/src/config/resolve.ts',
			specifier: '../usage',
			targetFiles: { 'packages/creator/src/usage/index.ts': '' },
		},
		{
			name: 'config (infra) importing app',
			file: 'packages/creator/src/config/resolve.ts',
			specifier: '../app',
		},
		{
			name: 'domain importing agent-runtime',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '../../agent-runtime',
		},
		{
			name: 'domain importing crew',
			file: 'packages/creator/src/project/series/crew-seed.ts',
			specifier: '../../crew',
		},
		{
			name: 'domain importing app',
			file: 'packages/creator/src/source-index/backfill.ts',
			specifier: '../import',
			targetFiles: { 'packages/creator/src/import/index.ts': '' },
		},
		{
			name: 'agent-runtime importing crew',
			file: 'packages/creator/src/agent-runtime/runtime.ts',
			specifier: '../crew',
		},
		{
			name: 'crew importing app',
			file: 'packages/creator/src/crew/tools/source.ts',
			specifier: '../../app',
		},
		{
			name: 'a layered module importing non-existent unmapped synthesis',
			file: 'packages/creator/src/domain/bible/index.ts',
			specifier: '../../synthesis/patch/read',
		},
		{
			name: 'creator src file importing outside packages/creator/src/ within packages/creator',
			file: 'packages/creator/src/app/runtime.ts',
			specifier: '../../helper.ts',
			targetFiles: { 'packages/creator/helper.ts': 'export const value = 1\n' },
		},
	]

	for (const testCase of reverseLayerCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...creatorSkeleton,
				...testCase.targetFiles,
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'creator-layer-dag',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	const selfPackageCases: Array<{
		name: string
		file: string
		specifier: string
	}> = [
		{
			name: 'infra self-importing @novelive/creator/share/installed',
			file: 'packages/creator/src/infra/config/index.ts',
			specifier: '@novelive/creator/share/installed',
		},
		{
			name: 'infra self-importing @novelive/creator/contract',
			file: 'packages/creator/src/infra/config/index.ts',
			specifier: '@novelive/creator/contract',
		},
		{
			name: 'infra self-importing bare @novelive/creator',
			file: 'packages/creator/src/infra/config/index.ts',
			specifier: '@novelive/creator',
		},
		{
			name: 'domain self-importing @novelive/creator/host-runtime/cache',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '@novelive/creator/host-runtime/cache',
		},
	]

	for (const testCase of selfPackageCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...creatorSkeleton,
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'creator-layer-dag',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows valid downward layer imports across canonical and mapped directories', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/fs-error.ts':
				'export const isFsError = () => false\n',
			'packages/creator/src/config/index.ts': importFrom('../fs-error'),
			'packages/creator/src/domain/project/index.ts': `import { cfg } from '../../infra/config'
import { c2 } from '../../config'
export { cfg, c2 }
`,
			'packages/creator/src/share/index.ts': importFrom('../domain/project'),
			'packages/creator/src/agent-runtime/runtime.ts':
				importFrom('../domain/project'),
			'packages/creator/src/crew/index.ts': `import { rt } from '../agent-runtime'
import { share } from '../share'
export { rt, share }
`,
			'packages/creator/src/app/runtime.ts': `import { crew } from '../crew'
import { contract } from '../contract'
export { crew, contract }
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('allows every creator layer to import the contract leaf and its shards', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/contract/config-schema.ts':
				'export const configSchema = 1\n',
			'packages/creator/src/config/index.ts': importFrom(
				'../contract/config-schema',
			),
			'packages/creator/src/domain/project/index.ts':
				importFrom('../../contract'),
			'packages/creator/src/agent-runtime/runtime.ts':
				importFrom('../contract'),
			'packages/creator/src/crew/index.ts': importFrom('../contract'),
			'packages/creator/src/app/runtime.ts': importFrom('../contract'),
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('creator-subdomain-index', () => {
	const deepImportCases: Array<{
		name: string
		file: string
		specifier: string
	}> = [
		{
			name: 'domain bible importing project internals',
			file: 'packages/creator/src/domain/bible/read.ts',
			specifier: '../project/database',
		},
		{
			name: 'crew tools importing agent-runtime internals',
			file: 'packages/creator/src/crew/tools/source.ts',
			specifier: '../../agent-runtime/session-store',
		},
		{
			name: 'app importing project internals',
			file: 'packages/creator/src/app/runtime.ts',
			specifier: '../domain/project/database',
		},
		{
			name: 'app runtime importing app/handlers internals',
			file: 'packages/creator/src/app/runtime.ts',
			specifier: './handlers/work',
		},
		{
			name: 'runtime importing config internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './config/store',
		},
		{
			name: 'runtime importing models internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './models/text',
		},
		{
			name: 'runtime importing usage internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './usage/spend',
		},
		{
			name: 'runtime importing replay internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './replay/fetch',
		},
		{
			name: 'runtime importing source-index internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './source-index/store',
		},
		{
			name: 'runtime importing share internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './share/installed',
		},
		{
			name: 'runtime importing bible internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './bible/editing/patch',
		},
		{
			name: 'runtime importing events internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './events/replay',
		},
		{
			name: 'share importing project internals',
			file: 'packages/creator/src/share/project.ts',
			specifier: '../project/binding',
		},
		{
			name: 'domain importing infra/import parser docx internals',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '../../infra/import/parsers/docx',
		},
		{
			name: 'domain importing infra/import parser epub internals',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '../../infra/import/parsers/epub',
		},
		{
			name: 'domain importing infra/import parser txt encoding internals',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '../../infra/import/parsers/txt/encoding',
		},
	]

	for (const testCase of deepImportCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...creatorSkeleton,
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'creator-subdomain-index',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows subdomain barrels and same-subdomain internal imports', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/domain/bible/read.ts': `import { project } from '../project'
import { projectIndex } from '../project/index'
import { helper } from './helpers'
export { project, projectIndex, helper }
`,
			'packages/creator/src/domain/bible/helpers.ts': '',
			'packages/creator/src/crew/tools/source.ts': importFrom(
				'../../agent-runtime',
			),
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('allows barrel imports for organized modules, infra/import/parsers, and root files', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/fs-error.ts': '',
			'packages/creator/src/config/index.ts': '',
			'packages/creator/src/config/resolve.ts': importFrom('./catalog'),
			'packages/creator/src/config/catalog.ts': '',
			'packages/creator/src/models/index.ts': '',
			'packages/creator/src/usage/index.ts': '',
			'packages/creator/src/replay/index.ts': '',
			'packages/creator/src/source-index/index.ts': '',
			'packages/creator/src/share/index.ts': '',
			'packages/creator/src/infra/import/index.ts': '',
			'packages/creator/src/infra/import/parsers/index.ts': '',
			'packages/creator/src/infra/import/parsers/epub/index.ts':
				importFrom('./xml'),
			'packages/creator/src/infra/import/parsers/epub/xml.ts': '',
			'packages/creator/src/domain/project/index.ts':
				importFrom('../../infra/import'),
			'packages/creator/src/runtime.ts': `import { isFsError } from './fs-error'
import { config } from './config'
import { models } from './models'
import { usage } from './usage'
import { replay } from './replay'
import { sourceIndex } from './source-index'
import { share } from './share'
import { imp } from './infra/import'
import { parsers } from './infra/import/parsers'
export { isFsError, config, models, usage, replay, sourceIndex, share, imp, parsers }
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('enforces nested agent-runtime/* subdomain barrels while keeping flat agent-runtime/*.ts imports allowed', () => {
		const badRoot = createFixture({
			...creatorSkeleton,
			'packages/creator/src/agent-runtime/core/index.ts': importFrom(
				'../session/secret.ts',
			),
			'packages/creator/src/agent-runtime/session/secret.ts':
				'export const value = 1\n',
		})

		expectViolations(checkBoundaries({ rootDir: badRoot }), [
			{
				rule: 'creator-subdomain-index',
				file: 'packages/creator/src/agent-runtime/core/index.ts',
				line: 1,
				specifier: '../session/secret.ts',
			},
		])

		const externalSubdirRoot = createFixture({
			...creatorSkeleton,
			'packages/creator/src/agent-runtime/core/index.ts':
				'export const value = 1\n',
			'packages/creator/src/crew/tools/source.ts': importFrom(
				'../../agent-runtime/core',
			),
		})

		expectViolations(checkBoundaries({ rootDir: externalSubdirRoot }), [
			{
				rule: 'creator-subdomain-index',
				file: 'packages/creator/src/crew/tools/source.ts',
				line: 1,
				specifier: '../../agent-runtime/core',
			},
		])

		const okRoot = createFixture({
			...creatorSkeleton,
			'packages/creator/src/agent-runtime/errors.ts': 'export const err = 1\n',
			'packages/creator/src/agent-runtime/runtime.ts': `import { err } from './errors'
import { session } from './session'
export { err, session }
`,
			'packages/creator/src/agent-runtime/core/helper.ts':
				'export const h = 1\n',
			'packages/creator/src/agent-runtime/core/index.ts': `import { h } from './helper'
import { session } from '../session'
import { err } from '../errors'
export { h, session, err }
`,
			'packages/creator/src/agent-runtime/session/index.ts':
				'export const session = 1\n',
		})

		expectClean(checkBoundaries({ rootDir: okRoot }))
	})
})

describe('SCC dependency cycles (creator-cycle and ui-cycle)', () => {
	it('detects static runtime cycles in creator', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/a.ts': importFrom('./b'),
			'packages/creator/src/config/b.ts': importFrom('./a'),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['creator-cycle-static-edges']).toBe(2)
		expect(result.metrics['creator-cycle-runtime-edges']).toBe(2)
		expect(result.metrics['creator-cycle-dynamic-edges']).toBe(0)
		expect(result.metrics['creator-cycle-all-edges']).toBe(2)
		expect(result.metrics['creator-cycle-all-edge-files']).toBe(2)
		expect(result.cycles.creator.staticRuntime).toEqual([
			expect.objectContaining({
				category: 'static-runtime',
				kind: 'static',
				typeOnly: false,
				edgeCount: 2,
				files: ['config/a.ts', 'config/b.ts'],
			}),
		])
		expect(result.cycles.creator.dynamicRuntime).toEqual([])
		expect(result.violations).toContainEqual(
			expect.objectContaining({
				rule: 'creator-cycle',
				category: 'static-runtime',
				kind: 'static',
				typeOnly: false,
			}),
		)
	})

	it('detects dynamic import() cycles in creator', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/a.ts':
				"export const load = () => import('./b')\n",
			'packages/creator/src/config/b.ts': importFrom('./a'),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['creator-cycle-static-edges']).toBe(0)
		expect(result.metrics['creator-cycle-runtime-edges']).toBe(2)
		expect(result.metrics['creator-cycle-dynamic-edges']).toBe(1)
		expect(result.metrics['creator-cycle-all-edges']).toBe(2)
		expect(result.cycles.creator.staticRuntime).toEqual([])
		expect(result.cycles.creator.dynamicRuntime).toEqual([
			expect.objectContaining({
				category: 'dynamic-runtime',
				kind: 'dynamic',
				typeOnly: false,
				edgeCount: 2,
				dynamicEdgeCount: 1,
				files: ['config/a.ts', 'config/b.ts'],
			}),
		])
	})

	it('detects pure type-only cycles (import type and ImportTypeNode) in creator', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/contract/a.ts': "export type A = import('./b').B\n",
			'packages/creator/src/contract/b.ts':
				"import type { A } from './a'\nexport type B = { a: A }\n",
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['creator-cycle-static-edges']).toBe(0)
		expect(result.metrics['creator-cycle-runtime-edges']).toBe(0)
		expect(result.metrics['creator-cycle-dynamic-edges']).toBe(0)
		expect(result.metrics['creator-cycle-all-edges']).toBe(2)
		expect(result.metrics['creator-cycle-all-edge-files']).toBe(2)
		expect(result.cycles.creator.staticRuntime).toEqual([])
		expect(result.cycles.creator.dynamicRuntime).toEqual([])
		expect(result.cycles.creator.allEdge).toEqual([
			expect.objectContaining({
				category: 'all-edge',
				kind: 'static',
				typeOnly: true,
				mode: 'pure-type-only',
				edgeCount: 2,
				files: ['contract/a.ts', 'contract/b.ts'],
			}),
		])
	})

	it('reports overlapping static, dynamic, and all-edge cycles independently without masking', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			// Static SCC: {a, b} (a -> b, b -> a)
			// Dynamic combined-runtime SCC: {a, b, c} (adds b --dynamic--> c, c --static--> a)
			// All-edge mixed SCC: {a, b, c, d} (adds c --type--> d, d --static--> a)
			'packages/creator/src/config/a.ts':
				"import { b } from './b'\nexport const a = b\n",
			'packages/creator/src/config/b.ts': `import { a } from './a'
export const b = a
export const loadC = () => import('./c')
`,
			'packages/creator/src/config/c.ts': `import { a } from './a'
import type { D } from './d'
export type C = D
export const c = a
`,
			'packages/creator/src/config/d.ts': `import { a } from './a'
export type D = { a: typeof a }
`,
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.cycles.creator.staticRuntime).toEqual([
			expect.objectContaining({
				category: 'static-runtime',
				edgeCount: 2,
				files: ['config/a.ts', 'config/b.ts'],
			}),
		])
		expect(result.cycles.creator.dynamicRuntime).toEqual([
			expect.objectContaining({
				category: 'dynamic-runtime',
				edgeCount: 4,
				dynamicEdgeCount: 1,
				files: ['config/a.ts', 'config/b.ts', 'config/c.ts'],
			}),
		])
		expect(result.cycles.creator.allEdge).toEqual([
			expect.objectContaining({
				category: 'all-edge',
				mode: 'mixed',
				typeOnly: false,
				edgeCount: 6,
				files: ['config/a.ts', 'config/b.ts', 'config/c.ts', 'config/d.ts'],
			}),
		])
		expect(result.metrics['creator-cycle-static-edges']).toBe(2)
		expect(result.metrics['creator-cycle-runtime-edges']).toBe(4)
		expect(result.metrics['creator-cycle-dynamic-edges']).toBe(1)
		expect(result.metrics['creator-cycle-all-edges']).toBe(6)
		expect(result.metrics['creator-cycle-all-edge-files']).toBe(4)
	})

	it('increases creator-cycle-all-edges and fails ratchet when adding a type self-loop inside an existing cyclic file', () => {
		const baseFiles: Record<string, string> = {
			...creatorSkeleton,
			'packages/creator/src/contract/a.ts':
				"import type { B } from './b'\nexport type A = { b: B }\n",
			'packages/creator/src/contract/b.ts':
				"import type { A } from './a'\nexport type B = { a: A }\n",
		}
		const before = checkBoundaries({ rootDir: createFixture(baseFiles) })
		expect(before.metrics['creator-cycle-all-edges']).toBe(2)
		expect(before.metrics['creator-cycle-all-edge-files']).toBe(2)

		const withSelfLoop = createFixture({
			...baseFiles,
			'packages/creator/src/contract/a.ts': `import type { B } from './b'
import type { A as SelfA } from './a'
export type A = { b: B; self?: SelfA }
`,
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-cycle-all-edges': 2,
				'creator-cycle-all-edge-files': 2,
			}),
		})

		const after = checkBoundaries({ rootDir: withSelfLoop })
		expect(after.ok).toBe(false)
		expect(after.metrics['creator-cycle-all-edges']).toBe(3)
		expect(after.baselineFailures).toEqual([
			{
				metric: 'creator-cycle-all-edges',
				hard: false,
				baseline: 2,
				actual: 3,
				passed: false,
			},
		])
	})

	it('strictly decreases creator-cycle-all-edges and passes ratchet when splitting one SCC into two smaller SCCs', () => {
		// 1 SCC of 4 files: a <-> b (2 edges), c <-> d (2 edges), plus b -> c and d -> a (2 bridge edges) = 6 cyclic edges.
		const mergedFiles: Record<string, string> = {
			...creatorSkeleton,
			'packages/creator/src/contract/a.ts':
				"import type { B } from './b'\nexport type A = { b: B }\n",
			'packages/creator/src/contract/b.ts':
				"import type { A } from './a'\nimport type { C } from './c'\nexport type B = { a: A; c: C }\n",
			'packages/creator/src/contract/c.ts':
				"import type { D } from './d'\nexport type C = { d: D }\n",
			'packages/creator/src/contract/d.ts':
				"import type { C } from './c'\nimport type { A } from './a'\nexport type D = { c: C; a: A }\n",
		}
		const merged = checkBoundaries({ rootDir: createFixture(mergedFiles) })
		expect(merged.cycles.creator.allEdge).toHaveLength(1)
		expect(merged.metrics['creator-cycle-all-edges']).toBe(6)
		expect(merged.metrics['creator-cycle-all-edge-files']).toBe(4)

		// Remove d -> a: splits into TWO SCCs {a, b} and {c, d} (SCC cardinality increases 1 -> 2),
		// while cyclic edges strictly drop 6 -> 4 (both b -> c and d -> a are no longer cyclic)!
		const splitRoot = createFixture({
			...mergedFiles,
			'packages/creator/src/contract/d.ts':
				"import type { C } from './c'\nexport type D = { c: C }\n",
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-cycle-all-edges': 6,
				'creator-cycle-all-edge-files': 4,
			}),
		})

		const split = checkBoundaries({ rootDir: splitRoot })
		expect(split.cycles.creator.allEdge).toHaveLength(2)
		expect(split.metrics['creator-cycle-all-edges']).toBe(4)
		expect(split.metrics['creator-cycle-all-edge-files']).toBe(4)
		expect(split.ok).toBe(true)
		expect(split.baselineFailures).toEqual([])
	})

	it('detects mixed value + type-only cycles in ui', () => {
		const rootDir = createFixture({
			...uiSkeleton,
			// Mixed value + type-only cycle (like AppShell <-> CrewPage)
			'packages/ui/src/shell/index.ts': "export { Shell } from './Shell'\n",
			'packages/ui/src/shell/Shell.tsx':
				"import { Crew } from '../features/crew'\nexport const Shell = () => Crew\n",
			'packages/ui/src/features/crew/index.ts':
				"import type { Shell } from '../../shell'\nexport const Crew: typeof Shell = () => null\n",
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['ui-cycle-runtime-edges']).toBe(0)
		expect(result.metrics['ui-cycle-all-edges']).toBe(3)
		expect(result.metrics['ui-layer-dag']).toBe(1)
		expect(result.cycles.ui.staticRuntime).toEqual([])
		expect(result.cycles.ui.dynamicRuntime).toEqual([])
		expect(result.cycles.ui.allEdge).toEqual([
			expect.objectContaining({
				category: 'all-edge',
				kind: 'static',
				typeOnly: false,
				mode: 'mixed',
				edgeCount: 3,
				files: ['features/crew/index.ts', 'shell/Shell.tsx', 'shell/index.ts'],
			}),
		])
	})

	it('detects runtime cycles in ui', () => {
		const rootDir = createFixture({
			...uiSkeleton,
			'packages/ui/src/features/crew/a.ts': importFrom('./b'),
			'packages/ui/src/features/crew/b.ts': importFrom('./a'),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['ui-cycle-runtime-edges']).toBe(2)
		expect(result.metrics['ui-cycle-all-edges']).toBe(2)
		expect(result.violations).toContainEqual(
			expect.objectContaining({
				rule: 'ui-cycle',
				category: 'static-runtime',
				kind: 'static',
				typeOnly: false,
			}),
		)
	})

	it('allows acyclic diamond dependency graphs without false cycle positives', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/leaf.ts': 'export const leaf = 1\n',
			'packages/creator/src/config/left.ts': importFrom('./leaf'),
			'packages/creator/src/config/right.ts': importFrom('./leaf'),
			'packages/creator/src/config/top.ts': `import { value as l } from './left'
import { value as r } from './right'
export { l, r }
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('classifies import type = require() cycles as pure type-only all-edge cycles', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/a.ts':
				"import type B = require('./b')\nexport type A = { b?: B.B }\n",
			'packages/creator/src/config/b.ts':
				"import type A = require('./a')\nexport type B = { a?: A.A }\n",
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['creator-cycle-static-edges']).toBe(0)
		expect(result.metrics['creator-cycle-runtime-edges']).toBe(0)
		expect(result.metrics['creator-cycle-dynamic-edges']).toBe(0)
		expect(result.metrics['creator-cycle-all-edges']).toBe(2)
		expect(result.cycles.creator.staticRuntime).toEqual([])
		expect(result.cycles.creator.dynamicRuntime).toEqual([])
		expect(result.cycles.creator.allEdge).toEqual([
			expect.objectContaining({
				category: 'all-edge',
				kind: 'static',
				typeOnly: true,
				mode: 'pure-type-only',
				edgeCount: 2,
				files: ['config/a.ts', 'config/b.ts'],
			}),
		])
	})
})

describe('unanalyzable-dynamic-import', () => {
	it('rejects non-literal dynamic import expressions as a hard rule', () => {
		const file = 'packages/creator/src/config/loader.ts'
		const rootDir = createFixture({
			...creatorSkeleton,
			[file]: `export const loadA = (dynamicPath: string) => import(dynamicPath)
export const loadB = (name: string) => import(\`./\${name}\`)
`,
			'scripts/boundaries-baseline.json': baselineJson({
				'unanalyzable-dynamic-import': 99,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.hardRuleCounts['unanalyzable-dynamic-import']).toBe(2)
		expect(result.baselineFailures).toContainEqual(
			expect.objectContaining({
				metric: 'unanalyzable-dynamic-import',
				hard: true,
				baseline: 0,
				actual: 2,
				passed: false,
			}),
		)
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'unanalyzable-dynamic-import',
				file,
				line: 1,
			}),
			expect.objectContaining({
				rule: 'unanalyzable-dynamic-import',
				file,
				line: 2,
			}),
		])
	})

	it('statically resolves parenthesized string literals and no-substitution template literals in import()', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/target.ts': 'export const x = 1\n',
			'packages/creator/src/config/ok.ts': `export const a = () => import(('./target'))
export const b = () => import(\`./target\`)
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('no-test-file-import', () => {
	it('rejects a production import of ./reexport.test.ts as a hard rule even with a baseline', () => {
		const file = 'packages/creator/src/contract/index.ts'
		const rootDir = createFixture({
			...creatorSkeleton,
			[file]: "export { crewValue } from './reexport.test.ts'\n",
			'packages/creator/src/contract/reexport.test.ts':
				"export { crewValue } from '../crew'\n",
			'packages/creator/src/crew/index.ts': 'export const crewValue = 1\n',
			'scripts/boundaries-baseline.json': baselineJson({
				'no-test-file-import': 99,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.hardRuleCounts['no-test-file-import']).toBe(1)
		expect(result.baselineFailures).toContainEqual(
			expect.objectContaining({
				metric: 'no-test-file-import',
				hard: true,
				baseline: 0,
				actual: 1,
				passed: false,
			}),
		)
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'no-test-file-import',
				file,
				line: 1,
				specifier: './reexport.test.ts',
			}),
		])
	})

	it('rejects an extensionless production import of ./reexport.test resolving to reexport.test.ts even with a baseline', () => {
		const file = 'packages/creator/src/contract/index.ts'
		const rootDir = createFixture({
			...creatorSkeleton,
			[file]: "export { crewValue } from './reexport.test'\n",
			'packages/creator/src/contract/reexport.test.ts':
				"export { crewValue } from '../crew'\n",
			'packages/creator/src/crew/index.ts': 'export const crewValue = 1\n',
			'scripts/boundaries-baseline.json': baselineJson({
				'no-test-file-import': 99,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.hardRuleCounts['no-test-file-import']).toBe(1)
		expect(result.baselineFailures).toContainEqual(
			expect.objectContaining({
				metric: 'no-test-file-import',
				hard: true,
				baseline: 0,
				actual: 1,
				passed: false,
			}),
		)
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'no-test-file-import',
				file,
				line: 1,
				specifier: './reexport.test',
			}),
		])
	})

	it('allows non-test production files whose names merely contain test or spec', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/test-utils.ts': 'export const helper = 1\n',
			'packages/creator/src/config/spec-parser.ts': 'export const parse = 1\n',
			'packages/creator/src/config/test.ts': 'export const run = 1\n',
			'packages/creator/src/config/index.ts': `export { helper } from './test-utils'
export { parse } from './spec-parser'
export { run } from './test'
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('ui cross-directory isolation', () => {
	const privateImportCases: Array<{
		name: string
		rule: string
		file: string
		specifier: string
		crossPage?: boolean
	}> = [
		{
			name: 'one feature importing another feature private module',
			rule: 'ui-feature-isolation',
			file: 'packages/ui/src/features/crew/View.tsx',
			specifier: '../editor/internal/state',
		},
		{
			name: 'shell importing a feature private module',
			rule: 'ui-feature-isolation',
			file: 'packages/ui/src/shell/AppShell.tsx',
			specifier: '../features/crew/internal/panel',
		},
		{
			name: 'one page importing another page private module (cross-page)',
			rule: 'ui-page-private-import',
			file: 'packages/ui/src/pages/import/ImportPage.tsx',
			specifier: '../welcome/WelcomePage',
			crossPage: true,
		},
		{
			name: 'shell importing a page private module',
			rule: 'ui-page-private-import',
			file: 'packages/ui/src/shell/AppShell.tsx',
			specifier: '../pages/welcome/WelcomePage',
			crossPage: false,
		},
		{
			name: 'entry file importing a shell private module',
			rule: 'ui-shell-private-import',
			file: 'packages/ui/src/main.tsx',
			specifier: './shell/AppShell',
		},
		{
			name: 'page importing a components private module',
			rule: 'ui-components-private-import',
			file: 'packages/ui/src/pages/welcome/WelcomePage.tsx',
			specifier: '../../components/Button',
		},
		{
			name: 'feature importing a kit private module',
			rule: 'ui-kit-private-import',
			file: 'packages/ui/src/features/crew/View.tsx',
			specifier: '../../kit/Button',
		},
	]

	for (const testCase of privateImportCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...uiSkeleton,
				[testCase.file]: importFrom(testCase.specifier),
			})

			const result = checkBoundaries({ rootDir })
			expectViolations(result, [
				{
					rule: testCase.rule,
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
			if (testCase.crossPage) {
				expect(result.metrics['ui-cross-page-private-import']).toBe(1)
				expect(result.uiCrossPagePrivateImports).toHaveLength(1)
			} else if (testCase.rule === 'ui-page-private-import') {
				expect(result.metrics['ui-cross-page-private-import']).toBe(0)
			}
		})
	}

	it('reports both ui-layer-dag and ui-shell-private-import when a feature imports a private shell file', () => {
		const file = 'packages/ui/src/features/crew/View.tsx'
		const specifier = '../../shell/AppShell'
		const rootDir = createFixture({
			...uiSkeleton,
			[file]: importFrom(specifier),
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{ rule: 'ui-layer-dag', file, line: 1, specifier },
			{ rule: 'ui-shell-private-import', file, line: 1, specifier },
		])
	})

	it('allows barrel imports and same-directory internal imports for features, pages, shell, components, and kit', () => {
		const rootDir = createFixture({
			...uiSkeleton,
			'packages/ui/src/kit/index.ts': "export { Btn } from './Btn'\n",
			'packages/ui/src/kit/Btn.tsx': 'export const Btn = () => null\n',
			'packages/ui/src/components/index.ts': "export { Card } from './Card'\n",
			'packages/ui/src/components/Card.tsx':
				"import { Btn } from '../kit'\nexport const Card = () => Btn\n",
			'packages/ui/src/pages/welcome/index.ts':
				"export { Welcome } from './Welcome'\n",
			'packages/ui/src/pages/welcome/Welcome.tsx':
				"import { Helper } from './Helper'\nimport { Card } from '../../components'\nexport const Welcome = () => [Helper, Card]\n",
			'packages/ui/src/pages/welcome/Helper.tsx':
				'export const Helper = () => null\n',
			'packages/ui/src/features/crew/View.tsx': `import { Editor } from '../editor'
import { Header } from './components/Header'
import { Btn } from '../../kit'
export { Editor, Header, Btn }
`,
			'packages/ui/src/features/crew/components/Header.tsx': '',
			'packages/ui/src/shell/index.ts':
				"export { AppShell } from './AppShell'\n",
			'packages/ui/src/shell/AppShell.tsx': `import { Crew } from '../features/crew'
import { Welcome } from '../pages/welcome'
export { Crew, Welcome }
`,
			'packages/ui/src/main.tsx': importFrom('./shell'),
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('ui-layer-dag', () => {
	const reverseUiLayerCases: Array<{
		name: string
		file: string
		specifier: string
	}> = [
		{
			name: 'styles importing kit public barrel',
			file: 'packages/ui/src/styles/theme.ts',
			specifier: '../kit',
		},
		{
			name: 'kit importing components public barrel',
			file: 'packages/ui/src/kit/Btn.tsx',
			specifier: '../components',
		},
		{
			name: 'kit importing features public barrel',
			file: 'packages/ui/src/kit/Btn.tsx',
			specifier: '../features/crew',
		},
		{
			name: 'kit importing pages public barrel',
			file: 'packages/ui/src/kit/Btn.tsx',
			specifier: '../pages/welcome',
		},
		{
			name: 'kit importing shell public barrel',
			file: 'packages/ui/src/kit/Btn.tsx',
			specifier: '../shell',
		},
		{
			name: 'components importing features public barrel',
			file: 'packages/ui/src/components/Card.tsx',
			specifier: '../features/crew',
		},
		{
			name: 'components importing pages public barrel',
			file: 'packages/ui/src/components/Card.tsx',
			specifier: '../pages/welcome',
		},
		{
			name: 'components importing shell public barrel',
			file: 'packages/ui/src/components/Card.tsx',
			specifier: '../shell',
		},
		{
			name: 'features importing shell public barrel',
			file: 'packages/ui/src/features/crew/View.tsx',
			specifier: '../../shell',
		},
		{
			name: 'pages importing shell public barrel',
			file: 'packages/ui/src/pages/welcome/Welcome.tsx',
			specifier: '../../shell',
		},
	]

	for (const testCase of reverseUiLayerCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...uiSkeleton,
				'packages/ui/src/kit/index.ts': '',
				'packages/ui/src/components/index.ts': '',
				'packages/ui/src/pages/welcome/index.ts': '',
				'packages/ui/src/shell/index.ts': '',
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'ui-layer-dag',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows valid downward UI layer imports (shell -> features/pages -> components/kit -> styles)', () => {
		const rootDir = createFixture({
			...uiSkeleton,
			'packages/ui/src/styles/tokens.css': ':root {}\n',
			'packages/ui/src/kit/index.ts':
				"import '../styles/tokens.css'\nexport const Btn = 1\n",
			'packages/ui/src/components/index.ts':
				"import { Btn } from '../kit'\nexport const Card = Btn\n",
			'packages/ui/src/features/crew/index.ts':
				"import { Btn } from '../../kit'\nexport const Crew = Btn\n",
			'packages/ui/src/shell/index.ts':
				"import { Crew } from '../features/crew'\nexport const Shell = Crew\n",
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('max-file-lines', () => {
	it('allows source and css files at exactly 1500 lines', () => {
		const exactly1500Ts = `${'export const x = 1\n'.repeat(1500)}`
		const exactly1500Css = `${'.a { color: red; }\n'.repeat(1500)}`
		const rootDir = createFixture({
			...creatorSkeleton,
			...uiSkeleton,
			'packages/creator/src/config/ok.ts': exactly1500Ts,
			'packages/ui/src/styles/ok.css': exactly1500Css,
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('rejects .ts and .css files exceeding 1500 lines in creator and ui', () => {
		const overTs = `${'export const x = 1\n'.repeat(1501)}`
		const overCss = `${'.a { color: red; }\n'.repeat(1502)}`
		const rootDir = createFixture({
			...creatorSkeleton,
			...uiSkeleton,
			'packages/creator/src/config/huge.ts': overTs,
			'packages/ui/src/pages/editor/huge.css': overCss,
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['max-file-lines']).toBe(2)
		expect(result.oversizedFiles).toEqual([
			{ file: 'packages/ui/src/pages/editor/huge.css', lines: 1502 },
			{ file: 'packages/creator/src/config/huge.ts', lines: 1501 },
		])
		expect(result.violations).toEqual([
			expect.objectContaining({
				rule: 'max-file-lines',
				file: 'packages/creator/src/config/huge.ts',
				lines: 1501,
				limit: 1500,
			}),
			expect.objectContaining({
				rule: 'max-file-lines',
				file: 'packages/ui/src/pages/editor/huge.css',
				lines: 1502,
				limit: 1500,
			}),
		])
	})
})

describe('baseline ratchet', () => {
	it('passes when actual counts are equal to or below baseline', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/resolve.ts': importFrom('../usage'),
			'packages/creator/src/usage/index.ts': '',
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-layer-dag': 2,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(true)
		expect(result.metrics['creator-layer-dag']).toBe(1)
		expect(result.baselineFailures).toEqual([])
	})

	it('fails when any tracked metric exceeds baseline', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/resolve.ts': importFrom('../usage'),
			'packages/creator/src/config/store.ts': importFrom('../usage'),
			'packages/creator/src/usage/index.ts': '',
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-layer-dag': 1,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.metrics['creator-layer-dag']).toBe(2)
		expect(result.baselineFailures).toEqual([
			{
				metric: 'creator-layer-dag',
				hard: false,
				baseline: 1,
				actual: 2,
				passed: false,
			},
		])
	})

	it('still fails on hard rules even when a baseline file is present', () => {
		const rootDir = createFixture({
			'packages/player/package.json': packageManifest('@novelive/player'),
			'packages/player/src/index.ts': importFrom('@novelive/creator'),
			'scripts/boundaries-baseline.json': baselineJson({
				'package-dag': 5,
			}),
		})

		const result = checkBoundaries({ rootDir })
		expect(result.ok).toBe(false)
		expect(result.baselineFailures).toContainEqual(
			expect.objectContaining({
				metric: 'package-dag',
				hard: true,
				baseline: 0,
				actual: 1,
				passed: false,
			}),
		)
	})

	const malformedBaselineCases: Array<{ name: string; content: string }> = [
		{
			name: 'negative metric value',
			content: baselineJson({ 'creator-layer-dag': -1 }),
		},
		{
			name: 'non-integer float metric value',
			content: baselineJson({ 'creator-layer-dag': 1.5 }),
		},
		{
			name: 'string metric value',
			content: JSON.stringify({
				version: 2,
				metrics: {
					...Object.fromEntries(
						boundaryModule.TRACKED_METRICS.map((k) => [k, 0]),
					),
					'creator-layer-dag': '1',
				},
			}),
		},
		{
			name: 'missing required metric key',
			content: JSON.stringify({
				version: 2,
				metrics: { 'creator-layer-dag': 0 },
			}),
		},
		{
			name: 'non-object metrics field',
			content: JSON.stringify({ version: 2, metrics: [] }),
		},
	]

	for (const testCase of malformedBaselineCases) {
		it(`throws a clear validation error on ${testCase.name}`, () => {
			const rootDir = createFixture({
				...creatorSkeleton,
				'scripts/boundaries-baseline.json': testCase.content,
			})

			expect(() => checkBoundaries({ rootDir })).toThrow(/Invalid baseline/)
		})
	}
})

describe('no-raw-json-contract', () => {
	const rawPropertyCases: Array<{
		name: string
		source: string
		line: number
	}> = [
		{
			name: 'rawJson in an interface',
			source: `export interface ContractEvent {
	rawJson: string
}
`,
			line: 2,
		},
		{
			name: 'rawPayload in a type literal',
			source: `export type ContractEvent = {
	rawPayload: string
}
`,
			line: 2,
		},
		{
			name: 'a string-keyed rawJson property',
			source: `export type ContractEvent = {
	'rawJson': string
}
`,
			line: 2,
		},
		{
			name: 'raw_json in an interface',
			source: `export interface ContractEvent {
	raw_json: string
}
`,
			line: 2,
		},
		{
			name: 'raw_payload in an interface',
			source: `export interface ContractEvent {
	raw_payload: string
}
`,
			line: 2,
		},
		{
			name: 'rawJson as a class method',
			source: `export class ContractEvent {
	rawJson(): string {
		return '{}'
	}
}
`,
			line: 2,
		},
		{
			name: 'rawPayload as a constructor parameter property',
			source: `export class ContractEvent {
	constructor(public rawPayload: unknown) {}
}
`,
			line: 2,
		},
	]

	for (const testCase of rawPropertyCases) {
		it(`rejects ${testCase.name}`, () => {
			const file = 'packages/creator/src/contract/events.ts'
			const rootDir = createFixture({
				'packages/creator/package.json': packageManifest('@novelive/creator'),
				[file]: testCase.source,
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'no-raw-json-contract',
					file,
					line: testCase.line,
				},
			])
		})
	}

	it('rejects raw debug fields in pi-schema contract object literals', () => {
		const file = 'packages/creator/src/contract/events.ts'
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			[file]: `import { obj, str } from '@earendil-works/pi-schema'
export const contractEvent = obj({
	rawJson: str(),
	rawPayload: str(),
})
`,
		})

		expectViolations(checkBoundaries({ rootDir }), [
			{ rule: 'no-raw-json-contract', file, line: 3 },
			{ rule: 'no-raw-json-contract', file, line: 4 },
		])
	})

	it('allows typed contract DTOs when only comments mention raw debug fields', () => {
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			'packages/creator/src/contract/events.ts': `// Never expose rawJson or rawPayload here; present typed cards instead.
export interface ContractEvent {
	payloadJson: string
	payload: {
		kind: string
		text: string
	}
}
`,
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('check-boundaries CLI', () => {
	it('exits non-zero and prints rule, file, line, and specifier for an invalid root', () => {
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			'packages/creator/src/share/installed.ts': importFrom(
				'../../../player/src/contract/playback',
			),
		})

		const cli = spawnSync(process.execPath, [scriptPath, '--root', rootDir], {
			encoding: 'utf8',
		})

		expect(cli.error).toBeUndefined()
		expect(cli.status).toBe(1)
		expect(cli.stderr).toContain(
			'[no-cross-package-relative] packages/creator/src/share/installed.ts:1',
		)
		expect(cli.stderr).toContain('../../../player/src/contract/playback')
	})

	it('exits zero and prints required report sections for a valid root passed with --root=', () => {
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			'packages/creator/src/app/runtime.ts': importFrom('../contract/playback'),
			'packages/creator/src/contract/playback.ts': '',
		})

		const cli = spawnSync(process.execPath, [scriptPath, `--root=${rootDir}`], {
			encoding: 'utf8',
		})

		expect(cli.error).toBeUndefined()
		expect(cli.status).toBe(0)
		expect(cli.stdout).toContain('=== Creator Layer Mapping ===')
		expect(cli.stdout).toContain('=== Dependency Cycles ===')
		expect(cli.stdout).toContain('=== UI Cross-Page Private Imports ===')
		expect(cli.stdout).toContain('=== Oversized Files (>1500 lines) ===')
		expect(cli.stdout).toContain('=== Baseline Comparison')
	})

	it('writes scripts/boundaries-baseline.json when invoked with --update-baseline', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/resolve.ts': importFrom('../usage'),
			'packages/creator/src/usage/index.ts': '',
		})

		const cli = spawnSync(
			process.execPath,
			[scriptPath, '--root', rootDir, '--update-baseline'],
			{ encoding: 'utf8' },
		)

		expect(cli.error).toBeUndefined()
		expect(cli.status).toBe(0)
		const baselinePath = join(rootDir, 'scripts/boundaries-baseline.json')
		expect(existsSync(baselinePath)).toBe(true)
		const parsed = JSON.parse(readFileSync(baselinePath, 'utf8'))
		expect(parsed.metrics['creator-layer-dag']).toBe(1)
	})

	it('refuses --update-baseline and leaves existing baseline untouched when a metric regresses', () => {
		const initialBaseline = baselineJson({ 'creator-layer-dag': 1 })
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/resolve.ts': importFrom('../usage'),
			'packages/creator/src/config/store.ts': importFrom('../usage'),
			'packages/creator/src/usage/index.ts': '',
			'scripts/boundaries-baseline.json': initialBaseline,
		})

		const cli = spawnSync(
			process.execPath,
			[scriptPath, '--root', rootDir, '--update-baseline'],
			{ encoding: 'utf8' },
		)

		expect(cli.error).toBeUndefined()
		expect(cli.status).toBe(1)
		expect(cli.stderr).toContain('Refusing to update')
		expect(cli.stderr).toContain('creator-layer-dag')
		const baselinePath = join(rootDir, 'scripts/boundaries-baseline.json')
		expect(readFileSync(baselinePath, 'utf8')).toBe(initialBaseline)
	})

	it('refuses --update-baseline when a hard rule fails (with or without existing baseline)', () => {
		const noBaselineRoot = createFixture({
			...creatorSkeleton,
			'packages/creator/src/orphan.ts': 'export const x = 1\n',
		})
		const cliInitial = spawnSync(
			process.execPath,
			[scriptPath, '--root', noBaselineRoot, '--update-baseline'],
			{ encoding: 'utf8' },
		)
		expect(cliInitial.status).toBe(1)
		expect(
			existsSync(join(noBaselineRoot, 'scripts/boundaries-baseline.json')),
		).toBe(false)

		const existingBaseline = baselineJson({ 'creator-layer-dag': 2 })
		const withBaselineRoot = createFixture({
			...creatorSkeleton,
			'packages/creator/src/orphan.ts': 'export const x = 1\n',
			'scripts/boundaries-baseline.json': existingBaseline,
		})
		const cliExisting = spawnSync(
			process.execPath,
			[scriptPath, '--root', withBaselineRoot, '--update-baseline'],
			{ encoding: 'utf8' },
		)
		expect(cliExisting.status).toBe(1)
		expect(
			readFileSync(
				join(withBaselineRoot, 'scripts/boundaries-baseline.json'),
				'utf8',
			),
		).toBe(existingBaseline)
	})

	it('accepts --update-baseline when actual metrics are strictly lower or equal to existing baseline', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/resolve.ts': importFrom('../usage'),
			'packages/creator/src/usage/index.ts': '',
			'scripts/boundaries-baseline.json': baselineJson({
				'creator-layer-dag': 3,
			}),
		})

		const lowerCli = spawnSync(
			process.execPath,
			[scriptPath, '--root', rootDir, '--update-baseline'],
			{ encoding: 'utf8' },
		)
		expect(lowerCli.status).toBe(0)
		const baselinePath = join(rootDir, 'scripts/boundaries-baseline.json')
		expect(
			JSON.parse(readFileSync(baselinePath, 'utf8')).metrics[
				'creator-layer-dag'
			],
		).toBe(1)

		const equalCli = spawnSync(
			process.execPath,
			[scriptPath, '--root', rootDir, '--update-baseline'],
			{ encoding: 'utf8' },
		)
		expect(equalCli.status).toBe(0)
		expect(
			JSON.parse(readFileSync(baselinePath, 'utf8')).metrics[
				'creator-layer-dag'
			],
		).toBe(1)
	})
})

describe('real repository', () => {
	it('passes the boundary check against scripts/boundaries-baseline.json with zero hard-rule violations', () => {
		const result = checkBoundaries({ rootDir: repoRoot })
		expect(result.ok).toBe(true)
		expect(result.baseline.exists).toBe(true)
		expect(result.baselineFailures).toEqual([])
		expect(result.hardRuleCounts).toEqual({
			'creator-unmapped-layer': 0,
			'package-dag': 0,
			'no-cross-package-relative': 0,
			'no-raw-json-contract': 0,
			'unanalyzable-dynamic-import': 0,
			'no-test-file-import': 0,
		})
		expect(result.creatorLayerTable.length).toBeGreaterThan(0)
		expect(result.creatorLayerTable.every((row) => row.layer !== null)).toBe(
			true,
		)
	})
})
