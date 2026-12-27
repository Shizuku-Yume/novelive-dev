import sharp from 'sharp'

export type DomainAssetErrorCode =
	| 'invalid_image'
	| 'candidate_not_found'
	| 'candidate_closed'
	| 'candidate_stale'
	| 'asset_not_found'
	| 'file_missing'

export class DomainAssetError extends Error {
	readonly code: DomainAssetErrorCode
	readonly target?: string

	constructor(code: DomainAssetErrorCode, message: string, target?: string) {
		super(message)
		this.name = 'DomainAssetError'
		this.code = code
		this.target = target
	}
}

export interface WebpConversionResult {
	buffer: Buffer
	width: number
	height: number
	format: 'webp'
}

export function generatePlaceholderWebp(
	kind: 'character' | 'location' | 'cg',
): Promise<Buffer> {
	const portrait = kind === 'character'
	const width = portrait ? 1024 : 1920
	const height = portrait ? 1536 : 1080
	const icon =
		kind === 'character'
			? '<circle cy="-31" r="23"/><path d="M-46 36a46 46 0 0192 0z"/>'
			: kind === 'location'
				? '<path d="M-56 36l38-58 22 28 18-21 34 51z"/><circle cx="30" cy="-32" r="10"/>'
				: '<path d="M-52-37h104v74H-52z"/><path d="M-14-19l35 19-35 19z" fill="#5b5b5b"/>'
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="${portrait ? 80 : 0}" y="${portrait ? 80 : 0}" width="${width - (portrait ? 160 : 0)}" height="${height - (portrait ? 160 : 0)}" fill="#5b5b5b" rx="${portrait ? 40 : 0}"/><g transform="translate(${width / 2} ${height / 2 - 45})" fill="#ddd">${icon}</g><text x="50%" y="${height / 2 + 82}" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, Source Han Sans SC, WenQuanYi Micro Hei, sans-serif" font-size="52" fill="#eee">需要处理</text></svg>`
	return sharp(Buffer.from(svg)).webp({ quality: 90 }).toBuffer()
}

const MAX_INPUT_PIXELS = 64_000_000

export async function convertToStandardWebp(
	input: Uint8Array,
): Promise<WebpConversionResult> {
	if (input.byteLength === 0) {
		throw new DomainAssetError('invalid_image', 'Image input is empty')
	}
	const source = Buffer.from(input)
	try {
		const meta = await sharp(source, {
			limitInputPixels: MAX_INPUT_PIXELS,
		}).metadata()
		if (!meta.width || !meta.height || !meta.format) {
			throw new DomainAssetError(
				'invalid_image',
				'Image input is missing valid dimensions or format metadata',
			)
		}
		const { data, info } = await sharp(source, {
			limitInputPixels: MAX_INPUT_PIXELS,
		})
			.rotate()
			.webp({ quality: 90 })
			.toBuffer({ resolveWithObject: true })

		if (!info.width || !info.height) {
			throw new DomainAssetError(
				'invalid_image',
				'Converted WebP image has invalid dimensions',
			)
		}

		return {
			buffer: data,
			width: info.width,
			height: info.height,
			format: 'webp',
		}
	} catch (error) {
		if (error instanceof DomainAssetError) throw error
		const detail = error instanceof Error ? error.message : String(error)
		throw new DomainAssetError(
			'invalid_image',
			`Failed to decode or convert image to WebP: ${detail}`,
		)
	}
}
