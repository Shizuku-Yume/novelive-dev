# 04: 程序环境声和播放器切场

**Effort:** scene-sound
**Blocked by:** 01
**Covers:** W4
**Files:** packages/player/src/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes)

- [ ] 当前场、同曲续播、换场交叉淡化、跳过、回看、读档、停止和销毁不漏声不叠播。五种环境声可辨；未启用时不初始化声源。
- [ ] 只按当前场恢复，无曲目、坏文件、快速切场不打断阅读。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
