# 07: 在本机验证原位更新

**Effort:** continuity-next
**Blocked by:** None
**Task type:** spike
**Covers:** W7
**Files:** tools/package/build.mjs
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-update-install.test.ts` → 定向测试通过 (on base: passes)

- [ ] 两个本地假版本，从旧版真实 FUSE 启动，经本地更新源下载、替换、重启后核对安装路径、版本和读取；隔绝公开更新源。
- [ ] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
