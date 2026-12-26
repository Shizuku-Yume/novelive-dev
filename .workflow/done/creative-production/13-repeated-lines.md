# 13: 检出同章跨场重复长段

**Effort:** creative-production
**Blocked by:** None
**Covers:** W6
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 成片检查专项通过 (on base: passes)
**Base commit:** 474535438dd8c7e0a2b70fa88aa890a0ff266608

- [x] 跨场长段重演在成片检查中给出两处位置，说话人变化不掩盖重复；短句、同场复沓不过度提示，避免改稿、拦发布或额外模型费用。

## Progress

- Check before: `.workflow/evidence/creative-production/joined.log`。同章两处 43 拍中 42 拍正文一致，人物归属部分不同。先定位，不能据出处空缺推断漏写。
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。同章异场重复经真实留存章节 696 拍验证，分别找出第 7 和第 9 场的 8 拍、34 拍，跳过不同的一句；未基于文本相同自动改稿。见 shots/screening-replay-*。真实无视觉模型场景见 fixed-desktop.log。
- Review: pass (base 474535438dd8c7e0a2b70fa88aa890a0ff266608, reviewer oracle)
