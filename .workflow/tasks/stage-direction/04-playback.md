# 04: 试玩、重开和导出一致性

**Effort:** stage-direction
**Blocked by:** None
**Covers:** W4
**Read first:** .workflow/specs/stage-direction.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)

- [ ] 实测跨场、清场、镜头恢复、存读档、跳过与离线回放，避免串进度或重复震动。
