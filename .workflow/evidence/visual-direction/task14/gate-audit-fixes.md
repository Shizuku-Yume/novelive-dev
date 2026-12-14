# visual-direction 二次收口：修复项审计报告（Task 14 / fix-audit）

- **审计基线**：worktree `/home/shizuku/Project/Novelive-worktrees/vd-14`，分支 `visual-direction/14`，集成头 `8232a6bb`（`git diff 92a7d2c4..HEAD`，覆盖任务 11–13 合并结果）
- **审计方式**：只读检查源码、文档、测试 diff 与截图，并实际运行类型检查、代码规范检查及各修复项对应的单测/集成测试（未运行全量构建或全量测试套）。
- **结论**：**0 项 blocking，0 项 major，2 项 minor**。`close-review.md` 指出的 3 项阻塞（B1–B3）及 4 条文档缺口均已修复并有通过测试佐证。

---

## 1. 阻塞项逐条核对（B1–B3）

### B1：向导上传原图不进作品包、原图模式保有可携带样本、导出重导后继续出图

| item | status | file:line | proving test | grade |
| --- | --- | --- | --- | --- |
| 打包边界排除向导/工作台/旧版上传原图（含勾选「包含原文」） | ok | `packages/format/src/package/contract.ts:96,140-145,175-184,200-206`；`packages/format/src/package/codec/export.ts:102,187,232`；`packages/format/src/package/codec/paths.ts:24-32`；`packages/format/src/package/codec/import.ts:36,40`；`packages/creator/src/project/production/session.ts:1087-1107`；`packages/creator/src/share/project.ts:93-162,267-279` | `tests/unit/m5-package-contract.test.ts`: `defines a first stored MIME marker, stored WebP, and deflated text` & `does not accept <path> as an archive entry even with sources selected`（含 `source/references/visual-01.png`, `source/references/01.png`, `source/references/upload-0123456789ab.png`, `assets/style/local/x.png` 等，全部 PASS）；`tests/unit/polish02-share-host.test.ts`: `W6: export always skips assets/style/local/ but keeps samples and other style assets`、`W6: include-source export omits wizard/legacy uploads in source/references/ while keeping chapters and EPUB illustrations`、`W6: import drops dangling character and location references pointing at omitted uploads while keeping surviving references`（全部 PASS）；`tests/integration/m5-archive.test.ts`: `skips legacy creator uploads under source/references/ on open and import while keeping EPUB illustrations and rejecting bogus/unsafe entries`（PASS） | — |
| 原图模式入库门槛要求 ≥1 张已确认样本，绑定时原图进 `local/`、样本进 `assets/style/` | ok | `packages/creator/src/style-library/commands.ts:443-471`（`454-464` 统一要求存在 `origin === 'sample' && sampleStatus === 'confirmed'`）；`packages/creator/src/pipeline/art/style-binding.ts:116-143` | `tests/unit/style-library.test.ts`: `confirmTrial in originals mode rejects without a confirmed sample and succeeds once one is confirmed`（PASS）；`tests/unit/work-style-binding.test.ts`: `originals mode lands originals under assets/style/local and exports the confirmed samples but no local entry`（PASS） | — |
| 勾选「包含原文」导出回环 → 重导后出图请求带样本参考与画风描述 | ok | `packages/format/src/package/contract.ts:96,144-145`；`packages/creator/src/pipeline/art/style-binding.ts:116-143`；`packages/creator/src/share/project.ts:93-162,267-279` | `tests/unit/work-style-binding.test.ts`: `originals-mode library style round-trips with includeSource on: drops uploaded originals, keeps confirmed samples, and draws sprites with sample + style description`（断言压缩包无 `assets/style/local/` 与 `source/references/`、保留 `assets/style/w6roundtrip1.webp`、重导后调用 `art.draw` 且 `imageRenderer` 实收样本 PNG 字节和 `'Image 1 is a style reference only.'` + 画风描述，PASS） | — |
| `docs/work-format.md:210,235` 导出与重导承诺匹配实现 | ok | `docs/work-format.md:160-163,212-215,237` | 人工逐行核对与 `contract.ts`、`commands.ts`、`style-binding.ts`、`share/project.ts` 一致 | — |
| 画风详情页 UI「确认入库」按钮在原图模式 0 样本时未同步禁用（Task 11 已记录之遗留项） | finding | `packages/ui/src/pages/styles/detail/StyleDetailPage.tsx:262-263`（仍为 `style.referenceMode !== 'samples' \|\| confirmedSampleCount > 0`，未对齐后端 `commands.ts:454-464`） | 未单跑；后端 `styleLibrary.confirmTrial` 仍以 `invalid_state` 拒绝并返回提示，无数据泄漏或绕过风险 | minor |

### B2：主视觉接通书库封面与作品默认主色（保留手动主色）

