# 01: 隔离真实连接并限制两书总图数

**Effort:** two-books
**Blocked by:** None
**Task type:** spike
**Covers:** W2
**Files:** .workflow/specs/two-books.md
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7935ac2bbf4f81635c39cf6c5caf8d5ccebf28b4

- [x] 共用持久化额度；生成和编辑在发出前预占，不重复发送未明结果，任何密钥和连接都不出现在报告。
- [x] 留存可复核的本地计量和界面证据，明确证明范围和未完成部分。

## Progress

- 日志按请求记发出、返回、张数和状态。重启前确认在途为零，复用同一份账本；前 15 笔与作品用量一一对应。已用图 0/40。拒绝的第一笔只保存状态码，已纠正后续记录方式。
- 两本导出后已停止中转。共 120 笔：97 次文字（含 1 次拒绝），23 张图片全部收到，0 在途、0 结果不明。中转与两工程计数一致。剩余 17 张不作为必须用完的配额。后续实验必须合并计数。
- 计时口径：阶段耗时按实际工作流执行起止和章步骤完成时间，不含等待人工确认。样片按请求耗时，含首笔拒绝，不含界面操作。请求数按实际发送时所处阶段计，含制片通报；并行请求不相加为用户等待时间。证据见本地 `times.json`、`requests.json`、`observation.json`。

- Check before: 88469bc2c，`.workflow/evidence/two-books/baseline.log`，六个文件 46 项。
- Check after: `pnpm test tests/unit/v8/k8-usage.test.ts` 通过。
- Review: pass (base 7935ac2bbf4f81635c39cf6c5caf8d5ccebf28b4, reviewer oracle)

## Findings

首轮 97 个文本请求、23 个图片请求，均能在持久化账本核对，未知 0；服务端首次 400 的原文被中转吞掉，不能追认具体原因。按预占时刻记数，独立回执不含出站先后时间戳，不能回推排队时间。原始核算见 two-books/observation.json 与 times.json。新一轮另立账本，40 张硬上限。
