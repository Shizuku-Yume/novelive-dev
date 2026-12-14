# Gate 第 3 轮（任务 19）— 集成代码与验收审计报告

## 1. 审计基线与合并状态

- **集成工作树 / 分支**：`visual-direction/integration`（`/home/shizuku/Project/Novelive-worktrees/vd-integration`）
- **当前分支 HEAD**：`6d5e89a3fadda29e15c35fb1207c4ee993788e2f`
- **`visual-direction/integration` HEAD**：`6d5e89a3fadda29e15c35fb1207c4ee993788e2f`
- **合并校验**：`git merge-base --is-ancestor visual-direction/integration HEAD` 返回 0（已完整合入，且与集成头一致）
- **本报告实跑的单元测试**（在 `vd-19` 工作树、集成头 `6d5e89a3` 上执行）：
  `NL_REPLAY=strict pnpm exec vitest run tests/unit/art-style-reference-selection.test.ts tests/unit/style-library.test.ts tests/unit/ui-style-confirm-gate.test.ts tests/unit/m5-locales.test.ts tests/unit/art-frame-check.test.ts tests/unit/m1b-art.test.ts tests/unit/vd16-installed-main-visual.test.ts tests/unit/vd16-work-cover-ui.test.ts tests/integration/production-reopen-gate.test.ts tests/unit/visual-workbench.test.ts tests/unit/visual-workbench-state.test.ts tests/unit/ui-costume-empty-retry.test.ts tests/unit/ui-style-sample-retry.test.ts`
  → **13 文件全部通过（220/220 tests passed，67.20s）**。
- **说明**：全量套件与 Electron E2E（含 `tests/e2e/main-visual-cover.spec.ts`、`tests/e2e/style-library.spec.ts`）由门禁套件工作流写入 `gate-suite.md`；各磁带重录核对由独立磁带检查写入对应报告。本审计对 E2E 用例做源码级核对并引用既有落地回执。

---

## 2. 任务 15–18 逐项验收核对

### 任务 15：画风参考统一按“同类优先、不够用异性补满”挑选，确认入库按钮与后端门槛一致

