# 01: 隔离真实连接并限制两书总图数

**Effort:** two-books
**Blocked by:** None
**Task type:** spike
**Covers:** W2
**Files:** .workflow/specs/two-books.md
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7935ac2bbf4f81635c39cf6c5caf8d5ccebf28b4
**Status:** active

- [ ] 共用持久化额度；生成和编辑在发出前预占，不重复发送未明结果，任何密钥和连接都不出现在报告。
- [ ] 留存可复核的本地计量和界面证据，明确证明范围和未完成部分。

## Progress

- 日志按请求记发出、返回、张数和状态。重启前确认在途为零，复用同一份账本；前 15 笔与作品用量一一对应。已用图 0/40。拒绝的第一笔只保存状态码，已纠正后续记录方式。

- Check before: 88469bc2c，`.workflow/evidence/two-books/baseline.log`，六个文件 46 项。
