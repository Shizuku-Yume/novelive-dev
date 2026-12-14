import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import stylelint from 'stylelint'
import ts from 'typescript'
import {
	LAYOUT_DIMENSION_PROP_RE,
	literalLayoutDimension,
} from './stylelint-design-guard.mjs'

const root = path.resolve(import.meta.dirname, '..')
const uiRoot = 'packages/ui/src'
const surfaces = ['features', 'pages', 'shell', 'hooks']
const nativeControls = new Set(['button', 'input', 'select', 'textarea'])
const inlineStyleProperty =
	/^(?:(?:scroll-?)?(?:margin|padding)\w*(?:-[a-z]+)*|(?:row-?|column-?|grid(?:-?row|-?column)?-?)?gap|inset[\w-]*|top|right|bottom|left|font-?size|color|background[\w-]*|border[\w-]*|outline[\w-]*|(?:box|text)-?shadow|fill|stroke|\w+-?color)$/i

function unwrap(value) {
	while (
		ts.isParenthesizedExpression(value) ||
		ts.isAsExpression(value) ||
		ts.isSatisfiesExpression(value) ||
		ts.isNonNullExpression(value)
	) {
		value = value.expression
	}
	return value
}

function attributeValue(attribute) {
	const value = attribute.initializer
	return value && ts.isJsxExpression(value) ? value.expression : value
}

function isHiddenFileInput(attributes) {
	let hidden = false
	let file = false
	for (const prop of attributes) {
		if (ts.isJsxSpreadAttribute(prop)) {
			hidden = false
			file = false
			continue
		}
		const name = prop.name.getText()
		const initializer = attributeValue(prop)
		const value = initializer && unwrap(initializer)
		if (name === 'type') {
			file =
				Boolean(value && ts.isStringLiteralLike(value) && value.text.toLowerCase() === 'file')
		} else if (name === 'hidden') {
			hidden =
				!prop.initializer ||
				value?.kind === ts.SyntaxKind.TrueKeyword ||
				Boolean(
					value &&
						ts.isStringLiteralLike(value) &&
						value.text &&
						value.text.toLowerCase() !== 'until-found',
				)
		}
	}
	return file && hidden
}

// A style expression is allowed only when every property is statically proven
// allowed. Same-file `const` bindings resolve through the scope chain; any other
// binding (parameters, let/var, imports, destructuring) counts as unverifiable.
function collectBindingNames(name, bindings) {
	if (ts.isIdentifier(name)) {
		bindings.set(name.text, null)
		return
	}
	for (const element of name.elements) {
		if (!ts.isBindingElement(element)) continue
		if (ts.isIdentifier(element.name) && element.initializer) {
			// A default is evidence for a fixed size, not proof that a DOM style is safe.
			bindings.set(element.name.text, element)
		} else {
			collectBindingNames(element.name, bindings)
		}
	}
}

function collectDeclarationList(list, bindings, useInitializers) {
	const isConst = (ts.getCombinedNodeFlags(list) & ts.NodeFlags.Const) !== 0
	for (const declaration of list.declarations) {
		if (ts.isIdentifier(declaration.name) && isConst && useInitializers) {
			bindings.set(declaration.name.text, declaration.initializer ?? null)
		} else {
			collectBindingNames(declaration.name, bindings)
		}
	}
}

function isFunctionLikeDeclaration(node) {
	return (
		ts.isFunctionDeclaration(node) ||
		ts.isFunctionExpression(node) ||
		ts.isArrowFunction(node) ||
		ts.isMethodDeclaration(node) ||
		ts.isConstructorDeclaration(node) ||
		ts.isGetAccessorDeclaration(node) ||
		ts.isSetAccessorDeclaration(node)
	)
}

