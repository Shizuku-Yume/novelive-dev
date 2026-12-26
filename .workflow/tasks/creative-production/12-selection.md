# 12: 试制与正式制作入口

**Effort:** creative-production
**Blocked by:** None
**Covers:** W3
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/m4-import-wizard.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
- [ ] 模型身份不再由界面从制作预检猜测。按试写实际章节、步骤绑定返回供应商与模型，覆盖关闭和开启步骤；制作继续单独检查整作。

## Progress

- 取代 04: 试制与正式制作入口。制作预检只列启用步骤，不能代替手动试写时的实际派发目标。改由样片按章独立解析编剧模型，不再从整作预检找模型。
- Check before: 对应专题已通过，见 `.workflow/evidence/creative-production/joined.log`。
