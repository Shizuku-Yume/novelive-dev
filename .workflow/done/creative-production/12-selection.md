# 12: 试制与正式制作入口

**Effort:** creative-production
**Blocked by:** None
**Covers:** W3
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/m4-import-wizard.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
**Base commit:** 20f4fe9dd0ab7d1b4614698dff9b278092d7f3b7
- [x] 模型身份不再由界面从制作预检猜测。按试写实际章节、步骤绑定返回供应商与模型，覆盖关闭和开启步骤；制作继续单独检查整作。

## Progress

- 取代 04: 试制与正式制作入口。制作预检只列启用步骤，不能代替手动试写时的实际派发目标。改由样片按章独立解析编剧模型，不再从整作预检找模型。
- Check before: 对应专题已通过，见 `.workflow/evidence/creative-production/joined.log`。
- Check after: `pnpm test tests/unit/m4-import-wizard.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。两种不同模型名验证开启和关闭自动写作时，试写都使用该章绑定。正式制作独立预检。真实 Electron 直接制作、取消和改选、采用、重开、撤销及模型设置返回通过，见 chapter-selection.log、shots/sample-*。
- Review: pass (base 20f4fe9dd0ab7d1b4614698dff9b278092d7f3b7, reviewer oracle)
