import type { ModelSlot } from '@novelive/creator/contract'
import { msg } from '../../../i18n'

export const coreSlotLabels: Record<ModelSlot, string> = {
	fast: msg('快速模型'),
	main: msg('主模型'),
	writing: msg('写作模型'),
	visual: msg('视觉模型'),
	image: msg('图片模型'),
}
