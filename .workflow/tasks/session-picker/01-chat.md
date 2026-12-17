# 01: 当前成员的新会话与工具阅读

**Effort:** session-picker
**Blocked by:** None
**Read first:** DESIGN.md 会话原语规格
**Check:** `pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/chat-tool-results.test.ts` → 会话归属和工具展示测试通过 (on base: passes, 11 + 2)

- [ ] 当前作品、当前角色的「切换会话」顶部可新建独立会话，首条发言自动命名，不抢制作任务。同章续用、不同章分开，切换保留草稿。
- [ ] 去掉本会话记录及其专用查询，历史会话按更新时间列出，不影响正常上翻与卡片定位。核查各角色任务归属。
- [ ] 工具操作默认简短，分卷大纲、长文和流程渐进展开，全文与原文引用仍可用。Electron 窄宽截图核对。