| item | status | file:line | proving test | grade |
| --- | --- | --- | --- | --- |
| 主视觉接入书库卡片封面（有主视觉按比例裁切展示，无主视觉或加载失败回退 `GradientCover`，重画后刷新） | ok | `packages/creator/src/project/series/main-visual.ts:10-48`；`packages/creator/src/project/library.ts:212-244,265-287`；`packages/ui/src/shell/library-store.ts:52-53`；`packages/ui/src/pages/library/LibraryPage.tsx:326-337,397-427,542-556`；`packages/ui/src/pages/library/LibraryPage.module.css:98-103` | `tests/unit/m2-library.test.ts`: `listLibrary exposes mainVisual cache path and version, updating when redrawn`、`listLibrary separates mainVisual cache entries across projects with identical relative path, mtime and size`（PASS）；`tests/unit/vd12-main-visual-ui.test.ts`: `renders mainVisual cover image with version query, falls back to GradientCover when absent or errored, and updates on version change`（PASS）；Task 12 e2e `tests/e2e/main-visual-cover.spec.ts` 及截图 `task12/library-light.png`、`library-dark.png` 核验通过（本次未重跑 Playwright e2e） | — |
| 主视觉落盘提取确定性默认主色；保留手动设置与旧版无 `accentSource` 手动色；作品设置可查看来源并恢复为主视觉取色 | ok | `packages/creator/src/pipeline/art/accent.ts:67-152`；`packages/format/src/model/metadata.ts:74`；`packages/creator/src/editor/rules/settings.ts:81-90,124-247`；`packages/creator/src/project/production/session.ts:941-948`；`packages/creator/src/runtime.ts:490-496`；`packages/ui/src/pages/work/WorkSettings.tsx:278-330,438-478,650-718` | `tests/unit/main-visual-accent.test.ts` 全 5 条（含 `applyDerivedAccent preserves legacy manual accent without accentSource`、`work.restoreDerivedAccent ...`、`finalizing and reopening style redraws main visual, updates snapshots, and respects manual accent`，PASS）；`tests/unit/vd12-main-visual-accent.test.ts` 全 2 条（PASS）；`tests/unit/vd12-main-visual-ui.test.ts` 2 条 `WorkSettingsDrawer` 用例（PASS）；`tests/unit/m2-work-settings.test.ts`: `manual accent edit flips accentSource to manual and clearing accent removes accentSource`（PASS）；`tests/unit/m5-locales.test.ts` 全 7 条（PASS） | — |
| 「导入的作品」页签卡片尚未展示已导入包内的 `mainVisual` | finding | `packages/ui/src/pages/library/LibraryPage.tsx:608-651`（`PackageWorkCard` 未接收 `mainVisual`）；`packages/creator/src/share/installed.ts:28-35,66-68` | 人工读码确认；「我的工程」已全量接通，且 Task 12 / close-review B2 范围聚焦工程书库列表 `library.list` | minor |

### B3：插图裁切与参考分类覆盖主要＋非主要已知角色，并与工作台入卡规则分离

| item | status | file:line | proving test | grade |
| --- | --- | --- | --- | --- |
| 裁切名单与工作台左栏入卡规则分离：裁切覆盖设定集全部已知角色，工作台左栏仅列主要角色 | ok | `packages/creator/src/import/wizard/illustration-crops.ts:329-341,620-646`（`knownCharacterRoster`）；`packages/creator/src/project/production/preparation.ts:209,225-236`；`packages/creator/src/project/production/session.ts:1552-1572,1603,1618-1632`；`packages/creator/src/synthesis/volume.ts:317-323`；`packages/creator/src/synthesis/incremental/index.ts:71` | `tests/unit/illustration-crops.test.ts`: `knownCharacterRoster includes major, non-major, and multi-volume characters and deduplicates by id`（PASS）；`tests/unit/illustration-crops.test.ts`: `多人插图同时裁切主要角色与非主要角色，双方都写入全身/脸部参考并标明来自插图的外貌字段`（同图裁出主要角色 `ada` 与非主要角色 `bob`，双方写入 `references` 及 `appearance.sources: illustration`，工作台 `cards` 只含 `ada` 不含 `bob`，PASS）；Task 13 真实接口验证 `task13/README.md` 与 `verification-report.json`（Re0 第一卷 `illustration-6` 成功裁切非主要角色水果店老板并标为 `illustration`） | — |
| 上传参考图自动分类沿用完整角色名单：仅认出非主要角色也归为人物参考，不误判为画风图 | ok | `packages/creator/src/import/wizard/index.ts:593-619,630-691`（`classifyVisualIdeaUpload` / `classifyVisualIdeaUploads`）；`packages/creator/src/project/production/session.ts:1074-1077,1597-1634` | `tests/unit/illustration-crops.test.ts`: `classifyVisualIdeaUploads partitions character, mono, and style uploads including mono character hits and unindexed fallbacks`（PASS）；`tests/unit/visual-workbench-scheduling.test.ts`: `视觉想法拖入参考图经裁切自动分类：只认出非主要角色的图归为人物参考，不误判为画风参考`（同场跑通非主要角色裁图写入 `references`、不进入 `assets/style/local/`，PASS） | — |

