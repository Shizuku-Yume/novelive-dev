# 37: 原文阅读器与剧本：文档编辑、应用、场次来源与改写

**Effort:** v8-rebuild
**Blocked by:** 25, 33
**Covers:** W3, W4
**Delivers:** 原文阅读器路由与 `Citation` 落点
**Files:** `packages/ui/src/features/{source}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/source.spec.ts`, `packages/ui/src/features/{script}/**`, `tests/e2e-v8/script.spec.ts`, `tests/e2e-v8/script-source.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「7」原文；`.workflow/research/ux-v8-brief.md` 三.11 原文；`.workflow/research/ux-direction-v7.md` §8.3；`.workflow/research/v8-restore-map.md`；`.workflow/specs/v8-rebuild.md`「5」；`.workflow/research/ux-v8-brief.md` 三.6；`.workflow/research/ux-direction-v7.md` §7.1–7.3；`.workflow/research/ux-direction-v7.md` §7
**Base commit:** b8801f61ccefeda9c215aa9bf5c66c705518789e

- [x] 本任务由原 37、38、39 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] 卷章目录、阅读栏最宽 720、段号在左边距；原文超过 20 章时有页头搜索
- [x] 选中文字浮出 `SelectionToolbar`：引用给制作组、查出处
- [x] 全产品的 `Citation` 点击跳到原段并高亮，拆合调序后仍准确，返回回到原处（行为断言覆盖四类出处）
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] wire 原文阅读器路由与 `Citation` 落点 （组内接线：在本任务内接通，并有断言覆盖）
- [x] T2 三列：`ChapterNav`、文档式编辑器（最宽 820）、≥1600 宽时显示的本场画面与角色与「查看原文」，窄时收进中列顶部
- [x] 插入行、拖动排序、`@` 说话人、多选；行内独白、显示名、注音、文字标记、停顿；自动暂存与 Ctrl+Z
- [x] 应用前 `ImpactList`；在途下游选「按新稿重来 / 旧批次跑完」；无差异不派工；行为断言：应用后播放器读到新发布
- [x] 「讨论这一场」块级入口与选中文字的「问制作组 / 引用到对话」
- [x] 场次的原段边界可见可调；原文分屏对照
- [x] 草稿舞台预览（用 `@novelive/player` 舞台渲染当前草稿，不发布）
- [x] 选场改写交给编剧，结果作为待选逐差异采用；待选结果可放弃
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C16；行为规则 B10；0.2.0 恢复 R:617、R:618、R:619；验收场景（实现） S14、S15

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 37）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/37/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/source.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `bible-source-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 38）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/37/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `script-*`、`script-apply-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
3. （原 39）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/37/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script-source.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `script-preview-*`、`script-source-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- 实现：dot4（Slack `#shizuku-dots`，Astra Ultra 独立子任务），`37.patch` + `37b.patch`（基线 `b8801f61`），37 个文件。
- rebase 到 `dev-main`（含 35、62、63）解决 6 处壳层、locales 与测试夹具冲突。
- 本机真实 Electron 验收发现并由 `Fix37Electron` 修复两处问题：（1）`script.spec.ts:56` 直接调用 `page.setViewportSize` 污染 Playwright `emulatedSize` 导致缩回 1280×800 仍按 1920×1080 裁剪，改为统一走 `onStudio` 的 `resize()`；（2）`Reader.tsx:141` 按对象引用 `[at, fail]` 重载同章导致选区在点击后被清空，且全局 `scroll` 捕获未过滤非正文容器，已改为按值依赖并只响应正文祖先滚动。
- 本机无头 Xvfb 真实 Electron 全量门禁：`NL_REPLAY=strict pnpm check`（vitest 1789/1789）、`pnpm build`、`pnpm check:boundaries`（`creator-subdomain-index` 36/37）、`stylelint` 全退 0；完整 v8 E2E **38/38 全绿**（含 37b 跨段拖动与独立表情异步交错），524 张三档亮暗截图写入 `.workflow/evidence/v8-rebuild/37/shots/`。
- 两处 creator 契约缺口（卷内图修订、标记提案公开生成入口）由卡 64 补齐并接线；独立视觉复核随后由新 `design-advisor` 执行。

- Check after: 10d659f16bf378b5baea068014414276ed0ecabf — `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint` 退 0（vitest 1789/1789）；真实 Electron `playwright.v8.config.ts` 38/38 通过，524 张截图写入 `.workflow/evidence/v8-rebuild/37/shots/`。
- Review: waived — 现任务代码审查改为验收对账；独立视觉复核随后由新 `design-advisor` 执行。
