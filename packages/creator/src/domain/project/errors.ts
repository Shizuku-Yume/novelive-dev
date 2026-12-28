import type { BackupErrorCode } from '../../contract/project'

export class ProjectBackupError extends Error {
	readonly code: BackupErrorCode

	constructor(path: string, cause: unknown) {
		super(`Cannot back up ${path} before upgrade`, { cause })
		this.name = 'ProjectBackupError'
		// SQLite's primary result code is the low byte of an extended code.
		const sqlite =
			cause instanceof Error && 'errcode' in cause
				? Number(cause.errcode) & 0xff
				: undefined
		if (isFsError(cause, 'ENOSPC', 'EDQUOT') || sqlite === 13)
			this.code = 'backup_space'
		else if (isFsError(cause, 'EACCES', 'EPERM', 'EROFS') || sqlite === 8)
			this.code = 'backup_permission'
		else this.code = 'backup_io'
	}
}

export type DomainProjectErrorCode =
	| 'unsupported_database'
	| 'path_escape'
	| 'invalid_document'
	| 'not_found'
	| 'conflict'
	| 'invalid_attachment'

export class DomainProjectError extends Error {
	readonly code: DomainProjectErrorCode
	readonly target?: string

	constructor(
		code: DomainProjectErrorCode,
		message: string,
		target?: string,
		options?: ErrorOptions,
	) {
		super(message, options)
		this.name = 'DomainProjectError'
		this.code = code
		this.target = target
	}
}

export function isFsError(
	error: unknown,
	code: string,
	...moreCodes: string[]
): error is NodeJS.ErrnoException {
	if (!(error instanceof Error) || !('code' in error)) return false
	const errCode = String(error.code)
	return errCode === code || moreCodes.includes(errCode)
}
