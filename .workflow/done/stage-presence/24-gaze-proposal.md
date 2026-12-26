# 24: 成片检查给出可对照的互换站位提案

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/screening.ts, packages/creator/src/app/handlers/screening.ts, packages/ui/src/features/script/Screening.tsx
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** ccba2418e7570829e4442a566241f151a3244869

- [x] 旧作和新作可检查有已知外向立绘的双人交谈。展示原版和互换版本，由用户决定是否采用，保留原稿直到明确采用。静止、故意背对、复杂走位不得被自动修改。
- [x] 验证入口、旧版兼容、重试和作用范围；不镜像、不新增未确认的付费请求。

## Progress

- Check before: 1046b68da，五个专项 67 项通过。见 `.workflow/evidence/stage-presence/new-base.log`。
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过。成片检查 20 项含同拍重新入场与旧表情无来源时不换位，原生对照、保留、不改发布、明确采用到草稿已通过。见 followup-unit.log、union-e2e.log。
- Review: pass (base ccba2418e7570829e4442a566241f151a3244869, reviewer oracle)
