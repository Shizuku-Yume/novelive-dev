# 12: 公开发布和真实升级验收

**Effort:** release-040
**Blocked by:** 11
**Task type:** spike
**Covers:** W12
**Files:** tools/release/tree.sh
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-update-install.test.ts` → 定向检查通过 (on base: passes)

- [ ] 生成并核对发布树和 origin/main 提交，先汇报给 6752，得到明确放行才推 v0.4.0；校验发布后文件、哈希与真实旧版公开源升级。发布后不换包。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
