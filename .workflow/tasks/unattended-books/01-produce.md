# 01: 只用默认选项制作三部原作

**Effort:** unattended-books
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/crew/workflow/, tests/e2e-v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** f4b527a79f50b1a35cbde87155f469d3c60b8b3f
**Status:** active

- [ ] 按书列出原文、实际产出、授权请求、图片、耗时、选择和人工点击。默认流程卡住的步骤是结果，不补造成功。
- [ ] 模型设置、导入与确认、导出及观察点击分开；核对每本从选入原文到发布或停住的墙钟时间、原稿和发布摘要、共享账本。单列初次中断、恢复和有明确授权的中转事故清单，清单以外无额外重发。
- [ ] 对照制作前估算、实耗和读者上屏拍位。未完成书只列计划拍位，区分参考、退稿、仅一两拍和未交付。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
