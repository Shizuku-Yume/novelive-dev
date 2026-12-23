import { access, readdir, readFile, rm } from 'node:fs/promises'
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
		readonly root: string,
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

	/** 玩家让画的插图：和走法放在一起，跟着作品走。 */
	async savePicture(id: string, bytes: Uint8Array) {
		await writeProjectFileAtomic(this.root, this.pictureFile(id), bytes)
		return this.pictureFile(id)
	}

	pictureFile(id: string) {
		return `${this.directory}/${id}.webp`
	}

	/** 玩家走到书里没画过的地方时补的背景：编号 → 时间与地点。 */
	async places() {
		return (await this.read<Record<string, string>>('places.json')) ?? {}
	}

	async addPlace(id: string, where: string) {
		await this.write('places.json', { ...(await this.places()), [id]: where })
	}

	async pictures() {
		return (await this.names()).flatMap((name) =>
			/^story-[0-9a-f-]{36}\.webp$/.test(name) ? name.slice(0, -5) : [],
		)
	}

	exists(path: string) {
		return access(join(this.root, path)).then(
			() => true,
			() => false,
		)
	}

	readFile(path: string) {
		return readFile(join(this.root, path))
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
