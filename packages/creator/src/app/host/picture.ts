import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { ConfigStore } from '../../config'
import {
	imageRenderer,
	imageSize,
	resolveImageCapabilities,
} from '../../models'
import type { ReplayOptions } from '../../replay'
import { scopedUsage } from '../../usage'
import type { CrewAppDependencies } from '../handlers'

/** 故事里随手画的插图：直接请图片模型画，用量照样记在作品上。 */
export function createPictureRenderer(
	config: ConfigStore,
	strictReplayOptions: () => ReplayOptions | undefined,
): NonNullable<CrewAppDependencies['drawPicture']> {
	return async (project, workId, { prompt, references, signal }) => {
		const image = await config.resolveImageModel()
		if (!image.apiKey || !image.model.trim())
			throw { code: 'invalid_config', message: '还没有配置图片模型。' }
		const caps = resolveImageCapabilities(
			image.family,
			image.model,
			image.resolution,
		)
		const usage = scopedUsage(project.database, workId, randomUUID(), 'draw')
		const result = await imageRenderer(image, {
			signal,
			replay: strictReplayOptions(),
			confirmedTransientRetries: image.retries,
			onUncertainRetry: () => randomUUID(),
			onDispatch: () => usage.begin('draw', image.model, 'image', image),
		})(
			prompt,
			await Promise.all(
				references
					.slice(0, caps.referenceLimit)
					.map((bytes) => sharp(bytes).png().toBuffer()),
			),
			imageSize(caps, image.nativeMaxEdge, false),
			false,
		)
		if ('error' in result) throw result.error
		return result.bytes
	}
}
