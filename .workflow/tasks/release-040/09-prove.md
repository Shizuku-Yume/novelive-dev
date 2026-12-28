# 09: 真实工程六个选段与独立盲评

**Effort:** release-040
**Blocked by:** 03, 04, 05, 06, 07, 08
**Task type:** spike
**Covers:** W9
**Files:** tests/e2e-v8/direction.spec.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direction.test.ts` → 定向检查通过 (on base: passes)

- [ ] 真实 Electron 用两份副本仅通过工作台修六处，记录点击、输入、耗时、图片和复用。最多 30 张，两人盲评多数更好、无一更差、相邻台词不受损；三档视口、明暗与四语。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
