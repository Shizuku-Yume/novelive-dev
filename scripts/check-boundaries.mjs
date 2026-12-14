import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	realpathSync,
	statSync,
	writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const PACKAGE_SKIP_DIRS = new Set([
	'node_modules',
	'dist',
	'out',
	'.git',
	'.turbo',
	'coverage',
])

const SRC_SKIP_DIRS = new Set(['node_modules', '.git'])

const SOURCE_EXT_RE = /\.(?:[mc]?[jt]sx?)$/
const CSS_EXT_RE = /\.css$/
const TEST_FILE_RE = /\.(?:test|spec)\.[^./]+$/
const TEST_SPECIFIER_RE = /(?:^|\/)[^/]+\.(?:test|spec)(?:\.[^./]+)?$/
const DECLARATION_FILE_RE = /\.d\.(?:ts|mts|cts)$/
const CONTRACT_DIR_RE = /^packages\/[^/]+\/src\/contract\//
const STRIP_SOURCE_EXT_RE = /\.(?:d\.(?:ts|mts|cts)|[mc]?[jt]sx?)$/
const BARREL_NAME_RE = /^index(?:\.(?:d\.(?:ts|mts|cts)|[mc]?[jt]sx?))?$/

const RESOLVE_EXTENSIONS = [
	'.ts',
	'.tsx',
	'.mts',
	'.cts',
	'.d.ts',
	'.d.mts',
	'.d.cts',
	'.js',
	'.jsx',
	'.mjs',
	'.cjs',
]

const TS_ESM_REMAP_RE = /\.[mc]?jsx?$/
const TS_ESM_REMAP_EXTS = [
	'.ts',
	'.tsx',
	'.mts',
	'.cts',
	'.d.ts',
	'.d.mts',
	'.d.cts',
]

export const MAX_FILE_LINES = 1500
const BASELINE_REL_PATH = 'scripts/boundaries-baseline.json'

const PACKAGE_DAG_FORBIDDEN = new Map([
	[
		'@novelive/format',
		new Set([
			'@novelive/player',
			'@novelive/creator',
			'@novelive/ui',
			'@novelive/desktop',
		]),
	],
	[
		'@novelive/player',
		new Set(['@novelive/creator', '@novelive/ui', '@novelive/desktop']),
	],
	[
		'@novelive/creator',
		new Set(['@novelive/player', '@novelive/ui', '@novelive/desktop']),
	],
	['@novelive/ui', new Set(['@novelive/desktop'])],
	['@novelive/desktop', new Set()],
])

const PACKAGE_JSON_DEP_FIELDS = new Set([
	'dependencies',
	'devDependencies',
	'peerDependencies',
	'optionalDependencies',
])

// Every top-level directory and root source/declaration file in packages/creator/src
// MUST be explicitly mapped to one of the 6 layers defined in
// Spec「一、总体分层」&「二、创作端目标模块」. Directories and root files are
// tracked in separate maps so a directory cannot inherit a root-file mapping or vice versa.
export const CREATOR_TOP_DIR_LAYERS = new Map([
	// Canonical 6 layer directories
	['infra', 'infra'],
	['domain', 'domain'],
	['agent-runtime', 'agent-runtime'],
	['crew', 'crew'],
	['app', 'app'],
	['contract', 'contract'],

	// Top-level capability directories
	['config', 'infra'],
	['models', 'infra'],
	['replay', 'infra'],
	['bible', 'domain'],
	['editor', 'domain'],
	['project', 'domain'],
	['share', 'domain'],
	['source-index', 'domain'],
	['usage', 'domain'],
	['events', 'app'],
	['host-runtime', 'app'],
	['import', 'app'],
	['style-library', 'app'],
])

export const CREATOR_ROOT_FILE_LAYERS = new Map([
	// Root source files (stem without extension)
	['cache-copy', 'infra'],
	['cache-sweep', 'infra'],
	['containment', 'infra'],
	['fs-error', 'infra'],
	['style-reference-ranking', 'domain'],
	['entry', 'app'],
	['registry', 'app'],
	['runtime', 'app'],
	['runtime-models', 'app'],
])

const CREATOR_LAYER_ALLOWED_TARGETS = new Map([
	['contract', new Set(['contract'])],
	['infra', new Set(['infra', 'contract'])],
	['domain', new Set(['domain', 'infra', 'contract'])],
	['agent-runtime', new Set(['agent-runtime', 'domain', 'infra', 'contract'])],
	[
		'crew',
		new Set(['crew', 'agent-runtime', 'domain', 'infra', 'contract']),
	],
	[
		'app',
		new Set(['app', 'contract', 'crew', 'agent-runtime', 'domain', 'infra']),
	],
])

const CONTRACT_ALLOWED_VALIDATION_PACKAGES = new Set([
	'@earendil-works/pi-schema',
])

const CREATOR_NESTED_SUBDOMAIN_LAYERS = new Set([
	'infra',
	'domain',
	'crew',
	'app',
])

const CREATOR_TOP_CAPABILITIES = new Set([
	'bible',
	'config',
	'editor',
	'events',
	'host-runtime',
	'import',
	'models',
	'project',
	'replay',
	'share',
	'source-index',
	'style-library',
	'usage',
])

const FORBIDDEN_RAW_CONTRACT_FIELDS = new Set([
	'rawJson',
	'rawPayload',
	'raw_json',
	'raw_payload',
])

export const HARD_RULES = new Set([
	'creator-unmapped-layer',
	'package-dag',
	'no-cross-package-relative',
	'no-raw-json-contract',
	'unanalyzable-dynamic-import',
	'no-test-file-import',
])

export const TRACKED_METRICS = [
	'creator-layer-dag',
	'creator-contract-isolation',
	'creator-subdomain-index',
	'creator-cycle-static-edges',
	'creator-cycle-runtime-edges',
	'creator-cycle-dynamic-edges',
	'creator-cycle-all-edges',
	'creator-cycle-all-edge-files',
	'ui-layer-dag',
	'ui-feature-isolation',
	'ui-page-private-import',
	'ui-cross-page-private-import',
	'ui-shell-private-import',
	'ui-components-private-import',
	'ui-kit-private-import',
	'ui-cycle-runtime-edges',
	'ui-cycle-all-edges',
	'max-file-lines',
]

function compareStrings(a, b) {
	return a < b ? -1 : a > b ? 1 : 0
}

function toPosix(filePath) {
	return filePath.split(path.sep).join('/')
}
function isInsideDir(targetAbs, dirAbs) {
	const normTarget = path.resolve(targetAbs)
	const normDir = path.resolve(dirAbs)
	const prefix = normDir.endsWith(path.sep) ? normDir : `${normDir}${path.sep}`
	return normTarget === normDir || normTarget.startsWith(prefix)
}

function stripSourceExtension(segment) {
	return segment.replace(STRIP_SOURCE_EXT_RE, '')
}

function isRelativeSpecifier(specifier) {
	return (
		specifier === '.' ||
		specifier === '..' ||
		specifier.startsWith('./') ||
		specifier.startsWith('../')
	)
}

function isTestImportTarget(specifier, resolvedFileAbs) {
	if (TEST_SPECIFIER_RE.test(specifier)) return true
	if (resolvedFileAbs && TEST_FILE_RE.test(path.basename(resolvedFileAbs))) {
		return true
	}
	return false
}

function parseWorkspacePackage(specifier) {
	if (!specifier.startsWith('@novelive/')) return null
	const parts = specifier.split('/')
	if (parts.length < 2 || !parts[1]) return null
	return `@novelive/${parts[1]}`
}

function isAllowedContractPackage(specifier) {
	if (
		specifier === '@novelive/format' ||
		specifier.startsWith('@novelive/format/')
	) {
		return true
	}
	for (const pkg of CONTRACT_ALLOWED_VALIDATION_PACKAGES) {
		if (specifier === pkg || specifier.startsWith(`${pkg}/`)) return true
	}
	return false
}

function isBarrelRest(rest) {
	if (rest.length === 0) return true
	if (rest.length === 1 && BARREL_NAME_RE.test(rest[0])) return true
	return false
}

