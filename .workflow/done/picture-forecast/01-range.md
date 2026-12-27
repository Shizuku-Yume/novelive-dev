# 01: 展示制作前图量范围与制作台实耗

**Effort:** picture-forecast
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/contract/, packages/creator/src/domain/, packages/creator/src/app/, packages/ui/src/features/create/, packages/ui/src/features/studio/, packages/ui/src/i18n/, tests/
**Read first:** .workflow/specs/picture-forecast.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m4-import-contract.test.ts tests/unit/v8/k7-import.test.ts tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** dac08bddd39699d365977030ae870a922fbaad88

- [x] 桌面导入短篇和多章，开工前能看到预计生成张数区间；开工后已画与实际返回一致。
- [x] 更换正文、复用、退稿、新增分镜、恢复、超量只提示一次、切书和重启逐项验证，不得用已画数不断抬高初估以掩盖超量。留四语言截图和实际值对照。

## Progress

- Check before: dac08bddd3，`.workflow/evidence/unattended/restart-base.log`。
- Check after: 导入、章级覆盖、弃样、用量 61 项通过；桌面导入、切书、回看初估、超额一次与重开通过，四语言截图和设计复核通过。见 `.workflow/evidence/unattended/{forecast-new.log,desktop-fc.log,forecast-final/}`。
- Review: pass (base dac08bddd3, reviewer oracle)
