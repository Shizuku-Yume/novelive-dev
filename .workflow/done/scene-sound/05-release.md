# 05: 发布和离线取用音乐

**Effort:** scene-sound
**Blocked by:** 01, 02
**Covers:** W5
**Files:** packages/creator/src/share/, packages/creator/src/domain/publication/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-share.test.ts` → 专项通过 (on base: passes)
**Base commit:** b78e829a2272fcef45696626b3c525163956e78d

- [x] 导出、重装、离线播放保持已发布音轨，旧包与普通新包不升门槛。更换、删除工程中的曲目不破坏原发布。
- [x] 检查旧包、非音乐新包、音频包、无关曲目排除与版本更新。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/k8-share.test.ts` 通过。普通作品不提高版本要求。声音指令要求阅读器 3，已发布场景冻结使用中的乐曲。实测移除曲库曲目后再导出仍能安装播放；混合导入、重建工程与资源路径回归通过。
- Review: pass (base b78e829a2272fcef45696626b3c525163956e78d, reviewer oracle)