function isAllowedSubdomainTarget(subdomain, rest) {
	if (isBarrelRest(rest)) return true
	if (
		subdomain === 'infra/import' &&
		rest[0] === 'parsers' &&
		isBarrelRest(rest.slice(1))
	) {
		return true
	}
	return false
}

function getCreatorSourceLayer(relFromCreatorSrc) {
	const parts = relFromCreatorSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	if (parts.length === 1) {
		return CREATOR_ROOT_FILE_LAYERS.get(stripSourceExtension(parts[0])) ?? null
	}
	return CREATOR_TOP_DIR_LAYERS.get(parts[0]) ?? null
}

function resolveCreatorTargetLayer(targetRel, resolvedRel, resolvedAbs) {
	if (resolvedRel) {
		const parts = resolvedRel.split('/').filter(Boolean)
		if (parts.length === 0) return { topKey: null, layer: null }
		if (parts.length === 1) {
			const key = stripSourceExtension(parts[0])
			return {
				topKey: key,
				layer: CREATOR_ROOT_FILE_LAYERS.get(key) ?? null,
			}
		}
		const key = parts[0]
		return {
			topKey: key,
			layer: CREATOR_TOP_DIR_LAYERS.get(key) ?? null,
		}
	}

	const parts = targetRel.split('/').filter(Boolean)
	if (parts.length === 0) return { topKey: null, layer: null }
	if (parts.length > 1) {
		const key = parts[0]
		return {
			topKey: key,
			layer: CREATOR_TOP_DIR_LAYERS.get(key) ?? null,
		}
	}
	if (isExistingDir(resolvedAbs)) {
		const key = parts[0]
		return {
			topKey: key,
			layer: CREATOR_TOP_DIR_LAYERS.get(key) ?? null,
		}
	}
	if (SOURCE_EXT_RE.test(parts[0])) {
		const key = stripSourceExtension(parts[0])
		return {
			topKey: key,
			layer: CREATOR_ROOT_FILE_LAYERS.get(key) ?? null,
		}
	}
	const key = parts[0]
	return {
		topKey: key,
		layer:
			CREATOR_TOP_DIR_LAYERS.get(key) ??
			CREATOR_ROOT_FILE_LAYERS.get(key) ??
			null,
	}
}

function getCreatorSubdomain(relFromCreatorSrc) {
	const parts = relFromCreatorSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	if (parts.length === 1 && SOURCE_EXT_RE.test(parts[0])) return null
	const top = parts[0]
	if (top === 'agent-runtime') {
		return {
			subdomain: 'agent-runtime',
			rest: parts.slice(1),
		}
	}
	if (CREATOR_NESTED_SUBDOMAIN_LAYERS.has(top)) {
		if (parts.length < 2 || !parts[1] || BARREL_NAME_RE.test(parts[1])) {
			return null
		}
		const subd = parts.length === 2 ? stripSourceExtension(parts[1]) : parts[1]
		return {
			subdomain: `${top}/${subd}`,
			rest: parts.slice(2),
		}
	}
	if (CREATOR_TOP_CAPABILITIES.has(top)) {
		return {
			subdomain: top,
			rest: parts.slice(1),
		}
	}
	return null
}

function getAgentRuntimeNestedSubdir(relFromCreatorSrc) {
	const parts = relFromCreatorSrc.split('/').filter(Boolean)
	if (parts.length >= 3 && parts[0] === 'agent-runtime') {
		return {
			subdomain: `agent-runtime/${parts[1]}`,
			rest: parts.slice(2),
		}
	}
	return null
}

function getUiBoundary(relFromUiSrc) {
	const parts = relFromUiSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	const top = parts[0]
	if (top === 'features' || top === 'pages') {
		if (parts.length < 2 || !parts[1] || BARREL_NAME_RE.test(parts[1])) {
			return null
		}
		const name = parts.length === 2 ? stripSourceExtension(parts[1]) : parts[1]
		return {
			kind: top,
			group: `${top}/${name}`,
			rest: parts.slice(2),
		}
	}
	if (top === 'shell' || top === 'components' || top === 'kit') {
		return {
			kind: top,
			group: top,
			rest: parts.slice(1),
		}
	}
	return null
}

const UI_LAYER_DIRS = new Set([
	'styles',
	'kit',
	'components',
	'features',
	'pages',
	'shell',
])

const UI_LAYER_FORBIDDEN_TARGETS = new Map([
	['styles', new Set(['kit', 'components', 'features', 'pages', 'shell'])],
	['kit', new Set(['components', 'features', 'pages', 'shell'])],
	['components', new Set(['features', 'pages', 'shell'])],
	['features', new Set(['shell'])],
	['pages', new Set(['shell'])],
])

function getUiLayer(relFromUiSrc) {
	const parts = relFromUiSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	return UI_LAYER_DIRS.has(parts[0]) ? parts[0] : null
}

const UI_BOUNDARY_RULE = new Map([
	['features', 'ui-feature-isolation'],
	['pages', 'ui-page-private-import'],
	['shell', 'ui-shell-private-import'],
	['components', 'ui-components-private-import'],
	['kit', 'ui-kit-private-import'],
])

function getScriptKind(filePath) {
	if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX
	if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX
	if (
		filePath.endsWith('.js') ||
		filePath.endsWith('.mjs') ||
		filePath.endsWith('.cjs')
	) {
		return ts.ScriptKind.JS
	}
	return ts.ScriptKind.TS
}

function isStringLiteralNode(node) {
	return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
}

function extractStaticStringLiteral(node) {
	let current = node
	while (ts.isParenthesizedExpression(current)) {
		current = current.expression
	}
	if (isStringLiteralNode(current)) {
		return current.text
	}
	return null
}

function getLine(sourceFile, node) {
	return (
		sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
	)
}

function countPhysicalLines(text) {
	if (text.length === 0) return 0
	const trimmed = text.endsWith('\r\n')
		? text.slice(0, -2)
		: text.endsWith('\n')
			? text.slice(0, -1)
			: text
	return trimmed.split(/\r?\n/).length
}

function isExistingFile(filePath) {
	try {
		return statSync(filePath).isFile()
	} catch {
		return false
	}
}

function isExistingDir(dirPath) {
	try {
		return statSync(dirPath).isDirectory()
	} catch {
		return false
	}
}

function resolveRelativeSourceFile(fromAbs, specifier) {
	const base = path.resolve(path.dirname(fromAbs), specifier)
	if (isExistingFile(base)) return base
	if (TS_ESM_REMAP_RE.test(base)) {
		const stem = base.replace(TS_ESM_REMAP_RE, '')
		for (const ext of TS_ESM_REMAP_EXTS) {
			const candidate = stem + ext
			if (isExistingFile(candidate)) return candidate
		}
	}
	for (const ext of RESOLVE_EXTENSIONS) {
		const candidate = base + ext
		if (isExistingFile(candidate)) return candidate
	}
	for (const ext of RESOLVE_EXTENSIONS) {
		const candidate = path.join(base, `index${ext}`)
		if (isExistingFile(candidate)) return candidate
	}
	return null
}

function collectWorkspacePackages(rootDir) {
	const workspaces = []
	for (const group of ['packages', 'apps']) {
		const groupDir = path.join(rootDir, group)
		if (!existsSync(groupDir)) continue
		const entries = readdirSync(groupDir, { withFileTypes: true }).sort(
			(a, b) => a.name.localeCompare(b.name),
		)
		for (const entry of entries) {
			if (!entry.isDirectory() || PACKAGE_SKIP_DIRS.has(entry.name)) continue
			const pkgRoot = path.join(groupDir, entry.name)
			const pkgJsonPath = path.join(pkgRoot, 'package.json')
			let pkgName = `@novelive/${entry.name}`
			let pkgJsonText = null
			if (existsSync(pkgJsonPath)) {
				pkgJsonText = readFileSync(pkgJsonPath, 'utf8')
				try {
					const parsed = JSON.parse(pkgJsonText)
					if (typeof parsed?.name === 'string' && parsed.name.length > 0) {
						pkgName = parsed.name
					}
				} catch {
					// Leave fallback package name; JSON AST check below handles malformed files cleanly
				}
			}
			workspaces.push({
				name: pkgName,
				rootAbs: pkgRoot,
				rel: `${group}/${entry.name}`,
				pkgJsonAbs: pkgJsonPath,
				pkgJsonRel: `${group}/${entry.name}/package.json`,
				pkgJsonText,
			})
		}
	}
	return workspaces
}

