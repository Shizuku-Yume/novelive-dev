# 02: 让结尾留在下沿

**Effort:** edition-readiness
**Blocked by:** 01
**Covers:** W2
**Files:** packages/ui/src/features/player/controls/
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f

- [x] 末句与原画保留，收尾落款和操作不再遮住画面中心或挤占台词、控制栏。三档尺寸、长句和英文验证。
- [x] 全书完、重播与返回都可见；保持上章等待卡和试听入口不变。

## Progress

- Check before: cf5bf4483，`.workflow/evidence/next/Q12-base.log`。
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过。Q2 末页原图上方 75% 像素不变，末句保留，亮图有局部衬底。Q4 在 1280 中文、640 至 240 英文八档核对末句、落款、45 个操作点击中心，均不重叠。
- Review: pass (base cf5bf4483634c6ab35fa69f9abef624203f1946f, reviewer oracle)