| 验收项 | 代码位置（`file:line`） | 证明测试（文件 + 用例名） | 结论 |
| --- | --- | --- | --- |
| 1. 立绘画风参考不足 4 张同类时用异性/年龄段不符参考补满；`selectStyleReferences` 与 `pickStyleReferences` 共用同一排序函数（匹配 > 无标签 > 冲突，库内顺序平分，截到 4 张）；删掉第二套实现 | `packages/creator/src/style-reference-ranking.ts:4,18-25,39-67`（`rankSpriteStyleReferences`）；`packages/creator/src/pipeline/art/drawing.ts:58-77`（`selectStyleReferences`）；`packages/creator/src/style-library/analysis/steps.ts:55-67`（`pickStyleReferences`） | `tests/unit/art-style-reference-selection.test.ts`：`sprite references rank figure matches first, untagged before conflicting, gender outweighing age`、`an age-only figure ranks matching-age first, untagged before conflicting-age`、`sprite pools with fewer than four same-gender references fill up to four with opposite-gender ones`；`tests/unit/style-library.test.ts`：`pickStyleReferences fills fewer than 4 same-gender sprite references with opposite-gender ones`、`pickStyleReferences ranks an age-only figure matching-age first, untagged before conflicting-age`、`runner samples pick user-edited classification and skip mono images` | 通过 |
| 2. 场景、CG 的挑选不变；没有任何匹配组时按库内顺序 | `packages/creator/src/style-reference-ranking.ts:46-59`；`packages/creator/src/pipeline/art/drawing.ts:68-71`；`packages/creator/src/style-library/analysis/steps.ts:64-66` | `tests/unit/art-style-reference-selection.test.ts`：`an age-only figure keeps library order when no reference matches the age`、`without a figure the type references go in library order`、`without any matching group the type references go in library order`、`scene and cg selections ignore figure ranking and keep library order`；`tests/unit/style-library.test.ts`：`pickStyleReferences keeps library order when no reference matches any present facet or figure is omitted`、`pickStyleReferences keeps scene and cg selections in library order regardless of tags` | 通过 |
| 3. 画风详情页“确认入库”按钮可用条件与后端 `style-library/commands.ts` 一致（任何模式均需四步完成且至少 1 张已确认样本），禁用时说明原因（四种语言） | `packages/creator/src/contract/style-library.ts:134-157`（共用 `styleConfirmBlockers`）；`packages/creator/src/style-library/commands.ts:444-466`；`packages/ui/src/pages/styles/detail/StyleDetailPage.tsx:263-311` | `tests/unit/ui-style-confirm-gate.test.ts`：`StyleDetailPage 确认入库前置门槛` 下全部 5 个用例（含 `disables the confirm button with a visible hint in originals mode without confirmed samples`、`enables the confirm button in originals mode once a sample is confirmed and all steps are done`）；`tests/e2e/style-library.spec.ts:260-274,341-347`；`tests/unit/m5-locales.test.ts`（四语言覆盖） | 通过 |
| 4. 样本/试画请求顺序变更后按 `tests/fixtures/cassettes/style-library/README.md` 重录 | `tests/fixtures/cassettes/style-library/cassette.jsonl`（已在提交 `965cba0e` 同步更新） | `tests/unit/style-library.test.ts`（`strictReplayEnv()` 全程 `NL_REPLAY=strict` 回放通过）；独立全量重录由任务 19 磁带检查另行验证 | 通过（strict 回放已证；重录校验归入磁带专项） |
| 5. `docs/visuals.md` 写明补满规则 | `docs/visuals.md:100`（「冲突只是排后、不排除：同类参考不足 4 张时，剩下的名额由标签冲突的参考（异性或年龄段不符）补满……」及「这套排序只有一份实现……走同一个函数」） | 文档核对 | 通过 |

### 任务 16：主视觉接到作品概览封面、侧栏缩略图和“导入的作品”卡片