function collectSourceFiles(rootDir, pkgRoot) {
	const files = []
	const srcAbs = path.join(pkgRoot, 'src')
	function walk(dirAbs) {
		const inSrc = isInsideDir(dirAbs, srcAbs)
		const skipDirs = inSrc ? SRC_SKIP_DIRS : PACKAGE_SKIP_DIRS
		const entries = readdirSync(dirAbs, { withFileTypes: true }).sort((a, b) =>
			a.name.localeCompare(b.name),
		)
		for (const entry of entries) {
			if (entry.isDirectory()) {
				if (skipDirs.has(entry.name)) continue
				walk(path.join(dirAbs, entry.name))
				continue
			}
			if (!entry.isFile()) continue
			if (!SOURCE_EXT_RE.test(entry.name)) continue
			if (TEST_FILE_RE.test(entry.name)) continue
			const abs = path.join(dirAbs, entry.name)
			const rel = toPosix(path.relative(rootDir, abs))
			if (
				!inSrc &&
				DECLARATION_FILE_RE.test(entry.name) &&
				!CONTRACT_DIR_RE.test(rel)
			) {
				continue
			}
			files.push({ abs, rel })
		}
	}
	walk(pkgRoot)
	return files
}

function collectCssFiles(rootDir, srcDirAbs) {
	if (!existsSync(srcDirAbs)) return []
	const files = []
	function walk(dirAbs) {
		const entries = readdirSync(dirAbs, { withFileTypes: true }).sort((a, b) =>
			a.name.localeCompare(b.name),
		)
		for (const entry of entries) {
			if (entry.isDirectory()) {
				if (SRC_SKIP_DIRS.has(entry.name)) continue
				walk(path.join(dirAbs, entry.name))
				continue
			}
			if (!entry.isFile()) continue
			if (!CSS_EXT_RE.test(entry.name)) continue
			if (TEST_FILE_RE.test(entry.name)) continue
			const abs = path.join(dirAbs, entry.name)
			const rel = toPosix(path.relative(rootDir, abs))
			files.push({ abs, rel })
		}
	}
	walk(srcDirAbs)
	return files
}

function scanCreatorTopLevelLayers(workspace, creatorSrcAbs, violations) {
	const table = []
	if (!existsSync(creatorSrcAbs)) return table
	const entries = readdirSync(creatorSrcAbs, { withFileTypes: true }).sort(
		(a, b) => a.name.localeCompare(b.name),
	)
	for (const entry of entries) {
		if (entry.isDirectory()) {
			if (SRC_SKIP_DIRS.has(entry.name)) continue
			const layer = CREATOR_TOP_DIR_LAYERS.get(entry.name) ?? null
			table.push({
				entry: `${entry.name}/`,
				kind: 'dir',
				layer,
			})
			if (!layer) {
				violations.push({
					rule: 'creator-unmapped-layer',
					file: `${workspace.rel}/src/${entry.name}`,
					line: 1,
					message: `Creator top-level directory "${entry.name}" is not mapped to any layer (infra | domain | agent-runtime | crew | app | contract)`,
				})
			}
		} else if (entry.isFile()) {
			if (!SOURCE_EXT_RE.test(entry.name)) continue
			if (TEST_FILE_RE.test(entry.name)) continue
			const key = stripSourceExtension(entry.name)
			const layer = CREATOR_ROOT_FILE_LAYERS.get(key) ?? null
			table.push({
				entry: entry.name,
				kind: 'file',
				layer,
			})
			if (!layer) {
				violations.push({
					rule: 'creator-unmapped-layer',
					file: `${workspace.rel}/src/${entry.name}`,
					line: 1,
					message: `Creator root source file "${entry.name}" is not mapped to any layer (infra | domain | agent-runtime | crew | app | contract)`,
				})
			}
		}
	}
	return table
}

function checkPackageJsonDag(workspace, violations) {
	if (!workspace.pkgJsonText) return
	const forbidden = PACKAGE_DAG_FORBIDDEN.get(workspace.name)
	if (!forbidden) return

	const jsonSf = ts.parseJsonText(workspace.pkgJsonRel, workspace.pkgJsonText)
	const rootExpr = jsonSf.statements[0]?.expression
	if (!rootExpr || !ts.isObjectLiteralExpression(rootExpr)) return

	for (const prop of rootExpr.properties) {
		if (!ts.isPropertyAssignment(prop) || !isStringLiteralNode(prop.name)) {
			continue
		}
		if (!PACKAGE_JSON_DEP_FIELDS.has(prop.name.text)) continue
		if (!ts.isObjectLiteralExpression(prop.initializer)) continue

		for (const dep of prop.initializer.properties) {
			if (!ts.isPropertyAssignment(dep) || !isStringLiteralNode(dep.name)) {
				continue
			}
			const depName = dep.name.text
			if (!forbidden.has(depName)) continue
			violations.push({
				rule: 'package-dag',
				file: workspace.pkgJsonRel,
				line: getLine(jsonSf, dep),
				message: `Package "${workspace.name}" must not depend on "${depName}" in ${prop.name.text}`,
				specifier: depName,
			})
		}
	}
}

function isTypeOnlyImportDeclaration(node) {
	const clause = node.importClause
	if (!clause) return false
	if (clause.isTypeOnly) return true
	if (
		!clause.name &&
		clause.namedBindings &&
		ts.isNamedImports(clause.namedBindings) &&
		clause.namedBindings.elements.length > 0 &&
		clause.namedBindings.elements.every((el) => el.isTypeOnly)
	) {
		return true
	}
	return false
}

function isTypeOnlyExportDeclaration(node) {
	if (node.isTypeOnly) return true
	if (
		node.exportClause &&
		ts.isNamedExports(node.exportClause) &&
		node.exportClause.elements.length > 0 &&
		node.exportClause.elements.every((el) => el.isTypeOnly)
	) {
		return true
	}
	return false
}

function extractImports(sourceFile) {
	const imports = []
	const unanalyzableDynamicImports = []
	function visit(node) {
		if (ts.isImportDeclaration(node)) {
			if (isStringLiteralNode(node.moduleSpecifier)) {
				imports.push({
					specifier: node.moduleSpecifier.text,
					line: getLine(sourceFile, node.moduleSpecifier),
					isDynamic: false,
					isTypeOnly: isTypeOnlyImportDeclaration(node),
				})
			}
		} else if (ts.isExportDeclaration(node)) {
			if (node.moduleSpecifier && isStringLiteralNode(node.moduleSpecifier)) {
				imports.push({
					specifier: node.moduleSpecifier.text,
					line: getLine(sourceFile, node.moduleSpecifier),
					isDynamic: false,
					isTypeOnly: isTypeOnlyExportDeclaration(node),
				})
			}
		} else if (ts.isImportEqualsDeclaration(node)) {
			if (
				ts.isExternalModuleReference(node.moduleReference) &&
				isStringLiteralNode(node.moduleReference.expression)
			) {
				imports.push({
					specifier: node.moduleReference.expression.text,
					line: getLine(sourceFile, node.moduleReference.expression),
					isDynamic: false,
					isTypeOnly: Boolean(node.isTypeOnly),
				})
			}
		} else if (ts.isImportTypeNode(node)) {
			if (
				ts.isLiteralTypeNode(node.argument) &&
				isStringLiteralNode(node.argument.literal)
			) {
				imports.push({
					specifier: node.argument.literal.text,
					line: getLine(sourceFile, node.argument.literal),
					isDynamic: false,
					isTypeOnly: true,
				})
			}
		} else if (ts.isCallExpression(node)) {
			const isDynamicImport =
				node.expression.kind === ts.SyntaxKind.ImportKeyword
			const isRequireCall =
				ts.isIdentifier(node.expression) && node.expression.text === 'require'
			if (isDynamicImport) {
				if (node.arguments.length >= 1) {
					const firstArg = node.arguments[0]
					const literal = extractStaticStringLiteral(firstArg)
					if (literal !== null) {
						imports.push({
							specifier: literal,
							line: getLine(sourceFile, firstArg),
							isDynamic: true,
							isTypeOnly: false,
						})
					} else {
						unanalyzableDynamicImports.push({
							line: getLine(sourceFile, firstArg),
							expressionText: firstArg.getText(sourceFile),
						})
					}
				} else {
					unanalyzableDynamicImports.push({
						line: getLine(sourceFile, node),
						expressionText: '',
					})
				}
			} else if (isRequireCall && node.arguments.length >= 1) {
				const firstArg = node.arguments[0]
				const literal = extractStaticStringLiteral(firstArg)
				if (literal !== null) {
					imports.push({
						specifier: literal,
						line: getLine(sourceFile, firstArg),
						isDynamic: false,
						isTypeOnly: false,
					})
				}
			}
		}
		ts.forEachChild(node, visit)
	}
	visit(sourceFile)
	return { imports, unanalyzableDynamicImports }
}

