# 05: 让读者分清谁来了、谁在说话

**Effort:** visible-changes
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/domain/screening/, packages/creator/src/crew/tools/art/, packages/ui/src/features/script/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/visible-changes.md，DESIGN.md，packages/creator/src/domain/screening/index.ts
**Check:** `pnpm test tests/unit/v8/direct-facing.test.ts tests/unit/v8/screening.test.ts` → 角色、站位和成片检查专项通过 (on base: passes)
**Base commit:** 7e9bfcff4ec0f7d1a0a8a9926c376f5a6bbe2a57

- [x] 与状态变化同等优先。用剧本角色编号、现场身份和当前句的真实可见阵容核对每个具名说话人、每次明确登场，不把提及、回忆或改称当成新到场。旁白先写出场、下一句才开口也要覆盖。
- [x] 导演三选一：立绘上台、出现在该拍可见的插画或群像、明确为画外音。画外音要避免观众错认台上的其他人。没画配角时用原有名字条，清空或压暗会被误认的人；不能为满足检查强制画一张立绘。多人换人先给新来者独占一拍，再回到多人站位，复用原句，不增台词和无意义停顿。
- [x] 成片检查仅在「目标不在当前画面、有其他可见人物、未明确画外音」同时成立时列为应处理，能回到该句。只有空景或有意先闻声不见人不得误报。不能把被 CG 遮住的立绘当成在场，不能把无关群像当成所有说话人都在场。画外标记按场、句和身份绑定，换人或改稿后不误免。
- [x] 正例：《封神》268–276，场 16d2e720，270 句 85a5 是马成龙喊话，不让白甲魔礼寿被看成援将；《孔乙己》酒客 16–22，场 184af8af，0938 / 9185；《二十年后》黑影男人 60–62，场 384421b5，9d20 / 1382，保留夜色和未揭身份。
- [x] 画外对照：《孔乙己》80–83，2b84bf6c/57a3 先听「耳熟的声音」，725f 才见人；《猴爪》368–369，561c36e5/57c5、3fe7，隔层听到催促，不让人误以为母亲就在丈夫身旁。保留画外处理，不能提前揭示或多画。验收以正式编译、逐拍播放和独立阅读为准。

## Progress

- Check before: 102536b8d9，`.workflow/evidence/unattended/state-base.log`。两位独立读者都给马成龙的归属问题 3 级，见 `reading/ZH-score.json`。
- Check after: `pnpm test tests/unit/v8/direct-facing.test.ts tests/unit/v8/screening.test.ts` 与多人、群像、换人重交通过。两位读者正确归属马成龙、酒客、竖领男子、耳熟的声音和隔层呼喊。两人仍认为马成龙冲阵过程靠文字；不记作已表现动作。见 `.workflow/evidence/visible/{approval.json,log/dir7.log}`。
- Review: pass (base 7e9bfcff4, reviewer oracle)