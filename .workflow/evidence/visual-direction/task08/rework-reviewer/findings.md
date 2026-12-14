# vd-08 返工评审 findings（workbench-ui, round 1 rework）

评审对象：worktree `/home/shizuku/Project/Novelive-worktrees/vd-08` 的全部未提交改动（29 modified + 1 untracked）。
评审方式：逐文件读 diff 与改动后全文、对照 rework-round-1-feedback.md / gate-audit-{design,visual,w2}.md / DESIGN.md 逐项核对；跑了相关单测（visual-workbench-state / references / production-wire-commands / visual-workbench / ui-costume-empty-retry / visual-workbench-scheduling / ui-visual-workbench{,-errors} / m1b-production-contract / m5-locales，共 10 文件全绿）、`pnpm typecheck`（0 错）、`pnpm lint`（exit 0，19 warnings）与 `tests/fixtures/cassettes/visual-workbench/verify.ts` strict 回放自检（PASS）。

## 逐项验收结论（先给结论，finding 在下节）

| 条目 | 结论 | 证据 |
|---|---|---|
| D-02 浅色输入隐形 | **已修复** | `Form.module.css:18` border 换 `--hairline-strong`，亮色加 `:root:not([data-theme="dark"])` 的 `--surface-sunken` 底——正是 design  audit 开的药方；暗色不受影响（白玻璃层保留）；bible/settings 白卡页面同方向受益不退化（hairline-strong 14% 墨色在任何表面可辨）。唯一小失真：注释说「暗色保持原样不动」但暗色 border 实际从 `--white-80`(α.08) 换成了 `--hairline-strong`(α.11)，视觉近似、方向正确，不算退化。 |
| D-03 候选选择可供性 | **已修复** | 未选中候选图右上恒显 20px 细线空圈（`.candidateCircle`，与选中对勾徽章同位同尺寸，`CharacterCard.module.css:448`）；网格下方恒显状态行「点一张选用 · 不选时定稿将采用方案 1」/ 已选时「已选用方案 N · 点其他方案可以改选」（`CostumeSection.tsx:318-327`）。「方案 1」表述与 `installCostumeCandidate` 首次安装退回最新版第一张的事实一致（session.ts:988-996）。radio 语义未动（input 仍 opacity-0 铺满 label、name 分组、aria-label、checked、focus-visible outline 到 img 的既有结构原样）。 |
| D-04 页头让位 | **已修复** | `Visual.module.css:61` `.page[data-agent-open="true"] .header { padding-inline-end: calc(420px + var(--space-6)) }`，`data-agent-open` 在 `VisualPage.tsx:136` 由同一 `outlet.agentOpen` 链供给，与中区 `.center` 让位同一个 calc。e2e 有覆盖（visual-workbench.spec.ts:562-582）。e2e 锚点选择有瑕疵见 finding M-2。 |
| D-05 参考图大图+预览 | **已修复** | `.refThumb` 72×96 cover → 横排 160px 高 contain（容器 ≥1100px 升 200px，在 160–220 要求区间内），点击图或 Expand 角标开与样张组同款预览 Modal（`StyleCard.tsx:315-332, 356-396`）。container 上下文存在于 Visual.module.css:251。 |
| D-07 时间戳 locale | **已修复** | `VersionHistoryDrawer.tsx:13-21` 传 `i18n.language`（useTranslation，语言切换可重渲）+ `dateStyle/timeStyle`——与 cost.ts:9 同模式；node 实测 zh-CN 输出「2025年12月6日 13:46」无歧义无秒无 AM/PM。 |
| W2-04 UI 空组重试 | **已修复** | `CostumeSection.tsx:166-227` 空组渲染 warning notice + 「重新画这套造型的候选」按钮（testid `costume-retry-<id>`），drawing 中换文案且藏按钮、readonly 藏按钮；failed 计数行首透出。与后端 `prepareRedraw` 空组放行咬合正确（baseVersion/baseCandidateIndex 传 1/1 在 firstBatch 下被忽略）。 |
| W2-06 UI 实名 | **已修复** | `FinalizeAllButton.tsx:16` 优先 `card.characterName`（任务 06 已在 HEAD 投影，本次 diff 不含数据侧、符合分工）；rail 与「全部定稿」弹窗共用 `visualCardName`，e2e visual-workbench.spec.ts:202-207 钉死「角色 N」永不出现。 |
| D-09 来源图标 tooltip | **已修复** | `CharacterAppearance.tsx` 两处（编辑态/只读态共 4 个图标）都包了 `<Tooltip>`。 |
| V-02 caption 识别前置 | **已修复** | 写入端三处全部改「插图 N · 全身参考」/「创作者上传 · 脸部参考」（session.ts:1457/1461、references.ts:250/320）；caption 直出 description（CharacterReferences.tsx:130）。 |
| V-04 caption 对齐 | **已修复（沿用既有）** | `.refCaptionFull/.refCaptionFace` 宽度约束进图像宽（CharacterCard.module.css:179-189）在前一轮已落，本次数据层补齐 V-02 后目的达成。 |
| D-11 空槽虚线 + 操作权重 | **已修复** | 虚线升 `1.5px dashed var(--color-outline)`；「用这张」升 `.actionPrimary`（primary 色 + 600 字重，600 是全库既有惯例非新违规）。 |
| 后端 minimal/safe | **正确且最小** | `prepareRedraw` 门禁方向没有放松：组有版本时空 note 仍 `invalid_config`、未知基底仍 `invalid_config`（visual-workbench-state.test.ts 新增测试逐条钉死）；契约 note `str()` 放宽只在 schema 层，运行期门禁补齐；`redrawCostumeBatch` baseCachePath optional 只在无基底时去掉 identity 参考、风格参考链路与首批同一 selectStyleReferences；版本历史不虚指 base。 |
| 四 locale | **齐全** | 5 个新键 + 既有「放大预览」在四 locale 全在，zh-CN/en/ja/zh-TW 互无 missing/extra（脚本核对）。无硬编码中文（全文件扫描， JSX 里中文全部走 `t()`）。 |
| DESIGN.md 硬项 | **合规** | tokens 取色、radius-full 只用于正圆元素（空圈/徽章/圆形 IconButton 属许可的「单选圆点/圆形图标按钮」）、无 dot 指示灯/细胶囊、focus 用 token 化的 focus-ring（与全库既有模式一致）、lucide 细线 1.8、无原生滚动条引入。 |
| 测试 | **无删除/无跳过/无弱化** | 被删断言全部是 description 格式更新的对等替换；新增 prepareRedraw 空组测试（3 向断言含门禁恢复）与 ui-costume-empty-retry（5 例，覆盖渲染/计数透出/点击负载/readonly/drawing）均真实；无 `.skip/.only`。polish-journey 的 drain 改动合理（名字出现不再是批次代理、costume-block drain 注释明确承认空组 testid 会先出现，后段 candidate-1-1 drain 兜住真正落库——不是遮 race）。 |
| 工作区卫生 | **干净** | untracked 只有 tests/unit/ui-costume-empty-retry.test.ts（正主）；无 stray 文件。 |

