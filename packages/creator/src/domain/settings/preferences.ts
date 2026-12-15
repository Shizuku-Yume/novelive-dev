import { createHash } from 'node:crypto'
import { defaultWorkSettings, type Work } from '@novelive/format/model'
import type {
	ProductionRole,
	RoleModelBinding,
	WriterSettings,
} from '../../contract/config-schema'
import type { CreationDefaults, RolePreference } from '../../contract/settings'
import type { CrewRole, DomainProject } from '../project'

export interface Preferences {
	settingsRevision?: number
	settingOverrides?: CreationDefaults
	memberModelOverrides?: Partial<Record<ProductionRole, RoleModelBinding>>
	memberFastModelOverrides?: Partial<Record<ProductionRole, RoleModelBinding>>
	roleOverrides?: Partial<Record<CrewRole, RolePreference>>
	writerOverride?: WriterSettings
	writerPresetId?: string
}
export function preferences(
	project: DomainProject,
	workId: string,
): Preferences {
	return project.store.getWork(workId)?.metadata ?? {}
}
export function writePreferences(
	project: DomainProject,
	workId: string,
	patch: Preferences,
) {
	const work = project.store.getWork(workId)!
	const metadata = {
		...work.metadata,
		...patch,
		settingsRevision: (preferences(project, workId).settingsRevision ?? 0) + 1,
	}
	project.database
		.prepare(
			'UPDATE work SET metadata_json=?,revision=revision+1,updated_at=? WHERE work_id=?',
		)
		.run(JSON.stringify(metadata), Date.now(), workId)
	return metadata.settingsRevision
}
export function settingsRevision(
	prefs: Preferences,
	planRevision: string,
	global?: unknown,
) {
	return createHash('sha256')
		.update(
			JSON.stringify([
				prefs.settingsRevision ?? 0,
				prefs.memberModelOverrides,
				planRevision,
				global,
			]),
		)
		.digest('hex')
}
export function ensureRevision(expected: string, actual: string) {
	if (expected !== actual)
		throw {
			code: 'stale_revision',
			message: '作品设置已在别处修改，请刷新后重试。',
		}
}
export function effectiveWork(
	doc: Work,
	prefs: Preferences,
	defaults?: CreationDefaults,
): Work {
	if (prefs.settingOverrides === undefined && !defaults) return doc
	const {
		language,
		workflowPreset: _,
		batchingMode: __,
		...fields
	} = { ...defaults, ...prefs.settingOverrides }
	return {
		...doc,
		language: language ?? doc.language,
		settings: { ...defaultWorkSettings(), ...doc.settings, ...fields },
	}
}
export function rolePreference(
	global: RolePreference | undefined,
	local: RolePreference | undefined,
): RolePreference {
	return {
		...global,
		...local,
		toolPermissions: { ...global?.toolPermissions, ...local?.toolPermissions },
	}
}

type RoleDefaults = Partial<Record<CrewRole, RolePreference | undefined>>
const defaults = new WeakMap<DomainProject, RoleDefaults>()
export function bindRoleDefaults(
	project: DomainProject,
	roles: RoleDefaults | undefined,
) {
	if (roles) defaults.set(project, roles)
	else defaults.delete(project)
}
export function inheritedDuty(
	project: DomainProject,
	role: CrewRole,
	stepId: string,
) {
	return defaults
		.get(project)
		?.[role]?.responsibilities?.find((d) => d.stepId === stepId)
}
