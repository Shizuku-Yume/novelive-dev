# Task 18 code review

**Base:** `d515bc15` → `22e12f1d`  
**Review:** read-only; compared with `.workflow/specs/agent-crew.md` (设定集 sections), task 18, `DESIGN.md`, and the 2026-12-11 design audits.

## Findings

### [blocking] 1400px 分类页签被裁切，横滚入口不明显

截图复核显示 1400×900 下「世界观与术语」只露出半个字、「原文参考」不可见；滚动后页签底板也会断开。被裁掉的分类无法直接到达，且隐藏滚动条没有提示可横滚，未满足 task 18 的宽屏不裁切要求。对应 `BibleProjectionView.tsx:757-768`、`BiblePage.module.css:51-55,708-740`；task18 视觉复核也将其列为 blocking（`design-review.md:12,21-29,89-97`）。

**最小修正：**让轨道按内容宽度绘制并提供溢出提示；切换分类时滚动激活项入视野，同时减少页头占宽。按 1400px 实际视口验收全部分类可见或明确可达。

### [major] 全幅分类仍显示一整条全局筛选，且原文页筛选无效

全幅布局将 `StatusFilterStrip` 放在档案滚动区外（`BibleProjectionView.tsx:930-934`），样式占用独立一行（`BiblePage.module.css:693-696`）；它在原文参考等没有这些状态的分类仍出现。筛选计数是全量分类、CG/插图与大纲的合计（`useBibleProjection.ts:1669-1709`），不是当前页签的数量；`SourceReferencesView` 没有接收状态筛选参数（`SourceReferencesView.tsx:34-50,176-201`），所以该页的筛选不会改变段落列表。与 task 18 将筛选移至索引栏的目标及 audit 的 M1 一致（`design-review.md:13,29,47-57,67-75,99-102`）。

**最小修正：**仅在有对应状态的内容视图呈现筛选；全幅页把筛选并入该页自己的标题行，不另造工具栏；计数明确为当前页签口径。原文参考不呈现状态筛选。

### [major] 档案素材块仍有重复边框与底板

`DossierAssetSection.module.css:7-15` 给每个 `.assetBlock` 添加下沉底色、边框和圆角，里面又包一层共享 `Card` 缩略图。档案位于已有外框的工作台中，违背 task 18 指定的 `BiblePage.module.css`「档案栏内部的条目卡不再重复描边/底板」约定（`BiblePage.module.css:1866-1874`），并在截图中形成素材块框套缩略卡框；复核列为 M2（`design-review.md:14,29-30,47-57,104-115`）。

**最小修正：**素材块去除底板、外框和圆角，只保留内容分组间距/分隔线；缩略图仍用 `Card` 原语。

### [major] 72px 字段标签列会把中文标签从词中间折断

`DossierDetail.module.css:98-112` 将每个字段固定为约 72px 标签列并设 `overflow-wrap: anywhere`。画风字段的「画风描述与锚点」「叙事与镜头基调」因此会出现「锚 / 点」「基 / 调」断字，截图复核已观察到（`design-review.md:15,49,53-56,117-131`）。

**最小修正：**同一 `<dl>` 按最长标签分配 `max-content` 列宽；在窄容器下改为标签在正文上方，避免强制断字。

### [minor] 筛选项零计数文字对比度不足

`.filterCount[data-empty="true"]` 将计数降到 `opacity: 0.45`（`BiblePage.module.css:1922-1929`）。亮/暗主题实测约 2.14:1 / 2.71:1，低于 WCAG AA；截图复核记录于 `design-review.md:44`。可移除透明度降低，或不渲染零计数。

### [minor] 素材操作图标钮使用 50% 圆角

`DossierAssetSection.module.css:43-54` 将素材菜单触发器设为 `border-radius: 50%`；`DESIGN.md:16-21` 将该圆角限制在开关、单选圆点与进度条。改用 `IconButton` 或 `--radius-control` 即可。