function getPropertyNameText(nameNode) {
	if (ts.isIdentifier(nameNode)) return nameNode.text
	if (ts.isPrivateIdentifier(nameNode)) return nameNode.text.replace(/^#/, '')
	if (isStringLiteralNode(nameNode)) return nameNode.text
	if (
		ts.isComputedPropertyName(nameNode) &&
		isStringLiteralNode(nameNode.expression)
	) {
		return nameNode.expression.text
	}
	return null
}

function checkRawJsonContract(sourceFile, fileRel, violations) {
	function visit(node) {
		if (
			ts.isPropertySignature(node) ||
			ts.isPropertyDeclaration(node) ||
			ts.isPropertyAssignment(node) ||
			ts.isShorthandPropertyAssignment(node) ||
			ts.isMethodSignature(node) ||
			ts.isMethodDeclaration(node) ||
			ts.isGetAccessorDeclaration(node) ||
			ts.isSetAccessorDeclaration(node) ||
			(ts.isParameter(node) &&
				ts.isParameterPropertyDeclaration(node, node.parent))
		) {
			const propName = getPropertyNameText(node.name)
			if (propName && FORBIDDEN_RAW_CONTRACT_FIELDS.has(propName)) {
				violations.push({
					rule: 'no-raw-json-contract',
					file: fileRel,
					line: getLine(sourceFile, node),
					message: `Contract DTO must not expose raw debug field "${propName}"`,
				})
			}
		}
		ts.forEachChild(node, visit)
	}
	visit(sourceFile)
}

function tarjanScc(nodes, adj) {
	let nextIndex = 0
	const indices = new Map()
	const lowlink = new Map()
	const onStack = new Set()
	const stack = []
	const sccs = []

	function strongConnect(v) {
		indices.set(v, nextIndex)
		lowlink.set(v, nextIndex)
		nextIndex++
		stack.push(v)
		onStack.add(v)

		const neighbors = [...(adj.get(v) ?? [])].sort(compareStrings)
		for (const w of neighbors) {
			if (!indices.has(w)) {
				strongConnect(w)
				lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w)))
			} else if (onStack.has(w)) {
				lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)))
			}
		}

		if (lowlink.get(v) === indices.get(v)) {
			const comp = []
			while (true) {
				const w = stack.pop()
				onStack.delete(w)
				comp.push(w)
				if (w === v) break
			}
			if (comp.length >= 2 || (comp.length === 1 && adj.get(v)?.has(v))) {
				comp.sort(compareStrings)
				sccs.push(comp)
			}
		}
	}

	const sortedNodes = [...nodes].sort(compareStrings)
	for (const v of sortedNodes) {
		if (!indices.has(v)) strongConnect(v)
	}

	sccs.sort((a, b) => compareStrings(a.join('\0'), b.join('\0')))
	return sccs
}

function countDistinctCyclicEdges(sccs, adj) {
	let count = 0
	for (const comp of sccs) {
		const compSet = new Set(comp)
		for (const u of comp) {
			for (const v of adj.get(u) ?? []) {
				if (compSet.has(v)) count++
			}
		}
	}
	return count
}

function analyzePackageCycles(nodes, rawEdges) {
	const nodeSet = new Set(nodes)
	const staticRuntimeAdj = new Map()
	const combinedRuntimeAdj = new Map()
	const dynamicRuntimeAdj = new Map()
	const allAdj = new Map()
	for (const n of nodes) {
		staticRuntimeAdj.set(n, new Set())
		combinedRuntimeAdj.set(n, new Set())
		dynamicRuntimeAdj.set(n, new Set())
		allAdj.set(n, new Set())
	}

	const validEdges = []
	for (const edge of rawEdges) {
		if (!nodeSet.has(edge.from) || !nodeSet.has(edge.to)) continue
		validEdges.push(edge)
		allAdj.get(edge.from).add(edge.to)
		if (!edge.isTypeOnly) {
			combinedRuntimeAdj.get(edge.from).add(edge.to)
			if (edge.isDynamic) {
				dynamicRuntimeAdj.get(edge.from).add(edge.to)
			} else {
				staticRuntimeAdj.get(edge.from).add(edge.to)
			}
		}
	}

	const staticRuntimeSccs = tarjanScc(nodes, staticRuntimeAdj)
	const combinedRuntimeSccs = tarjanScc(nodes, combinedRuntimeAdj)
	const allSccs = tarjanScc(nodes, allAdj)

	const staticRuntimeCycles = staticRuntimeSccs.map((comp) => {
		const compSet = new Set(comp)
		const firstEdge = validEdges.find(
			(e) =>
				!e.isTypeOnly &&
				!e.isDynamic &&
				e.from === comp[0] &&
				compSet.has(e.to),
		)
		return {
			category: 'static-runtime',
			kind: 'static',
			typeOnly: false,
			files: comp,
			edgeCount: countDistinctCyclicEdges([comp], staticRuntimeAdj),
			line: firstEdge?.line ?? 1,
		}
	})

	const dynamicRuntimeCycles = []
	for (const comp of combinedRuntimeSccs) {
		const dynamicEdgeCount = countDistinctCyclicEdges([comp], dynamicRuntimeAdj)
		if (dynamicEdgeCount === 0) continue
		const compSet = new Set(comp)
		const firstDynamicEdge = validEdges.find(
			(e) =>
				!e.isTypeOnly &&
				e.isDynamic &&
				compSet.has(e.from) &&
				compSet.has(e.to),
		)
		const firstEdge =
			validEdges.find(
				(e) => !e.isTypeOnly && e.from === comp[0] && compSet.has(e.to),
			) ?? firstDynamicEdge
		dynamicRuntimeCycles.push({
			category: 'dynamic-runtime',
			kind: 'dynamic',
			typeOnly: false,
			files: comp,
			edgeCount: countDistinctCyclicEdges([comp], combinedRuntimeAdj),
			dynamicEdgeCount,
			line: firstEdge?.line ?? 1,
		})
	}

	const allEdgeCycleFileSet = new Set()
	const allEdgeCycles = allSccs.map((comp) => {
		const compSet = new Set(comp)
		for (const f of comp) allEdgeCycleFileSet.add(f)
		const compEdges = validEdges.filter(
			(e) => compSet.has(e.from) && compSet.has(e.to),
		)
		const hasTypeOnlyEdge = compEdges.some((e) => e.isTypeOnly)
		const hasRuntimeEdge = compEdges.some((e) => !e.isTypeOnly)
		const hasDynamicRuntimeEdge = compEdges.some(
			(e) => !e.isTypeOnly && e.isDynamic,
		)
		const mode =
			hasTypeOnlyEdge && !hasRuntimeEdge
				? 'pure-type-only'
				: hasTypeOnlyEdge
					? 'mixed'
					: 'runtime-only'
		const firstEdge = compEdges.find((e) => e.from === comp[0]) ?? compEdges[0]
		return {
			category: 'all-edge',
			kind: hasDynamicRuntimeEdge ? 'dynamic' : 'static',
			typeOnly: mode === 'pure-type-only',
			mode,
			files: comp,
			edgeCount: countDistinctCyclicEdges([comp], allAdj),
			line: firstEdge?.line ?? 1,
		}
	})

	return {
		staticRuntimeCycles,
		dynamicRuntimeCycles,
		allEdgeCycles,
		staticRuntimeEdgeCount: countDistinctCyclicEdges(
			staticRuntimeSccs,
			staticRuntimeAdj,
		),
		combinedRuntimeEdgeCount: countDistinctCyclicEdges(
			combinedRuntimeSccs,
			combinedRuntimeAdj,
		),
		dynamicRuntimeEdgeCount: countDistinctCyclicEdges(
			combinedRuntimeSccs,
			dynamicRuntimeAdj,
		),
		allEdgeCount: countDistinctCyclicEdges(allSccs, allAdj),
		allEdgeCycleFiles: allEdgeCycleFileSet.size,
	}
}

