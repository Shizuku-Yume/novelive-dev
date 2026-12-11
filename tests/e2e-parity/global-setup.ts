import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * 整轮运行开始前重置 index.md：截图测试按声明顺序（即界面顺序）追加行，
 * workers=1 且不重试，全量跑完得到 38 张 PNG + 行序稳定的 index.md。
 */
export default async function globalSetup(): Promise<void> {
	const shotsDir = process.env.NL_SHOTS_DIR
	if (!shotsDir) {
		throw new Error('NL_SHOTS_DIR 未设置：并排截图必须指定输出目录')
	}
	await mkdir(shotsDir, { recursive: true })
	const header = [
		'# 新版与 0.2.0 并排截图索引',
		'',
		'每行一张新截图：新图路径 | 0.2.0 基准路径 | 备注。',
		'基准目录：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/`；',
		'0.2.0 没有对应页的界面标注「无基准，按 DESIGN.md」。',
		'',
		'| 新图 | 0.2.0 基准 | 备注 |',
		'| --- | --- | --- |',
		'',
	].join('\n')
	await writeFile(join(shotsDir, 'index.md'), header)
}