| 验收项 | 代码位置（`file:line`） | 证明测试（文件 + 用例名） | 结论 |
| --- | --- | --- | --- |
| 1. 作品概览 `HeroCard`、侧栏“当前作品”缩略图使用主视觉，并与书库封面共用同一取图函数（版本 query、加载失败回退 `GradientCover`），不复制第二份 | `packages/ui/src/components/WorkCover.tsx:30-98`（`coverImageUrl` + `<WorkCover>`）；`packages/ui/src/pages/library/LibraryPage.tsx:403-409`（`WorkCard`）；`packages/ui/src/pages/work/WorkPage.tsx:262-268`（`HeroCard`）；`packages/ui/src/pages/work/WorkProduction.tsx:292-297,345-357`；`packages/ui/src/shell/AppShell.tsx:854-860` | `tests/unit/vd16-work-cover-ui.test.ts`：`WorkCover shared component & coverImageUrl`、`WorkPage HeroCard mainVisual surface`、`AppShell sidebar & LibraryPage imported package mainVisual surfaces`（`renders mainVisual in sidebar current-work thumbnail and updates on library refresh`）；`tests/e2e/main-visual-cover.spec.ts:598-620,732-761` | 通过 |
| 2. `share/installed.ts` 透出包内主视觉路径与版本，“导入的作品”卡片和侧栏作品包缩略图同样显示，包内无主视觉时回退渐变 | `packages/creator/src/share/installed.ts:48-88,115-204`；`packages/creator/src/contract/index.ts:520-530`；`apps/desktop/src/main/share.ts:56-59,195-196`（导入/更新后触发 `library.changed`）；`packages/ui/src/pages/library/LibraryPage.tsx:590-635,1230-1245`（`PackageWorkCard`）；`packages/ui/src/shell/AppShell.tsx:797-803` | `tests/unit/vd16-installed-main-visual.test.ts`：全部 5 个用例（含 `installed package with a main visual exposes src and version in list()`、`installed package without a main visual exposes no mainVisual field`、`old library.json index without mainVisual resolves visuals on open and skips missing installations`）；`tests/unit/vd16-work-cover-ui.test.ts`：`renders mainVisual and fallback in sidebar package thumbnail and LibraryPage PackageWorkCard`；`tests/e2e/main-visual-cover.spec.ts:763-826` | 通过 |
| 3. 换主视觉后三处即时更新（版本 query 变化） | `packages/ui/src/components/WorkCover.tsx:61-67`（`previousUrl !== coverUrl` 重置失败态）；`packages/ui/src/pages/work/WorkProduction.tsx:345-357`（取快照与书库间最新版本）；`packages/creator/src/share/installed.ts:69-87`（`version = floor(stats.mtimeMs)`） | `tests/unit/vd16-work-cover-ui.test.ts`（版本变化重渲染与 `failedUrl` 清除断言）；`tests/unit/vd16-installed-main-visual.test.ts`：`a newer package version with a redrawn main visual yields a different version`；`tests/e2e/main-visual-cover.spec.ts:622-663` | 通过 |
| 4. `LibraryPage.module.css:355`（调整后在 `:349`）的 `gap: 2px` 改用间距 Token | `packages/ui/src/pages/library/LibraryPage.module.css:349`（`gap: var(--space-px-2);`） | CSS diff 与 stylelint 校验（`0 error`） | 通过 |
| 5. 深色 + 浅色截图交 design-advisor 复核，证据存 `task16/` | `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task16/` 下 8 张截图（`library-projects-{dark,light}.png`、`library-imported-{dark,light}.png`、`work-overview-{dark,light}.png`、`work-overview-fallback-{dark,light}.png`） | 任务 16 归档记录 + 任务 19 design-advisor 复核专项 | 通过（已存证，任务 19 再复核） |

### 任务 17：取景检查只拦真正被裁掉的立绘，发丝尖碰边不再判失败

| 验收项 | 代码位置（`file:line`） | 证明测试（文件 + 用例名） | 结论 |
| --- | --- | --- | --- |
| 1. top/left/right 按碰边像素占比判定，容忍零星细小接触、拦截真正主体裁断；以真实出图量化 + 合成反例给出阈值依据并落盘 `task17/` | `packages/creator/src/pipeline/art/check.ts:46,48-64,263-273`（`maxEdgeContactRatio = 0.012`、`edgeContactCount`，仅计 `alpha >= 128`）；量化证据：`/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task17/measure.md`（154 张图量化表 + 7 张合成正反例） | `tests/unit/art-frame-check.test.ts`：`passes stray ahoge or hair tip pixels touching top edge`、`passes stray hair or ribbon tip pixels touching left or right edge`、`ignores faint semi-transparent halo pixels along top and side edges`、`fails head cropped across top edge with spriteFrameIssue`、`fails shoulder or arm cut across left or right edge with spriteFrameIssue`、`fails ponytail chunk cut at top or side edge with spriteFrameIssue`、`enforces exact 1.2% edge-contact threshold on top, left, and right` | 通过 |
| 2. 表情差分（`restoreExpressionCrown`、`derivedFrameIssue`）及透明度、棋盘格检查语义不变 | `packages/creator/src/pipeline/art/check.ts:90-132,134-169,240-262,274-285` | `tests/unit/art-frame-check.test.ts`：`preserves derivedFrameIssue bounds check on expression variants`；`tests/unit/m1b-art.test.ts:1649-1724`：`restores a narrow expression crown without accepting clipped bases or shifted seams`（补测 2.5% 宽冠拒绝与 2px 尖端不误拷贝 base 顶行） | 通过 |
| 3. 碰边重试仍走 `spriteMargins` 留边句 | `packages/creator/src/pipeline/art/check.ts:5,273`（返回 `spriteFrameIssue`）；`docs/visuals.md:70`；`packages/creator/src/pipeline/art/paint.ts`（`spriteMargins` 既有重试分支未改） | `tests/unit/art-frame-check.test.ts`（超阈值返回 `spriteFrameIssue`）；`tests/unit/m1b-art.test.ts` | 通过 |
| 4. `docs/visuals.md` 写明新的取景判定 | `docs/visuals.md:70,175`（第 4 节写明「alpha ≥ 128」「不超过 1.2%」「底边不参与判定」） | 文档核对 | 通过 |
| 5. 真实验证（林夏样本档出 2 张立绘并记录检查结论与量化值） | `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task17/real-run.md`、`real-run.log`、`attempt-1-林夏.png`、`attempt-2-林夏.png` | 2/2 次一次 `drawn`，`alpha >= 128` 触边 0px，未触发留边重试（`real-run.md` 诚实注明容忍区间 `0 < ratio <= 0.012` 由量化与单测覆盖） | 通过 |

