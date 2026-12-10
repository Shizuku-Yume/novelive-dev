import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const SKIP_DIRS = new Set([
	'node_modules',
	'dist',
	'out',
	'.git',
	'.turbo',
	'coverage',
])

const SOURCE_EXT_RE = /\.(?:[mc]?[jt]sx?)$/
const TEST_FILE_RE = /\.(?:test|spec)\.[^./]+$/
const DECLARATION_FILE_RE = /\.d\.(?:ts|mts|cts)$/
const CONTRACT_DIR_RE = /^packages\/[^/]+\/src\/contract\//
const STRIP_SOURCE_EXT_RE = /\.(?:d\.(?:ts|mts|cts)|[mc]?[jt]sx?)$/
const BARREL_NAME_RE = /^index(?:\.(?:d\.(?:ts|mts|cts)|[mc]?[jt]sx?))?$/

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

const CREATOR_LAYER_RANK = new Map([
	['infra', 0],
	['domain', 1],
	['agent-runtime', 2],
	['crew', 3],
	['contract', 4],
	['app', 4],
])

const CREATOR_LAYERS = new Set(CREATOR_LAYER_RANK.keys())

// Pre-existing non-layer targets imported by packages/creator/src/contract/**
// via their top-level barrel facades.
const LEGACY_CONTRACT_IMPORT_ALLOWLIST = new Set(['config', 'usage'])

const CREATOR_TOP_SUBDOMAINS = new Set([
	'config',
	'models',
	'usage',
	'replay',
	'source-index',
	'share',
])

const FORBIDDEN_RAW_CONTRACT_FIELDS = new Set([
	'rawJson',
	'rawPayload',
	'raw_json',
	'raw_payload',
])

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