// Bindings declared directly inside a scope node; returns undefined for nodes
// that do not introduce a scope.
function scopeBindings(node) {
	const bindings = new Map()
	if (
		ts.isSourceFile(node) ||
		ts.isModuleBlock(node) ||
		ts.isBlock(node) ||
		ts.isCaseClause(node) ||
		ts.isDefaultClause(node)
	) {
		for (const statement of node.statements) {
			if (ts.isVariableStatement(statement)) {
				collectDeclarationList(statement.declarationList, bindings, true)
			} else if (
				(ts.isFunctionDeclaration(statement) ||
					ts.isClassDeclaration(statement) ||
					ts.isEnumDeclaration(statement)) &&
				statement.name
			) {
				bindings.set(statement.name.text, null)
			} else if (ts.isImportEqualsDeclaration(statement)) {
				bindings.set(statement.name.text, null)
			} else if (ts.isImportDeclaration(statement) && statement.importClause) {
				const clause = statement.importClause
				if (clause.name) bindings.set(clause.name.text, null)
				if (clause.namedBindings) {
					if (ts.isNamespaceImport(clause.namedBindings)) {
						bindings.set(clause.namedBindings.name.text, null)
					} else {
						for (const specifier of clause.namedBindings.elements) {
							bindings.set(specifier.name.text, null)
						}
					}
				}
			}
		}
		return bindings
	}
	if (isFunctionLikeDeclaration(node)) {
		for (const parameter of node.parameters) {
			collectBindingNames(parameter.name, bindings)
		}
		return bindings
	}
	if (ts.isForInStatement(node) || ts.isForOfStatement(node)) {
		if (ts.isVariableDeclarationList(node.initializer)) {
			for (const declaration of node.initializer.declarations) {
				collectBindingNames(declaration.name, bindings)
			}
		}
		return bindings
	}
	if (ts.isForStatement(node)) {
		if (node.initializer && ts.isVariableDeclarationList(node.initializer)) {
			collectDeclarationList(node.initializer, bindings, true)
		}
		return bindings
	}
	if (ts.isCatchClause(node)) {
		if (node.variableDeclaration) {
			collectBindingNames(node.variableDeclaration.name, bindings)
		}
		return bindings
	}
	return undefined
}

function isHarmlessLiteral(value) {
	return (
		value.kind === ts.SyntaxKind.NullKeyword ||
		value.kind === ts.SyntaxKind.FalseKeyword ||
		value.kind === ts.SyntaxKind.TrueKeyword ||
		(ts.isIdentifier(value) && value.text === 'undefined')
	)
}

function isResolvableExpression(value) {
	return (
		ts.isObjectLiteralExpression(value) ||
		ts.isConditionalExpression(value) ||
		ts.isBinaryExpression(value) ||
		ts.isIdentifier(value)
	)
}

function bindingOf(name, scopes) {
	for (let i = scopes.length - 1; i >= 0; i--) {
		if (scopes[i].has(name)) return scopes[i].get(name)
	}
}

function propertyValue(property) {
	if (ts.isPropertyAssignment(property)) return property.initializer
	if (ts.isShorthandPropertyAssignment(property)) return property.name
}

// Trace literal sizes, not arbitrary runtime geometry. Reuse the CSS parser
// for tokens, percentages, calc(), minmax(), etc. Measurements such as
// rect.width or the scrollbar's geom.height are deliberately not evaluated.
function fixedStyleValue(expression, scopes, dimension, seen = new Set()) {
	if (!expression) return false
	const value = unwrap(expression)
	if (seen.has(value)) return false
	seen.add(value)
	const fixed = (node) => fixedStyleValue(node, scopes, dimension, seen)
	if (ts.isNumericLiteral(value) || ts.isStringLiteralLike(value)) {
		return dimension
			? Boolean(literalLayoutDimension(value.text))
			: !/^var\(.*\)$/.test(value.text)
	}
	if (ts.isPrefixUnaryExpression(value)) return fixed(value.operand)
	if (ts.isConditionalExpression(value)) {
		return fixed(value.whenTrue) || fixed(value.whenFalse)
	}
	if (ts.isBinaryExpression(value)) {
		switch (value.operatorToken.kind) {
			case ts.SyntaxKind.AmpersandAmpersandToken:
				return fixed(value.right)
			case ts.SyntaxKind.BarBarToken:
			case ts.SyntaxKind.QuestionQuestionToken:
				return fixed(value.left) || fixed(value.right)
		}
	}
	if (ts.isIdentifier(value)) {
		const binding = bindingOf(value.text, scopes)
		if (!binding) return false
		if (ts.isBindingElement(binding)) return dimension && fixed(binding.initializer)
		return fixed(binding)
	}
	if (ts.isPropertyAccessExpression(value) && ts.isIdentifier(value.expression)) {
		const binding = bindingOf(value.expression.text, scopes)
		if (!binding) return false
		let object = unwrap(binding)
		// A retained props snapshot preserves its fields for the exit transition.
		if (ts.isCallExpression(object) && ts.isIdentifier(object.expression) &&
			object.expression.text === 'useRetained' && object.arguments.length) {
			object = unwrap(object.arguments[0])
		}
		if (ts.isObjectLiteralExpression(object)) {
			const prop = object.properties.find((p) => p.name?.text === value.name.text)
			return prop && fixed(propertyValue(prop))
		}
	}
	return false
}