## 指定能力核对

- **直接编辑、上传替换、采用候选、恢复版本：**回调仍从 `useBibleAssetsHub` 接到角色/地点/画风档案和 CG/插图素材；版本与上传动作改为共享 `Dropdown`，没有删除写入路径。任务 E2E 仍断言 `bibleAssets.replaceUpload`、`restoreVersion`、`adoptCandidate` 调用及相应版本状态；修改只是先打开菜单再触发动作（`tests/e2e/agent-crew-bible-hub.spec.ts:2050-2157`）。
- **角色交接与 Anchor/Focus：**对照 base 的 handlers 后，路由/载荷生产者仍是原 `useBibleAssetsHub` 实现。资料员用 `anchor=bible:<volumeId>` 和对应条目 Focus（原文段落为 paragraph）；画师/美术监修通过 `assetAnchorFor` 选择 character/location/cg/style Anchor，Focus 为 asset；档案制片 Focus 保留条目 kind/id，素材制片 Focus 为 asset。当前接入分别见 `useBibleAssetsHub.ts:514-600`、`DossierDetail.tsx:26-99`、`DossierAssetSection.tsx:101-143`。E2E 仍断言资料员、画师和监修的 Anchor/Focus；没有发现本次改造丢失或改错载荷。
- **冲突详情：**角色、地点、画风继续渲染 `conflictSlot`；关系、时间线、伏笔、术语视图继续使用逐条 `conflictFor`。冲突不再跨页签常驻；E2E 仍检查冲突比较内容出现在条目详情（`BibleProjectionView.tsx:687-704,953-978,1043-1047`；测试 `agent-crew-bible-hub.spec.ts:1912-1920`）。
- **未核对/冲突计数：**有索引的分类通过索引顶部筛选条显示；无索引的全幅布局在档案顶部显示（`IndexPane.tsx:55-121`、`BibleProjectionView.tsx:920-933`）。计数/筛选入口仍在，但全幅页的展示与口径问题见上方 major。
- **新增条目：**新增入口仍打开原模态；模态保留角色、地点、关系、时间线、伏笔、术语六类创建及分类映射（`AddBibleEntryModal.tsx:21-36,61-75,228-309`）。当前 E2E 覆盖角色与术语创建（`agent-crew-bible-hub.spec.ts:1980-2041`）；没有把新增入口改成其他类别的能力。
- **四语言：**运行 `pnpm exec vitest run tests/unit/m5-locales.test.ts`，结果 **1 个测试文件、7 个测试通过**。
- **键盘可访问性：**本次转为 `div` 的按钮式控件复用 `interactionProps` 或本地 `buttonKeyDown`，均处理 Enter/Space 并阻止默认滚动（`IndexPane.tsx:18-35`、`CharacterDetail.tsx:102-109`）；候选图复用 `Card`，其实现也处理 Enter/Space（`components/Card.tsx:42-59`）。原文行操作由 `.hover-row:focus-within` 显示（`styles/base.css:390-418`）。未发现本次转换遗漏这两类键盘激活。
- **allowlist、raw leak、测试断言：**解析 `scripts/design-guard-allowlist.json` 后 `task === 18` 条目为 **0**。改动中的用户可见值仍经过 `sanitizeDossierText` / `formatAssetLabel` 等封装；相关 E2E 的 `assertCleanPage` 检查仍在。测试 diff 没有删除行为断言：改动的是菜单触发方式和元素定位，原有 IPC 调用、Focus/Anchor、渲染状态断言保留；W4 增加了打开版本菜单的步骤。

**第一轮结论（`22e12f1d`）：**以上 1 个 blocking 和 3 个 major 是首次复核记录；当前状态以下方第二轮为准。

## 第二轮复核：`22e12f1d..c3b38e02`

### [blocking] 1400px 页签仍在英文、日文下裁切（M）

