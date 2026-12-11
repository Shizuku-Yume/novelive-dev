import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import stylelint from 'stylelint'
import ts from 'typescript'

const root = path.resolve(import.meta.dirname, '..')
const uiRoot = 'packages/ui/src'
const surfaces = ['features', 'pages', 'shell']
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
		if (ts.isBindingElement(element)) collectBindingNames(element.name, bindings)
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

const unverifiableStyleMessage =
	'Cannot verify the inline "style" expression; move it to a stylesheet'

// Check properties written in a JSX style expression without evaluating
// application code. `report` receives a node and a message for every forbidden
// property, and — when `strict` (DOM elements, whose style is always CSS) — for
// every part of the expression that cannot be proven free of forbidden
// properties. Component `style` props may carry domain objects, so their
// unverifiable expressions are not reported.
function styleProperties(expression, scopes, strict, report, seen = new Set()) {
	const value = unwrap(expression)
	if (isHarmlessLiteral(value)) return
	if (ts.isObjectLiteralExpression(value)) {
		for (const property of value.properties) {
			if (ts.isSpreadAssignment(property)) {
				styleProperties(property.expression, scopes, strict, report, seen)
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
				if (inlineStyleProperty.test(name.text)) {
					report(name, `Move inline "${name.text}" styling to a stylesheet`)
				}
			} else if (strict) {
				report(propName, unverifiableStyleMessage)
			}
		}
	} else if (ts.isConditionalExpression(value)) {
		styleProperties(value.whenTrue, scopes, strict, report, seen)
		styleProperties(value.whenFalse, scopes, strict, report, seen)
	} else if (ts.isBinaryExpression(value)) {
		switch (value.operatorToken.kind) {
			case ts.SyntaxKind.AmpersandAmpersandToken:
				styleProperties(value.right, scopes, strict, report, seen)
				break
			case ts.SyntaxKind.BarBarToken:
			case ts.SyntaxKind.QuestionQuestionToken:
				styleProperties(value.left, scopes, strict, report, seen)
				styleProperties(value.right, scopes, strict, report, seen)
				break
		}
	} else if (ts.isIdentifier(value)) {
		let binding
		for (let i = scopes.length - 1; i >= 0 && binding === undefined; i--) {
			if (scopes[i].has(value.text)) binding = scopes[i].get(value.text)
		}
		if (binding && !seen.has(binding)) {
			seen.add(binding)
			const target = unwrap(binding)
			if (isHarmlessLiteral(target)) return
			if (isResolvableExpression(target)) {
				styleProperties(target, scopes, strict, report, seen)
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
	function report(node, rule, message) {
		const { line, character } = source.getLineAndCharacterOfPosition(
			node.getStart(source),
		)
		violations.push({ file, line: line + 1, column: character + 1, rule, message })
	}
	function checkStyle(expression, tag) {
		// Only DOM elements take CSSStyleDeclaration; a component's `style` prop
		// may carry a domain object, so unverifiable expressions are skipped there.
		const strict = /^[a-z]/.test(tag)
		styleProperties(expression, scopes, strict, (node, message) =>
			report(node, 'novelive/no-inline-ui-style', message),
		)
	}
	function visit(node) {
		const bindings = scopeBindings(node)
		if (bindings) scopes.push(bindings)
		if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
			const tag = node.tagName.getText(source)
			if (
				nativeControls.has(tag) &&
				!(tag === 'input' && isHiddenFileInput(node.attributes.properties))
			) {
				report(
					node.tagName,
					'novelive/no-native-ui-control',
					`Use a shared UI primitive instead of <${tag}>`,
				)
			}
		} else if (ts.isJsxAttribute(node) && node.name.getText(source) === 'style') {
			const value = attributeValue(node)
			if (value) checkStyle(value, node.parent.parent.tagName.getText(source))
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
					if (text === 'style') {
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

const permanentRules = new Set([
	'novelive/no-font-weight-600',
	'novelive/no-native-scrollbar',
	'novelive/no-pill-radius-full',
	'novelive/no-status-dot',
	'novelive/no-transition-all',
	'CssSyntaxError',
])

// Each legacy file gets only its existing count per rule, not a blanket exemption.
export function checkAllowlist(violations, entries) {
	const remaining = new Map()
	for (const [file, { task, rules }] of Object.entries(entries)) {
		if (![16, 17, 18, 19].includes(task) || Object.keys(rules).length === 0) {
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

export async function collectViolations(files = []) {
	const cssFiles = files.length
		? files.filter((file) => file.endsWith('.css'))
		: [`${uiRoot}/**/*.css`]
	const jsxFiles = files.length
		? files.filter((file) => /\.[jt]sx$/.test(file))
		: globSync(surfaces.map((dir) => `${uiRoot}/${dir}/**/*.{tsx,jsx}`), {
				cwd: root,
			})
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
		violations.push(...jsxViolations(relative, readFileSync(absolute, 'utf8')))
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
