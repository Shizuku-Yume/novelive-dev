# 14: 设置与用量核对

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/ui/src/features/settings/, packages/ui/src/features/usage/, tests/e2e-v8/usage-share-alerts.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes，4 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 从模型绑定定位真实供应商，再从用量记录区分试写、制作与重试。核对缺配置、关闭步骤、缓存和无价格情况。修复误导，不猜账单。
- [x] 四语与键盘走配置、返回和筛选，核对显示与实际发出的模型身份；截图不得出现密钥。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/k8-usage.test.ts` 通过。专项通过；角色表定位、焦点返回、包含分隔符的连接名和未报用量在 Electron 通过，见 paid-e2e.log、paid-shots。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