function validateBaselineData(parsed, baselinePath) {
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		throw new Error(`Invalid baseline file format: ${baselinePath}`)
	}
	if (
		!parsed.metrics ||
		typeof parsed.metrics !== 'object' ||
		Array.isArray(parsed.metrics)
	) {
		throw new Error(
			`Invalid baseline file format (metrics must be an object): ${baselinePath}`,
		)
	}
	for (const metric of TRACKED_METRICS) {
		if (!Object.hasOwn(parsed.metrics, metric)) {
			throw new Error(
				`Invalid baseline file ${baselinePath}: missing required metric "${metric}"`,
			)
		}
	}
	for (const [metric, value] of Object.entries(parsed.metrics)) {
		if (!Number.isSafeInteger(value) || value < 0) {
			throw new Error(
				`Invalid baseline metric "${metric}" in ${baselinePath}: expected a non-negative safe integer, got ${JSON.stringify(value)}`,
			)
		}
	}
}

function loadBaseline(rootDir, options) {
	if (options.useBaseline === false) {
		return { path: null, exists: false, data: null }
	}
	const baselinePath = options.baselinePath
		? path.resolve(rootDir, options.baselinePath)
		: path.join(rootDir, BASELINE_REL_PATH)
	if (!existsSync(baselinePath)) {
		return { path: baselinePath, exists: false, data: null }
	}
	const parsed = JSON.parse(readFileSync(baselinePath, 'utf8'))
	validateBaselineData(parsed, baselinePath)
	return { path: baselinePath, exists: true, data: parsed }
}

function serializeCycleGroup(group) {
	return {
		staticRuntime: group.staticRuntime.map(({ edgeCount, files }) => ({
			edgeCount,
			files,
		})),
		dynamicRuntime: group.dynamicRuntime.map(
			({ edgeCount, dynamicEdgeCount, files }) => ({
				edgeCount,
				dynamicEdgeCount,
				files,
			}),
		),
		allEdge: group.allEdge.map(({ mode, edgeCount, files }) => ({
			mode,
			edgeCount,
			files,
		})),
	}
}

export function buildBaselinePayload(result) {
	return {
		version: 2,
		maxFileLines: MAX_FILE_LINES,
		metrics: Object.fromEntries(
			TRACKED_METRICS.map((key) => [key, result.metrics[key] ?? 0]),
		),
		oversizedFiles: result.oversizedFiles.map(({ file, lines }) => ({
			file,
			lines,
		})),
		cycles: {
			creator: serializeCycleGroup(result.cycles.creator),
			ui: serializeCycleGroup(result.cycles.ui),
		},
	}
}

