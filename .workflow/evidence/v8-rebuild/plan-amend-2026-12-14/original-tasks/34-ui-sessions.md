# 34: 会话面板与制作组

**Effort:** v8-rebuild
**Blocked by:** 15, 19, 20
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{sessions}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/sessions.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「4」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 二.8；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §6；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/34/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/sessions.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `player-chat-*`、`proposal-*`、`studio-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/34/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 侧栏成员行打开对应真实会话；会话切换器按待处理 / 出错、运行、中断、历史、专项分组，编剧审稿导演按卷章折叠，画师与监修按资产域；面板头「这个成员的设置」直达并能返回
- [ ] 上下文芯片（页面、对象、选区、引用）可移除；`@职务` 只改收件人；草稿按作品与会话保存，起草后固定对象
- [ ] 消息时间线：创作者消息右对齐墨色气泡；成员交付、系统动作与差异不包气泡；连续只读动作合并；思考只示时长；`ActionCard` 展示差异或前后图；决定卡提交即回执；没有撤销
- [ ] 只发附件或引用；粘贴图片与预览；运行中插话；出图中选「只打断这张 / 下一张生效」；尾轮重试；停止；错误卡带分类动作
- [ ] 面板覆盖不挤压、无遮罩；输入框在面板内展开 ≤ 一半；最大化同底色
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:620；C 项 C01、C21；行为规则 B07、B08；验收场景（实现） S24、S26、S27、S28、S33、S35
