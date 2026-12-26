import type { StoryWorld } from '@novelive/creator/contract'
import { scoped } from '../../i18n'
import { knownName, type Run } from './run'

const t = scoped('story')
type Roles = StoryWorld['roles']

/** 名牌、立绘、人物栏共用同一时点的称呼，不从素材编号反查姓名。 */
export function publicName(run: Run, roles: Roles, id: string) {
	if (id === run.role.characterId) return run.role.name
	const name = knownName(run.state, id)
	if (name) return name
	const index = roles.findIndex((role) => role.characterId === id)
	return index < 0 ? t('陌生人') : t('来客{{number}}', { number: index + 1 })
}

/** 原作台词里明确报上姓名或当面叫人，才从这一句起换称呼。 */
export function disclosed(
	roles: Roles,
	run: Run,
	speaker: string | undefined,
	text: string,
) {
	if (!speaker || speaker === run.role.characterId) return
	let names: Record<string, string> | undefined
	for (const { characterId, name } of roles) {
		if (
			!name ||
			!text.includes(name) ||
			publicName(run, roles, characterId) === name
		)
			continue
		const before = text.slice(0, text.indexOf(name))
		const after = text.slice(before.length + name.length)
		if (
			characterId === speaker
				? /(?:我叫|我是|我的名字是|我名叫|叫我|my name is |i am |i'm )[\s…—]*$/iu.test(
						before,
					)
				: !before.trim() &&
					/^[，,！!、]/u.test(after) &&
					run.state.memo.present?.includes(characterId)
		) {
			names ??= {}
			names[characterId] = name
		}
	}
	return names
}

/** 开场提示、原作旁白、关系和建议行动都可能来自全书资料。 */
export function publicText(
	roles: Roles,
	text: string,
	run?: Run,
	revealed?: Record<string, string>,
) {
	for (const { characterId, name } of roles) {
		if (!name || !text.includes(name)) continue
		const label =
			revealed?.[characterId] ??
			(run ? publicName(run, roles, characterId) : t('陌生人'))
		if (label !== name) text = text.replaceAll(name, () => label)
	}
	return text
}
