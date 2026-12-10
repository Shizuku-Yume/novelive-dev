import {
	BookOpen,
	Clock,
	Eye,
	Handshake,
	Image,
	Languages,
	ListTree,
	type LucideIcon,
	Mountain,
	Palette,
	Users,
} from 'lucide-react'
import { msg } from '../../i18n'

/* 设定集与资产总台分类元数据：覆盖非剧本/非分镜的全部作品知识与视觉资产。 */

export const categories = [
	['characters', msg('角色')],
	['locations', msg('地点')],
	['cgs', msg('CG 与插图')],
	['styles', msg('画风')],
	['relations', msg('关系')],
	['timeline', msg('时间线')],
	['foreshadowing', msg('伏笔')],
	['outline', msg('剧情骨架')],
	['glossary', msg('世界观与术语')],
	['sources', msg('原文参考')],
] as const
export type CategoryKey = (typeof categories)[number][0]

export const bibleEntryCategories = [
	'characters',
	'locations',
	'styles',
	'relations',
	'timeline',
	'foreshadowing',
	'glossary',
] as const
export type BibleEntryCategoryKey = (typeof bibleEntryCategories)[number]

export function isBibleEntryCategory(
	key: CategoryKey,
): key is BibleEntryCategoryKey {
	return (bibleEntryCategories as readonly string[]).includes(key)
}

export const icons: Record<CategoryKey, LucideIcon> = {
	characters: Users,
	locations: Mountain,
	cgs: Image,
	styles: Palette,
	relations: Handshake,
	timeline: Clock,
	foreshadowing: Eye,
	outline: ListTree,
	glossary: Languages,
	sources: BookOpen,
}
