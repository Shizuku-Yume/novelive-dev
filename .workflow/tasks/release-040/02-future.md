# 02: 识别需要升级的新版作品包

**Effort:** release-040
**Blocked by:** None
**Task type:** bugfix
**Covers:** W2
**Files:** packages/format/src/package/codec/import.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/integration/m5-archive.test.ts` → 定向检查通过 (on base: passes)

- [ ] 把《凡卡》副本最低阅读版本改为 4，带与不带 extensions/battle/main.js 都提示升级；真正损坏或非法路径仍拒绝，四语实机提示。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-pack.log`。