同一 Electron 夹具、1400px 窗口下，简中 10 个页签均完整可见（轨道 578px）；繁中也未裁切。英文需要 947px、可用 466px，`Timeline` 至 `Source text reference` 共 5 个页签不能完整显示；日文需要 721px、可用 472px，最后 3 个页签不能完整显示。`BiblePage.module.css:19-24,52-56,735-768` 恢复了完整轨道底板和横滚，但只缩短部分文字及间距，未满足任务的 1400px 不裁切要求。`design-review.md:15-20` 的截图仅验证了简中。修正单行布局在长语言下的占宽，补四语言 1400px 断言；若要允许这时折叠，先明确验收口径，不能以渐隐代替。

### [major] 剧情骨架继承隐藏的筛选，目录行消失且无法原地恢复（S）

`BibleProjectionView.tsx:625-631,803-806,972-976,1247-1254`：骨架继续读取跨页签的 `statusFilter`，切页不重置，但仅骨架和原文隐藏筛选条。Electron 夹具中骨架原有 4 行；去角色点「过期」再回骨架，变为 0 行，且没有「全部」可恢复。骨架不是原文页：它确实消费筛选，目录编辑器仍允许按确认，`useBibleAssetsHub.ts:456-478` 会提交当前行 ID，`runtime.ts:3796-3805` 仍放行门禁。应在骨架页保留紧凑筛选入口并保证确认基于完整清单，或将可筛选浏览与使用完整目录的编辑分开。补「其他页筛选 → 骨架 → 还原并编辑」用例。

### [major] 同一筛选条混用页签和全卷计数（S）

`useBibleProjection.ts:1669-1713` 只把「全部」改为 `categoryCounts[category]`；过期、占位、待确认、冲突仍混用全卷候选、各类资产和画布。`IndexPane.tsx:63-72` 又按这些数决定显示哪些状态。实测角色显示「全部 3 / 过期 1 / 占位 1 / 待确认 6 / 冲突 1」，点「占位 1」是空列表；切地点后变「全部 2」，其他数字不变。`agent-crew-bible-hub.spec.ts:1840-1852,1876-1884` 还在断言这两种口径。用对应页实际匹配的条目或资产/画布行计数，与全卷跳转汇总分开；已有跨页保留状态的约定应显式保留，零结果选项不要无提示地吞掉一个已选状态。

### [minor] 已激活的页签在缩窗时仍会消失（S）

`BibleProjectionView.tsx:173-202` 正确注销滚动监听、断开 `ResizeObserver`、取消排队动画帧。1100px 下用 End 切到原文参考可滚到末尾，左右渐隐也正确；但 1400px 已选原文参考，再缩到 1100px，观测到 `scrollLeft = 0`，激活项落在视区外。观察器只更新遮罩，滚入视区只在 `category` 改变时执行。选中项因尺寸变小被裁时，按需要让本条带横向滚动；不要在用户手动滚动事件中强制吸回。

### [minor] 角色档案丢失继承来源标签（S）

`CharacterDossierDetail.tsx:28-32,274-288` 不再消费 `provenance`，因此不只去掉「本作品」，还去掉「系列继承」「分卷继承」。设定集（`BibleProjectionView.tsx:990-1000`）和制作画布（`CrewCanvasDrawer.tsx:502-506,658-662`）仍传来源，但两处均不显示；地点/画风仍显示。继承与写入逻辑未变，丢失的是区分继承条目与本地覆盖的可见信息。保留非 `work` 的继承标记即可，避免恢复冗余的「本作品」。

### 已解决与证据

