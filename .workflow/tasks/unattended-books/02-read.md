# 02: 独立盲读并换算每百句

**Effort:** unattended-books
**Blocked by:** 01
**Task type:** spike
**Covers:** W2
**Files:** packages/ui/src/features/player/, tests/e2e-v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** 1694411c54cc5f76b42023d0cc92ae0dbae4471d
**Status:** active

- [ ] 两位未参与生产、未看旧结果的读者以相反顺序从头读到尾。先独立冻结感受与购后是否读完、推荐，再合并核对。
- [ ] 只有从第一章到末章均正式发布、没有占位图的默认作品可评分。未成片书保留失败记录，不纳入分子、分母或购买意愿。
- [ ] 按 two-book-reading 的 0–4 分，原位去重、两人取高，类内最高强度×独立发生次数。按书及合并重新算分，正文句数为分母，与重制对照 22/202 比较，注明未知及样本差异。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
