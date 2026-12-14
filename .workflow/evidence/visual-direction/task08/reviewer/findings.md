# Review findings — visual-direction/08 (base 9ec18ae2, committed + working tree)

Reviewer: reviewer (read-only). Scope: full `git diff 9ec18ae2`, spec `.workflow/specs/visual-direction.md`, task `.workflow/tasks/visual-direction/08-workbench-ui.md`, contract `task06/contract.md` + revisions, DESIGN.md, standards. Cassette jsonl bodies sanity-only.

## BLOCKING

**B1. 「改回草稿说明会让多少图过期」未满足——且后端根本没有过期联动，计数文案所陈述的事实不会发生。**
- `packages/ui/src/pages/visual/CardHeader.tsx:47,56,156`（`staleCount` prop 声明/透传）、`packages/ui/src/pages/visual/dialogs.tsx:46-74`（`ReopenWarning`：`staleCount>0` 时「已用它画好的 {{count}} 张图会标为过期」）。
- 任务条目 4 原文：「改回草稿说明会让多少图过期」；研究 `visual-direction-ui.md` §一：「改回草稿时，如果这套造型已经用于出图，用 ConfirmDialog 提示"已用它画好的 N 张图会标为过期"（沿用现有的过期机制）」。
- 两级实证：(a) 页面层**从不传 `staleCount`**——`CharacterCard.tsx`/`StyleCard.tsx` 渲染 CardHeader 均无此 prop，确认永远走无计数分支；(b) 更根本：`reopenCard`（`packages/creator/src/project/visual-workbench/index.ts:390-416`）只翻 visual_card 状态（画风卡连锁角色卡），**不碰 asset 表**；`bible/staleness/index.ts` 的过期传播由 bible 内容 diff 驱动（stalePrefixes 比较 appearance/costume description），卡重开不写 bible 内容，已画好的图**永远不会**因重开而标为过期。revision §1 称「没有逐卡计数来源」属实，但即使造出计数，「会标为过期」在后端也是不发生的。
- **修复（最小正确）**：二选一必须闭环——(1) 实现过期联动：reopenCard 时把该卡（角色 `<cardId>/` 前缀，画风卡为全部角色）status='drawn' 的素材按 staleness 同一语义翻 'stale'（CG 按 depicts），计数在重开确认前经快照字段或 reopenCard 输出透出，UI 传入 `staleCount`；(2) 若裁决重开本来就不标过期，则该任务条目无法实现，**必须如实回报并修订任务文件**，不能在代码里留一个永远静默失败的需求。无论哪条路，`CardHeader.staleCount` 这个无 callers 的死 prop 要么接上要么删。

## MAJOR

**M1. 书库/队列对「等待视觉定稿」的作品没有任何信号——fx-ui revision §2 显式交接给 08/09 的契约空缺未落地。**
- `packages/ui/src/pages/library/LibraryPage.tsx:137,166,257,518` 与 `packages/ui/src/pages/production/queue/ProductionQueuePanel.tsx:92-116`：`confirm-visual` 状态仍 keyed on `awaiting_confirm` + `reason === 'confirm_visual'`，而 fx-ui revision §2 已证实该 reason **永不可观测**（章节行在放行门成立时提交并当场恢复）。后果：准备完成但 `firstChapterReady` 未成立的作品在书库只显示「准备中」或无状态，「视觉设定等你定稿」chip 与「视觉设定」徽章永不出现，**创作者从书库没有进工作台的入口**（`ProductionPage.tsx:412-419` 的 visualPending 分支已正确处理，但那只覆盖已进制作页的人）。
- **修复**：队列或 library 投影透出视觉待定事实（读 visual_card/firstChapterReady 持久行，纯 SQLite），queueState/ProductionQueuePanel 按该事实（非 dead reason）给出状态与 `/work/:id/visual` 链接。

**M2. 「画几张画风样张」按钮只是滚动锚，且 redraw 门禁使无参考作品的样张永远无法迭代。**
- `packages/ui/src/pages/visual/StyleCard.tsx`（Banner action `style-draw-samples`，约 :244-265）：`onClick` 仅 `scrollIntoView`，注释自述「是定位锚不是触发器」。任务条目 2 要求「提供……"画几张画风样张"（05 的接口）」；spec「画风怎么定」：「并在工作台里用书中主要角色画几张画风样张」。05 接口已落地为 `drawStyleSampleBatch`（`pipeline/art/visual-workbench.ts:152`）+ redrawCandidates 的 style 分支，但：(a) 准备阶段的 `launchStyleSampleBatch`（`session.ts:1043`，仅在准备/定稿两个时机调用）**失败或作品在 05 前已完成准备**时按钮什么都不做——没有按需触发路径；(b) **门禁悖论**：样张组「在这张基础上改」走 `prepareRedraw`（`visual-workbench/index.ts:546`），第一句 `if (!styleFinal) workbenchFail('visual_style_not_final')`——而样张组存在的全部意义就是**画风未定稿**的纯文字兜底作品。创作者对样张唯一的迭代操作必然报「画风定稿后才能重画造型候选」；契约 §3 字面要求该门禁，但对 style 卡自身自相矛盾。
- **修复**：(a) `prepareRedraw` 对 `cardId === 'style'` 豁免 styleFinal 门禁（样张重画本来就是定稿前的画风探索）——注意这偏离契约 §3 字面，需回 contract.md 补修订；(b) 按钮在样张组不存在且批次未在飞时真正触发样张批次（新轻量命令调 `launchStyleSampleBatch`，或 redrawCandidates style 通道加无 base 首批变体），组已存在时退化为滚动锚。