export function checkBoundaries(options = {}) {
	const rootDir = path.resolve(options.rootDir ?? process.cwd())
	const violations = []
	const workspaces = collectWorkspacePackages(rootDir)

	let creatorLayerTable = []
	const creatorNodes = []
	const creatorEdges = []
	let creatorWorkspaceRel = 'packages/creator'
	const uiNodes = []
	const uiEdges = []
	let uiWorkspaceRel = 'packages/ui'
	const oversizedFiles = []
	const uiCrossPagePrivateImports = []

	for (const workspace of workspaces) {
		checkPackageJsonDag(workspace, violations)

		const isCreatorPkg =
			workspace.name === '@novelive/creator' ||
			workspace.rel === 'packages/creator'
		const isUiPkg =
			workspace.name === '@novelive/ui' || workspace.rel === 'packages/ui'
		const creatorSrcAbs = path.join(workspace.rootAbs, 'src')
		const uiSrcAbs = path.join(workspace.rootAbs, 'src')

		if (isCreatorPkg) {
			creatorWorkspaceRel = workspace.rel
			creatorLayerTable = scanCreatorTopLevelLayers(
				workspace,
				creatorSrcAbs,
				violations,
			)
		}
		if (isUiPkg) {
			uiWorkspaceRel = workspace.rel
		}

		const files = collectSourceFiles(rootDir, workspace.rootAbs)
		for (const file of files) {
			const sourceText = readFileSync(file.abs, 'utf8')
			const inCreatorSrc = isCreatorPkg && isInsideDir(file.abs, creatorSrcAbs)
			const inUiSrc = isUiPkg && isInsideDir(file.abs, uiSrcAbs)

			if (inCreatorSrc || inUiSrc) {
				const lines = countPhysicalLines(sourceText)
				if (lines > MAX_FILE_LINES) {
					oversizedFiles.push({ file: file.rel, lines })
					violations.push({
						rule: 'max-file-lines',
						file: file.rel,
						line: MAX_FILE_LINES + 1,
						message: `File has ${lines} lines, exceeding the ${MAX_FILE_LINES}-line limit`,
						lines,
						limit: MAX_FILE_LINES,
					})
				}
			}

			const sourceFile = ts.createSourceFile(
				file.rel,
				sourceText,
				ts.ScriptTarget.Latest,
				true,
				getScriptKind(file.rel),
			)

			const creatorSourceRel = inCreatorSrc
				? toPosix(path.relative(creatorSrcAbs, file.abs))
				: null
			if (creatorSourceRel) creatorNodes.push(creatorSourceRel)
			const creatorSourceLayer = creatorSourceRel
				? getCreatorSourceLayer(creatorSourceRel)
				: null
			const creatorSourceSubdomain = creatorSourceRel
				? getCreatorSubdomain(creatorSourceRel)
				: null
			const creatorSourceAgentRuntimeNested = creatorSourceRel
				? getAgentRuntimeNestedSubdir(creatorSourceRel)
				: null

			const uiSourceRel = inUiSrc
				? toPosix(path.relative(uiSrcAbs, file.abs))
				: null
			if (uiSourceRel) uiNodes.push(uiSourceRel)
			const uiSourceLayer = uiSourceRel ? getUiLayer(uiSourceRel) : null
			const uiSourceBoundary = uiSourceRel ? getUiBoundary(uiSourceRel) : null

			const { imports, unanalyzableDynamicImports } = extractImports(sourceFile)
			for (const dyn of unanalyzableDynamicImports) {
				violations.push({
					rule: 'unanalyzable-dynamic-import',
					file: file.rel,
					line: dyn.line,
					message: `Dynamic import() must use a static string literal specifier, got "${dyn.expressionText}"`,
				})
			}
			for (const imp of imports) {
				const { specifier, line, isDynamic, isTypeOnly } = imp
				if (isRelativeSpecifier(specifier)) {
					const resolvedAbs = path.resolve(path.dirname(file.abs), specifier)
					if (!isInsideDir(resolvedAbs, workspace.rootAbs)) {
						violations.push({
							rule: 'no-cross-package-relative',
							file: file.rel,
							line,
							message: `Relative import "${specifier}" escapes package root "${workspace.rel}"`,
							specifier,
						})
						continue
					}
					const resolvedFileAbs = resolveRelativeSourceFile(file.abs, specifier)
					if (isTestImportTarget(specifier, resolvedFileAbs)) {
						violations.push({
							rule: 'no-test-file-import',
							file: file.rel,
							line,
							message: `Production module must not import test file ("${specifier}")`,
							specifier,
						})
					}

					if (inCreatorSrc) {
						if (!isInsideDir(resolvedAbs, creatorSrcAbs)) {
							if (creatorSourceLayer === 'contract') {
								violations.push({
									rule: 'creator-contract-isolation',
									file: file.rel,
									line,
									message: `Contract module must not import outside contract/ ("${specifier}")`,
									specifier,
								})
							} else {
								violations.push({
									rule: 'creator-layer-dag',
									file: file.rel,
									line,
									message: `Creator src module must not import outside packages/creator/src/ ("${specifier}")`,
									specifier,
								})
							}
						} else {
							const targetRel = toPosix(
								path.relative(creatorSrcAbs, resolvedAbs),
							)

							// Cycle graph edge resolution
							const resolvedRel =
								resolvedFileAbs && isInsideDir(resolvedFileAbs, creatorSrcAbs)
									? toPosix(path.relative(creatorSrcAbs, resolvedFileAbs))
									: null
							if (resolvedRel) {
								creatorEdges.push({
									from: creatorSourceRel,
									to: resolvedRel,
									line,
									isDynamic,
									isTypeOnly,
								})
							}

							const { topKey: targetTopKey, layer: targetLayer } =
								resolveCreatorTargetLayer(targetRel, resolvedRel, resolvedAbs)

							if (creatorSourceLayer === 'contract') {
								if (targetLayer !== 'contract') {
									violations.push({
										rule: 'creator-contract-isolation',
										file: file.rel,
										line,
										message: `Contract module must not import outside contract/ ("${specifier}")`,
										specifier,
									})
								}
							} else if (creatorSourceLayer) {
								if (!targetLayer) {
									const normalizedTarget = stripSourceExtension(
										resolvedRel ?? targetRel,
									).replace(/\/index$/, '')
									violations.push({
										rule: 'creator-layer-dag',
										file: file.rel,
										line,
										message: `Layer "${creatorSourceLayer}" must not import unmapped target "${normalizedTarget || '.'}" ("${specifier}")`,
										specifier,
									})
								} else {
									const allowedTargets =
										CREATOR_LAYER_ALLOWED_TARGETS.get(creatorSourceLayer)
									if (!allowedTargets?.has(targetLayer)) {
										violations.push({
											rule: 'creator-layer-dag',
											file: file.rel,
											line,
											message: `Layer "${creatorSourceLayer}" must not import "${targetLayer}" (${targetTopKey}) ("${specifier}")`,
											specifier,
										})
									}
								}
							}

							const effectiveTargetRel = resolvedRel ?? targetRel
							const targetSub = getCreatorSubdomain(effectiveTargetRel)
							if (targetSub) {
								if (creatorSourceSubdomain?.subdomain !== targetSub.subdomain) {
									if (
										!isAllowedSubdomainTarget(
											targetSub.subdomain,
											targetSub.rest,
										)
									) {
										violations.push({
											rule: 'creator-subdomain-index',
											file: file.rel,
											line,
											message: `Cross-subdomain import into "${targetSub.subdomain}" must target its index barrel ("${specifier}")`,
											specifier,
										})
									}
								} else if (targetSub.subdomain === 'agent-runtime') {
									const targetAgentRuntimeNested =
										getAgentRuntimeNestedSubdir(effectiveTargetRel)
									if (
										targetAgentRuntimeNested &&
										creatorSourceAgentRuntimeNested?.subdomain !==
											targetAgentRuntimeNested.subdomain &&
										!isBarrelRest(targetAgentRuntimeNested.rest)
									) {
										violations.push({
											rule: 'creator-subdomain-index',
											file: file.rel,
											line,
											message: `Cross-subdomain import into "${targetAgentRuntimeNested.subdomain}" must target its index barrel ("${specifier}")`,
											specifier,
										})
									}
								}
							}
						}
					}

					if (inUiSrc && isInsideDir(resolvedAbs, uiSrcAbs)) {
						const targetRel = toPosix(path.relative(uiSrcAbs, resolvedAbs))

						// Cycle graph edge resolution
						if (resolvedFileAbs && isInsideDir(resolvedFileAbs, uiSrcAbs)) {
							const resolvedRel = toPosix(
								path.relative(uiSrcAbs, resolvedFileAbs),
							)
							uiEdges.push({
								from: uiSourceRel,
								to: resolvedRel,
								line,
								isDynamic,
								isTypeOnly,
							})
						}

						const targetLayer = getUiLayer(targetRel)
						if (uiSourceLayer && targetLayer) {
							const forbiddenUiTargets =
								UI_LAYER_FORBIDDEN_TARGETS.get(uiSourceLayer)
							if (forbiddenUiTargets?.has(targetLayer)) {
								violations.push({
									rule: 'ui-layer-dag',
									file: file.rel,
									line,
									message: `UI layer "${uiSourceLayer}" must not import "${targetLayer}" ("${specifier}")`,
									specifier,
								})
							}
						}

						const targetBoundary = getUiBoundary(targetRel)
						if (
							targetBoundary &&
							uiSourceBoundary?.group !== targetBoundary.group &&
							!isBarrelRest(targetBoundary.rest)
						) {
							const rule = UI_BOUNDARY_RULE.get(targetBoundary.kind)
							const crossPage =
								targetBoundary.kind === 'pages' &&
								uiSourceBoundary?.kind === 'pages'
							const violation = {
								rule,
								file: file.rel,
								line,
								message: crossPage
									? `Cross-page private import from "${uiSourceBoundary.group}" into "${targetBoundary.group}" must target its index barrel ("${specifier}")`
									: `Cross-directory import into "${targetBoundary.group}" must target its index barrel ("${specifier}")`,
								specifier,
								...(targetBoundary.kind === 'pages' ? { crossPage } : {}),
							}
							violations.push(violation)
							if (crossPage) {
								uiCrossPagePrivateImports.push({
									file: file.rel,
									line,
									fromPage: uiSourceBoundary.group,
									toPage: targetBoundary.group,
									specifier,
								})
							}
						}
					}
					continue
				}

				const targetPkg = parseWorkspacePackage(specifier)
				if (targetPkg) {
					const forbidden = PACKAGE_DAG_FORBIDDEN.get(workspace.name)
					if (forbidden?.has(targetPkg)) {
						violations.push({
							rule: 'package-dag',
							file: file.rel,
							line,
							message: `Package "${workspace.name}" must not import "${targetPkg}" ("${specifier}")`,
							specifier,
						})
					} else if (
						workspace.name === '@novelive/ui' &&
						targetPkg === '@novelive/creator' &&
						specifier !== '@novelive/creator/contract'
					) {
						violations.push({
							rule: 'package-dag',
							file: file.rel,
							line,
							message: `Package "@novelive/ui" may only import "@novelive/creator/contract", got "${specifier}"`,
							specifier,
						})
					} else if (inCreatorSrc && targetPkg === '@novelive/creator') {
						if (creatorSourceLayer === 'contract') {
							violations.push({
								rule: 'creator-contract-isolation',
								file: file.rel,
								line,
								message: `Contract module must not self-import "${specifier}"`,
								specifier,
							})
						} else {
							violations.push({
								rule: 'creator-layer-dag',
								file: file.rel,
								line,
								message: `Internal creator modules must use relative imports subject to layer rules rather than self-package import "${specifier}"`,
								specifier,
							})
						}
					} else if (
						inCreatorSrc &&
						creatorSourceLayer === 'contract' &&
						!isAllowedContractPackage(specifier)
					) {
						violations.push({
							rule: 'creator-contract-isolation',
							file: file.rel,
							line,
							message: `Contract module may only import contract files, "@novelive/format", or validation libraries, got "${specifier}"`,
							specifier,
						})
					}
				} else if (
					inCreatorSrc &&
					creatorSourceLayer === 'contract' &&
					!isAllowedContractPackage(specifier)
				) {
					violations.push({
						rule: 'creator-contract-isolation',
						file: file.rel,
						line,
						message: `Contract module may only import contract files, "@novelive/format", or validation libraries, got "${specifier}"`,
						specifier,
					})
				}
			}

			if (CONTRACT_DIR_RE.test(file.rel)) {
				checkRawJsonContract(sourceFile, file.rel, violations)
			}
		}

		// CSS file size limit for packages/creator/src and packages/ui/src
		if (isCreatorPkg || isUiPkg) {
			const srcAbs = path.join(workspace.rootAbs, 'src')
			for (const cssFile of collectCssFiles(rootDir, srcAbs)) {
				const text = readFileSync(cssFile.abs, 'utf8')
				const lines = countPhysicalLines(text)
				if (lines > MAX_FILE_LINES) {
					oversizedFiles.push({ file: cssFile.rel, lines })
					violations.push({
						rule: 'max-file-lines',
						file: cssFile.rel,
						line: MAX_FILE_LINES + 1,
						message: `Stylesheet has ${lines} lines, exceeding the ${MAX_FILE_LINES}-line limit`,
						lines,
						limit: MAX_FILE_LINES,
					})
				}
			}
		}
	}

	// Independent 3-graph SCC cycle analysis for creator and ui
	const creatorCycleAnalysis = analyzePackageCycles(creatorNodes, creatorEdges)
	const uiCycleAnalysis = analyzePackageCycles(uiNodes, uiEdges)

	const pushCycleViolations = (rule, label, workspaceRel, analysis) => {
		for (const cycle of analysis.staticRuntimeCycles) {
			violations.push({
				rule,
				file: `${workspaceRel}/src/${cycle.files[0]}`,
				line: cycle.line,
				message: `${label} static runtime dependency cycle (${cycle.files.length} files, ${cycle.edgeCount} edges): ${cycle.files.join(' -> ')}`,
				category: cycle.category,
				kind: cycle.kind,
				typeOnly: false,
				edgeCount: cycle.edgeCount,
				files: cycle.files,
			})
		}
		for (const cycle of analysis.dynamicRuntimeCycles) {
			violations.push({
				rule,
				file: `${workspaceRel}/src/${cycle.files[0]}`,
				line: cycle.line,
				message: `${label} dynamic runtime dependency cycle (${cycle.files.length} files, ${cycle.dynamicEdgeCount} dynamic / ${cycle.edgeCount} runtime edges): ${cycle.files.join(' -> ')}`,
				category: cycle.category,
				kind: cycle.kind,
				typeOnly: false,
				edgeCount: cycle.edgeCount,
				dynamicEdgeCount: cycle.dynamicEdgeCount,
				files: cycle.files,
			})
		}
		for (const cycle of analysis.allEdgeCycles) {
			violations.push({
				rule,
				file: `${workspaceRel}/src/${cycle.files[0]}`,
				line: cycle.line,
				message: `${label} all-edge [${cycle.mode}] dependency cycle (${cycle.files.length} files, ${cycle.edgeCount} edges): ${cycle.files.join(' -> ')}`,
				category: cycle.category,
				kind: cycle.kind,
				typeOnly: cycle.typeOnly,
				mode: cycle.mode,
				edgeCount: cycle.edgeCount,
				files: cycle.files,
			})
		}
	}

	pushCycleViolations(
		'creator-cycle',
		'Creator',
		creatorWorkspaceRel,
		creatorCycleAnalysis,
	)
	pushCycleViolations('ui-cycle', 'UI', uiWorkspaceRel, uiCycleAnalysis)

	oversizedFiles.sort(
		(a, b) => b.lines - a.lines || a.file.localeCompare(b.file),
	)

	// Compute exact metric counts
	const ruleCounts = new Map()
	for (const v of violations) {
		ruleCounts.set(v.rule, (ruleCounts.get(v.rule) ?? 0) + 1)
	}

	const metrics = {
		'creator-layer-dag': ruleCounts.get('creator-layer-dag') ?? 0,
		'creator-contract-isolation':
			ruleCounts.get('creator-contract-isolation') ?? 0,
		'creator-subdomain-index': ruleCounts.get('creator-subdomain-index') ?? 0,
		'creator-cycle-static-edges': creatorCycleAnalysis.staticRuntimeEdgeCount,
		'creator-cycle-runtime-edges':
			creatorCycleAnalysis.combinedRuntimeEdgeCount,
		'creator-cycle-dynamic-edges': creatorCycleAnalysis.dynamicRuntimeEdgeCount,
		'creator-cycle-all-edges': creatorCycleAnalysis.allEdgeCount,
		'creator-cycle-all-edge-files': creatorCycleAnalysis.allEdgeCycleFiles,
		'ui-layer-dag': ruleCounts.get('ui-layer-dag') ?? 0,
		'ui-feature-isolation': ruleCounts.get('ui-feature-isolation') ?? 0,
		'ui-page-private-import': ruleCounts.get('ui-page-private-import') ?? 0,
		'ui-cross-page-private-import': uiCrossPagePrivateImports.length,
		'ui-shell-private-import': ruleCounts.get('ui-shell-private-import') ?? 0,
		'ui-components-private-import':
			ruleCounts.get('ui-components-private-import') ?? 0,
		'ui-kit-private-import': ruleCounts.get('ui-kit-private-import') ?? 0,
		'ui-cycle-runtime-edges': uiCycleAnalysis.combinedRuntimeEdgeCount,
		'ui-cycle-all-edges': uiCycleAnalysis.allEdgeCount,
		'max-file-lines': oversizedFiles.length,
	}

	const hardRuleCounts = Object.fromEntries(
		[...HARD_RULES].map((rule) => [rule, ruleCounts.get(rule) ?? 0]),
	)

	const baselineInfo = loadBaseline(rootDir, options)
	const baselineComparison = []
	const baselineFailures = []

	for (const rule of HARD_RULES) {
		const actual = hardRuleCounts[rule] ?? 0
		const entry = {
			metric: rule,
			hard: true,
			baseline: 0,
			actual,
			passed: actual === 0,
		}
		baselineComparison.push(entry)
		if (actual > 0) {
			baselineFailures.push(entry)
		}
	}

	for (const metric of TRACKED_METRICS) {
		const allowed = baselineInfo.exists
			? (baselineInfo.data.metrics[metric] ?? 0)
			: 0
		const actual = metrics[metric] ?? 0
		const entry = {
			metric,
			hard: false,
			baseline: allowed,
			actual,
			passed: actual <= allowed,
		}
		baselineComparison.push(entry)
		if (actual > allowed) {
			baselineFailures.push(entry)
		}
	}

	const ok = baselineFailures.length === 0

	return {
		ok,
		violations,
		creatorLayerTable,
		cycles: {
			creator: {
				staticRuntime: creatorCycleAnalysis.staticRuntimeCycles,
				dynamicRuntime: creatorCycleAnalysis.dynamicRuntimeCycles,
				allEdge: creatorCycleAnalysis.allEdgeCycles,
			},
			ui: {
				staticRuntime: uiCycleAnalysis.staticRuntimeCycles,
				dynamicRuntime: uiCycleAnalysis.dynamicRuntimeCycles,
				allEdge: uiCycleAnalysis.allEdgeCycles,
			},
			creatorAllEdgeCycleFiles: creatorCycleAnalysis.allEdgeCycleFiles,
		},
		uiCrossPagePrivateImports,
		oversizedFiles,
		metrics,
		hardRuleCounts,
		baseline: {
			exists: baselineInfo.exists,
			path: baselineInfo.path
				? toPosix(path.relative(rootDir, baselineInfo.path))
				: null,
			comparison: baselineComparison,
		},
		baselineFailures,
	}
}

