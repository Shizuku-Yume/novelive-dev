# 13: 检出同章跨场重复长段

**Effort:** creative-production
**Blocked by:** None
**Covers:** W6
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 成片检查专项通过 (on base: passes)

- [ ] 跨场长段重演在成片检查中给出两处位置，说话人变化不掩盖重复；短句、同场复沓不过度提示，避免改稿、拦发布或额外模型费用。

## Progress

- Check before: `.workflow/evidence/creative-production/joined.log`。同章两处 43 拍中 42 拍正文一致，人物归属部分不同。先定位，不能据出处空缺推断漏写。
