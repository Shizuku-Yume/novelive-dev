# 04: 让开工首估和两次修正都能对账

**Effort:** shot-followthrough
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/domain/usage/, packages/creator/src/contract/, packages/creator/src/app/, packages/ui/src/features/create/, packages/ui/src/features/studio/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-import.test.ts tests/unit/v8/k8-usage.test.ts tests/unit/v8/sample.test.ts` → 专项通过 (on base: passes)

- [ ] 六书以正文长度、主要人物数、地点数和动作场面为输入。每阶段只用当时能看到的资料：导入时只看原文和已有设置，未知量明示粗估；目录确认后用已整理的角色、造型、场所和章节修正；分镜完成后按实际待画、必需底图和跨场复用去重，再修正一次。不得偷看尚未产生的设定、最终出图或退稿。
- [ ] 同一口径计整书返回图数，含封面、参考底图、退稿和重画；已有素材不重计。三次区间和当时已画数独立保存，重启、切书、部分重排不改写历史。超量提示沿用现有规则，不能随已画数上涨抹掉首估误差。
- [ ] 冻结样本后逐本留一验证；列出每本三个阶段的输入、预测上下限、实耗与偏差。每阶段六本中至少五本落在闭区间，每本每阶段上限 ≤ 下限 × 2，零需求只允许 0–0。不能挑有利阶段、按书名分支或用均值掩盖漏报。某阶段缺少历史资料须用当期可见输入重放并注明，不能伪造历史界面数字。
- [ ] 用实际导入、确认目录、分镜完成、恢复和跨书验证三个时点；保留四语截图。只做本地回放，不另发图。

## 对照片段

- 冻结六次从空工程走完整流程的实耗：成绩表首版《孔乙己》13、《二十年后》10，默认《凡卡》18、《梦十夜·第一夜》16、《猴爪》45、《大铁椎传》25。以真实返回图为目标，不用正文引用数。输入分别见 `.workflow/evidence/{two-books,acting/third,unattended,visible/holdout}`。
- 《大铁椎传》首估 4–12，目录后 5–9，分镜多次补交后再收窄；最终 25，不能用完成时的区间证明开工前准确。核对 H/ZH/events.jsonl、H/release.json。
- 另列第七本压力对照：《封神》默认只收到 27 张时中断，原分镜最低需求 58；人工减量补完累计 55。三者不可互换，不把 27 当成实际完本数。附上以《封神》补完版替代《凡卡》时同六书窗口的命中结果，不混入默认六书分母。

## Progress

- Check before: dac08bddd 后的已有专项，`.workflow/evidence/unattended/forecast-new.log`，导入与用量等 61 项通过。仅为现有专项的基线，不表示通过新增验收。
