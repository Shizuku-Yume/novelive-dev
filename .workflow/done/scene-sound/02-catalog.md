# 02: 本地配乐和情绪管理

**Effort:** scene-sound
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/, apps/desktop/src/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 820abe04b250cb2f276f36021ed7536cb1c8af50

- [x] 创作者只导入有权使用的本地音乐，能标情绪、去重和删除，重启后仍可选。空曲库无音乐。
- [x] 本地文件选择，曲库仅本作品可见，未授权不取文件。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/k7-settings.test.ts` 通过。授权前不读文件，选取和提交核对同一内容。曲库独立于作品设置，去重与整理目录并发、备份和跨作访问均已核对。真实桌面导入和重启后移除均通过。
- Review: pass (base 820abe04b250cb2f276f36021ed7536cb1c8af50, reviewer oracle)