**M3. 本作补充的分隔符拼合在库文本变动后静默失真、逐次累积。**
- `packages/ui/src/pages/visual/StyleCard.tsx:82-108`：supplement = 库存储描述去掉 `libraryText` 前缀后 trim；保存时 `\n\n` 拼回。往返正确性依赖「库存储文本是当前 `effectiveDescription` 的前缀」。
- 失真场景（实证逻辑链）：库被编辑后 `startsWith` 失配 → fallback「整段当基底、补充为空」——**创作者已写的补充在界面上隐形**（混入只读区），再写新补充保存后旧补充永久烙进只读基底；每次库编辑重复一次，补充逐次累积且永不可清除。裸前缀匹配另有边界：库编辑后首句恰好以旧文本为前缀时，库自己的文本会被误判为补充。
- **修复（最小）**：`styleSchema` 增加可选 `supplement` 字段（open object，向后兼容免费），`bible.patch` styles 白名单加 `supplement`，出图拼装在 description 后拼 supplement，UI 直读直写结构化字段、删除全部前缀拆分。若坚持不改 schema，至少在失配时如实提示「旧补充已并入只读文本」而非静默。

**M4. `bible.get` 参考图投影逐次按字节全量复制，无 memo——每次 bible 事件重读全部参考图。**
- `packages/creator/src/runtime.ts:849-896`：`projectReferences` 对每条 reference 无条件 readFile+sha256（写缓存首次后跳过，但**读取与哈希每次都做**）。触发频率：外形卡**每个字段失焦**即一次 `bible.patch` → `bible.changed` → UI 重读 `bible.get` → 全部参考图重读重哈希（10 角色 × 2 图 × 1–2MB ≈ 每次数十 MB IO）。会话侧候选快照的同类问题已由 `workbenchCopyMemo`（mtime+size 键，`session.ts:688-708`）解决，bible.get 路径没有对应物。
- **修复**：projectReferences 加同一语义 mtime+size memo（或抽出共用工具）。

## MINOR

**m1. `tests/unit/production-wire-commands.test.ts:176`**：`code: expect.stringMatching(/./)` 匹配任何非空串——后端返回 `internal` 也通过，与紧邻注释「must surface a typed rejection — never an internal error」自相矛盾。修：`toBe('not_found')` 或至少否定 internal。

**m2. 自动定稿开关在「等定稿」状态下永远禁用——恰是它最需要可用的场景，已实证。** `VisualPage.tsx:116` 用 `snapshot.chapters[0]?.chapterId` 调 `editor.snapshot`；快照的章节兜底（`session.ts:381-387`）使 chapterId 恒存在，但 `editor.snapshot` → `snapshotDetails` → `loadChapter`（`packages/creator/src/editor/history/index.ts:1094`）`project.read(projectFiles.chapter(ref))` 对章节文件不存在**不容忍 ENOENT**（只有 scene 文件层在 :1115 容忍）——第一章行/文件在 firstChapterReady 成立时才提交，因此等定稿期间该调用必抛，开关永远停在 disabled。而「等定稿」恰恰是创作者最想打开自动定稿的场景（spec「"自动定稿"开关取代"已有参考图时停在确认点 1"」——旧开关在确认点前就有效）。**修复**：settings 读写不应借道 editor.snapshot 的章节路径——加 work 级 settings 读取口（或 `editor.snapshot` 容忍章节缺失只回 settings），让开关在视觉阶段始终可用。

**m3. `tests/e2e/m1b-gate.spec.ts:~806`** 注释行重复两遍；`:176` 截图名仍叫 `02-confirm-visual`（拍的已是工作台）。cosmetic。

**m4. `hasIllustrationReference` 的跨命令投影一致性耦合 + 上传图退化**（`CharacterCard.tsx:~85-95`）：判定依赖 listCharacterCrops 与 bible.get 两个独立投影实现输出同一哈希字符串；且创作者上传参考替代裁图后，全部字段来源标记退化为「来自原文」（上传图不是插图裁图——语义可辩，但字段内容依旧以图为准）。新工程以 `appearance.sources` 持久记录为准，该判定只影响无记录旧工程，低优先级。

**m5. ImportPage 的 titleTouched 修复（`ImportPage.tsx:103-115,232-244`）是搭车修复**——方向正确（异步应答不覆盖手笔），与本任务无关但 ImportPage.tsx 在 Files 清单内，合规，仅记录。