const offsetProperty = /^(?:inset[\w-]*|top|right|bottom|left)$/i
const sizingComponent = /^(?:Modal|Dialog|Drawer|Details|Skeleton)$/
const isDimension = (name) =>
	LAYOUT_DIMENSION_PROP_RE.test(name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()))

const unverifiableStyleMessage =
	'Cannot verify the inline "style" expression; move it to a stylesheet'

// Check properties written in a JSX style expression without evaluating
// application code. `report` receives a node and a message for every forbidden
// property, and — when `strict` (DOM elements, whose style is always CSS) — for
// every part of the expression that cannot be proven free of forbidden
// properties. Component `style` props may carry domain objects, so their
// unverifiable expressions are not reported.
function styleProperties(expression, context, seen = new Set()) {
	const { scopes, strict, report, kit } = context
	const value = unwrap(expression)
	if (isHarmlessLiteral(value)) return
	if (ts.isObjectLiteralExpression(value)) {
		for (const property of value.properties) {
			if (ts.isSpreadAssignment(property)) {
				styleProperties(property.expression, context, seen)
				continue
			}
			const propName = property.name
			if (!propName) continue
			const computed = ts.isComputedPropertyName(propName)
			const name = computed ? unwrap(propName.expression) : propName
			if (
				ts.isStringLiteralLike(name) ||
				ts.isNumericLiteral(name) ||
				(ts.isIdentifier(name) && !computed)
			) {
				const dimension = isDimension(name.text)
				const fixedOnly = dimension || kit || offsetProperty.test(name.text)
				if (
					(dimension || inlineStyleProperty.test(name.text)) &&
					(!fixedOnly || fixedStyleValue(propertyValue(property), scopes, dimension))
				) {
					report(name, `Move inline "${name.text}" styling to a stylesheet`)
				}
			} else if (strict) {
				report(propName, unverifiableStyleMessage)
			}
		}
	} else if (ts.isConditionalExpression(value)) {
		styleProperties(value.whenTrue, context, seen)
		styleProperties(value.whenFalse, context, seen)
	} else if (ts.isBinaryExpression(value)) {
		switch (value.operatorToken.kind) {
			case ts.SyntaxKind.AmpersandAmpersandToken:
				styleProperties(value.right, context, seen)
				break
			case ts.SyntaxKind.BarBarToken:
			case ts.SyntaxKind.QuestionQuestionToken:
				styleProperties(value.left, context, seen)
				styleProperties(value.right, context, seen)
				break
		}
	} else if (ts.isIdentifier(value)) {
		const binding = bindingOf(value.text, scopes)
		if (binding && !seen.has(binding)) {
			seen.add(binding)
			const target = unwrap(binding)
			if (isHarmlessLiteral(target)) return
			if (isResolvableExpression(target)) {
				styleProperties(target, context, seen)
				return
			}
		}
		if (strict) report(value, unverifiableStyleMessage)
	} else {
		if (strict) report(value, unverifiableStyleMessage)
	}
}