- 素材块外框、底板和 50% 圆角已移除；字段标签共享自适应列宽，窄档案改为单列；不再渲染低对比度的零计数。原文参考已移除无效筛选；此前的多层筛选视觉负担已减轻。复拍 `design-review.md:15-20` 核实这些变化。
- 已删除键 `显示到 第 {{chapter}} 章` 在 `c3b38e02` 无源代码引用；替换的 `第 {{chapter}} 章` 和 `术语` 在四语言均存在；`世界观与术语` 仍用于新增模态。重跑 `pnpm exec vitest run tests/unit/m5-locales.test.ts`，7 项成功。
- 直接编辑、新增、上传替换、恢复/采用版本、四角色 Anchor/Focus 交接、条目冲突详情、原文行操作及相关剩余断言未改。版本的已采用文字变化不影响缩略图的 `aria-pressed` 和选中徽标。测试补丁仅把「全部」期望从 21 改为 3；没有删除断言或改名 testid，但骨架页移除了原有筛选控件及其 testid 实例。allowlist 本轮未改。
- 用隔离 Electron 夹具复现了 1400px 多语言宽度、1100px 键盘 End/缩窗以及骨架和分类计数行为；未重跑全套。截图和既有门禁回执不覆盖上述回归。

## 最终复核：`c3b38e02..9f1a47c9`

**无未结 blocking / major / minor。** 以下复核的是最终提交；第二轮记录保留作历史。

- **1400px 分类可达性：已修。** 页签按实测宽度折叠进「更多」，始终保留当前分类；英文、日文不再被裁切。新测试遍历四语言和全部 10 个分类，检查 64px 页头及控件不裁切，并在 1100px 验证当前分类、Home/End 键盘导航。实跑 `pnpm exec playwright test tests/e2e/agent-crew-bible-hub.spec.ts --project=default --grep 'category rail|unified filter bar' --output /tmp/ac-18/review-final/results --reporter=line --workers=1`：2 项通过。
- **骨架筛选状态：已修。** 骨架编辑器现在接收完整 `outlineCanvas.items`，切回时保留 4 个可编辑条目，隐藏筛选不会影响确认的 `selectedIds`；测试覆盖「其他分类选过期 → 骨架 → 编辑并确认完整目录 → 返回原分类」。
- **分类计数：已修。** `filterCounts` 现在按当前分类的条目/资产计算，CG/插图资产 ID 去重；空分类计数不提供筛选入口，已选项即使变成 0 仍保留以便退出。测试覆盖角色/地点计数与筛选结果、CG 待确认资产及全卷冲突入口；运行上述 E2E 通过。
- **继承来源：已修。** 角色档案只隐藏冗余「本作品」，重新显示系列/分卷来源。E2E 为夹具加入三种来源，断言「本作品」不出现且系列/分卷标签出现。
- **窄窗激活项：已修。** 分类变化后下一帧将激活项滚进视野；缩窗后选中原文末项也通过布局断言。
- **测量及清理：** 完整分类轨道由隐藏探针量取；`ResizeObserver` 监听轨道、探针和子项，并在 effect cleanup 断开。切换分类的 `requestAnimationFrame` 在 cleanup 取消。观察项覆盖宽度/语言/标签计数变化；定量测试覆盖四种语言和缩窗。
- **辅助功能：** 溢出触发器是有本地化 accessible name、`aria-haspopup="menu"` / `aria-expanded` 的原生 button；菜单和选项使用 `role="menu"` / `menuitem`。共享 `Dropdown` 对打开后的焦点、方向键/Home/End、Enter/Space、Escape 关闭与返回触发器焦点有实现。此轮 E2E 实测了通过「更多」访问分类及 tablist Home/End；没有单独新增菜单方向键断言。分类 tab 的 roving tabIndex、左右/Home/End 导航及 Enter/Space 激活均有实现。
- **翻译与断言：** 四个 bible locale 都提供「更多」及全卷冲突菜单文案；旧章节截止键无剩余引用。`pnpm exec vitest run tests/unit/m5-locales.test.ts`：7 项通过。测试改动新增了全语言分类可达、筛选/完整目录确认、继承来源断言；原有操作流程仅改用 overflow-aware 的 tab helper，没有删除行为断言或缩窄过滤断言。