## Findings

### blocking

**B-1｜m4-gate EPUB 筛选磁带未重录，strict 回放必炸**
`tests/fixtures/cassettes/m4-gate/epub-screening/cassette.jsonl`（未出现在 diff 中）
- 因果链（已实证）：参考描述写进 bible 角色条目 → 演出（staging）请求上下文是 `JSON.stringify({ bible, registry })` 全量序列化（`packages/creator/src/pipeline/art/director-verify.ts:124`）→ 描述措辞 change 改变请求字节 → 磁带键（请求体 hash）偏移。旁证：visual-workbench 重录后唯一换键的行正是唯一的 `submit_staging` 行、polish-journey 换键的 2 行正是其 2 个 staging 行，其余所有行响应体逐字节不变（我逐行比对过：同键行除 `recordedAt` 外零差异）。
- epub-screening 流程：插图全选 → 裁切检出 `new-character-ada`（body+face，cassette 行 `7f0d3fe2f5`/`7a0efce7e1` 的 characters payload 非空）→ 参考条目落库（携描述）→ 定稿开工 → 第一章演出 → 该磁带第 23 行 `ef750c447bb8` 就是 `submit_staging`。e2e（`tests/e2e/m4-gate.spec.ts:157` 起）会真跑到这一段（定稿 Ada → 开工 → 章节行断言）。重放时新格式描述「illustration-1 · 全身参考」进请求体，键与磁带里旧格式录下的 `ef750c447bb8` 对不上 → strict missing。
- 证据补丁：主 m4 磁带（76 行 21 个 staging）不受影响——它的书全是 txt 无插图无裁切（author.ts:437 注释明示）；m1b 家族同理 txt；style-library/art-review 无 staging 行。**只有 epub-screening 这一个文件漏网。**
- 修复：按既有流程重录该磁带 `NL_REPLAY=strict pnpm exec tsx tests/fixtures/cassettes/m4-gate/author.ts --epub`（合成、无真实供应商、与本次另两盘同一正当性），然后跑 m4-gate e2e 验证。或者等门禁套件红掉再补——但那就是「`Check` 不是绿色」的重演。

### major

**M-1｜（无）** — 除 B-1 外未发现 major 级产品缺陷。

### minor

**m-1｜新增 2 条 biome noDescendingSpecificity 警告**
`packages/ui/src/pages/visual/StyleCard.module.css:205`（`.preview img`）与 `:232`（`.thumbButton img`）——HEAD 版本该文件 0 条。原因是新加的 `.refThumbButton:hover img`（line 128，特异性 0,2,1）排在两个低特异性后代 img 选择器之前。实际不会串扰（preview 在 Modal 里、thumbButton 在样张组，与 refThumbButton 不相交），属于静态分析的保守命中，biome exit 仍是 0、不挡 gate；但警告计数从 17 涨到 19，与「套件全绿」的打磨方向相逆。
修复：把 `.refThumbButton:hover img` 的悬停阴影移到 `.refThumbButton:hover` 自身（不选 img 后代），或把两条低特异性 img 规则挪到 hover 规则之前，或在行内 biome-ignore 注释钉明不相交。

