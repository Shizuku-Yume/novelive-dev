# 04: 试玩、重开和导出一致性

**Effort:** stage-direction
**Blocked by:** None
**Covers:** W4
**Read first:** .workflow/specs/stage-direction.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 实测跨场、清场、镜头恢复、存读档、跳过与离线回放，避免串进度或重复震动。

## Progress

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: player-stage 与重放、播放器缓存专项通过，实际跨场预览、应用后试玩、跳过、存读档和安装回放通过，见 `.workflow/evidence/stage-five/{paired.log,integrated.log,shots/}`。
- 新增换景清场、同地点续场及插图保留与退出比对。工程试玩、离线安装回放均通过。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
