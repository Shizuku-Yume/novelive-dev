# 03: 群像和远景里也要看得出是谁开口

**Effort:** shot-followthrough
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/crew/tools/art/, packages/creator/src/domain/screening/, packages/ui/src/features/script/, packages/ui/src/locales/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-visible.test.ts tests/unit/v8/screening-presence.test.ts tests/unit/v8/screening-state.test.ts` → 专项通过 (on base: passes)

- [ ] 区分登记在画里与读者能辨认。多人远景发言时，优先复用能辨认的近景、半身或压暗其他人。说话人埋在群像里时不能只核名单，也不能因为写了画外音就算焦点清楚。
- [ ] 无可用单人形象时用名字条加有依据的方位；没有方向依据不猜左右，用正文已有的来源如阵外、楼下。保留别名、未揭身份和有意的画外反应镜头。方位须在真实播放及导出重装时看得见，不把内部备注当演出。
- [ ] 逐句对照远景、发言和切回；两位盲读者能指出发言者或声音来自哪里，不能仅念出名字条。没有把反应镜头全拆掉，没有额外画无关配角；如改界面遵守 DESIGN.md，四语和亮暗实机截图。

## 对照片段

- 《大铁椎传》4b39b060，第 43–49 句 f931 → 8b52 提刀者冲来 → 423f 质问 → 2ada 客回喝 → 1e77 击中。原版一张包围远景撑过两人发言；不得等人飞出去才让观众辨认。
- 《封神》16d2e720，268–276 句 2af3 → 85a5 → 0310，原来白甲魔礼寿易被当成马成龙；上一轮压暗后名字条已能归属喊声，但冲入战圈者仍难追踪。
- 《孔乙己》184af8af，16–22 句 0938 / 9185 酒客起哄，保留被嘲笑者同框；《二十年后》384421b5，9d20–1382 竖领男子不提前揭面；《猴爪》561c36e5，57c5 / 3fe7 楼下呼喊不是门外来人。

## Progress

- Check before: c47564c3c，`.workflow/evidence/visible/log/dir7.log`。仅为现有专项的基线，不表示通过新增验收。
