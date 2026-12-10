export class KeyedSerialLock {
	private readonly queues = new Map<string, Promise<void>>()

	isLocked(key: string): boolean {
		return this.queues.has(key)
	}

	async withLock<T>(key: string, fn: () => Promise<T> | T): Promise<T> {
		const previous = this.queues.get(key) ?? Promise.resolve()
		const { promise: current, resolve: release } = Promise.withResolvers<void>()
		const tail = previous.then(
			() => current,
			() => current,
		)
		this.queues.set(key, tail)

		await previous
		try {
			return await fn()
		} finally {
			release()
			if (this.queues.get(key) === tail) {
				this.queues.delete(key)
			}
		}
	}
}
