# 35: 前段审阅与回看，素材出错、重画与重画候选

**Effort:** v8-rebuild
**Blocked by:** 27, 33
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{review}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/review.spec.ts`, `packages/ui/src/features/{assets,rework}/**`, `tests/e2e-v8/assets.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「3」「6」；`.workflow/research/ux-v8-brief.md` 三.5、三.8；`.workflow/research/ux-direction-v7.md` §4、§8.4；`.workflow/decisions.md` 2026-12-13「v7 复查后的六项取舍」(1)；`.workflow/research/v8-restore-map.md`；`.workflow/specs/v8-rebuild.md`「6」；`.workflow/research/ux-v8-brief.md` 三.9–10；`.workflow/research/ux-direction-v7.md` §9
**Base commit:** 5896274a3bc08f1781f170d9361d0e182948d18b

- [x] 本任务由原 35、36 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] 目录：`ChapterNav` 加拆分、合并、改名、调序、卷级拆合与恢复原始划分，以及整卷 / 整章 / 批量「不参与改编」；只在目录保留「查看原文」；已制作内容先看 `ImpactList` 再应用；未完成导入可继续核对或放弃
- [x] 插图筛选（仅原书有图时）：保留 / 排除、全选；上传额外参考图只作参考
- [x] 画风审阅：来源列（自由创作或画风库，引用时显示「参考：画风库 · 条目名」）、4 张样张、就地编辑描述、「不要的写法」标签、「跟画师说」、确认画风；自由创作定稿后「存入画风库」
- [x] 主要角色：按造型采用，带意见重出候选；回看画风或造型时选「只采用新依据，保留现有画面」或「重画列出范围」
- [x] 审阅页与会话中的口头批准同步（行为断言）；各审阅页草稿暂离保留、明确放弃才清
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] 素材出错在 1440×900 一屏内：左列出错图、中列本场画面条与错误说明与按剩余空间缩放的出错图、右列 260 列出本次失败的可用处理与后果；提交后显示处理中，成功后才消项
- [x] 六种处理（原图重试、换说法重试、改画面并比较新方案、占位、跳过、挑候选）各有行为断言
- [x] 重画：按章、角色、地点、单图与过期 / 失败筛选，选择跨筛选保留；格子 160×120；右列 300 汇总实际图集与原因；可指定候选来源与数量、停止重画、查看实际使用范围
- [x] 重画候选：`CandidateCompare` 逐对象采用或放弃；部分失败只重试失败项；1920 宽一行至少 3 个对象
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C09、C10、C14、C15、C19、C21、C22、C23、C24；行为规则 B05；0.2.0 恢复 R:599、R:600、R:601、R:610、R:613；验收场景（实现） S13、S38、S39、S40、S42

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 35）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `review-outline-*`、`outline-bulk-*`、`review-illustrations-*`、`review-visual-*`、`review-characters-*`、`revisit-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 36）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/assets.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `asset-error-*`、`asset-choice-*`、`asset-retry-*`、`redraw-*`、`redraw-candidates-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- 实现：dot4（Slack `#shizuku-dots`，Astra Ultra 子任务），补丁基线 `5896274a`，49 个文件。rebase 到 62、63 之上时 `Studio.tsx` 有两处冲突：开始/停止按钮保留 63 的预检隐藏逻辑；流程轨合并两边，用 63 的适用步骤和当前步，加上 35 的跳转到审阅页。
- 尚缺：对账表里标「缺」的断言（移界、合卷、删卷、批量删除，按范围重画，逐对象口头批准等），已交给 dot4 做增量补丁 35b。草稿结构化字段的契约缺口归 64。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint`，退出 0（vitest 1789）；完整 v8 Playwright 33/33（含 review、assets）；截图在 `shots/`。
- 视觉复核按规格「九」在合入后独立执行，结论见 `independent-review.md`。
- Review: waived - 逐任务代码审查改为验收对账；视觉复核合入后独立执行; user, 2026-12-14
