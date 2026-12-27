# 02: 在原日记系列续作原文第十一至十五章

**Effort:** continuation
**Blocked by:** None
**Task type:** spike
**Covers:** W2
**Files:** packages/creator/src/crew/workflow/
**Read first:** .workflow/specs/continuation.md，.workflow/research/story-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-workflow.test.ts` → 专项通过 (on base: passes)
**Base commit:** 6d22c61136353b3a2d9007a98a25884f951261c1

- [x] 按冻结摘要加入下一卷，只走真实入口，保留首十章文本摘要、实际用过的图和原账，不重建首卷。
- [x] 记录每章阶段时刻、原段、人物和请求，先列必要图再按清单补；核验发布、重启、末章和包内占位。

## Progress

- Check before: 历史基线 `.workflow/evidence/` 下 `shot-followthrough/log/f-unit3.log`。
- Check after: `pnpm test tests/unit/v8/k7-workflow.test.ts` 等 44 项通过。真实同系列加入、五章发布、受控补图、重开 15 章并核对包内 91 项，见 `continuation/{log/baseline.log,long/post-art/integrity.json}`。
- Review: pass (base 6d22c6113, reviewer oracle)

## Findings

以同系列加入 XI–XV，章号保持原有顺序。139 段对照原文，除分隔与空白外一致。按与前十章同口径的导入规范文本计 51,588 字符，单纯拼段是 51,315，不能用后者做速度分母。新卷沿用原十个人物编号、两处地点、八条词表、七条关系和两张定稿立绘。主视觉未作为续作资产继承。

第一次资料整理在 90.581 秒后中断，5 章骨架已写，分卷摘要未写，顶层修改说明不能充当摘要。未改原文、未人工补内容；点一次继续，本卷用四次资料员请求补齐，骨架字节不变。制作在冻结版本完成，修复 `1221a2205` 不倒算本轮收益。64 次文字请求全部结算，其中编审导 45 次。补画与编审导并行；45 场发布后先核对占位版，再统一采用补图并重新核验。

只补两卷共用的三张图：卢平立绘、起居室、门前，新卷分别用在 20、9、4 场。起居室第一次传输中断，结果不明占一张；维护者对账确认未收到、当时未记费，授权重画一次。图片请求合计四次，收到三张，保留一笔原始不明记录。单独补画另有七次文字调用。两卷分别采用同一份图片，三个内容摘要逐一相同；没有按卷重画。

重新打开 15 章 137 场，脚本全部不变，发布版本按采用结果更新；269 处图片引用校验通过，零占位。续卷作品包 `78c0ff8d22bc`，91 个包内条目通过校验。证据 `.workflow/evidence/continuation/` 下 `long/{first,resumed,final,post-art}/`、`art/`，旧十章原工程与首轮发布包未改。
