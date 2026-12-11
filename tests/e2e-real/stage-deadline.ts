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
}
