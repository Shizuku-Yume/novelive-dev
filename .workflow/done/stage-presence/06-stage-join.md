# 06: 接入胜出的舞台效果与关闭选项

**Effort:** stage-presence
**Blocked by:** 02, 03, 04, 05, 07
**Covers:** W1, W2
**Files:** packages/player/src/stage/renderer.ts, packages/player/src/stage/index.ts, packages/player/src/contract/stage.ts, packages/ui/src/features/playback/, packages/ui/src/features/player/controls/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes，12 项)
**Base commit:** 46ca173a2867b1a07112fd1a17810ede09a877a4

- [x] 只有此任务写回共享渲染器和设置。逐项核对各线对照结果，集成胜出方案；保留明确关闭、减少动态与旧作品兼容。试验本身可在独立树临时接入渲染器，未胜不带入主线。
- [x] 同一处在正式播放、草稿、安装包、读档、图层选中和快进表现一致。相同人物先换装再换脸不闪回，关闭无多余取样或绘制。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/player-stage.test.ts` 通过。11 个文件 70 项，三条联合对照各 8 窗、另看三次抢话。关闭不取色，缺图不合成。草稿和安装包、读档、光照及纸笺切换见 player-e2e.log，见 decisions.json。
- Review: pass (base 46ca173a2867b1a07112fd1a17810ede09a877a4, reviewer oracle)
