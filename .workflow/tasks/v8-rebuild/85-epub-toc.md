# 85: EPUB 目录容器不是分卷

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 22
**Covers:** W5
**Files:** `packages/creator/src/infra/import/parsers/epub/**`, `tests/unit/m4-import-contract.test.ts`
**Read first:** `51-w6-appimage.md` W5，EPUB nav / NCX 的 navigation
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/m4-import-contract.test.ts`，再用本机指定 EPUB 走 `import.inspect`、`import.file`、`workflow.outline.get`、`canvas.get`；一卷十章、17 张图，封面简介与正文同卷，实际改编从序章开始由 51 在目录中选择 (on base: fails at 真实样书导入，正文前两章被分为独立作品，插图 6 + 11，第二卷标题为 CONTENTS)

- [ ] nav 与 NCX 明确的目录容器不成为卷；真实嵌套分卷仍保留，不依据样书名或章节个数猜测。
- [ ] 保留封面、简介、段落及原图出处，不能自动丢弃或自动排除。

## Progress

- Check before: `6ec7494f`，真实导入生成 2 卷（2、8 章），打包验收的首卷只剩封面和简介。