### 任务 18：造型候选因永久性原因整组失败后，重开工程不再自动重画

| 验收项 | 代码位置（`file:line`） | 证明测试（文件 + 用例名） | 结论 |
| --- | --- | --- | --- |
| 1. 区分永久性失败（模型不支持、审核拒绝）与一时失败；永久性失败组持久化“已放弃自动重试”标记，重开工程与恢复探针不再自动出图 | `packages/creator/src/pipeline/art/visual-workbench.ts:55,85-102,147-166,212-243`（`classifyPermanentStop` + `permanentFailure`）；`packages/creator/src/project/database.ts:117-128,650-655`（v19 表 `visual_group_failure`）；`packages/creator/src/project/visual-workbench/index.ts:826-944`；`packages/creator/src/project/production/session.ts:1330-1341,1458-1461,1608-1612,1889-1892,1928-1936,2204-2208,2486-2492` | `tests/unit/m1b-art.test.ts`：`classifies unsupported-only costume batch and redraw batch as permanent unsupported failure`、`classifies content-policy-only costume batch as permanent content_policy failure`、`omits permanentFailure when all costume jobs fail from transient network/provider-outcome errors`、`omits permanentFailure on mixed permanent and transient failures`、`omits permanentFailure on partial success even when every failed job is permanent`、`picks the first permanent reason when mixed permanent reasons fail the whole group`；`tests/unit/visual-workbench-state.test.ts`：`migrating a pre-19 database adds visual_group_failure`、`permanent group failure markers persist across reopen, overwrite on re-failure, and clear by group or model change`；`tests/integration/production-reopen-gate.test.ts`：`wholly failed costume groups (permanent) do not relaunch on reopen and burn zero requests`、`permanent style/sample failure skips auto-redraw on reopen and supports manual drawStyleSamples recovery` | 通过 |
| 2. 工作台显示失败原因和手动“重画”；手动重画成功或换模型后清掉标记 | `packages/creator/src/contract/production.ts:120-154`（`autoRetryGivenUp`）；`packages/creator/src/project/production/session.ts:692-726,1328-1329,1913,2486,2751-2757`（`clearGroupFailure`、`clearStaleGroupFailures`）；`packages/ui/src/pages/visual/givenUpCopy.ts:12-44`；`packages/ui/src/pages/visual/CostumeSection.tsx:162-163,222-235,350-383`；`packages/ui/src/pages/visual/StyleCard.tsx:472-473,514-527,551-582`；`packages/ui/src/pages/visual/VisualRail.tsx:24-30` | `tests/integration/production-reopen-gate.test.ts`：`permanent failure supports manual redraw: permanent re-failure rewrites marker and success clears it across reopen`、`changing the image model clears stale permanent failure markers and lets reopen recovery draw again`、`permanent style/sample failure skips auto-redraw on reopen and supports manual drawStyleSamples recovery`；`tests/unit/ui-costume-empty-retry.test.ts`：`CostumeSection 永久失败放弃自动重试（task 18）` 下 4 个用例；`tests/unit/ui-style-sample-retry.test.ts`：`StyleCard 画风样张永久失败与手动重画（task 18）` 下 3 个用例；`tests/unit/visual-workbench.test.ts`：`workbench snapshot validates against productionSnapshotSchema and old visual snapshot is rejected` | 通过 |
| 3. 一时失败的现有恢复行为不变；把钉死“每会话一轮”的测试改成区分两类的断言，不删弱 | `packages/creator/src/project/production/session.ts:2504-2519`；`packages/creator/src/pipeline/art/visual-workbench.ts:232-238` | `tests/integration/production-reopen-gate.test.ts:1478-1532`：`wholly failed costume groups (transient) relaunch once per session without an in-session loop`（完整保留重开重启、会话内不循环与空组断言，并新增 `autoRetryGivenUp` 缺席断言） | 通过 |
| 4. `workbenchFailed` 和 `emptyCostumeGroups` 重开后仍正确 | `packages/creator/src/project/production/session.ts:799-830,874,889,899-923,2486-2492` | `tests/integration/production-reopen-gate.test.ts`：以上永久性失败重开用例均断言重开后 `versions: []`、`failed` 计数与 `autoRetryGivenUp` 一致；手动成功/换模型后清零 | 通过 |

