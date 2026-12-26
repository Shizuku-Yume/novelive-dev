import { formatVersion } from '@novelive/format/model'
import {
	compileScript,
	parseScript,
	withExtraSpeakers,
} from '@novelive/format/script'
import type { SampleResult } from '../../contract/sample'
import { plannedAssetName, resolveInheritedAssetRegistry } from '../assets'
import { resolveInheritedBible } from '../bible'
import type { DomainProject } from '../project'
import type { SampleSource } from './source'

export async function playback(
	project: DomainProject,
	source: SampleSource,
	script: string,
	paragraphIds: string[],
): Promise<SampleResult['playback'] | undefined> {
	const { workId, volumeId, chapterId, title } = source.chapter
	const scope = { level: 'work' as const, workId, volumeId }
	const [{ registry }, bible] = await Promise.all([
		resolveInheritedAssetRegistry(project, scope),
		resolveInheritedBible(project, scope),
	])
	const customMarks = Object.keys(source.customMarks)
	const { scenes } = parseScript(script, { customMarks })
	const speakerNames = withExtraSpeakers(
		Object.fromEntries(bible.character.map((c) => [c.id, c.name])),
		scenes,
		(id) => plannedAssetName(project, workId, id),
	)
	const speakers = Object.keys(speakerNames)
	const compiled = compileScript(script, {
		paragraphIds,
		assets: registry.entries,
		speakers,
		customMarks,
	})
	if (
		!compiled.ok ||
		compiled.diagnostics.some((d) => d.code === 'W_SOURCE_COVERAGE') ||
		!compiled.scenes.some((s) =>
			s.beats.some(
				(b) =>
					b.line?.type === 'text' &&
					b.line.content.some(
						(part) => part.type === 'text' && part.text.trim(),
					),
			),
		)
	)
		return
	const used = new Set<string>()
	for (const scene of compiled.scenes)
		for (const beat of scene.beats)
			for (const action of beat.actions)
				for (const asset of action.assets) used.add(asset.id)
	return {
		linked: false,
		chapters: [
			{ chapterId, title, playable: true, published: false, progress: '' },
		],
		chapter: {
			formatVersion,
			chapterId,
			title,
			paragraphIds,
			sceneIds: compiled.scenes.map((s) => s.scene.id as string),
			cg: [],
		},
		script,
		speakers,
		speakerNames,
		customMarks: source.customMarks,
		registry: {
			formatVersion,
			entries: registry.entries.filter((e) => used.has(e.id)),
		},
	}
}
