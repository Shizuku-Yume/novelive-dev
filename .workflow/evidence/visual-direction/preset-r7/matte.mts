// Mattes the white-background round 7 sprites with the production local
// matting (u2netp) to check edge quality. Run: pnpm exec tsx .workflow/evidence/visual-direction/preset-r7/matte.mts
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { removeBackground } from '../../../../packages/creator/src/pipeline/art/background'
const d = import.meta.dirname
for (const id of ['opaque-linxia-1', 'opaque-linxia-2', 'opaque-gaoyan-1', 'opaque-gaoyan-2'])
	await writeFile(join(d, 'matted', `${id}.png`), await removeBackground(await readFile(join(d, 'images', `${id}.png`))))
console.log('ok')