// Check properties written in a JSX style expression without evaluating application code.
export function jsxViolations(file, text) {
	const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
	const violations = []
	const scopes = []
	const kit = kitFile.test(file)
	function report(node, rule, message) {
		const { line, character } = source.getLineAndCharacterOfPosition(
			node.getStart(source),
		)
		violations.push({ file, line: line + 1, column: character + 1, rule, message })
	}
	function checkStyle(expression, tag) {
		// Only DOM elements take CSSStyleDeclaration; a component's `style` prop
		// may carry a domain object, so unverifiable expressions are skipped there.
		styleProperties(expression, {
			scopes,
			kit,
			strict: !kit && /^[a-z]/.test(tag),
			report: (node, message) => report(node, 'novelive/no-inline-ui-style', message),
		})
	}
	function visit(node) {
		const bindings = scopeBindings(node)
		if (bindings) scopes.push(bindings)
		if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
			const tag = node.tagName.getText(source)
			if (
				!kit && nativeControls.has(tag) &&
				!(tag === 'input' && isHiddenFileInput(node.attributes.properties))
			) {
				report(
					node.tagName,
					'novelive/no-native-ui-control',
					`Use a shared UI primitive instead of <${tag}>`,
				)
			}
		} else if (ts.isJsxAttribute(node)) {
			const name = node.name.getText(source)
			const value = attributeValue(node)
			const tag = node.parent.parent.tagName.getText(source)
			if ((name === 'style' || name === 'viewportStyle') && value) {
				checkStyle(value, tag)
			} else if (sizingComponent.test(tag) && isDimension(name) &&
				fixedStyleValue(value, scopes, true)) {
				report(node.name, 'novelive/no-inline-ui-style',
					`Use a semantic size instead of a fixed "${name}" on <${tag}>`)
			}
		} else if (ts.isJsxSpreadAttribute(node)) {
			// `<div {...{ style: {...} }}>` smuggles a style object through a spread.
			const spread = unwrap(node.expression)
			if (ts.isObjectLiteralExpression(spread)) {
				for (const property of spread.properties) {
					if (!ts.isPropertyAssignment(property)) continue
					const name = property.name
					const text =
						ts.isIdentifier(name) || ts.isStringLiteralLike(name)
							? name.text
							: undefined
					if (text === 'style' || text === 'viewportStyle') {
						checkStyle(
							property.initializer,
							node.parent.parent.tagName.getText(source),
						)
					}
				}
			}
		}
		ts.forEachChild(node, visit)
		if (bindings) scopes.pop()
	}
	visit(source)
	return violations
}

// Surfaces whose imports are restricted to the kit barrel.
const importGuardFile =
	/^packages\/ui\/src\/(?:(?:features|pages|shell|dev)\/|main\.tsx$)/
const kitFile = /^packages\/ui\/src\/kit\/.+\.[jt]sx?$/
const CONTRACT_MODULE = '@novelive/creator/contract'
const CONTRACT_COMMAND_TYPES = new Set([
	'Command',
	'CommandInput',
	'CommandOutput',
])
const KIT_BARREL_RE = /^packages\/ui\/src\/kit(?:\/index)?$/

function reportViolation(source, violations, file, node, rule, message) {
	const { line, character } = source.getLineAndCharacterOfPosition(
		node.getStart(source),
	)
	violations.push({ file, line: line + 1, column: character + 1, rule, message })
}

