import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCreatorLog } from '../../apps/desktop/src/main/creator-log'

let dir: string

beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'novelive-creator-log-'))
})

afterEach(async () => {
	await rm(dir, { recursive: true, force: true })
})

describe('createCreatorLog', () => {
	it('creates the parent directory and appends stdout/stderr chunks in order', async () => {
		const file = join(dir, 'logs', 'creator.log')
		const log = createCreatorLog({ file })
		log.write('out-1\n')
		log.write(Buffer.from('err-1\n'))
		log.write('out-2\n')
		await log.flush()
		expect(await readFile(file, 'utf8')).toBe('out-1\nerr-1\nout-2\n')
	})

	it('keeps appending to a log file left by a previous run', async () => {
		const file = join(dir, 'creator.log')
		await writeFile(file, 'earlier\n')
		const log = createCreatorLog({ file })
		log.write('later\n')
		await log.flush()
		expect(await readFile(file, 'utf8')).toBe('earlier\nlater\n')
	})

	it('rotates the current file aside once it exceeds maxBytes', async () => {
		const file = join(dir, 'creator.log')
		const log = createCreatorLog({ file, maxBytes: 6 })
		for (const chunk of ['a1\n', 'b2\n', 'c3\n']) log.write(chunk)
		await log.flush()
		expect(await readFile(file, 'utf8')).toBe('c3\n')
		expect(await readFile(`${file}.1`, 'utf8')).toBe('a1\nb2\n')
	})

	it('shifts numbered backups and drops files beyond the backup count', async () => {
		const file = join(dir, 'creator.log')
		const log = createCreatorLog({ file, maxBytes: 6, backups: 2 })
		for (const chunk of [
			'a1\n',
			'b2\n',
			'c3\n',
			'd4\n',
			'e5\n',
			'f6\n',
			'g7\n',
		])
			log.write(chunk)
		await log.flush()
		expect(await readdir(dir)).toEqual([
			'creator.log',
			'creator.log.1',
			'creator.log.2',
		])
		expect(await readFile(file, 'utf8')).toBe('g7\n')
		expect(await readFile(`${file}.1`, 'utf8')).toBe('e5\nf6\n')
		expect(await readFile(`${file}.2`, 'utf8')).toBe('c3\nd4\n')
	})

	it('rotates an oversized file left by a previous run before appending', async () => {
		const file = join(dir, 'creator.log')
		await writeFile(file, 'previous\n')
		const log = createCreatorLog({ file, maxBytes: 4 })
		log.write('next\n')
		await log.flush()
		expect(await readFile(file, 'utf8')).toBe('next\n')
		expect(await readFile(`${file}.1`, 'utf8')).toBe('previous\n')
	})
})
