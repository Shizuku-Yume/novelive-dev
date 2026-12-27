# 02: 将通过对照的规则接入默认导演流程

**Effort:** shot-economy
**Blocked by:** 01, 03
**Covers:** W2
**Files:** packages/creator/src/crew/, packages/creator/src/domain/gates/, tests/unit/v8/
**Read first:** .workflow/specs/shot-economy.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)

- [ ] 默认制作不提前画出所有一次性形态，保留多次登场和关键动作。
- [ ] 未通过独立对照不实画。通过后从原工程复用已有图，单列最多 25 张补完，导出、安装、读至最后一拍，复核另一种题材不误删。

## Progress

- Check before: dac08bddd3，`.workflow/evidence/unattended/restart-base.log`。