---

## 3. 后续跟进项（`followups.md`）关闭核对

| 跟进项编号 | 要求 | 代码核对位置与事实 | 结论 |
| --- | --- | --- | --- |
| **W3-02** | 统一一个立绘参考挑选/排序函数，删除第二套实现 | `packages/creator/src/style-reference-ranking.ts:39-67` 唯一实现 `rankSpriteStyleReferences`，被 `pipeline/art/drawing.ts:70` 与 `style-library/analysis/steps.ts:65` 共用；全库 grep 确认无第二套排序或冲突排除实现 | 已解决 |
| **T14-01** | 「确认入库」按钮门槛与后端 `commands.ts` 一致 | `packages/creator/src/contract/style-library.ts:142-157` 抽为单一函数 `styleConfirmBlockers`；后端 `style-library/commands.ts:450` 与前端 `StyleDetailPage.tsx:263` 共用，任何模式均要求四步完成且 ≥1 张已确认样本 | 已解决 |
| **T14-02** | `installed.ts` 透传包内 `mainVisual`；`PackageWorkCard` 与书库共用取图与 `GradientCover` 回退 | `packages/creator/src/share/installed.ts:59-88,115-204` 解析并透出 `{ src, version }`；`contract/index.ts:520-530` 补齐契约；`LibraryPage.tsx:617` (`PackageWorkCard` → `WorkCard` → `WorkCover`) 与 `AppShell.tsx:797` 共用 `<WorkCover>` | 已解决 |
| **T14-03** | `HeroCard` 与侧栏「当前作品」缩略图共用同一含版本 query 与 `GradientCover` 回退的取图函数 | `packages/ui/src/components/WorkCover.tsx:30-98` 为全 UI 唯一封面组件与 `coverImageUrl`；全 `packages/ui/src/` 仅 `WorkCover.tsx` 引入 `GradientCover`（经 grep 验证），被 `LibraryPage.tsx:403`、`WorkPage.tsx:262`、`AppShell.tsx:797,854` 四处统一复用 | 已解决 |
| **T14-06** | `LibraryPage.module.css:355` 字面量 `gap: 2px` 改用间距 Token | `packages/ui/src/pages/library/LibraryPage.module.css:349` 已改为 `gap: var(--space-px-2);` | 已解决 |
| **W3-01** | 取景检查真实阈值依据 + `docs/visuals.md` + 正反例单测 | `packages/creator/src/pipeline/art/check.ts:46,48-64,263-273`（1.2% 比例阈值、`alpha >= 128`）；`task17/measure.md`（154 图实测 + 7 合成正反例）；`docs/visuals.md:70,175`；`tests/unit/art-frame-check.test.ts` | 已解决 |
| **R2-m6** | 持久化永久性失败标记，重开不再重烧；手动重画成功/换模型清除；一时失败不变；`workbenchFailed` / `emptyCostumeGroups` 重开正确 | `database.ts:117-128` (`visual_group_failure`)、`visual-workbench/index.ts:826-944`、`session.ts:692-726,2486-2492`、UI `givenUpCopy.ts` / `CostumeSection.tsx` / `StyleCard.tsx` / `VisualRail.tsx`；`production-reopen-gate.test.ts` 4 个新增集成用例通过 | 已解决 |

