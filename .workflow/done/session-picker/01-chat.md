# 01: 当前成员的新会话与工具阅读

**Effort:** session-picker
**Blocked by:** None
**Read first:** DESIGN.md 会话原语规格
**Check:** `pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/chat-tool-results.test.ts` → 会话归属和工具展示测试通过 (on base: passes, 11 + 2)
**Base commit:** 1d05b913c6bbfeb1c37d2ecb5ecedbed2d49eed1

- [x] 当前作品、当前角色的「切换会话」顶部可新建独立会话，首条发言自动命名，不抢制作任务。同章续用、不同章分开，切换保留草稿。
- [x] 去掉本会话记录及其专用查询，历史会话按更新时间列出，不影响正常上翻与卡片定位。核查各角色任务归属。
- [x] 工具操作默认简短，分卷大纲、长文和流程渐进展开，全文与原文引用仍可用。Electron 窄宽截图核对。

## Progress

- Check after: k2-sessions 与 chat-tool-results 共 15 项通过。定向测试、Electron 路径见 `.workflow/evidence/session-picker/checks.log`。
- Electron：两章各自打开编剧对话，新建独立对话发言并重开，切回第一章仍保留草稿，切换与创建均无附加模型请求。七章样书中展开制作流程、设置、分卷概述、首章与末章，318/390/818 px 三档内容区均无横溢。
- 核查七职务制作归属，制片个人讨论不接制作回执；同章并行插图从章节链或具体画面回到实际绘制与监修会话。
- 重画候选只记画师时，按画师关联的监修会话打开，重复进入续用同一会话。定向 Vitest 合计 107 项通过，模块边界、类型检查及 lint 通过。
- Review: pass (base 1d05b913c6bbfeb1c37d2ecb5ecedbed2d49eed1, reviewer oracle)
