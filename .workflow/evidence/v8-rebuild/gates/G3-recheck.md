**G3 仍有两项 blocking：**

- **第 2 项：已交付成果只预览、不派工。** 两章发布后合章，预览列出 `chapter_write`、`chapter_publish`，应用却返回空执行清单；调序列出的 `continuity` 同样未被消费。`domain/impact/index.ts:495–507,587–613` 只处理在途、排队任务及显式重画，`app/handlers/editor.ts:48–53` 无其他派工入口。`tests/unit/v8/k4-outline.test.ts:172–196` 反而断言执行清单为空，偏离行为 §4.1:115。
- **第 3 项：预检仍漏掉实际会执行的任务。** 已有合格画风候选、设定集有主要角色但尚无造型资产，关闭 `chapter_paint`、缺图片模型后开工：`app/handlers/preflight.ts:34–57` 只查已有待画资产，遗漏 `crew/workflow/plan/review.ts:295–315` 随后创建的必需造型。另按 `tests/unit/v8/g3-73.test.ts:144–174` 的配置，指定有效的 B 章恢复可绕过 A 章被禁用的审稿工具；预检只查 B（`preflight.ts:89–90`），实际调度只是把 B 排前，仍执行 A（`crew/workflow/queue/selection.ts:24–30`）。
