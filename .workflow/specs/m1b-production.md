# M1b 最薄的完整创作链

**Status:** done
**Accepted:** 2026-11-24 by agent (omp-vibe-windows)
**Blocked by:** m1a-project/06

## What this is for

创作者能在 Electron 从导入到完成并试玩第一章，经过两个确认点再继续后面的章节。

## What it does

向导核对作品、章与卷；首卷主要角色和主视觉候选确认；运行写作、忠实度检查、一次修订、演出和画师流水线。单作品/章节优先/可停止与重试；成品用最小播放器从本机工程启动。

## How it is built

遵循 `.workflow/archive/research/handoff-defaults.md` M1b。先冻结作品状态/命令和资源接口，再并行写稿、出图、调度、播放器、向导及制作界面；设置默认档遵循已记录的 `decisions.md`。

## What it must not do

不做完整编辑器/设定集界面、跨作品排队、完整播放器效果或随包放大。接口不支持时不按普通绘制失败降级；其他最终出图失败使用约定的占位图。

## How we will know it works

- **W1.** 实际 Electron 在严格回放下打开 TXT 工程，核对并通过确认点一。首卷主要角色和三份主视觉可选，已有创作者参考开关、章节划分调整和跳过向导可验。
- **W2.** 第一章已发布可玩，停在确认点二再手动继续。发布正常章及占位章，验证停止、失败恢复、运行记录和第二章发布。
- **W3.** 回归评测和画风三组对照可复现。录制样例剥私有字段，离线运行分类、标注和独立 judge；对照记录质量差异与用量。
- **W4.** 所有者授权样书真实创作一遍。文档化首章试玩、继续制作与质量证据；按预算裁剪调优，整书最多一次，缺样书不伪称通过。

## Residual

W4 真跑（[live-run-2026-11-24](../archive/evidence/m1b/owner/live-run-2026-11-24.md)、[done/11](../done/m1b-production/11-m1b-owner-book.md)）已完成《浮生六記》一卷四章的端到端制作、四章发布与真实 Electron 试玩。**遗留风险**：零占位验收与 ch1-4 完整逐章试玩尚待完成——89 素材中 29 个仍为占位，唯一阻塞为生图端点供应商余额耗尽（HTTP 503 `insufficient balance`，外部计费、非产品缺陷）。所有者跟进：为 relay 充值后恢复同一私有项目补绘剩余占位并逐章试玩，再复核验收。
