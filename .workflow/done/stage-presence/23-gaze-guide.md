# 23: 导演首次交付前获得站位依据

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/, packages/creator/src/crew/workflow/steps/
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 专项通过 (on base: passes)
**Base commit:** ccba2418e7570829e4442a566241f151a3244869

- [x] 只给导演提供已核实的朝向和建议站位；不改写 art_direct 或编译器，不自动更改手动调度、旧场及主动背对。
- [x] 验证入口、旧版兼容、重试和作用范围；不镜像、不新增未确认的付费请求。

## Progress

- Check before: 1046b68da，五个专项 67 项通过。见 `.workflow/evidence/stage-presence/new-base.log`。
- Check after: `pnpm test tests/unit/v8/direction.test.ts` 通过。首次交付、已发布和手改场次、换图和多基准图对照通过。见 followup-unit.log、live-director/metrics.json。
- Review: pass (base ccba2418e7570829e4442a566241f151a3244869, reviewer oracle)
