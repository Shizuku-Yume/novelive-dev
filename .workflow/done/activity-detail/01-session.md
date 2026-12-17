# 01: 会话活动明细与阅读布局

**Effort:** activity-detail
**Blocked by:** None
**Read first:** DESIGN.md、.workflow/specs/crew-feedback.md
**Check:** `pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/f10-markdown.test.ts tests/unit/v8/k3-source.test.ts` → 会话、Markdown、原文回归通过（on base: passes，分组合跑）
**Base commit:** ae40be9a79da7fddd9133545f2f883d94552f2f1

- [x] 按连续活动折叠，不跨消息、交接与决定。展示可公开的模型思考摘要，只有耗时不提供空展开；核对全部工具及其不同动作，流程、图片、引用和变更各按内容排版。
- [x] Electron 侧窗窄宽与最大化：滚动条靠近面板边缘，输入栏单行文字与图标居中，多行输入保持可操作。
- [x] 原文段号不拆行、不裁切，正文首行对齐，引用与查找仍定位到原段。
- [x] 头像悬停放大并切换成员；列表只切换当前成员的会话，能找到早期历史并保留草稿。手动与工作流按任务、对象统一命名，不调用模型。
- [x] 同一会话内按本人发言和任务摘要定位历史，能跨过最近 50 条记录，且不再发送内容或新建会话。

## Progress

- Check after: 定向 Vitest 10 文件 64 项通过，含会话、Markdown、原文。会话契约与展示净化定向 16 项通过。证据 `.workflow/evidence/activity-detail/checks.log`。
- Electron：画风工具、交接、成果卡、成员历史与原文 5 项通过。独立工程副本中读取原先只显示 1855 毫秒的记录，并从 327 条记录中回到首条任务，未发请求。合成样书验证第 1、20、101、1000 段不拆行；过程分组、头像悬停、调宽、最大化和重开通过。四档滚动条距外框约 5.8 px，三图标对单行文字的中心偏差为 0。
- 交接行落在上一页、两种单图意见进入历史的边界已验证。类型、Lint 和模块边界通过。
- Review: pass (base ae40be9a79da7fddd9133545f2f883d94552f2f1, reviewer oracle)
