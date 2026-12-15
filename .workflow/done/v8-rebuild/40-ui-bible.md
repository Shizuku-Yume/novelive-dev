# 40: 设定集档案与游玩边玩边改

**Effort:** v8-rebuild
**Blocked by:** 27, 37
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{bible}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/bible.spec.ts`, `packages/ui/src/features/{player}/**`, `tests/e2e-v8/player.spec.ts`, `packages/player/src/**`（仅为热更与图层定位所需）
**Read first:** `.workflow/specs/v8-rebuild.md`「7」；`.workflow/research/ux-v8-brief.md` 三.11；`.workflow/research/ux-direction-v7.md` §8.1–8.2、§8.4；`.workflow/research/ux-v8-reality-audit.md` 设定集各节；`.workflow/research/v8-restore-map.md`；`.workflow/specs/v8-rebuild.md`「8」；`.workflow/research/ux-v8-brief.md` 三.7；`.workflow/research/ux-direction-v7.md` §11；`.workflow/research/../evidence/agent-crew/baseline-0.2.0/player-*.png`
**Base commit:** 10d659f16bf378b5baea068014414276ed0ecabf

- [x] 本任务由原 40、41 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] wire 原文阅读器路由与 `Citation` 落点 from 37
- [x] 分页：角色、地点、插图、画风、世界与术语、原文、待确认；页头「让制作组改」带当前对象；截至章节防剧透
- [x] 角色：左列主要 / 其他角色（超过 20 人才有搜索），中列立绘与 `KvRow`、造型与表情 120 格、称呼、已知事实、冲突与证据、变化时间线、人物关系，右列（≥1600）新造型候选、相关角色、出现位置；1440 一屏不滚动
- [x] 地点：主图 `min(360px,40vh)`、变体 240×135；插图：画廊与详情列
- [x] 图片上「换成我的图」「重画这张」只在悬停或键盘聚焦时出现；上传参考资料；不提供字段手改
- [x] 世界与术语：译名表（原文、译名、注音）；画风页显示参考来源
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] 舞台外观与能力完全保留 0.2.0：快存快读、已读跳过、自动播放倍率、存档（场景缩略图、无上限）、回看正序、旧档查看与删除、章末等待；覆盖层用毛玻璃；章节层用 `ChapterNav`
- [x] 工程每个可玩章右上角两个透明图标「问制作组」「去剧本」，首章门禁时多「确认本章」；无顶栏、无遮罩；会话面板覆盖舞台，舞台不缩小（断言舞台 boundingBox 不变）；面板带当前句与场，可定位舞台图层
- [x] 改动交付后原地刷新并提示「已更新」；只对当前发布及其实际资源热更，未采用图不热换；删除句后落到邻近句
- [x] 导入的作品只有游玩操作；全局游玩偏好与设置页共享
- [x] 清零 `controls.css` 的 lint 警告
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C17、C18、C20、C02、C27、C44、C45；行为规则 B13、B15；0.2.0 恢复 R:611、R:612、R:613、R:596、R:624、R:625、R:626；验收场景（实现） S24、S25、S41、S43、S47

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 40）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/40/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/bible.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `bible-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 41）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/40/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/player.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `player-*`、`review-play-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- 实现：dot4（Slack `#shizuku-dots`，Astra Ultra 独立子任务），`40.patch`（基线 `cdf0b5f6`），60 个文件，零 creator 改动。2 处 creator 热更契约限制（`editor.applyDraft` 未发 `chapter.changed`；`text` 发布策略拦下表情/删句结构变更）均实测记录并入 `runbook/followups.md`。
- 本机真实 Electron 验收修复两处桌面实机布局问题：（1）`Bible.module.css` 主列间距调至 `--space-3`，适配 32px Electron 桌面标题栏使 1440×900 设定集主列零溢出；（2）`Crew.module.css` 补 `overflow: hidden` 且 `V8Shell.module.css` 在 `max-height: 600px` 将作品子入口排为紧凑两列，保证 `700×500` 矮窗下成员列表可滚且不遮挡按钮。
- Check after: d4b6b3ab665d52cc3a96418b7ea981cf1862c2d0 — `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint` 退 0（vitest 1795/1795）；完整真实 Electron v8 E2E 52/52 覆盖通过（全套 51/52 + 侧栏修复后 `shell`/`bible`/`player` 9/9 全绿），794 张三档亮暗截图写入 `.workflow/evidence/v8-rebuild/40/shots/`。
- Review: waived — 现任务代码审查改为验收对账；独立视觉复核随后由新 `design-advisor` 执行。