function formatReport(result) {
	const lines = []

	lines.push('=== Creator Layer Mapping ===')
	if (result.creatorLayerTable.length === 0) {
		lines.push('  (no creator src entries found)')
	} else {
		const width = Math.max(
			...result.creatorLayerTable.map((r) => r.entry.length),
			10,
		)
		for (const row of result.creatorLayerTable) {
			const label = row.layer ?? 'UNMAPPED'
			lines.push(`  ${row.entry.padEnd(width)}  ->  ${label}`)
		}
	}

	lines.push('')
	lines.push('=== Dependency Cycles ===')

	const appendCycleGroup = (label, group, edgeSummary) => {
		lines.push(
			`${label} static runtime cycles (${group.staticRuntime.length}, ${edgeSummary.staticEdges} cyclic edges):`,
		)
		if (group.staticRuntime.length === 0) {
			lines.push('  (none)')
		} else {
			for (const [idx, c] of group.staticRuntime.entries()) {
				lines.push(
					`  ${idx + 1}. [static-runtime] (${c.files.length} files, ${c.edgeCount} edges) ${c.files.join(' -> ')}`,
				)
			}
		}

		lines.push(
			`${label} dynamic runtime cycles (${group.dynamicRuntime.length}, ${edgeSummary.dynamicEdges} dynamic / ${edgeSummary.runtimeEdges} runtime cyclic edges):`,
		)
		if (group.dynamicRuntime.length === 0) {
			lines.push('  (none)')
		} else {
			for (const [idx, c] of group.dynamicRuntime.entries()) {
				lines.push(
					`  ${idx + 1}. [dynamic-runtime] (${c.files.length} files, ${c.dynamicEdgeCount} dynamic / ${c.edgeCount} runtime edges) ${c.files.join(' -> ')}`,
				)
			}
		}

		lines.push(
			`${label} all-edge cycles (${group.allEdge.length}, ${edgeSummary.allEdges} cyclic edges${edgeSummary.allFiles !== undefined ? `, ${edgeSummary.allFiles} files` : ''}):`,
		)
		if (group.allEdge.length === 0) {
			lines.push('  (none)')
		} else {
			for (const [idx, c] of group.allEdge.entries()) {
				lines.push(
					`  ${idx + 1}. [${c.mode}] (${c.files.length} files, ${c.edgeCount} edges) ${c.files.join(' -> ')}`,
				)
			}
		}
	}

	appendCycleGroup('Creator', result.cycles.creator, {
		staticEdges: result.metrics['creator-cycle-static-edges'],
		dynamicEdges: result.metrics['creator-cycle-dynamic-edges'],
		runtimeEdges: result.metrics['creator-cycle-runtime-edges'],
		allEdges: result.metrics['creator-cycle-all-edges'],
		allFiles: result.metrics['creator-cycle-all-edge-files'],
	})
	appendCycleGroup('UI', result.cycles.ui, {
		staticEdges: result.cycles.ui.staticRuntime.reduce(
			(sum, c) => sum + c.edgeCount,
			0,
		),
		dynamicEdges: result.cycles.ui.dynamicRuntime.reduce(
			(sum, c) => sum + c.dynamicEdgeCount,
			0,
		),
		runtimeEdges: result.metrics['ui-cycle-runtime-edges'],
		allEdges: result.metrics['ui-cycle-all-edges'],
	})
	lines.push('')
	lines.push('=== UI Cross-Page Private Imports ===')
	if (result.uiCrossPagePrivateImports.length === 0) {
		lines.push('  (none)')
	} else {
		for (const item of result.uiCrossPagePrivateImports) {
			lines.push(
				`  - ${item.file}:${item.line} (${item.fromPage} -> ${item.toPage}) "${item.specifier}"`,
			)
		}
	}

	lines.push('')
	lines.push(`=== Oversized Files (>${MAX_FILE_LINES} lines) ===`)
	if (result.oversizedFiles.length === 0) {
		lines.push('  (none)')
	} else {
		for (const item of result.oversizedFiles) {
			lines.push(`  ${String(item.lines).padStart(5)}  ${item.file}`)
		}
	}

	lines.push('')
	const baselineLabel = result.baseline.exists
		? result.baseline.path
		: 'none (strict 0)'
	lines.push(`=== Baseline Comparison (${baselineLabel}) ===`)
	const metricWidth = Math.max(
		...result.baseline.comparison.map(
			(row) => row.metric.length + (row.hard ? 7 : 0),
		),
		24,
	)
	lines.push(
		`  ${'Metric'.padEnd(metricWidth)}  ${'Baseline'.padStart(8)}  ${'Actual'.padStart(6)}  Status`,
	)
	lines.push(`  ${'-'.repeat(metricWidth)}  --------  ------  ------`)
	for (const row of result.baseline.comparison) {
		const name = row.hard ? `${row.metric} (hard)` : row.metric
		let status = 'OK'
		if (!row.passed) {
			status = `FAIL (+${row.actual - row.baseline})`
		} else if (row.actual < row.baseline) {
			status = `DOWN (-${row.baseline - row.actual})`
		}
		lines.push(
			`  ${name.padEnd(metricWidth)}  ${String(row.baseline).padStart(8)}  ${String(row.actual).padStart(6)}  ${status}`,
		)
	}

	return lines.join('\n')
}