---

## 2. 文档、Task 11–13 验收、规格、DESIGN.md 与测试规范核查

| item | status | file:line | proving test | grade |
| --- | --- | --- | --- | --- |
| `docs/visuals.md:29,88`（裁切与工作台入口、完整名单分类、主视觉双用途） | ok | `docs/visuals.md:29,34,88` | 人工对照 `session.ts`、`preparation.ts`、`library.ts`、`settings.ts` 一致 | — |
| `docs/bible.md:42`（外貌字段 `sources` 在综合写入、裁切后含非主要角色读图重写） | ok | `docs/bible.md:42` | 人工对照 `synthesis/volume.ts:317-323`、`card-patch.ts:139` 一致 | — |
| `docs/ux.md:24`（实际第 25 行工作台左栏描述：画风 + 第一章主要角色 +「其余角色」分组下后出场主要角色；非主要角色不进工作台）与 `docs/ux.md:11,122` | ok | `docs/ux.md:11,25,122`；对照 UI 代码 `packages/ui/src/pages/visual/VisualRail.tsx:96-170`、`packages/ui/src/pages/visual/useVisualWorkbench.ts:19-31`、`packages/creator/src/project/production/session.ts:1564-1572` | 人工对照真实 UI 代码完全一致 | — |
| `docs/creation-pipeline.md:34`（左栏描述 + 主视觉用途） | ok | `docs/creation-pipeline.md:34` | 人工对照实现一致 | — |
| `docs/work-format.md:210,235`（导出与导入为工程约定） | ok | `docs/work-format.md:160-163,212-215,237` | 人工对照实现与 B1 测试一致 | — |
| 规格第 35 行（主视觉不决定画风，仅用于主色与书库封面）与第 62 行（导出作品包不带用户上传原图） | ok | 见 B1、B2 对应行；`packages/creator/src/pipeline/art/visual-workbench.ts:449-487` | 见 B1、B2 对应测试（全部 PASS） | — |
| Task 11–13 改动范围内的 `DESIGN.md` 合规性 | ok | `packages/ui/src/pages/library/LibraryPage.tsx:397-427`、`LibraryPage.module.css:93,98-103`、`packages/ui/src/pages/work/WorkSettings.tsx:650-718`、`WorkPage.module.css:387-411,493-496`；核对截图 `task12/library-light.png`、`library-dark.png`、`work-settings-accent.png` | `pnpm typecheck && pnpm lint`（0 error）；`tests/unit/m5-locales.test.ts`（7 PASS）；只用 Design Tokens、lucide 1.8 细线图标、无系统滚动条、无细长 `radius-full` 文字胶囊、无 `transition: all` | — |
| 测试完整度与代码清洁度（`git diff 92a7d2c4..HEAD`） | ok | 扫描 `tests/` 与 `packages/` diff | 无 `.skip`/`.only`、无削弱或删除断言（`m2-work-settings.test.ts` 与 `m5-package-contract.test.ts` 仅随新契约扩写断言）、无新增 `as any` / `biome-ignore` / `eslint-disable` / `@ts-ignore` / `@ts-expect-error`；`pnpm typecheck && pnpm lint` 退出 0 | — |

---

## 3. 本次实跑命令与结果汇总

| 命令 | 结果 |
| --- | --- |
| `NL_REPLAY=strict pnpm exec vitest run --reporter=verbose tests/unit/work-style-binding.test.ts tests/unit/polish02-share-host.test.ts tests/unit/m5-package-contract.test.ts tests/unit/style-library.test.ts tests/integration/m5-archive.test.ts` | **PASS**（5 文件，119 tests passed） |
| `NL_REPLAY=strict pnpm exec vitest run --reporter=verbose tests/unit/main-visual-accent.test.ts tests/unit/vd12-main-visual-accent.test.ts tests/unit/vd12-main-visual-ui.test.ts tests/unit/m2-library.test.ts tests/unit/m2-work-settings.test.ts tests/unit/m5-locales.test.ts` | **PASS**（6 文件，40 tests passed） |
| `NL_REPLAY=strict pnpm exec vitest run --reporter=verbose tests/unit/illustration-crops.test.ts tests/unit/visual-workbench-scheduling.test.ts` | **PASS**（2 文件，24 tests passed） |
| `pnpm typecheck && pnpm lint` | **PASS**（`tsc --noEmit` 退出 0；`biome check && stylelint` 0 error，17 既有 warning） |
