# 01: 事件结束后接到新的状态

**Effort:** shot-followthrough
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/crew/tools/art/, packages/creator/src/crew/workflow/steps/, packages/creator/src/crew/roles/prompts/, packages/creator/src/domain/screening/, tests/unit/v8/
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-visible.test.ts tests/unit/v8/directive-anchor.test.ts tests/unit/v8/screening-state.test.ts` → 专项通过 (on base: passes)

- [ ] 导演为每张事件 CG 写明结束后回到哪一幅、从哪一句开始，或明确直接接下一个事件、转场、章末。关键姿势结束也核对恢复目标。沿用现有交付，不让作者手算时长。
- [ ] 核对事件前、事件中、撤下后第一拍和下一拍，检查底层保留的立绘、坐骑、持物、姿势和退场状态。已落马、倒地或离开的人不得无故复原；回到同地点或同一张图本身不是错误。跨场、补交前场、重开工程和手改后仍看实际舞台。
- [ ] 新旧同文分镜匿名对看，读者能说清谁落马、下一拍谁还在马上。正常切回和真正回场均不触发，不能删转折、拖长单拍或虚构下马。记录新增图及理由。

## 对照片段

- 《大铁椎传》场 4b39b060，第 43–52 句：f931 围住 → 1e77 对手落马 → 1b98 又见原包围图 → 2f99 主角忽然步战。对照保留冲击一拍，下一拍从战后态接续；不把对手落马错安到主角身上。
- 同书 77bb5f57，15–22 句 cfc5 → d4f7 → 0717：客人离开后窗门仍关着，直到明确写他回来酣睡才再出现。4b39b060，55–57 句 7cf7 → ff44 → 58f4：烟尘散尽后只剩旷野。
- 《封神》23c09921，324–327 句 271b → d5b2 → 74d6：偷伞失手只占一拍；看清伞在谁手里，不把已落地宝物无故挂回。《二十年后》03abc5bd，98f0 掏表后应延续点燃的雪茄，不复原未燃造型。

## Progress

- Check before: c47564c3c，`.workflow/evidence/visible/log/dir7.log`。仅为现有专项的基线，不表示通过新增验收。
