# 02: 旁白介绍谁，画面就让人认得谁

**Effort:** shot-followthrough
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/crew/tools/review.ts, packages/creator/src/crew/roles/prompts/, packages/creator/src/domain/screening/, tests/unit/v8/
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/visible-review.test.ts tests/unit/v8/review-routing.test.ts tests/unit/v8/screening-presence.test.ts` → 专项通过 (on base: passes)

- [ ] 审稿按上下文标记正在被介绍或描写的对象及原句。人物介绍不是新登场；区分被提及、回忆、假设、对他人的转述和画外声音。真实进场、改称、多对象和代词接续按已有身份绑定，改写后失效。
- [ ] 导演能用本人、能辨认的双人景或空景承接。没有素材时不要让旁人的单人特写替他受介绍，也不因提名强画立绘、提前露脸。检查以实际画面为准，台词署名、旁白焦点、在场者分开。
- [ ] 用同文两版盲看，先问画面里是谁、文字在讲谁，记录误认和新画数；不提示正确答案。首场身份能对上，后场登场未被提前，安静场不乱切。

## 对照片段

- 《大铁椎传》31c8e279，第 1–10 句：ca3b 误把宋将军当大铁椎，3e58–a8da 讲高信之却仍给陈子灿的脸。区分将军、子灿和未在场的弟子，99ac 才引出客人；保留 d2d7 吃饭夹椎的记忆点。
- 同书 77bb5f57，第 18–21 句 c8e9、0298 至 54e4：真正问到高信之，再由他回述客人初来时的衣着。不能把这段转述当成客人又进屋。
- 《孔乙己》2b84bf6c，80–83 句 57a3 是耳熟的声音，725f 才见门槛下的人；《梦十夜》aab7186f，18–22 句 40f7 起的枕边问答不凭空加人。

## Progress

- Check before: c47564c3c，`.workflow/evidence/visible/log/{dir7,review3}.log`。仅为现有专项的基线，不表示通过新增验收。