// Reject deep imports into kit and any import from the removed components/
// directory. Only the kit barrel ("../../kit" or "../../kit/index") is allowed.
export function kitImportViolations(file, text) {
	const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
	const violations = []
	const dir = path.posix.dirname(file)
	function checkSpecifier(node, specifier) {
		if (!specifier.startsWith('.')) return
		const resolved = path.posix
			.normalize(path.posix.join(dir, specifier))
			.replace(/\/+$/, '')
			.replace(/\.[jt]sx?$/, '')
		if (KIT_BARREL_RE.test(resolved)) return
		if (resolved.startsWith('packages/ui/src/kit/')) {
			reportViolation(
				source,
				violations,
				file,
				node,
				'novelive/kit-import-only',
				`Deep import "${specifier}" bypasses the kit barrel; import primitives from the kit index`,
			)
		} else if (
			resolved === 'packages/ui/src/components' ||
			resolved.startsWith('packages/ui/src/components/')
		) {
			reportViolation(
				source,
				violations,
				file,
				node,
				'novelive/kit-import-only',
				`Import "${specifier}" targets the removed components/ directory; import primitives from the kit barrel`,
			)
		}
	}
	function visit(node) {
		if (
			ts.isImportDeclaration(node) ||
			(ts.isExportDeclaration(node) && node.moduleSpecifier)
		) {
			const spec = node.moduleSpecifier
			if (spec && ts.isStringLiteralLike(spec)) checkSpecifier(spec, spec.text)
		} else if (
			ts.isCallExpression(node) &&
			node.expression.kind === ts.SyntaxKind.ImportKeyword
		) {
			const arg = node.arguments[0]
			if (arg && ts.isStringLiteralLike(arg)) checkSpecifier(arg, arg.text)
		}
		ts.forEachChild(node, visit)
	}
	visit(source)
	return violations
}

function isWindowOrGlobal(node) {
	const target = unwrap(node)
	return (
		ts.isIdentifier(target) &&
		(target.text === 'window' || target.text === 'globalThis')
	)
}

// Kit primitives stay pure-presentational: no window.novelive bridge access and
// no runtime imports from @novelive/creator/contract (including the Command /
// CommandInput / CommandOutput command types). Pure `import type` of other
// names is tolerated for prop shapes.
export function kitIpcViolations(file, text) {
	const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
	const violations = []
	const report = (node, message) =>
		reportViolation(
			source,
			violations,
			file,
			node,
			'novelive/no-kit-ipc',
			message,
		)
	const RUNTIME_CONTRACT_MESSAGE =
		'Kit must not import runtime values from @novelive/creator/contract; kit primitives stay pure-presentational'
	const IPC_MESSAGE =
		'Kit must not access window.novelive / globalThis.novelive; pass data and callbacks through props'

	function checkCommandSpecifiers(node, elements) {
		for (const element of elements) {
			const name = (element.propertyName ?? element.name).text
			if (CONTRACT_COMMAND_TYPES.has(name)) {
				report(
					node,
					`Kit must not import contract command type "${name}"; kit primitives stay pure-presentational`,
				)
			}
		}
	}

	function visit(node) {
		if (
			ts.isImportDeclaration(node) &&
			ts.isStringLiteralLike(node.moduleSpecifier) &&
			node.moduleSpecifier.text === CONTRACT_MODULE
		) {
			const clause = node.importClause
			if (!clause || !clause.isTypeOnly) {
				report(node, RUNTIME_CONTRACT_MESSAGE)
			} else {
				const named = clause.namedBindings
				if (named && ts.isNamespaceImport(named)) {
					report(node, RUNTIME_CONTRACT_MESSAGE)
				} else if (named && ts.isNamedImports(named)) {
					checkCommandSpecifiers(node, named.elements)
				}
			}
		} else if (
			ts.isExportDeclaration(node) &&
			node.moduleSpecifier &&
			ts.isStringLiteralLike(node.moduleSpecifier) &&
			node.moduleSpecifier.text === CONTRACT_MODULE
		) {
			if (
				node.isTypeOnly &&
				node.exportClause &&
				ts.isNamedExports(node.exportClause)
			) {
				checkCommandSpecifiers(node, node.exportClause.elements)
			} else {
				report(node, RUNTIME_CONTRACT_MESSAGE)
			}
		} else if (ts.isCallExpression(node)) {
			const arg = node.arguments[0]
			if (
				(node.expression.kind === ts.SyntaxKind.ImportKeyword ||
					(ts.isIdentifier(node.expression) &&
						node.expression.text === 'require')) &&
				arg &&
				ts.isStringLiteralLike(arg) &&
				arg.text === CONTRACT_MODULE
			) {
				report(arg, RUNTIME_CONTRACT_MESSAGE)
			}
		} else if (
			ts.isPropertyAccessExpression(node) &&
			node.name.text === 'novelive' &&
			isWindowOrGlobal(node.expression)
		) {
			report(node, IPC_MESSAGE)
		} else if (
			ts.isElementAccessExpression(node) &&
			isWindowOrGlobal(node.expression) &&
			ts.isStringLiteralLike(node.argumentExpression) &&
			node.argumentExpression.text === 'novelive'
		) {
			report(node, IPC_MESSAGE)
		}
		ts.forEachChild(node, visit)
	}
	visit(source)
	return violations
}

