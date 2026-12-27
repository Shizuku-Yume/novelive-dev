# 02: 本地配乐和情绪管理

**Effort:** scene-sound
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/, apps/desktop/src/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)

- [ ] 创作者只导入有权使用的本地音乐，能标情绪、去重和删除，重启后仍可选。空曲库无音乐。
- [ ] 本地文件选择，曲库仅本作品可见，未授权不取文件。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
