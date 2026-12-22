import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { existing } from '../../fs-error'
import { writeProjectFileAtomic } from '../project'

/**
 * 一部作品的走法和改写缓存。工程的放在工程里；作品包的放在应用数据里，
 * 更新或卸载作品包都不会丢。
 */
export class StoryShelf {
	private readonly directory: string

	constructor(
		private readonly root: string,
		workId: string,
	) {
		this.directory = `stories/${workId}`
	}

	async read<T>(name: string): Promise<T | undefined> {
		const text = await existing(() =>
			readFile(join(this.root, this.directory, name), 'utf8'),
		)
		return text === undefined ? undefined : JSON.parse(text)
	}

	write(name: string, value: unknown, signal?: AbortSignal) {
		return writeProjectFileAtomic(
			this.root,
			`${this.directory}/${name}`,
			JSON.stringify(value),
			{ signal },
		)
	}

	async names() {
		return (
			(await existing(() => readdir(join(this.root, this.directory)))) ?? []
		)
	}

	remove(name: string) {
		return rm(join(this.root, this.directory, name), { force: true })
	}
}