const permanentRules = new Set([
	'novelive/no-font-weight-600',
	'novelive/no-native-scrollbar',
	'novelive/no-pill-radius-full',
	'novelive/no-status-dot',
	'novelive/no-transition-all',
	'novelive/no-kit-ipc',
	'CssSyntaxError',
])

// Each legacy file gets only its existing count per rule, not a blanket exemption.
export function checkAllowlist(violations, entries) {
	const remaining = new Map()
	for (const [file, { task, rules }] of Object.entries(entries)) {
		if (
			!Number.isSafeInteger(task) ||
			task < 1 ||
			Object.keys(rules).length === 0
		) {
			throw new Error(`Invalid design guard allowlist entry: ${file}`)
		}
		for (const [rule, count] of Object.entries(rules)) {
			if (permanentRules.has(rule) || !Number.isSafeInteger(count) || count < 1) {
				throw new Error(`Invalid design guard allowance: ${file} (${rule})`)
			}
			remaining.set(`${file} ${rule}`, count)
		}
	}
	const rejected = violations.filter(({ file, rule }) => {
		const key = `${file} ${rule}`
		const count = remaining.get(key)
		if (count === undefined) return true
		if (count === 1) remaining.delete(key)
		else remaining.set(key, count - 1)
		return false
	})
	return { rejected, stale: [...remaining] }
}

export function defaultJsxFiles() {
	return globSync(
		[
			`${uiRoot}/main.tsx`,
			`${uiRoot}/{${[...surfaces, 'dev'].join(',')}}/**/*.{ts,tsx,jsx}`,
			`${uiRoot}/kit/**/*.{ts,tsx}`,
		],
		{ cwd: root },
	)
}

export async function collectViolations(files = []) {
	const cssFiles = files.length
		? files.filter((file) => file.endsWith('.css'))
		: [`${uiRoot}/**/*.css`]
	const jsxFiles = files.length
		? files.filter((file) => /\.[jt]sx?$/.test(file))
		: defaultJsxFiles()
	const violations = []
	if (cssFiles.length) {
		const { results } = await stylelint.lint({
			files: cssFiles,
			cwd: root,
			configFile: path.join(root, 'stylelint.config.mjs'),
			ignoreDisables: true,
		})
		for (const { source, warnings, invalidOptionWarnings, deprecations } of results) {
			const file = path.relative(root, source).split(path.sep).join('/')
			for (const { line, column, rule, text } of warnings) {
				violations.push({ file, line, column, rule, message: text })
			}
			for (const { text } of [...invalidOptionWarnings, ...deprecations]) {
				throw new Error(text)
			}
		}
	}
	for (const file of jsxFiles) {
		const absolute = path.resolve(root, file)
		const relative = path.relative(root, absolute).split(path.sep).join('/')
		const text = readFileSync(absolute, 'utf8')
		if (kitFile.test(relative)) {
			violations.push(...kitIpcViolations(relative, text))
		}
		violations.push(...jsxViolations(relative, text))
		if (importGuardFile.test(relative)) {
			violations.push(...kitImportViolations(relative, text))
		}
	}
	return violations
}

async function main(files) {
	const violations = await collectViolations(files)
	const entries = files.length
		? {}
		: JSON.parse(
				readFileSync(new URL('./design-guard-allowlist.json', import.meta.url), 'utf8'),
			)
	const { rejected, stale } = checkAllowlist(violations, entries)
	for (const { file, line, column, rule, message } of rejected) {
		console.error(`${file}:${line}:${column}: ${rule}: ${message}`)
	}
	for (const [key, count] of stale) {
		console.error(`Stale design guard allowance: ${key} (${count} unused); prune the allowlist`)
	}
	if (rejected.length || stale.length) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	await main(process.argv.slice(2))
}
