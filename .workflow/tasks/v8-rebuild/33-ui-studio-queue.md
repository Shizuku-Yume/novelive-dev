# 33: 制作台、流程轨、需要你与队列，会话面板与制作组

**Effort:** v8-rebuild
**Blocked by:** 20
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{studio,queue}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/studio.spec.ts`, `packages/ui/src/features/{sessions}/**`, `tests/e2e-v8/sessions.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「3」；`.workflow/research/ux-v8-brief.md` 三.4–5、三.15 队列；`.workflow/research/ux-direction-v7.md` §3–5；`.workflow/research/v8-restore-map.md`；`.workflow/specs/v8-rebuild.md`「4」；`.workflow/research/ux-v8-brief.md` 二.8；`.workflow/research/ux-direction-v7.md` §6
**Base commit:** c12610d6af3295fbf2306bcf861bfb109444ab0d
**Status:** active

- [ ] 本任务由原 33、34 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [ ] T2：页头（作品设置、导出与分享、重画、停止或继续）、流程轨、左列卷与作品列表、右列需要你与 `ChapterNav` 看板、底部制片输入条（属于工作台，Ctrl/⌘+J）
- [ ] 「需要你」只读事项索引，点击直达；章展开显示真实步骤链、执行细节、会话与可用操作（单章 / 批量重试、重做本章、设置 / 取消优先）；准备状态与预检故障直达设置
- [ ] 停止、继续、恢复本章制作直接调用契约，不经模型；行为断言：停止后不再出现新写入，停止中批准显示「继续制作后执行」
- [ ] 队列页：顶部正在制作的大卡、等待原因、异常与已停止分组、拖动调序、排到下一位、立即切换
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 侧栏成员行打开对应真实会话；会话切换器按待处理 / 出错、运行、中断、历史、专项分组，编剧审稿导演按卷章折叠，画师与监修按资产域；面板头「这个成员的设置」直达并能返回
- [ ] 上下文芯片（页面、对象、选区、引用）可移除；`@职务` 只改收件人；草稿按作品与会话保存，起草后固定对象
- [ ] 消息时间线：创作者消息右对齐墨色气泡；成员交付、系统动作与差异不包气泡；连续只读动作合并；思考只示时长；`ActionCard` 展示差异或前后图；决定卡提交即回执；没有撤销
- [ ] 只发附件或引用；粘贴图片与预览；运行中插话；出图中选「只打断这张 / 下一张生效」；尾轮重试；停止；错误卡带分类动作
- [ ] 面板覆盖不挤压、无遮罩；输入框在面板内展开 ≤ 一半；最大化同底色
- [ ] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C08、C21、C01；行为规则 B07、B08；0.2.0 恢复 R:608、R:609、R:620；验收场景（实现） S18、S31、S24、S26、S27、S28、S33、S35

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 33）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `studio-*`、`queue-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 34）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/33/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/sessions.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `player-chat-*`、`proposal-*`、`studio-*`、`sessions-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
