# 63: 33 视觉复核返工：会话原语、队列用词与布局、制作台与侧栏结构

**Effort:** v8-rebuild
**Blocked by:** 33
**Covers:** W3
**Files:** `packages/ui/src/features/{studio,queue,sessions}/**`、`packages/ui/src/kit/chat/**`、`packages/ui/src/kit/{navigation,lists}/**`（只限 SwitchList、SlidingIndicator 这类会话列表要用的原语）、`DESIGN.md`（同步）、对应 locales、`tests/e2e-v8/{studio,sessions}.spec.ts`（只在 DOM 结构变化时更新定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/33/independent-review.md`；`DESIGN.md`（104-105 状态用词）；`.workflow/research/ux-v8-brief.md`
**Base commit:** b554d5aef132f29d4e942e914dba8e80cc09b2dd
**Status:** active

- [ ] blocking：SessionListItem 选中态清楚可辨（SlidingIndicator 或 data-active 底色），副标题不再掉到头像下面
- [ ] blocking：MessageList/Timeline/DecisionCard：引用和重试尾轮走 MessageList 的 `.tail`，不被拉成通栏；「补充意见」输入框和卡片同宽；「待确认」「已处理」区分着色；悬浮滚动条不再压进卡片；新会话显示开场语，不留整屏空白
- [ ] blocking：附件预览改成面板内联预览，或用灯箱加 ZoomImage（媒体圆角），不再用带标题栏的 Dialog 包一张直角图片
- [ ] blocking：队列用词按 `DESIGN.md`（排队中、待确认、已中断、出错）；正在运行的作品用主卡展示；等待中的作品提示可以拖动调序，去掉无关的「立即停止」
- [ ] 侧栏制作组：`.heading` 不再无条件高亮；状态词改为「出错（红字）」和「已中断」
- [ ] 制作台：章节缩略图改成 64×36 的 16:9 横格，章节行之间加 hairline 分隔；单作品的卷不显示多余的子按钮；「开始/继续制作」恢复为主按钮；ProducerDock 收成一体式单行条；ChapterChain 整步可点，1280 宽度下不出现孤项折行；预检改成单行报数加折叠明细；提案卡过滤内部同步标签，修掉单图上下的黑边
- [ ] 报告里的 minor 项能顺手做的一起做，不做的逐条说明原因；player-chat 的舞台补拍留给 T3 播放器落地后

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/63/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts tests/e2e-v8/sessions.spec.ts` → 全绿，三档亮暗截图写入
3. 换一个新的 `design-advisor`，用 63 的截图对照 `33/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/63/recheck.md`）
