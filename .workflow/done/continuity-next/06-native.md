# 06: 开发仓库原生打包演练

**Effort:** continuity-next
**Blocked by:** None
**Task type:** spike
**Covers:** W6
**Files:** .github/workflows/package.yml
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-package-contract.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 只在 dev 的既有不发布工作流检验 Windows 和 macOS 测试包，保留运行编号、校验与可取用产物；若有发布风险则不触发并说明。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/m5-package-contract.test.ts` 27 项通过，原生校验和制品哈希见 `.workflow/evidence/continuity-next/native/index.txt`。

## Findings

[开发仓库 Native packages 运行 52202436204](https://github.com/Shizuku-Yume/novelive-dev/actions/runs/52202436204) 对应 `a7cdd6bfb`。手动触发只读矩阵，Windows x64 NSIS 和 macOS ARM64 DMG、ZIP 均成功，安装游玩与迁移校验通过。两个平台制品和验证报告四个归档、八个产物校验相符。矩阵包含 Linux，构建通过。未打标签或发布，不代表公开升级或最终代码已打包。
