# 01: 会话活动明细与阅读布局

**Effort:** activity-detail
**Blocked by:** None
**Read first:** DESIGN.md、.workflow/specs/crew-feedback.md
**Check:** `pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/f10-markdown.test.ts tests/unit/v8/k3-source.test.ts` → 会话、Markdown、原文回归通过（on base: passes，分组合跑）

- [ ] 按连续活动折叠，不跨消息、交接与决定。展示可公开的模型思考摘要，只有耗时不提供空展开；核对全部工具及其不同动作，流程、图片、引用和变更各按内容排版。
- [ ] Electron 侧窗窄宽与最大化：滚动条靠近面板边缘，输入栏单行文字与图标居中，多行输入保持可操作。
- [ ] 原文段号不拆行、不裁切，正文首行对齐，引用与查找仍定位到原段。
