# 06: 开发仓库原生打包演练

**Effort:** continuity-next
**Blocked by:** None
**Task type:** spike
**Covers:** W6
**Files:** .github/workflows/package.yml
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-package-contract.test.ts` → 定向测试通过 (on base: passes)

- [ ] 只在 dev 的既有不发布工作流检验 Windows 和 macOS 测试包，保留运行编号、校验与可取用产物；若有发布风险则不触发并说明。
- [ ] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