function getFailingViolationRules(result) {
	const failingRules = new Set()
	for (const f of result.baselineFailures) {
		if (f.metric.startsWith('creator-cycle')) {
			failingRules.add('creator-cycle')
		} else if (f.metric.startsWith('ui-cycle')) {
			failingRules.add('ui-cycle')
		} else if (f.metric === 'ui-cross-page-private-import') {
			failingRules.add('ui-page-private-import')
		} else {
			failingRules.add(f.metric)
		}
	}
	return failingRules
}

function parseCliArgs(argv) {
	let rootDir = process.cwd()
	let updateBaseline = false
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i]
		if (arg === '--root') {
			const next = argv[i + 1]
			if (!next) {
				throw new Error('Missing value for --root')
			}
			rootDir = path.resolve(process.cwd(), next)
			i++
		} else if (arg.startsWith('--root=')) {
			const value = arg.slice('--root='.length)
			if (!value) {
				throw new Error('Missing value for --root=')
			}
			rootDir = path.resolve(process.cwd(), value)
		} else if (arg === '--update-baseline') {
			updateBaseline = true
		} else {
			throw new Error(`Unknown argument: ${arg}`)
		}
	}
	return { rootDir, updateBaseline }
}

const isDirectExecution = (() => {
	const entry = process.argv[1]
	if (!entry) return false
	try {
		return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
	} catch {
		return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url))
	}
})()

function printFailureDiagnostics(result, tag) {
	for (const f of result.baselineFailures) {
		console.error(
			`[${tag}] ${f.metric}: actual ${f.actual} > allowed ${f.baseline}`,
		)
	}
	const failingRules = getFailingViolationRules(result)
	for (const violation of result.violations) {
		if (!failingRules.has(violation.rule)) continue
		console.error(
			`[${violation.rule}] ${violation.file}:${violation.line} ${violation.message}`,
		)
	}
}

if (isDirectExecution) {
	try {
		const { rootDir, updateBaseline } = parseCliArgs(process.argv.slice(2))
		if (updateBaseline) {
			const baselineAbs = path.join(rootDir, BASELINE_REL_PATH)
			const existing = existsSync(baselineAbs)
			if (existing) {
				const current = checkBoundaries({ rootDir })
				if (!current.ok) {
					console.log(formatReport(current))
					console.error(
						`\nRefusing to update ${BASELINE_REL_PATH}: regressions or hard-rule violations detected.`,
					)
					printFailureDiagnostics(current, 'baseline-regression')
					process.exitCode = 1
				} else {
					const payload = buildBaselinePayload(current)
					writeFileSync(baselineAbs, `${JSON.stringify(payload, null, '\t')}\n`)
					const verified = checkBoundaries({ rootDir })
					console.log(formatReport(verified))
					console.log(`\nUpdated ${BASELINE_REL_PATH}.`)
				}
			} else {
				const snapshot = checkBoundaries({ rootDir, useBaseline: false })
				const hardFailures = snapshot.baselineFailures.filter((f) => f.hard)
				if (hardFailures.length > 0) {
					console.log(formatReport(snapshot))
					console.error(
						`\nRefusing to write initial ${BASELINE_REL_PATH}: hard-rule violations detected.`,
					)
					printFailureDiagnostics(
						{ ...snapshot, baselineFailures: hardFailures },
						'baseline-hard-failure',
					)
					process.exitCode = 1
				} else {
					const payload = buildBaselinePayload(snapshot)
					mkdirSync(path.dirname(baselineAbs), { recursive: true })
					writeFileSync(baselineAbs, `${JSON.stringify(payload, null, '\t')}\n`)
					const verified = checkBoundaries({ rootDir })
					console.log(formatReport(verified))
					console.log(`\nUpdated ${BASELINE_REL_PATH}.`)
				}
			}
		} else {
			const result = checkBoundaries({ rootDir })
			console.log(formatReport(result))
			if (!result.ok) {
				printFailureDiagnostics(result, 'baseline-exceeded')
				process.exitCode = 1
			}
		}
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error))
		process.exitCode = 1
	}
}
