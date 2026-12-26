import { DOMAdapter, Texture } from 'pixi.js'
import type { StageState } from '../contract/stage'

// AssetWindow replaces the Texture on a hot reload, even if the asset id is unchanged.
const tones = new WeakMap<Texture, number>()

function sampleTone(texture: Texture) {
	const width = 32
	const height = 18
	const context = DOMAdapter.get().createCanvas(width, height).getContext('2d')
	if (!context) return 0xffffff
	context.drawImage(texture.source.resource, 0, 0, width, height)
	let data: Uint8ClampedArray
	try {
		data = context.getImageData(0, 0, width, height).data
	} catch (error) {
		// A cross-origin image may display but disallow pixel readback.
		if (error instanceof DOMException && error.name === 'SecurityError')
			return 0xffffff
		throw error
	}
	let r = 0
	let g = 0
	let b = 0
	let weight = 0
	for (let i = 0; i < data.length; i += 4) {
		const alpha = data[i + 3]
		r += data[i] * alpha
		g += data[i + 1] * alpha
		b += data[i + 2] * alpha
		weight += alpha
	}
	if (!weight) return 0xffffff
	r /= weight
	g /= weight
	b /= weight
	// Preserve facial contrast: at most 15% exposure loss and 8% colour separation.
	// A bright neutral scene leaves the illustration exactly as drawn.
	const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
	const exposure = 255 - 38 * Math.max(0, 1 - luma / 160)
	const peak = Math.max(r, g, b)
	const channel = (value: number) =>
		Math.round(exposure - Math.min(20, (peak - value) * 0.32))
	return (channel(r) << 16) | (channel(g) << 8) | channel(b)
}

/** Multiplicative RGB for the portrait container only; white leaves it unchanged. */
export function portraitTint(
	background: Texture | null | undefined,
	state: Pick<StageState, 'cg' | 'foreground'>,
) {
	if (
		state.cg ||
		state.foreground ||
		!background ||
		background === Texture.EMPTY ||
		background.destroyed ||
		!background.source.resource
	)
		return 0xffffff
	const cached = tones.get(background)
	if (cached !== undefined) return cached
	const tint = sampleTone(background)
	tones.set(background, tint)
	return tint
}
