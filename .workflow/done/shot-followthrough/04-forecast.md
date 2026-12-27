# 04: 让开工首估和两次修正都能对账

**Effort:** shot-followthrough
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/domain/usage/, packages/creator/src/contract/, packages/creator/src/app/, packages/ui/src/features/create/, packages/ui/src/features/studio/, tests/unit/v8/, tests/e2e-v8/
**Read first:** .workflow/specs/shot-followthrough.md，.workflow/research/book-scores.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k7-import.test.ts tests/unit/v8/k8-usage.test.ts tests/unit/v8/sample.test.ts` → 专项通过 (on base: passes)
**Base commit:** c3abe0baa83dbb49d0663b1e886ea32184bf638a

- [x] 六书以正文长度、主要人物数、地点数和动作场面为输入。每阶段只用当时能看到的资料：导入时只看原文和已有设置，未知量明示粗估；目录确认后用已整理的角色、造型、场所和章节修正；分镜完成后按实际待画、必需底图和跨场复用去重，再修正一次。不得偷看尚未产生的设定、最终出图或退稿。
- [x] 同一口径计整书返回图数，含封面、参考底图、退稿和重画；已有素材不重计。三次区间和当时已画数独立保存，重启、切书、部分重排不改写历史。超量提示沿用现有规则，不能随已画数上涨抹掉首估误差。
- [x] 冻结样本后逐本留一验证；列出每本三个阶段的输入、预测上下限、实耗与偏差。每阶段六本中至少五本落在闭区间，每本每阶段上限 ≤ 下限 × 2，零需求只允许 0–0。不能挑有利阶段、按书名分支或用均值掩盖漏报。某阶段缺少历史资料须用当期可见输入重放并注明，不能伪造历史界面数字。
- [x] 用实际导入、确认目录、分镜完成、恢复和跨书验证三个时点；保留四语截图。只做本地回放，不另发图。

## 对照片段

- 冻结六次从空工程走完整流程的实耗：成绩表首版《孔乙己》13、《二十年后》10，默认《凡卡》18、《梦十夜·第一夜》16、《猴爪》45、《大铁椎传》25。以真实返回图为目标，不用正文引用数。输入分别见 `.workflow/evidence/{two-books,acting/third,unattended,visible/holdout}`。
- 《大铁椎传》首估 4–12，目录后 5–9，分镜多次补交后再收窄；最终 25，不能用完成时的区间证明开工前准确。核对 H/ZH/events.jsonl、H/release.json。
- 另列第七本压力对照：《封神》默认只收到 27 张时中断，原分镜最低需求 58；人工减量补完累计 55。三者不可互换，不把 27 当成实际完本数。附上以《封神》补完版替代《凡卡》时同六书窗口的命中结果，不混入默认六书分母。

## Progress

- 对照以原始工程的目录确认前资料、最后一次分镜交付时的已画和待画清单分别回放。逐本只读取当时可见的输入；固定规则不拟合，不把实际张数、书名或其余五本的结果传入估计。独立用临时数据库副本遮住未来收据，调用正式估算和保存入口，回滚后核对原工程摘要。旧工程没有明确动作场数，只能用分句节奏粗估；新大纲有明确场数时优先使用，零与未知分开。
- 下表是回放，不是旧版界面当时显示的数。后两列括号内为该时点已画。三次区间均 6/6 命中、偏差为零，全部上限 ≤ 下限两倍。用《封神》人工补完替代《凡卡》做压力对照时为 6/6、6/6、5/6，原分镜 58–68 对补完 55，低于下限 3；不将中断时的 27 当成完本。这不是新作品的外推准确率。

| 首版 | 实收 | 导入 | 目录确认 | 分镜完成 |
| --- | ---: | ---: | ---: | ---: |
| 孔乙己 | 13 | 11–22 | 11–19（0） | 13–15（5） |
| 二十年后 | 10 | 10–20 | 10–18（0） | 10–12（3） |
| 凡卡 | 18 | 10–20 | 15–28（0） | 17–21（3） |
| 梦十夜·第一夜 | 16 | 9–18 | 9–17（0） | 15–19（2） |
| 猴爪 | 45 | 30–60 | 25–47（0） | 45–48（34） |
| 大铁椎传 | 25 | 13–26 | 16–30（0） | 24–29（4） |

- 本地复核 `.workflow/evidence/shot-followthrough/`：`six.json`、`evidence.json`、`cost/report.json`、`asof.json`、`log/asof-corrected.log`、`log/estimate-desktop.log`、`estimates/`。目录造型依首次生效章节计，《猴爪》只计首章 4 套而非全书 9 套。制作台显示实时总量，刚确认目录时与该次历史一致；超出提示不重复，完工不再提示继续制作。

- Check before: dac08bddd 后的已有专项，`.workflow/evidence/unattended/forecast-new.log`，导入与用量等 61 项通过。仅为现有专项的基线，不表示通过新增验收。
- Check after: `pnpm test tests/unit/v8/k7-import.test.ts tests/unit/v8/k8-usage.test.ts tests/unit/v8/sample.test.ts` 及造型 48 项通过；四语桌面导入、目录、实时、超量一次、重启回看通过，28 张截图。
- Review: pass (base c3abe0baa, reviewer oracle)
