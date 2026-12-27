# 21: 新读者通读与持续评分

**Effort:** two-books
**Blocked by:** 14, 15, 16, 17, 18, 19, 20
**Covers:** W5, W6
**Files:** tests/e2e-v8/, tests/unit/m5-locales.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/m5-locales.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2e70c274f5b6d39fc41ea8272c2b703c791d5908

- [x] 两名未参与的读者各自安装通读，表明读完证据，对照 68 分及新增问题。保留可重复使用的评测口径。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/m5-locales.test.ts` 通过。两名新读者分别完整读完，opposite order，实拍句序与离线包逐句比对，均为孔 106、二 96，各到全书完。两人均愿继续读，按原项逐处取高后 9 处残分 14，新增 5 处 8 分，合计 22，既有但未入榜的另列。独立明细和顺序证明见 acting/{ink,eye,reader-consensus.json,reading-proof.json}。固定复读口径见 .workflow/research/two-book-reading.md。
- Review: pass (base 2e70c274f5b6d39fc41ea8272c2b703c791d5908, reviewer oracle)
