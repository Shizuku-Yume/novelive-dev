# 05: 短篇图密度：区分固定投入和可合并画面

**Effort:** shot-followthrough
**Blocked by:** None
**Task type:** spike
**Covers:** W5
**Files:** .workflow/research/book-scores.md, .workflow/tasks/shot-followthrough/05-density.md
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/cast-economy.test.ts tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** c3abe0baa83dbb49d0663b1e886ea32184bf638a

- [x] 仅做分析，不改默认行为、不重画。按实际版本和画面依赖区分封面、主角定调、必要场所、后续复用参考、关键动作、可合并变化、退稿；同一图既上屏又供参考不重复加总。固定成本要有逐图去掉会丢失什么的依据。
- [x] 分别列正文句数 / 上屏不同图、总出图、未上屏用途、仅一两拍的画面、可复用原图及可能损失。列出保留、可合并、证据不足的具体项，估算节省须标为反事实。可给出没有值得合并的图这一结论。
- [x] 把结论和原位依据写在本卡 Findings，链接单一成绩表，不另建第二张总表。不同题材、长短和人工干预分开，不能用频次阈值决定是否删图。

## 对照片段

- 《大铁椎传》67 句、22 张上屏，约 3.05 句/张；25 张实际由 1 封面、5 角色、5 表情、5 地点、7 CG、2 退稿组成。H/WX/actual-exposure.json 列出每张在哪几句出现。检查 22 句酣睡、42 句吹觱篥、49 句击中三张一拍图；复用包围图的第 50 句已被两人认作倒退，不能再当无损省图。
- 《封神》373 句、43 张上屏，约 8.67 句/张。检查 297 句破貂及 326 句偷伞，不因短而删；《梦十夜》一张未上屏的角色底图曾作九次参考。见 `.workflow/evidence/unattended/{ZH,JA}/actual-exposure.json`、`trial.json`。

## Progress

- Check before: c47564c3c，`.workflow/evidence/visible/log/director6.log`，19 个文件 173 项通过。仅为现有专项的基线，不表示通过新增验收。
- Check after: `pnpm test tests/unit/v8/cast-economy.test.ts tests/unit/v8/screening.test.ts` 27 项通过。比对三部作品的 96 个候选版本和上屏拍位，详见 `.workflow/evidence/shot-followthrough/{log/density.log,density/versions.json}`。
- Review: pass (base c3abe0baa, reviewer oracle)

## Findings

**不建议按句数或上屏时长统一减图。** 《大铁椎传》平均 3.05 句一张，约一半定稿用于建立人物和场所。只有一张表情有合并空间，且会损失表演。不能据此断言短篇都应该少画或都需要这么多图。

- 《大铁椎传》实收 25。封面兼定调 1、常态人物 5、场所 5，合计 11 张是这一版的基础投入，不是通用最低配额。客、宋将军、子灿、高信之、魏禧分别承担主角、主人、见证人、答疑者和篇末论赞。客的常态图还供七张插画和严色参考。厅堂、卧房、空堡、旷野和书斋分别交代会客与辞行、闭窗失踪、旁观、战前战后和转入评论。另有 5 张表情、7 张事件图；2 张退稿为主角裁边和卧房灯具穿帮，不是能删的两个镜头。
- 只出现一拍的第 22 句酣睡、42 句纵马吹觱篥、49 句击中落马，分别交代反转、召敌和单骑败局。两拍的空野、群倒、将军惊惧、烟尘驰离交代首尾、战果、请战者的反差和退场。第 50 句已经复用了战前包围图，两位读者均判明显违和；若提前用第 51 句，又会提前揭示群倒，不能当作无损节省。
- 可比较第 34 句已皱眉的常态延用至 35–37、40 句，省掉客的严色，但会丢失喝止和警告时的瞪眼咬牙。其余不变才可能从 25 降到 24、上屏 22 降到 21；未重制、未盲测。魏禧的叹息、子灿的惊疑和将军由欣然转惊惧，没有无损合并证据。
- 《封神》人工补完版 8.67 句一张，未上屏的是封面和 11 张最终未选图。297 破貂、326 断钩独得伞、330 献伞均仅一拍，却分别说明如何脱困、为何只取一宝和宝物去向。《梦十夜》6.31 句一张，未上屏的叙述人底图实际被引用九次。参考用途不重复加图，题材与制作方式不同也不能互定阈值。

逐张去留依据、候选摘要和引用关系：本地 `.workflow/evidence/shot-followthrough/density/versions.json`，共 96 个版本。总表见[成片成绩表](../../research/book-scores.md)。
