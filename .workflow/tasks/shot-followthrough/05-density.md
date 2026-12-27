# 05: 短篇图密度：区分固定投入和可合并画面

**Effort:** shot-followthrough
**Blocked by:** None
**Task type:** spike
**Covers:** W5
**Files:** .workflow/research/book-scores.md, .workflow/tasks/shot-followthrough/05-density.md
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/cast-economy.test.ts tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)

- [ ] 仅做分析，不改默认行为、不重画。按实际版本和画面依赖区分封面、主角定调、必要场所、后续复用参考、关键动作、可合并变化、退稿；同一图既上屏又供参考不重复加总。固定成本要有逐图去掉会丢失什么的依据。
- [ ] 分别列正文句数 / 上屏不同图、总出图、未上屏用途、仅一两拍的画面、可复用原图及可能损失。列出保留、可合并、证据不足的具体项，估算节省须标为反事实。可给出没有值得合并的图这一结论。
- [ ] 把结论和原位依据写在本卡 Findings，链接单一成绩表，不另建第二张总表。不同题材、长短和人工干预分开，不能用频次阈值决定是否删图。

## 对照片段

- 《大铁椎传》67 句、22 张上屏，约 3.05 句/张；25 张实际由 1 封面、5 角色、5 表情、5 地点、7 CG、2 退稿组成。H/WX/actual-exposure.json 列出每张在哪几句出现。检查 22 句酣睡、42 句吹觱篥、49 句击中三张一拍图；复用包围图的第 50 句已被两人认作倒退，不能再当无损省图。
- 《封神》373 句、43 张上屏，约 8.67 句/张。检查 297 句破貂及 326 句偷伞，不因短而删；《梦十夜》一张未上屏的角色底图曾作九次参考。见 `.workflow/evidence/unattended/{ZH,JA}/actual-exposure.json`、`trial.json`。

## Progress

- Check before: c47564c3c，`.workflow/evidence/visible/log/director6.log`，19 个文件 173 项通过。仅为现有专项的基线，不表示通过新增验收。
