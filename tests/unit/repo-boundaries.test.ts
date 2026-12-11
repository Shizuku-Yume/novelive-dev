import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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
}

interface BoundaryResult {
	ok: boolean
	violations: BoundaryViolation[]
}

interface CheckBoundariesModule {
	checkBoundaries(options?: { rootDir?: string }): BoundaryResult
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
\t"name": "${name}"
}
`
}

function importFrom(specifier: string): string {
	return `import { value } from '${specifier}'
`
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
	expect(result).toEqual({ ok: true, violations: [] })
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
			'packages/creator/src/share/installed.ts': importFrom(
				'../contract/playback',
			),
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
\t"name": "@novelive/player",
\t"${dependencyField}": {
\t\t"@novelive/creator": "workspace:*"
\t}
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
\t"name": "@novelive/ui",
\t"dependencies": {
\t\t"@novelive/creator": "workspace:*"
\t}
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
			name: 'domain importing agent-runtime',
			file: 'packages/creator/src/domain/project/index.ts',
			specifier: '../../agent-runtime',
		},
		{
			name: 'agent-runtime importing crew',
			file: 'packages/creator/src/agent-runtime/runtime.ts',
			specifier: '../crew',
		},
		{
			name: 'crew importing contract',
			file: 'packages/creator/src/crew/tools/source.ts',
			specifier: '../../contract',
		},
		{
			name: 'crew importing app',
			file: 'packages/creator/src/crew/tools/source.ts',
			specifier: '../../app',
		},
		{
			name: 'contract importing app',
			file: 'packages/creator/src/contract/index.ts',
			specifier: '../app',
		},
		{
			name: 'a layered module importing deleted synthesis',
			file: 'packages/creator/src/domain/bible/index.ts',
			specifier: '../../synthesis/patch/read',
			targetFiles: {
				'packages/creator/src/synthesis/patch/read.ts': '',
			},
		},
		{
			name: 'contract importing non-layer config',
			file: 'packages/creator/src/contract/index.ts',
			specifier: '../config',
			targetFiles: {
				'packages/creator/src/config/index.ts': '',
			},
		},
		{
			name: 'contract importing non-layer usage',
			file: 'packages/creator/src/contract/index.ts',
			specifier: '../usage',
			targetFiles: {
				'packages/creator/src/usage/index.ts': '',
			},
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

	it('allows downward layer imports through layer-root barrels', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/domain/project/index.ts':
				importFrom('../../infra/config'),
			'packages/creator/src/agent-runtime/runtime.ts':
				importFrom('../domain/project'),
			'packages/creator/src/crew/index.ts': importFrom('../agent-runtime'),
			'packages/creator/src/app/runtime.ts': `import { crew } from '../crew'
import { contract } from '../contract'
`,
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
			name: 'runtime importing config internals',
			file: 'packages/creator/src/runtime.ts',
			specifier: './config/preflight',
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
`,
			'packages/creator/src/domain/bible/helpers.ts': '',
			'packages/creator/src/crew/tools/source.ts': importFrom(
				'../../agent-runtime',
			),
		})

		expectClean(checkBoundaries({ rootDir }))
	})

	it('allows barrel imports for organized infra modules and infra/import/parsers', () => {
		const rootDir = createFixture({
			...creatorSkeleton,
			'packages/creator/src/config/index.ts': '',
			'packages/creator/src/config/resolve.ts': importFrom('./schema'),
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
			'packages/creator/src/runtime.ts': `import { config } from './config'
import { models } from './models'
import { usage } from './usage'
import { replay } from './replay'
import { sourceIndex } from './source-index'
import { share } from './share'
import { imp } from './infra/import'
import { parsers } from './infra/import/parsers'
`,
			'packages/creator/src/contract/index.ts': importFrom('../infra/import'),
		})

		expectClean(checkBoundaries({ rootDir }))
	})
})

describe('ui-feature-isolation', () => {
	const privateImportCases: Array<{
		name: string
		file: string
		specifier: string
	}> = [
		{
			name: 'one feature importing another feature private module',
			file: 'packages/ui/src/features/crew/View.tsx',
			specifier: '../editor/internal/state',
		},
		{
			name: 'shell importing a feature private module',
			file: 'packages/ui/src/shell/AppShell.tsx',
			specifier: '../features/crew/internal/panel',
		},
	]

	for (const testCase of privateImportCases) {
		it(`rejects ${testCase.name}`, () => {
			const rootDir = createFixture({
				...uiSkeleton,
				[testCase.file]: importFrom(testCase.specifier),
			})

			expectViolations(checkBoundaries({ rootDir }), [
				{
					rule: 'ui-feature-isolation',
					file: testCase.file,
					line: 1,
					specifier: testCase.specifier,
				},
			])
		})
	}

	it('allows feature barrels and same-feature internal imports', () => {
		const rootDir = createFixture({
			...uiSkeleton,
			'packages/ui/src/features/crew/View.tsx': `import { Editor } from '../editor'
import { Header } from './components/Header'
`,
			'packages/ui/src/features/crew/components/Header.tsx': '',
			'packages/ui/src/shell/AppShell.tsx': importFrom('../features/crew'),
		})

		expectClean(checkBoundaries({ rootDir }))
	})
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
\trawJson: string
}
`,
			line: 2,
		},
		{
			name: 'rawPayload in a type literal',
			source: `export type ContractEvent = {
\trawPayload: string
}
`,
			line: 2,
		},
		{
			name: 'a string-keyed rawJson property',
			source: `export type ContractEvent = {
\t'rawJson': string
}
`,
			line: 2,
		},
		{
			name: 'raw_json in an interface',
			source: `export interface ContractEvent {
\traw_json: string
}
`,
			line: 2,
		},
		{
			name: 'raw_payload in an interface',
			source: `export interface ContractEvent {
\traw_payload: string
}
`,
			line: 2,
		},
		{
			name: 'rawJson as a class method',
			source: `export class ContractEvent {
\trawJson(): string {
\t\treturn '{}'
\t}
}
`,
			line: 2,
		},
		{
			name: 'rawPayload as a constructor parameter property',
			source: `export class ContractEvent {
\tconstructor(public rawPayload: unknown) {}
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
\trawJson: str(),
\trawPayload: str(),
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
\tpayloadJson: string
\tpayload: {
\t\tkind: string
\t\ttext: string
\t}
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

	it('exits zero for a valid root passed with --root=', () => {
		const rootDir = createFixture({
			'packages/creator/package.json': packageManifest('@novelive/creator'),
			'packages/creator/src/share/installed.ts': importFrom(
				'../contract/playback',
			),
		})

		const cli = spawnSync(process.execPath, [scriptPath, `--root=${rootDir}`], {
			encoding: 'utf8',
		})

		expect(cli.error).toBeUndefined()
		expect(cli.status).toBe(0)
	})
})

describe('real repository', () => {
	it('passes the boundary check', () => {
		expectClean(checkBoundaries({ rootDir: repoRoot }))
	})
})
