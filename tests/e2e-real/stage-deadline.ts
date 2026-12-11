export class StageDeadline {
	private readonly expires: number

	constructor(
		readonly name: string,
		timeout: number,
	) {
		this.expires = performance.now() + timeout
	}

	get expired() {
		return performance.now() >= this.expires
	}

	remaining(cap = Number.POSITIVE_INFINITY) {
		const ms = this.expires - performance.now()
		if (ms <= 0) throw new Error(`${this.name} 阶段超时。`)
		return Math.min(Math.ceil(ms), cap)
	}

	options(cap = 15_000) {
		return { timeout: this.remaining(cap) }
	}
	page<T extends object>(target: T): T {
		const actions = new Set([
			'click',
			'dblclick',
			'fill',
			'press',
			'pressSequentially',
			'type',
			'check',
			'uncheck',
			'selectOption',
			'setInputFiles',
			'focus',
			'hover',
			'scrollIntoViewIfNeeded',
			'keyboard',
		])
		return new Proxy(target, {
			get: (object, property) => {
				const value = Reflect.get(object, property, object)
				if (typeof value === 'function') {
					return (...args: unknown[]) => {
						const remaining = this.remaining()
						if (actions.has(String(property))) {
							const last = args.at(-1)
							const options =
								last && typeof last === 'object'
									? (last as Record<string, unknown>)
									: {}
							if (args.length && last === options)
								args[args.length - 1] = {
									...options,
									timeout: Math.min(
										Number(options.timeout ?? remaining),
										remaining,
									),
								}
							else args.push({ timeout: remaining })
						}
						const result = Reflect.apply(value, object, args)
						return result && typeof result === 'object'
							? this.page(result)
							: result
					}
				}
				return value && typeof value === 'object' ? this.page(value) : value
			},
		})
	}
}