**m6. 作品包导出的角色裁图参考悬空（pre-existing，S4 scout 核实）**：`source/imports/illustrations/crops/` 永不随包导出（`packages/format/src/package/contract.ts` sourceContent 不含 crops 子目录形状），任务 08 的「换一张」让 references 更容易指向裁图——导入工程里悬空，且无 `scrubDanglingStyleReferences` 的角色版。出图不崩（现有降级），但创作者换图选择在导出作品里静默丢失。非本任务门禁，建议跟进。

**m7. StyleSampleGroup 与 CostumeSection 两套并行 redraw 表单实现**（`StyleCard.tsx:500-630` vs `CostumeSection.tsx`）——布局差异合理，表单逻辑重复，后续维护需同步。非阻塞。

## 已核查无问题（suspicion list 逐项 verdict）

1. staleCount → **B1**（未满足；计数来源确实不存在，且后端无过期联动是更深一层）。
2. 本作补充 → **M3**（同构正确但前缀失真；结构化字段是正确修法）。
3. 样张按钮 → **M2**（仅滚动不满足 + 门禁悖论）。
4. 自动定稿同值+调度尊重 → **VERIFIED OK**：`useAutoFinalize.ts` 经 `editor.snapshot`/`work.saveSettings` 读写同一份 work.json `settings.autoFinalize`；调度侧 `session.ts:1734-1776` 准备阶段候选批次完成后读同一字段逐卡 finalizeCardWithEffects（画风+角色），迁移语义 s3 已落地。残留疑问见 m2。
5. 定稿确认仅触发那次 → **VERIFIED OK**：`finalizeTriggeredStart`（`useVisualCommands.ts:148-160`）严格 false→true；CardHeader 与 FinalizeAllButton 一致；StartConfirmDialog 是去留选择非闸门。
6. Agent handoff → **VERIFIED OK**：`contract/chat.ts:50` position 含 `{kind:'visual',cardId}`；壳层三件套经 `WorkProduction.tsx:118-126,340-355` 透传（修复 useOutletContext 只拿最近一层的真实 bug）；`context-transform.ts:35` 序列化进 work-state；`AppShell.tsx:985-990` visual 分支已补；提议沿用 propose_bible_change（契约 s4 §3）。
7. 死代码移除 → **VERIFIED OK**：ConfirmVisualPage.tsx 整文件删除，路由/命令/locale 键无残余，无兼容壳。
8. 四语言 → **VERIFIED OK**（S1 全量比对）：visual.json 118 键四语言逐键一致、注册正确、无硬编码 CJK、无死键引用。
9. DESIGN.md → **VERIFIED OK**（S2 全量扫描 19 文件）：无违规；agent 让位 padding 正确。
10. creator 变更 → references 四命令正确（sharp 校验/定稿门禁/有序 install/事件齐全）；patch-entry 扩展正确（枚举校验/空串清除/sources 翻 text/三键后置校验）；cropRun 是**逐实体**粒度（build.ts:260）；grantSignalled 自洽；stop union 部分输入被 schema 正确拒绝（pi-schema obj 默认 closed，已实证）；format version 无需 bump。残余 M4/m6。
11. 测试 → 除 m1 外迁移忠实、无删除用例、无磁带泄密（S3 逐 spec 核实）。
12. 无 scratch/密钥/书文本入 diff（fixture 小说为合成文本，端点 relay.invalid）。

## 任务 08 清单逐项 verdict

- **条目 1（左栏/中区/Agent 让位/图标/自动定稿开关）：MET**——画风固定首行、分组、图标优先级正确、开关在栏底（但等定稿期间禁用，m2）、中区一次一张、Agent 让位正确。
- **条目 2（画风卡）：NOT MET**——来源/理由/只读+补充/警示+去画风库均已实现；「画几张画风样张」不满足（M2）；补充有 M3 失真。
- **条目 3（角色卡）：MET**——参考图换/删/传（含其他角色裁图）、逐字段来源标记（诚实粒度 documented）、人物标签、在这张基础上改+版本历史+恢复、画风未定稿空态+去定稿画风，全部齐全。ⓘ 原文对照缺失是 documented 的诚实裁剪。
- **条目 4（定稿/确认/重开/Agent）：NOT MET**——定稿、触发开工确认、Agent handoff 均实现；「改回草稿说明会让多少图过期」未满足（B1）。
- **条目 5（删旧页/迁移 e2e）：MET**——无残余、无删测试。
- **条目 6（截图/design-advisor/语言/docs）：NOT MET**——`evidence/visual-direction/task08/shots/` 为空目录（截图未拍）、无 design-advisor 复核证据；语言齐全 MET；docs/ux.md 已更新 MET。
- **条目 7（wire 06 快照与命令）：MET**——快照与四命令全量接线、cachePath 投影一致、参考命令齐备。
