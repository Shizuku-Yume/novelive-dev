# 01: 真实长篇连续生产

**Effort:** long-run
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/crew/workflow/
**Read first:** .workflow/specs/long-run.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf

- [x] 新工程一次导入，连续制作八至十个自然章。记录每章成功状态和未完原因，核对请求与预算；触顶停止出图，不用假图。
- [x] 保留可复查的正式发布、重启和末章播放记录，缺测明确标出。

## Progress

- 阶段检查点：全新公版长篇 [The Diary of a Nobody](https://www.gutenberg.org/ebooks/1026) 第 I–X 章，17,591 词，原章节和正文已核对。十章均已交付写作、审稿和导演调度，但绘制关闭后 `chapter_publish` 均失败，0/10 已发布；不能当作完成。97 个文本请求，3/30 张图（主视觉、夫妇立绘），无在途或未知。两处背景和儿子立绘仍待绘。
- 下一步：14:33 后从 `.workflow/evidence/next/L/projects/Diary/` 原工程续跑。先看 `checkpoint.json`、`delivery.json` 和 UI 的发布失败原因；按真实需要补齐已登记且缺少的几张图，恢复同一本书的发布，不要重写十章。沿用 `next/relay/next.sqlite` 预占账本和 L 入口，不另开 30 张。最后实际重读第十章。

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- 临时桌面和中转均已关闭。恢复工作只连接隔离目录，重新读取已有工程与同一计量账本，不把端口或连接凭据写进仓库。保留 `next/L/` 下的统计与操作脚本供续跑。
- Check after: `pnpm test tests/unit/v8/k7-workflow.test.ts` 通过。
- Review: pass (base 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf, reviewer oracle)

## Findings

1892 年公版《The Diary of a Nobody》前十自然章，96,342 字符、92 场；初跑 97 次文字、3 张图。原工程一次全部重试，1.617 秒十章全部发布；原文、剧本、版本和账本不变，观察约 170 秒无新增生成。重启逐章进入，末章读至全书完。正式导出 92 场哈希与来源相同；起居室、门前和卢平待绘，合计 24 项章节占位。
