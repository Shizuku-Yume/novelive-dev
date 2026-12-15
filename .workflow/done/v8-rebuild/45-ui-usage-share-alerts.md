# 45: 用量、导出与分享、通知浮层与画风库页

**Effort:** v8-rebuild
**Blocked by:** 25, 27
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{usage,share,alerts}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/usage-share-alerts.spec.ts`（`features/share` 只含导出，安装归 `features/install`）, `packages/ui/src/features/{styles}/**`, `tests/e2e-v8/styles.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「10」；`.workflow/research/ux-v8-brief.md` 三.12、三.15；`.workflow/research/ux-direction-v7.md` §12；`.workflow/research/v8-restore-map.md`；`.workflow/research/ux-v8-brief.md` 三.8；`.workflow/research/ux-direction-v7.md` §8、K7 画风库；`.workflow/decisions.md` 2026-12-07「画风库样本」
**Base commit:** b8801f61ccefeda9c215aa9bf5c66c705518789e

- [x] 本任务由原 45、46 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] 用量 T1：时间范围（含自定义日期与粒度）、KPI 五格、全宽图表（高 300，`--c1…--c6`）、明细表；按作品 / 章 / 模型 / 职务切换并可下钻；未统计工程的说明；无金额
- [x] 导出与分享 T1 两列：左列按清单预览（卷、作品、章「含正文 / 仅目录 / 未发布」、素材统计、检查项可点到对应图或章、玩家看到的样子），右列 340 选项固定；导出位置、进度、取消、失败重试、实际版本
- [x] 铃铛浮层：按作品分组（28px 封面、名称、待处理数），每条一行（成员头像、章场摘要、相对时间），已处理折叠到组尾，「全部标为已读」；点击按事项定位到具体尝试或候选组
- [x] wire 通知深链载荷 from 25：系统通知点击与站内同一落点
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] T1 画风库网格；详情 T2：样本（来源可见、确认与弃用）、画风描述两栏（画法 / 不要）、排除要求标签
- [x] 参考图分析：逐张分类、暂停、分析步骤失败重试
- [x] 手动试画：提示词、素材类型、人物参考与描述、「AI 润色」「AI 想一张」；试画结果不进样本
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C25、C38、C39、C40、C11、C12、C13、C14；行为规则 B14；0.2.0 恢复 R:621、R:622、R:614、R:615、R:616；验收场景（实现） S44、S45

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 45）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/45/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/usage-share-alerts.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `usage-*`、`export-*`、`notifications-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 46）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/45/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/styles.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `styles-*`、`style-detail-*`、`style-analysis-*`、`style-samples-*`、`style-trial-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- Check after: d11263a2 — 严格检查、构建、样式及 Electron shell/styles/usage-share-alerts 6/6，联合 bible/library/styles/usage-share-alerts 8/8，含非首章发布通知进入播放器（45/compact.log、integrated.log）。系统通知通过真实深链验收，未操作 OS 通知中心。
- Review: waived - 按指定关口集中审查，独立 Review45 指出 3 项主要与 2 项次要问题，纳入 74；不代表视觉放行; user, 2026-12-15
