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
		'为保证逐轮截图字节级可复现，截图瞬间用 stylesheet 隐藏了以下挥发元素',
		'（visibility 保留布局，元素位置仍在）：会话时间线的墙钟时间戳、设置页',
		'离线模型服务器的随机端口接口地址、按随机 workId 哈希取色的渐变占位封面',
		'（真实主视觉图不隐藏）、滚动后才出现且安定态本就透明的悬浮滚动条滑块，',
		'以及万一家目录折叠失效时露出的临时路径文本。',
		'',
		'| 新图 | 0.2.0 基准 | 备注 |',
		'| --- | --- | --- |',
		'',
	].join('\n')
	await writeFile(join(shotsDir, 'index.md'), header)
}
