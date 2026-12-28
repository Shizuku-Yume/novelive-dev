# 11: 核准 0.4.0 候选版本与真实升级

**Effort:** release-040
**Blocked by:** 09, 10, continuity-next/01, continuity-next/02, continuity-next/03
**Task type:** spike
**Covers:** W1, W11
**Files:** apps/desktop/package.json
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-package-contract.test.ts` → 定向检查通过 (on base: passes)

- [ ] 定稿双语文档与版本，注明打开旧工程后 0.3.8 不能再打开，校验 notes；同提交 dev CI、原生三平台。干净安装能启动，公开 0.3.8 更新后能启动；最终包真实模型样片至工作台、导出与离线末页，限 10 张。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
