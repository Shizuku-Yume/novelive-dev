# 01: 场景音轨与旧版兼容

**Effort:** scene-sound
**Blocked by:** None
**Covers:** W1
**Files:** packages/format/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m1a-script.test.ts` → 专项通过 (on base: passes)
**Base commit:** 005079c5078bf086e0296fa7bb86ddc1ab0fbf74
**Status:** active

- [ ] 旧作品、旧存档照常；场景符号可编辑、编译、恢复，未知环境声或无效曲目不能发布，不冒充图片。
- [ ] 保留每句演出与位置，静音不产生空白句。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
