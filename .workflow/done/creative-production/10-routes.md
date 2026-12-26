# 10: 互动路线的结局与回溯

**Effort:** creative-production
**Blocked by:** None
**Covers:** W7
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes)
**Base commit:** b4ba1eaa536ec75bd01c55007c1964b9417327aa

- [x] 章末可继续，最终结局由玩家主动收束。重开或回溯产生独立路径，既有结局和未履行约定可追溯。

## Progress

- Check before: 640ff099，四文件 42 项通过，见 `.workflow/evidence/creative-production/followup-base.log`。
- Check after: `pnpm test tests/unit/v8/story-continuity.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。真实工程和安装包均可选择结束或继续，重开结束状态、回溯开新线；旧档和新档的路线预览不显示私语。见 chapter-selection.log、shots/story-finish*。
- Review: pass (base b4ba1eaa536ec75bd01c55007c1964b9417327aa, reviewer oracle)
