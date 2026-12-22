import type { ImageContent } from '@earendil-works/pi-ai'
import sharp from 'sharp'
import { prepareLlmImage } from '../../../models'

const background = '#e5e5e5'

async function portraitPreview(bytes: Buffer) {
	const source = sharp(bytes)
	const { width, height, hasAlpha } = await source.metadata()
	const alpha = hasAlpha
		? await source.extractChannel('alpha').raw().toBuffer()
		: undefined
	let clear = 0
	if (alpha) {
		for (const opacity of alpha) if (opacity === 0) clear++
	}
	const prepared = await prepareLlmImage(bytes, {
		flattenAlpha: true,
		background,
	})
	const image: ImageContent = {
		type: 'image',
		mimeType: prepared.mimeType,
		data: prepared.bytes.toString('base64'),
	}
	const size = `${width}×${height}`
	const coverage = alpha
		? `全透明像素 ${clear}/${width * height}`
		: '无透明通道'
	return { image, size, alpha, facts: `${size}，${coverage}` }
}

export async function preparePortraitReview(candidate: Buffer, base?: Buffer) {
	const current = await portraitPreview(candidate)
	const images = [current.image]
	const notes = [
		`图 1 为本次候选，原图实测：${current.facts}。`,
		`背景是否透明已由程序逐像素检查。预览在透明处铺了浅灰底（${background}）只为方便看图，不要评价背景、底色或抠图边缘。`,
	]
	if (base) {
		const original = await portraitPreview(base)
		images.push(original.image)
		notes.push(`图 2 为本次使用的基准图，原图实测：${original.facts}。`)
		if (current.size === original.size && current.alpha && original.alpha) {
			let changed = 0
			for (let i = 0; i < current.alpha.length; i++) {
				if (current.alpha[i] !== original.alpha[i]) changed++
			}
			notes.push(`两图透明度不同的像素数：${changed}。`)
		}
	}
	return { images, note: notes.join('\n') }
}