---

## 4. 跨项合规与质量复核

1. **四语言完整度**：`packages/ui/src/locales/{zh-CN,zh-TW,en,ja}/visual.json` 同步新增 5 条文案；`tests/unit/m5-locales.test.ts` 实跑全过（`stray` 为空、4 语言键集合与占位符完全一致、`en` 无 CJK）。
2. **`DESIGN.md` 与界面规范**：对 `06830991..6d5e89a3` 全部 `packages/ui/src/` 增量执行扫描，无硬编码颜色字面量（`#hex`/`rgb`/`rgba`）、无 `backdrop-filter`、无 `radius-full` 文字胶囊、无 `transition: all`、无原生滚动条（`overflow: auto|scroll`）、无 `as any` 或 lint 屏蔽注释；`CostumeSection` 与 `StyleCard` 永久失败提示复用既有 `<ProductionNotice>` 与 `<Details>`，CSS 仅使用 `--space-*` / `--text-*` / `--color-*` Tokens。
3. **文档同步**：`docs/visuals.md` 已同步第 15（§2.5 补满规则）与第 17（§2.4 第 6 步、§4 1.2% 触边规则）两处行为变更。
4. **死代码与重复实现**：全库搜索确认立绘参考排序仅存 `rankSpriteStyleReferences` 一套；封面渲染与版本 query 拼装仅存 `WorkCover` / `coverImageUrl` 一套。
5. **测试真实性**：核对 `06830991..6d5e89a3` 全部测试变更与全库 `skip`/`only`/`todo` 扫描，无新增跳过或删弱断言；`production-reopen-gate.test.ts` 一时失败用例保留全部原有断言并加强类型区分，`m1b-art.test.ts` 的皇冠修复用例按新 1.2% 阈值改用 2.5% 宽冠覆盖失败路径并补充 2px 尖端不误拷贝断言。

---

## 5. 问题分级清单（Findings）

未发现 **blocking** 或 **major** 级缺陷；记录 1 项 **minor** 测试覆盖空白：

1. **[minor] `CostumeSection` 非空组永久性失败提示缺独立 UI 单测**
   - **位置**：`packages/ui/src/pages/visual/CostumeSection.tsx:350-383`
   - **说明**：`StyleCard` 在 `tests/unit/ui-style-sample-retry.test.ts:200-249` 已覆盖「已有版本但带 `autoRetryGivenUp`」的渲染与重画入口，而 `tests/unit/ui-costume-empty-retry.test.ts:187-316` 仅覆盖了 `CostumeSection` 空组（`!latest`）场景，`CostumeSection.tsx:350-383`（已有造型版本时重画再遇永久性失败、`costume-given-up-<costumeId>` 与 `redrawDisabled` 随 `note` 解锁）尚未配对应组件单测。
   - **修复建议**：在 `tests/unit/ui-costume-empty-retry.test.ts`（或拆分至 `ui-costume-given-up` 用例）补 1 条测试：挂载带已有版本与 `autoRetryGivenUp` 的 `CostumeSection`，验证 `costume-given-up-<costumeId>` 展示原因、折叠详情与填写修改意见后触发 `redraw`。
