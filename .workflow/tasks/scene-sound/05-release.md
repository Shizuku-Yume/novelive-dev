# 05: 发布和离线取用音乐

**Effort:** scene-sound
**Blocked by:** 01, 02
**Covers:** W5
**Files:** packages/creator/src/share/, packages/creator/src/domain/publication/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-share.test.ts` → 专项通过 (on base: passes)

- [ ] 导出、重装、离线播放保持已发布音轨，旧包与普通新包不升门槛。更换、删除工程中的曲目不破坏原发布。
- [ ] 检查旧包、非音乐新包、音频包、无关曲目排除与版本更新。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