function parseWorkspacePackage(specifier) {
	if (!specifier.startsWith('@novelive/')) return null
	const parts = specifier.split('/')
	if (parts.length < 2 || !parts[1]) return null
	return `@novelive/${parts[1]}`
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

function getCreatorTopFolder(relFromCreatorSrc) {
	const parts = relFromCreatorSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	if (parts.length > 1) return parts[0]
	return stripSourceExtension(parts[0])
}

function getCreatorSubdomain(relFromCreatorSrc) {
	const parts = relFromCreatorSrc.split('/').filter(Boolean)
	if (parts.length === 0) return null
	const layer = parts.length > 1 ? parts[0] : stripSourceExtension(parts[0])
	if (layer === 'agent-runtime') {
		return {
			subdomain: 'agent-runtime',
			rest: parts.slice(1),
		}
	}
	if (layer === 'infra' || layer === 'domain' || layer === 'crew') {
		if (parts.length < 2 || !parts[1] || BARREL_NAME_RE.test(parts[1])) {
			return null
		}
		const subd = parts.length === 2 ? stripSourceExtension(parts[1]) : parts[1]
		return {
			subdomain: `${layer}/${subd}`,
			rest: parts.slice(2),
		}
	}
	if (CREATOR_TOP_SUBDOMAINS.has(layer)) {
		return {
			subdomain: layer,
			rest: parts.slice(1),
		}
	}
	return null
}

function getUiFeature(relFromUiSrc) {
	const parts = relFromUiSrc.split('/').filter(Boolean)
	if (parts[0] !== 'features') return null
	if (parts.length < 2 || !parts[1] || BARREL_NAME_RE.test(parts[1])) {
		return null
	}
	const feature = parts.length === 2 ? stripSourceExtension(parts[1]) : parts[1]
	return {
		feature,
		rest: parts.slice(2),
	}
}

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

function getLine(sourceFile, node) {
	return (
		sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
	)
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
			if (!entry.isDirectory() || SKIP_DIRS.has(entry.name)) continue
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
	function walk(dirAbs) {
		const entries = readdirSync(dirAbs, { withFileTypes: true }).sort((a, b) =>
			a.name.localeCompare(b.name),
		)
		for (const entry of entries) {
			if (entry.isDirectory()) {
				if (SKIP_DIRS.has(entry.name)) continue
				walk(path.join(dirAbs, entry.name))
				continue
			}
			if (!entry.isFile()) continue
			if (!SOURCE_EXT_RE.test(entry.name)) continue
			if (TEST_FILE_RE.test(entry.name)) continue
			const abs = path.join(dirAbs, entry.name)
			const rel = toPosix(path.relative(rootDir, abs))
			if (DECLARATION_FILE_RE.test(entry.name) && !CONTRACT_DIR_RE.test(rel)) {
				continue
			}
			files.push({ abs, rel })
		}
	}
	walk(pkgRoot)
	return files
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

function extractImports(sourceFile) {
	const imports = []
	function visit(node) {
		if (ts.isImportDeclaration(node)) {
			if (isStringLiteralNode(node.moduleSpecifier)) {
				imports.push({
					specifier: node.moduleSpecifier.text,
					line: getLine(sourceFile, node.moduleSpecifier),
				})
			}
		} else if (ts.isExportDeclaration(node)) {
			if (node.moduleSpecifier && isStringLiteralNode(node.moduleSpecifier)) {
				imports.push({
					specifier: node.moduleSpecifier.text,
					line: getLine(sourceFile, node.moduleSpecifier),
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
				})
			}
		} else if (ts.isCallExpression(node)) {
			const isDynamicImport =
				node.expression.kind === ts.SyntaxKind.ImportKeyword
			const isRequireCall =
				ts.isIdentifier(node.expression) && node.expression.text === 'require'
			if ((isDynamicImport || isRequireCall) && node.arguments.length >= 1) {
				const firstArg = node.arguments[0]
				if (isStringLiteralNode(firstArg)) {
					imports.push({
						specifier: firstArg.text,
						line: getLine(sourceFile, firstArg),
					})
				}
			}
		}
		ts.forEachChild(node, visit)
	}
	visit(sourceFile)
	return imports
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

export function checkBoundaries(options = {}) {
	const rootDir = path.resolve(options.rootDir ?? process.cwd())
	const violations = []
	const workspaces = collectWorkspacePackages(rootDir)

	for (const workspace of workspaces) {
		checkPackageJsonDag(workspace, violations)

		const isCreatorPkg =
			workspace.name === '@novelive/creator' ||
			workspace.rel === 'packages/creator'
		const isUiPkg =
			workspace.name === '@novelive/ui' || workspace.rel === 'packages/ui'
		const creatorSrcAbs = path.join(workspace.rootAbs, 'src')
		const uiSrcAbs = path.join(workspace.rootAbs, 'src')

		const files = collectSourceFiles(rootDir, workspace.rootAbs)
		for (const file of files) {
			const sourceText = readFileSync(file.abs, 'utf8')
			const sourceFile = ts.createSourceFile(
				file.rel,
				sourceText,
				ts.ScriptTarget.Latest,
				true,
				getScriptKind(file.rel),
			)

			const inCreatorSrc = isCreatorPkg && isInsideDir(file.abs, creatorSrcAbs)
			const creatorSourceRel = inCreatorSrc
				? toPosix(path.relative(creatorSrcAbs, file.abs))
				: null
			const creatorSourceTopFolder = creatorSourceRel
				? getCreatorTopFolder(creatorSourceRel)
				: null
			const creatorSourceSubdomain = creatorSourceRel
				? getCreatorSubdomain(creatorSourceRel)
				: null

			const inUiSrc = isUiPkg && isInsideDir(file.abs, uiSrcAbs)
			const uiSourceRel = inUiSrc
				? toPosix(path.relative(uiSrcAbs, file.abs))
				: null
			const uiSourceFeature = uiSourceRel ? getUiFeature(uiSourceRel) : null

			const imports = extractImports(sourceFile)
			for (const imp of imports) {
				const { specifier, line } = imp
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

					if (inCreatorSrc && isInsideDir(resolvedAbs, creatorSrcAbs)) {
						const targetRel = toPosix(path.relative(creatorSrcAbs, resolvedAbs))
						const targetTopFolder = getCreatorTopFolder(targetRel)

						if (
							creatorSourceTopFolder === 'share' &&
							targetTopFolder === 'synthesis'
						) {
							violations.push({
								rule: 'creator-layer-dag',
								file: file.rel,
								line,
								message: `Module "share" must not import "synthesis" ("${specifier}")`,
								specifier,
							})
						} else if (
							creatorSourceTopFolder &&
							CREATOR_LAYERS.has(creatorSourceTopFolder)
						) {
							if (targetTopFolder && CREATOR_LAYERS.has(targetTopFolder)) {
								const sourceRank = CREATOR_LAYER_RANK.get(
									creatorSourceTopFolder,
								)
								const targetRank = CREATOR_LAYER_RANK.get(targetTopFolder)
								if (
									targetRank > sourceRank ||
									(creatorSourceTopFolder === 'contract' &&
										targetTopFolder === 'app')
								) {
									violations.push({
										rule: 'creator-layer-dag',
										file: file.rel,
										line,
										message: `Layer "${creatorSourceTopFolder}" must not import "${targetTopFolder}" ("${specifier}")`,
										specifier,
									})
								}
							} else {
								const normalizedTarget = stripSourceExtension(
									targetRel,
								).replace(/\/index$/, '')
								const allowlisted =
									creatorSourceTopFolder === 'contract' &&
									LEGACY_CONTRACT_IMPORT_ALLOWLIST.has(normalizedTarget)
								if (!allowlisted) {
									violations.push({
										rule: 'creator-layer-dag',
										file: file.rel,
										line,
										message: `Layered module "${creatorSourceTopFolder}" must not import non-layer target "${normalizedTarget || '.'}" ("${specifier}")`,
										specifier,
									})
								}
							}
						}

						const targetSub = getCreatorSubdomain(targetRel)
						if (
							targetSub &&
							creatorSourceSubdomain?.subdomain !== targetSub.subdomain &&
							!isAllowedSubdomainTarget(targetSub.subdomain, targetSub.rest)
						) {
							violations.push({
								rule: 'creator-subdomain-index',
								file: file.rel,
								line,
								message: `Cross-subdomain import into "${targetSub.subdomain}" must target its index barrel ("${specifier}")`,
								specifier,
							})
						}
					}

					if (inUiSrc && isInsideDir(resolvedAbs, uiSrcAbs)) {
						const targetRel = toPosix(path.relative(uiSrcAbs, resolvedAbs))
						const targetFeature = getUiFeature(targetRel)
						if (
							targetFeature &&
							uiSourceFeature?.feature !== targetFeature.feature &&
							!isBarrelRest(targetFeature.rest)
						) {
							violations.push({
								rule: 'ui-feature-isolation',
								file: file.rel,
								line,
								message: `Cross-feature import into "features/${targetFeature.feature}" must target its index barrel ("${specifier}")`,
								specifier,
							})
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
						violations.push({
							rule: 'creator-layer-dag',
							file: file.rel,
							line,
							message: `Internal creator modules must use relative imports subject to layer rules rather than self-package import "${specifier}"`,
							specifier,
						})
					}
				}
			}

			if (CONTRACT_DIR_RE.test(file.rel)) {
				checkRawJsonContract(sourceFile, file.rel, violations)
			}
		}
	}

	return {
		ok: violations.length === 0,
		violations,
	}
}

function parseRootArg(argv) {
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i]
		if (arg === '--root') {
			const next = argv[i + 1]
			if (!next) {
				throw new Error('Missing value for --root')
			}
			return path.resolve(process.cwd(), next)
		}
		if (arg.startsWith('--root=')) {
			const value = arg.slice('--root='.length)
			if (!value) {
				throw new Error('Missing value for --root=')
			}
			return path.resolve(process.cwd(), value)
		}
	}
	return process.cwd()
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

if (isDirectExecution) {
	try {
		const rootDir = parseRootArg(process.argv.slice(2))
		const result = checkBoundaries({ rootDir })
		if (!result.ok) {
			for (const violation of result.violations) {
				console.error(
					`[${violation.rule}] ${violation.file}:${violation.line} ${violation.message}`,
				)
			}
			process.exitCode = 1
		}
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error))
		process.exitCode = 1
	}
}
