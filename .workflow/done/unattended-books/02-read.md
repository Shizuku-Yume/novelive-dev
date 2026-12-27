# 02: 独立盲读并换算每百句

**Effort:** unattended-books
**Blocked by:** 01
**Task type:** spike
**Covers:** W2
**Files:** packages/ui/src/features/player/, tests/e2e-v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** 1694411c54cc5f76b42023d0cc92ae0dbae4471d

- [x] 两位未参与生产、未看旧结果的读者以相反顺序从头读到尾。先独立冻结感受与购后是否读完、推荐，再合并核对。
- [x] 只有从第一章到末章均正式发布、没有占位图的默认作品可评分。未成片书保留失败记录，不纳入分子、分母或购买意愿。
- [x] 按 two-book-reading 的 0–4 分，原位去重、两人取高，类内最高强度×独立发生次数。按书及合并重新算分，正文句数为分母，与重制对照 22/202 比较，注明未知及样本差异。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
- Review: pass (base 1694411c54, reviewer oracle)
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过，见 `.workflow/evidence/unattended/screening-ref.log`。独立空书库安装，两个包逐章编译、内容哈希、句序与两次读到末屏的实机记录一致。证据在 `reading/` 的 `A`、`B`、`*-score.json`。

## Findings

主评 A 先读日文后英文，B 先读英文后日文（B 日文用 fern 前缀的原始记录）。另有一名只读日文的补充评审，单列，不混进主评分。日文 6 处、8 分 / 82 句，两人均愿读完并推荐；英文 18 处、27 分 / 381 句，两人愿读完、一人推荐。分别按最高强度乘独立次数，合并同类重新取最高后共 39 分 / 463 句，每百句 8.42。旧对照为每百句 10.89；书和读者不同，不能说是同样本的改善。

英文 366–380，两位都评 3：门解链、打开，人已出门，画中仍锁着门链。日文 61–70，两位都评 2：两次落日时红日都在原位。正例包括英文 228–230 夫妻握手与日文 78–82 吻花望星。停在绘制的中文版本不进分母。读者依据实机逐句文字和画面，不评价声音与过渡动画。