**m-2｜D-04 新 e2e 断言的「更多」锚点不稳健**
`tests/e2e/visual-workbench.spec.ts:571` `page.locator('header').getByRole('button', { name: '更多' })`——应用里 `<header>` 元素有多个（TitleBar、页头、`CardHeader` 的 `header[data-testid="card-header"]`），而 CardHeader 在卡有候选组或定稿后也会渲染自己的「更多」Dropdown（`CardHeader.tsx:140-148`，aria-label 同为「更多」）。当前场景（第二张测试、画风未定稿、无候选组）碰巧只有页头那一个，断言能过；但一旦前置状态变化（比如以后有人把这个 section 挪到定稿之后），strict mode 立刻以「resolved to 2 elements」炸，而且即使不炸，也无法保证量到的是页头那颗而不是卡头那颗——D-04 的回归钉子就不诚实。
修复：给页头 `<header>` 或「更多」触发钮加 testid（如 `visual-more`），或把锚定收紧为 `page.getByTestId('visual-page').locator(':scope > header')`——页头是 `.page` 的直接子级，卡头不是。

**m-3｜`slotOf` 的 `includes('· 全身参考')` 子串匹配理论上面向杂项描述过宽**
`packages/creator/src/project/visual-workbench/references.ts:148-151`——新格式用 `includes` 而非锚定后缀/前缀，任何历史遗留或未来写入的自定义描述只要含「· 全身参考」子串就会被归槽。当前所有写入端都是后端受控格式、用户不可自由书写 description，实际风险≈0；且旧格式覆盖有测试（visual-workbench-references.test.ts:195-221 旧前缀 installReference 用例仍绿）。
修复（可选）：收紧为 `/(^|· )全身参考$/` 式的后缀匹配，或钉一行注释说明受控写入前提。不修也可接受。

**m-4｜Form.module.css 注释与事实小出入**
`:26-29` 注释称「暗色的白玻璃层在深卡上清晰，保持原样不动」——但 border 替换（`--white-80`→`--hairline-strong`）对暗色同样生效（α0.08→0.11 略提亮）；只有背景替换是亮色限定。方向正确、视觉近似，仅注释失真。
修复：注释改为「暗色下两层本就清晰，背景不动；边框随全局一起微提一档」之类。

**m-5｜`.refThumb` 宽/高循环境定尺寸在超宽全景图上有溢出边角**
`StyleCard.module.css:88-101`：`.refThumb` 只钉 height、宽度由 `img width:auto height:100%` 的内在纵横比撑开；超宽图（如横幅彩插）会撑得很宽，`max-width:100%` 因父宽由内容决定而形同虚设——flex-wrap 行内极端情况下单张可超容器宽。实际磁带/典型立绘参考都是竖图或方图，表现正常；且外层 `.refs` 有 wrap。属边角打磨。
修复（可选）：给 `.refThumb` 加一个 `max-width: 100%`（或 `max-width: min(100%, 340px)` 量级）并给 img 补 `max-height` 约束链，超宽图退为按宽 contain。

## 复核无误的重点项（防重复记录）

- cassette 重录正当性：两盘全部行都是 `synthetic/no-provider`（无真实供应商、无付费）；同键行响应体/状态/头逐字节不变，唯 `recordedAt` 刷新；换键行（1+2 个 staging）新旧响应体逐字节相同；无私有字段/书文本/图字节新增（image 行计数不变 9/6）；顺序除 visual-workbench 一对实体卡行相邻交换（1 inversion，keyed 回放不看顺序）外保持。符合 README 的「流程或产品提示词变化时重录」约定，verify.ts strict 自检通过。
- polish-journey drain 改动不是遮 race：Ada drain 语义从「等批次落库」如实降级为「等 rail 行」，批次落定由新增 costume-block drain + 既有 candidate-1-1 drain 覆盖，注释把空组 testid 先出现的陷阱写明了。
- 空组重试的 version 计算：`latestVersion` 空组返 0 → 重画版本 1，路径 `redraw-v1-<i>` 不撞车；`regenerating` 单飞防并发；`production.stop` 中止链不变。
- 非空组门禁零放松：组有版本后空 note / 未知基底仍 `invalid_config`（新测试两行钉死）；`drawing` 中/readonly 下重试入口正确隐藏；快照 failed 计数透出路径沿用任务 06 已committed的 workbenchFailed 机制。
- typecheck 0 错；相关 10 个单测文件 100+ 测试全绿；m5-locales（键平价守门）绿。
