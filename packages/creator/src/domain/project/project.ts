import { randomUUID } from 'node:crypto'
import {
	access,
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	writeFile,
} from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { compile, type Schema, type Validator } from '@earendil-works/pi-schema'
import {
	formatVersion,
	type ProjectDocument,
	projectFiles,
	type Series,
	workSchema,
} from '@novelive/format/model'
import { assertProjectPathContained } from './containment'
import { openDomainDatabase } from './database'
import { DomainProjectError, isFsError } from './errors'
import { KeyedSerialLock } from './locks'
import { ProjectStore } from './store'

const validatorCache = new WeakMap<Schema<unknown>, Validator<unknown>>()

function validateDocument<T>(file: ProjectDocument<T>, input: unknown): T {
	if (input && typeof input === 'object') {
		if (
			'formatVersion' in input &&
			typeof input.formatVersion === 'number' &&
			input.formatVersion > formatVersion
		) {
			throw new DomainProjectError(
				'invalid_document',
				`Unsupported formatVersion ${input.formatVersion} in ${file.path}`,
				file.path,
			)
		}
		if (
			file.schema === workSchema &&
			'minReaderVersion' in input &&
			typeof input.minReaderVersion === 'number' &&
			input.minReaderVersion > formatVersion
		) {
			throw new DomainProjectError(
				'invalid_document',
				`Unsupported minReaderVersion ${input.minReaderVersion} in ${file.path}`,
				file.path,
			)
		}
	}
	let validator = validatorCache.get(file.schema as Schema<unknown>)
	if (!validator) {
		validator = compile(file.schema as Schema<unknown>)
		validatorCache.set(file.schema as Schema<unknown>, validator)
	}
	const result = validator.validate(input)
	if (!result.ok) {
		throw new DomainProjectError(
			'invalid_document',
			`Invalid document ${file.path}: ${JSON.stringify(result.errors)}`,
			file.path,
		)
	}
	return result.value as T
}

export class DomainProject {
	readonly store: ProjectStore
	readonly locks: KeyedSerialLock
	private closed = false

	private constructor(
		readonly root: string,
		readonly database: DatabaseSync,
	) {
		this.store = new ProjectStore(database)
		this.locks = new KeyedSerialLock()
	}

	static async create(
		directory: string,
		series: Series,
	): Promise<DomainProject> {
		const root = resolve(directory)
		validateDocument(projectFiles.series, series)
		await mkdir(root)
		try {
			const database = openDomainDatabase(
				join(root, projectFiles.database),
				true,
			)
			const project = new DomainProject(root, database)
			try {
				await project.write(projectFiles.series, series)
				return project
			} catch (error) {
				project.close()
				throw error
			}
		} catch (error) {
			await rm(root, { recursive: true, force: true })
			throw error
		}
	}

	static async open(directory: string): Promise<DomainProject> {
		const root = resolve(directory)
		const seriesAbs = await assertProjectPathContained(
			root,
			projectFiles.series.path,
			'read',
		)
		const seriesRaw = await readFile(seriesAbs, 'utf8')
		let seriesJson: unknown
		try {
			seriesJson = JSON.parse(seriesRaw)
		} catch (cause) {
			throw new DomainProjectError(
				'invalid_document',
				`Invalid JSON in ${projectFiles.series.path}`,
				projectFiles.series.path,
				{ cause },
			)
		}
		validateDocument(projectFiles.series, seriesJson)

		const dbPath = join(root, projectFiles.database)
		const database = openDomainDatabase(dbPath, false)
		return new DomainProject(root, database)
	}

	async read<T>(file: ProjectDocument<T>): Promise<T> {
		const raw = await this.readFile(file.path)
		let parsed: unknown
		try {
			parsed = JSON.parse(raw.toString('utf8'))
		} catch (cause) {
			throw new DomainProjectError(
				'invalid_document',
				`Invalid JSON in ${file.path}`,
				file.path,
				{ cause },
			)
		}
		return validateDocument(file, parsed)
	}

	async readOptional<T>(file: ProjectDocument<T>): Promise<T | undefined> {
		try {
			return await this.read(file)
		} catch (error) {
			if (isFsError(error, 'ENOENT')) return undefined
			throw error
		}
	}

	async write<T>(
		file: ProjectDocument<T>,
		value: NoInfer<T>,
		signal?: AbortSignal,
	): Promise<void> {
		const json = JSON.stringify(value, null, '\t')
		validateDocument(file, JSON.parse(json))
		await this.writeFile(file.path, `${json}\n`, signal)
	}

	async withFileRollback<T>(
		signal: AbortSignal | undefined,
		apply: (
			files: Pick<DomainProject, 'write' | 'writeFile' | 'removeFile'>,
		) => Promise<T>,
	): Promise<T> {
		const undo: Array<{ path: string; previous?: Buffer }> = []
		const change = async (path: string, mutate: () => Promise<void>) => {
			let previous: Buffer | undefined
			try {
				previous = await this.readFile(path)
			} catch (error) {
				if (!isFsError(error, 'ENOENT')) throw error
			}
			signal?.throwIfAborted()
			await mutate()
			undo.push({ path, previous })
			signal?.throwIfAborted()
		}
		try {
			signal?.throwIfAborted()
			return await apply({
				write: (doc, value) =>
					change(doc.path, () => this.write(doc, value, signal)),
				writeFile: (path, value) =>
					change(path, () => this.writeFile(path, value, signal)),
				removeFile: (path) =>
					change(path, () => this.removeFile(path, { signal })),
			})
		} catch (error) {
			for (const { path, previous } of undo.reverse()) {
				if (previous === undefined) await this.removeFile(path)
				else await this.writeFile(path, previous)
			}
			throw error
		}
	}

	async readFile(relative: string): Promise<Buffer> {
		const abs = await assertProjectPathContained(this.root, relative, 'read')
		return readFile(abs)
	}

	async writeFile(
		relative: string,
		value: string | Uint8Array,
		signal?: AbortSignal,
	): Promise<void> {
		signal?.throwIfAborted()
		const abs = await assertProjectPathContained(this.root, relative, 'write')
		const parent = dirname(abs)
		await mkdir(parent, { recursive: true })
		signal?.throwIfAborted()
		const temporary = join(parent, `.${randomUUID()}.tmp`)
		try {
			await writeFile(temporary, value, { flag: 'wx', signal })
			signal?.throwIfAborted()
			await rename(temporary, abs)
		} catch (error) {
			await rm(temporary, { force: true })
			throw error
		}
	}

	async listDirectory(relative: string): Promise<string[]> {
		const abs = await assertProjectPathContained(this.root, relative, 'read')
		return readdir(abs)
	}

	async removeFile(
		relative: string,
		options?: { recursive?: boolean; signal?: AbortSignal },
	): Promise<void> {
		options?.signal?.throwIfAborted()
		const abs = await assertProjectPathContained(this.root, relative, 'write')
		options?.signal?.throwIfAborted()
		await rm(abs, {
			force: true,
			recursive: options?.recursive ?? false,
		})
	}

	async exists(relative: string): Promise<boolean> {
		const abs = await assertProjectPathContained(this.root, relative, 'read')
		try {
			await access(abs)
			return true
		} catch (error) {
			if (isFsError(error, 'ENOENT')) return false
			throw error
		}
	}

	close(): void {
		if (this.closed) return
		this.closed = true
		this.database.close()
	}

	[Symbol.dispose](): void {
		this.close()
	}
}
