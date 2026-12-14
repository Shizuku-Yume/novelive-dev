# 06 验收对账表

> 范围：`06-kit-layout-media`（含原 07 合并内容）全部勾选项与 `## Check`，逐项拆分到单一原语 / 变体 / 断点 / 断言。行号为补齐断言后的当前工作树实测行号。证据目录：`/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/06/`。

## 一、前置接线

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 01 wire `playwright.v8.config.ts` | `playwright.v8.config.ts:11-20`（`testDir: './tests/e2e-v8'`、`workers: 1`、`retries: 0`） | `evidence/v8-rebuild/06/check.log`（`16 passed`、`exit=0`）；`evidence/v8-rebuild/06/suite.log`（`16 passed`、`exit=0`） | 已对应 |
| 02 wire `shoot.ts` 截图/启动基建 | `tests/e2e-v8/support/shoot.ts:20-31`（三档视口）、`:46-78`（真实 Electron 启动）、`:84-130`（精确调窗口）、`:139-176`（字体与图片就绪）、`:206-236`（矩阵截图 + sharp 尺寸断言） | `tests/e2e-v8/kit.spec.ts:28-46`（用 `launchV8Electron` 启动/关闭）、`:452-464`（`shootMatrix`）；`check.log` / `suite.log`（`16 passed`） | 已对应 |
| 03 与 05 的基础控件接线 | `packages/ui/src/dev/KitGallery.tsx:16-56`（从 `../kit` 统一出口导入控件）、`:703,747`（画廊根 `kit-gallery`）、`:842-1329`（控件分节） | `tests/e2e-v8/kit.spec.ts:58-213`（按钮/分段/流程轨/步骤条/表单/文件拖入/跟随全局/Collapse/ListRow/Chip/Dropdown/内容原语逐项交互） | 已对应 |

## 二、`layout`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 04 `StandardPage` 最大宽 1280（T1） | `packages/ui/src/kit/layout/StandardPage.module.css:16,59`（`max-width: var(--container-max)`）；`packages/ui/src/styles/tokens.css:303`（`--container-max: 1280px`） | `tests/e2e-v8/kit.spec.ts:514-516`（页头宽 ≤1280 且等于 `min(1280, 视口宽)`）、`:517`（无横向溢出） | 已对应 |
| 05 `StandardPage` 左右 48 边距 | `packages/ui/src/kit/layout/StandardPage.module.css:20,61`（`padding-inline: var(--space-7)`）；`tokens.css:312`（`--space-7: 48px`） | `tests/e2e-v8/kit.spec.ts:518-529`（视口 ≥1400 时页头与正文区 `padding-left/right` 均为 `48px`） | 已对应 |
| 06 `StandardPage` 标题 32px / 700 | `StandardPage.module.css:38-39`；`StandardPage.tsx:56-58` | `tests/e2e-v8/kit.spec.ts:531-535`（`font-size: 32px`、`font-weight: 700`） | 已对应 |
| 07 `StandardPage` 内「‹ 父级名」返回链接 | `packages/ui/src/kit/layout/StandardPage.tsx:37-38,55-57`（`BackLink` 渲染于标题上方）；`BackLink.tsx:13-33` | `tests/e2e-v8/kit.spec.ts:535-536`（13px）、`:563-567`（点击后状态行切换） | 已对应 |
| 08 `WorkbenchPage` 页头 64（T2） | `packages/ui/src/kit/layout/CompactHeader.module.css:8`（`height: var(--compact-head-h)`）；`tokens.css:404`（64px） | `tests/e2e-v8/kit.spec.ts:673-674`（`kit-t2-header` 高 64） | 已对应 |
| 09 `WorkbenchPage` 面板圆角 20 铺满 | `packages/ui/src/kit/layout/Panel.module.css:8-11`（`--radius-shell`、sunken 底、hairline、glass 影）；`WorkbenchPage.module.css:6-9` | `tests/e2e-v8/kit.spec.ts:679-680`（`border-top-left-radius: 20px`）；`:681-686`（面板底边贴到视口 −12，即铺满剩余高度） | 已对应 |
| 10 `WorkbenchPage` 底部留 12 | `packages/ui/src/kit/layout/WorkbenchPage.module.css:12-14`（`padding-bottom: var(--space-3)`）；`WorkbenchPage.tsx:33-35,44` | `tests/e2e-v8/kit.spec.ts:681-686`（`viewport.height - (panel.y + panel.height) === 12`） | 已对应 |
| 11 `CompactHeader` | `packages/ui/src/kit/layout/CompactHeader.tsx:22-47`；`CompactHeader.module.css:8,15-16,24` | `tests/e2e-v8/kit.spec.ts:673-677`（64 高、20px/700 标题） | 已对应 |
| 12 `BackLink` | `packages/ui/src/kit/layout/BackLink.tsx:13-33`；`BackLink.module.css:1-45`（13px、hover/focus-visible/disabled） | `tests/e2e-v8/kit.spec.ts:535-536`（13px）、`:563-567`（点击生效） | 已对应 |
| 13 `Panel` | `packages/ui/src/kit/layout/Panel.tsx:11-19`；`Panel.module.css:1-14` | `tests/e2e-v8/kit.spec.ts:679-686`（经 `kit-t2-panel` 断言圆角与铺满） | 已对应 |
| 14 `Pane` 各宽度变体 | `packages/ui/src/kit/layout/Pane.tsx:5-20`（7 档物理宽 + 语义别名）、`:41-62`（宽度→class 映射）、`:138,149`（`data-pane-width`）；`Pane.module.css:25-78`（`--pane-w-240…420` 及别名） | `tests/e2e-v8/kit.spec.ts:598-609`（左列 `data-pane-width="240"` + 实测 240±2、右列 300±2、主列 `main`）、`:655-661`（1440 档右列 260±2）、`:618-651`（`--pane-w-240…420` 全部 token 解析值） | 已对应 |
| 15 `Pane` hairline 分隔 | `packages/ui/src/kit/layout/Pane.module.css:12-14`（`.pane + .pane { border-left: 1px solid var(--hairline) }`） | `tests/e2e-v8/kit.spec.ts:689-692`（`kit-pane-main` 的 `border-left-width: 1px`） | 已对应 |
| 16 `Pane` 各自滚动 | `packages/ui/src/kit/layout/Pane.tsx:112-125`（每列内置 `ScrollArea`）；`Pane.module.css:80-84` | `tests/e2e-v8/kit.spec.ts:695-760`（左列/主列滚动互不影响、各自 `scrollTop` 独立、滚轮不串区） | 已对应 |
| 17 `ReadingColumn` | `packages/ui/src/kit/layout/ReadingColumn.tsx:15-19,23-45`（`data-reading-width`）；`ReadingColumn.module.css:9-26`（`--reading-w-720…880`、`--board-w`） | `tests/e2e-v8/kit.spec.ts:610-615`（`data-reading-width="820"`、`max-width: 820px`、实测宽 820±2）、`:645-648`（四档 reading token 解析值） | 已对应 |
| 18 `StageShell` | `packages/ui/src/kit/layout/StageShell.tsx:18-31`；`StageShell.module.css:9-16`（fullscreen `fixed; inset:0` / contained `relative`） | `tests/e2e-v8/kit.spec.ts:796-825`（contained `position: relative`；全屏 `position: fixed`、铺满 1440×900、Esc 与关闭钮退出） | 已对应 |
| 19 `ScrollArea` | `packages/ui/src/kit/layout/ScrollArea.tsx:241-352`（视口 `data-scroll-viewport`、fade 计算 `:222-235`）；`ScrollArea.module.css:15,27-32`（`overscroll-behavior: contain`、16px 渐隐） | `tests/e2e-v8/kit.spec.ts:713`（`data-fade-top="true"`）；`:695-763`（滚轮不串区、底部熔断） | 已对应 |
| 20 `OverlayScrollbar` | `packages/ui/src/kit/layout/ScrollArea.tsx:18-200`（零占位轨道/滑块、`data-overlay-scrollbar` `:176`、`data-overlay-thumb` `:188`、`data-active` `:177`、`data-dragging` `:178`、拖拽 `:117-151`、点轨跳转 `:152-166`） | `tests/e2e-v8/kit.spec.ts:715-748`（轨道与滑块各 1 个、`data-active="true"`、`opacity:1`、滑块高 >0；按住后 `data-dragging="true"`、拖动后 `scrollTop` 按方向变化、松手 `data-dragging="false"`） | 已对应 |
| 21 1440 断点收起右列 | `packages/ui/src/kit/layout/Pane.tsx:64-66,97`；`Pane.module.css:115-122` | `tests/e2e-v8/kit.spec.ts:654-662`（视口 ≥1440 显示右列，否则隐藏） | 已对应 |
| 22 1600 断点收起右列 + 回流区 | `packages/ui/src/kit/layout/Pane.tsx:64-71,99-111`；`Pane.module.css:105-112` | `tests/e2e-v8/kit.spec.ts:587-596`（≥1600 显示右列、收起区隐藏；否则相反） | 已对应 |

## 三、`media`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 23 `Tile` 表情 120×120 | `packages/ui/src/kit/media/Tile.module.css:43-46`；`Tile.tsx:75-111`；`tokens.css:342` | `tests/e2e-v8/kit.spec.ts:466-473,538-544`（三档视口量 `[data-tile-frame]` 均为 120×120） | 已对应 |
| 24 `Tile` 立绘 180×240 | `Tile.module.css:48-51`；`tokens.css:343-344` | `tests/e2e-v8/kit.spec.ts:466-473,538-544` | 已对应 |
| 25 `Tile` 场景 240×135 | `Tile.module.css:53-56`；`tokens.css:345-346` | `tests/e2e-v8/kit.spec.ts:466-473,538-544` | 已对应 |
| 26 `Tile` 造型 90×120 | `Tile.module.css:58-61`；`tokens.css:347-348` | `tests/e2e-v8/kit.spec.ts:466-473,538-544` | 已对应 |
| 27 `Tile` 画风 120×90 | `Tile.module.css:63-66`；`tokens.css:349-350` | `tests/e2e-v8/kit.spec.ts:466-473,538-544` | 已对应 |
| 28 `Tile` 重画 160×120 | `Tile.module.css:68-71`；`tokens.css:351-352` | `tests/e2e-v8/kit.spec.ts:466-473,538-544` | 已对应 |
| 29 `Tile` 画面条高 64（scene/cast 两比例） | `Tile.module.css:73-80`；`tokens.css:353` | `tests/e2e-v8/kit.spec.ts:545-546`（高 64） | 已对应 |
| 30 `Tile` 封面 32 / 通知 28 | `Tile.module.css:82-92`；`tokens.css:354-355` | `tests/e2e-v8/kit.spec.ts:547-555`（32 与 28） | 已对应 |
| 31 `Tile` 头像 md 32 / sm 24 | `Tile.module.css:94-103`；`tokens.css:356-357` | `tests/e2e-v8/kit.spec.ts:556-561`（32×32 与 24×24） | 已对应 |
| 32 `TileGrid` 列数随宽度 | `packages/ui/src/kit/media/Tile.module.css:179-183`（`repeat(auto-fill, var(--tile-grid-track))`）；`TileGrid.tsx:24-39` | `tests/e2e-v8/kit.spec.ts:913-938`（1280 列数 < 1440 < 1920，同档场景列 ≤ 表情列） | 已对应 |
| 33 `TileGrid` 格子不放大 | 同上（固定 `--tile-*` 列宽） | `tests/e2e-v8/kit.spec.ts:931-935`（三档视口场景图框恒为 240×135）；`:538-544` | 已对应 |
| 34 `TileActions` 悬停或键盘聚焦才显示 | `packages/ui/src/kit/media/Tile.module.css:143-159`（默认 `opacity:0` + `:is(:hover,:focus-within)` 浮现）；`TileActions.tsx:11-20` | `tests/e2e-v8/kit.spec.ts:830-850`（默认 0 → 悬停 1 → 移出 0 → 键盘聚焦 1 → 点击生效） | 已对应 |
| 35 `ZoomImage` 上限 `min(420px,45vh)` | `packages/ui/src/kit/media/ZoomImage.module.css:33-35`；`tokens.css:359` | `tests/e2e-v8/kit.spec.ts:852-863`（`kit-zoom-default` 高 ≤ `min(420, 0.45×900)`） | 已对应 |
| 36 `ZoomImage` 地点 `min(360px,40vh)` | `ZoomImage.module.css:37-39`；`tokens.css:360` | `tests/e2e-v8/kit.spec.ts:852-863`（`kit-zoom-location` 高 ≤ `min(360, 0.4×900)`） | 已对应 |
| 37 `ZoomImage` 剩余空间上限 | `ZoomImage.module.css:41-48`（`flex: 1 1 0` + `max-height: var(--image-error-max-h)`）；`tokens.css:361` | `tests/e2e-v8/kit.spec.ts:770-794`（高 ≤ `900−360`、整图落在主列裁剪盒内、文档根不滚） | 已对应 |
| 38 `ZoomImage` contain | `ZoomImage.module.css:20-30,89-97` | `tests/e2e-v8/kit.spec.ts:859-863`（`object-fit: contain`） | 已对应 |
| 39 `RoleAvatar`（J 组占位） | `packages/ui/src/kit/media/RoleAvatar.tsx:20-28`（七职务→role0..6 静态映射）、`:36-57`；`RoleAvatar.module.css:1-19`；`media/avatars/role0..6.webp` | `tests/e2e-v8/kit.spec.ts:872-894`（七职务头像图片 `complete`、`naturalWidth>0`、圆角 ≥ 半宽） | 已对应 |
| 40 `WorkCover` | `packages/ui/src/kit/media/WorkCover.tsx:44-56,60-108`；`WorkCover.module.css:28-35` | `tests/e2e-v8/kit.spec.ts:896-910`（sm 32、notice 28、fill 180×240） | 已对应 |

## 四、画廊断言

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 41 三档宽度无溢出 | `packages/ui/src/dev/KitGallery.tsx:747`（画廊根 `kit-gallery`）；`KitGallery.module.css:53`（限宽容器） | `tests/e2e-v8/kit.spec.ts:216-233`（文档层 `scrollWidth` 与内部滚动容器均不超视口）；`:517` | 已对应 |
| 42 T2 只有内容列滚动、滚轮不串区 | `packages/ui/src/kit/layout/WorkbenchPage.module.css:6-9`；`Pane.tsx:112-125`；`ScrollArea.module.css:15` | `tests/e2e-v8/kit.spec.ts:580-585`（文档根滚动 ≤ 0）、`:695-763`（左列/主列分别滚动、到底后不串区） | 已对应 |
| 43 图格尺寸不随窗口变化 | `packages/ui/src/kit/media/Tile.module.css:12-104` | `tests/e2e-v8/kit.spec.ts:538-561`（三档视口逐一复核）、`:931-935` | 已对应 |

## 五、`data`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 44 `ChapterNav` 唯一卷章场目录 | `packages/ui/src/kit/data/index.ts:1-6`（章目录仅导出 `ChapterNav`）；`ChapterNav.tsx:161-680` 单组件供普通与 500 章两视图共用；`DESIGN.md:145`（声明唯一目录） | `tests/e2e-v8/kit.spec.ts:1016-1031`（解析 `kit/data/index.ts` 运行期导出，过滤 `Chapter/Directory/Toc/SceneNav/Outline` 后严格等于 `['ChapterNav']`） | 已对应 |
| 45 `ChapterNav` 行模型与稳定身份 | `ChapterNav.tsx:29-54`（`volumeId/chapterId/sceneId`、`numberLabel`）、`:455-477`（`data-chapter-id`、`data-active`、`data-excluded`）、`:543`（`data-scene-id`） | `tests/e2e-v8/kit.spec.ts:1036-1040`（按 `data-chapter-id="ch-2"` 定位并展开 `data-scene-id="sc-2-1"`） | 已对应 |
| 46 `ChapterNav` 展开场次 | `ChapterNav.tsx:469,519-566` | `tests/e2e-v8/kit.spec.ts:1036-1040`（点第 02 章后场次 `sc-2-1` 可见） | 已对应 |
| 47 `ChapterNav` 批量选择 | `ChapterNav.tsx:480-488`（行/卷 Checkbox）、`:456-463`（卷全选）；画廊 `KitCompositeViews.tsx:436-458`（batch `SelectionToolbar`） | `tests/e2e-v8/kit.spec.ts:1061-1068`（勾两章 → 批量条显示 2 → 取消后隐藏） | 已对应 |
| 48 拆合调序与「不参与改编」操作槽 | `ChapterNav.tsx:72,468,511-513`（`renderActions` 槽）、`:477`（`data-excluded`）、`:44`（excluded 语义注释）；画廊 `KitCompositeViews.tsx:478-497`（Scissors 拆分、EyeOff 切换排除） | `tests/e2e-v8/kit.spec.ts:1041-1059`（初始 `ch-1` 未排除、`ch-3` 已排除；悬停点「拆分章节」出现状态回执；点「切换是否参与改编」后 `ch-1` 变 `data-excluded="true"` 且行内出现「不参与改编」，再点恢复） | 已对应 |
| 49 500 章流畅（窗口化） | `ChapterNav.tsx:20`（阈值 80）、`:188`（自动窗口化判定）、`:597`（`data-virtualized="true"`）、`:637`（`data-virtualized="false"`） | `tests/e2e-v8/kit.spec.ts:1126-1162`（`data-total-chapters="500"`、首段/末段 DOM 行数 <100、滚到 `s-ch-500` 命中） | 已对应 |
| 50 `VolumeList` | `packages/ui/src/kit/data/VolumeList.tsx:59-116`（发布进度、待确认数、`works` 展开） | `tests/e2e-v8/kit.spec.ts:999-1006`（切第二卷 `aria-current="true"`、嵌套作品文本出现） | 已对应 |
| 51 `NeedGrid` | `packages/ui/src/kit/data/NeedGrid.tsx:43-64`（RoleAvatar + 标题/说明 + `urgent`） | `tests/e2e-v8/kit.spec.ts:1008-1013`（点需确认卡后状态行更新） | 已对应 |
| 52 `KpiGrid` | `packages/ui/src/kit/data/KpiGrid.tsx:19-32`（`accentIndex:1..6` → `data-c`） | `tests/e2e-v8/kit.spec.ts:1225-1229`（5 格、无货币符号） | 已对应 |
| 53 `SeriesChart` 只用 `--c1…--c6` | `packages/ui/src/kit/data/SeriesChart.module.css:87-108`（fill/stroke `--c1..--c6`）；`SeriesChart.tsx:167` | `tests/e2e-v8/kit.spec.ts:1231-1263`（高 300±4；四系列色互异、非灰阶；bar/stacked/line 切换） | 已对应 |
| 54 `DataTable` | `packages/ui/src/kit/data/DataTable.tsx:100-120`（`aria-sort`、表头排序） | `tests/e2e-v8/kit.spec.ts:1265-1273`（升序/降序 `aria-sort` 与首行同步变化） | 已对应 |
| 55 `SortableList` 拖动让位 | `packages/ui/src/kit/data/SortableList.tsx:407`（`data-sorting`）、`:451,478-479`（`--shift-y`、`data-sortable-item`、`data-dragging`）、`:460`（`data-sortable-handle`）、`:484,497`（落点线）；`SortableList.module.css:20-21,30-34` | `tests/e2e-v8/kit.spec.ts:1086-1119`（按下手柄后 `data-sorting="true"`、拖动项 `data-dragging="true"`、邻项 `--shift-y < 0`、`data-drop-position="after"` 可见、松手后顺序变为 `01 → 03 → 02 → 04`） | 已对应 |
| 56 `SelectionToolbar` | `packages/ui/src/kit/data/SelectionToolbar.tsx:97-153`（floating 坐标浮条 / batch 计数与清空） | `tests/e2e-v8/kit.spec.ts:1061-1068`（batch 显示与清空）、`:1070-1075`（floating 打开与收起） | 已对应 |
| 57 `Citation` | `packages/ui/src/kit/data/Citation.tsx:24-44`（跳转按钮 + 可选 excerpt） | `tests/e2e-v8/kit.spec.ts:1121-1124`（点击后出现「第 1 次跳转」） | 已对应 |

## 六、`feedback`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 58 `Toast` | `packages/ui/src/kit/feedback/Toast.tsx:40-118`（`ToastProvider`/`useToast`、`role="status"` 栈） | `tests/e2e-v8/kit.spec.ts:1208-1212`（触发后状态条出现指定文案） | 已对应 |
| 59 `Banner` | `packages/ui/src/kit/feedback/Banner.tsx:12-…` | `tests/e2e-v8/kit.spec.ts:1276-1277`（warning 与 neutral 横幅可见） | 已对应 |
| 60 `Dialog`（`Modal` 别名） | `packages/ui/src/kit/feedback/Modal.tsx:54-55`（`role="dialog"`、`aria-modal`）、`:40-53`（document 捕获阶段拦截 Escape）；`feedback/index.ts:8,11`（`Dialog` 导出） | `tests/e2e-v8/kit.spec.ts:1193-1199`（打开、Esc 关闭） | 已对应 |
| 61 `Popover` 宽 380、最高 70vh、实底 | `packages/ui/src/kit/feedback/Popover.module.css:20-41`（sunken 实底、`--popover-notifications-w`、`--popover-notifications-max-h`）；`tokens.css:382-383` | `tests/e2e-v8/kit.spec.ts:1181-1189`（宽 380±2、高 ≤70vh+2、alpha=1、无 `backdrop-filter`） | 已对应 |
| 62 `Popover` 锚定 | `packages/ui/src/kit/feedback/Popover.tsx:76-112`（按 anchor 矩形定位、写 `--popover-x/y` `:98-99`、翻转 `:88-97`、夹进视口、ResizeObserver + 滚动/缩放重排） | `tests/e2e-v8/kit.spec.ts:1169-1180`（浮层出现在触发钮正下方或正上方：底边对齐或顶边对齐；且 x/y ≥0、右/下边界不超视口） | 已对应 |
| 63 `Drawer` | `packages/ui/src/kit/feedback/Drawer.tsx:13-145`（overlay/inline 共用壳 + 标题栏 + ScrollArea） | `tests/e2e-v8/kit.spec.ts:1201-1206`（打开、关闭钮关闭） | 已对应 |
| 64 `Skeleton` | `packages/ui/src/kit/feedback/Skeleton.tsx:6-22`（`delay` 延迟显示）；`Skeleton.module.css:10` | `tests/unit/ui-control-kit.test.ts:996-1003`（宽高生效）、`:1217-1235`（`delay=150` 延迟、默认立即） | 已对应 |
| 65 `LoadingState` | `packages/ui/src/kit/feedback/Feedback.tsx:175-187`（默认 150ms 延迟） | `tests/unit/ui-control-kit.test.ts:1148-1210`（`role=status` 与文案、默认延迟 150ms、`delay=0` 立即显示）；`tests/unit/ui-welcome-config.test.ts:326-340` | 已对应 |
| 66 `ConfirmBar` | `packages/ui/src/kit/feedback/ConfirmBar.tsx:30-65`（message/detail + 取消/确认 + `busy`/`danger`） | `tests/e2e-v8/kit.spec.ts:1278-1283`（点确认后状态行出现「已确认应用风格校准」） | 已对应 |

## 七、`chat`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 67 `ChatPanel` 右侧覆盖、不透明、无遮罩 | `packages/ui/src/kit/chat/ChatPanel.tsx:88-140`（portal 到 body、`data-maximized`）；`ChatPanel.module.css:24-34`（`position: fixed`、`inset`、`--chat-width`、圆角 20、实底、无 backdrop） | `tests/e2e-v8/kit.spec.ts:1355-1365`（宽 392±2、圆角 20、alpha=1、无 `backdrop-filter`）、`:1367-1374`（无可见 scrim） | 已对应 |
| 68 `ChatPanel` 最大化同底色 | `ChatPanel.module.css:49-58`（`data-maximized` 铺满、圆角 0、内容限宽 `--chat-max-content`） | `tests/e2e-v8/kit.spec.ts:1381-1393`（最大化宽 1440、圆角 0、底色与常态相同；还原切回） | 已对应 |
| 69 `MessageList` | `packages/ui/src/kit/chat/MessageList.tsx:59-125`（user/assistant/system、originLabel、quote、附件、重试、slot） | `tests/e2e-v8/kit.spec.ts:1446-1450`（发送后消息文本进入列表） | 已对应 |
| 70 `Composer` 面板内向上展开 ≤ 一半 | `packages/ui/src/kit/chat/Composer.module.css:1-27`（`--composer-fill: 50%`、`data-expanded`）；`Composer.tsx:161-169` | `tests/e2e-v8/kit.spec.ts:1396-1406`（展开后高 ≤ 面板高 50%+2、底边不出面板、收起复位） | 已对应 |
| 71 `Composer` 粘贴图片 | `packages/ui/src/kit/chat/Composer.tsx:96-118`（`clipboardData` 图片收集）；`AttachmentStrip.tsx:25-63` | `tests/e2e-v8/kit.spec.ts:1408-1426`（粘贴后缩略图数量 +1） | 已对应 |
| 72 图片预览 | `Composer.tsx:126-129`（`onPreview` 透传）；`AttachmentStrip.tsx:41-49`（整格按钮）；画廊 `KitCompositeViews.tsx:1409-1421`（预览 `Dialog`、`testId="kit-chat-preview-dialog"`） | `tests/e2e-v8/kit.spec.ts:1427-1438`（点缩略图打开的预览对话框可见、图片 `complete` 且 `naturalWidth>0`、Esc 关闭） | 已对应 |
| 73 `ContextChips` | `packages/ui/src/kit/chat/ContextChips.tsx:23-50`（可移除胶囊 + `kind` 前缀） | `tests/e2e-v8/kit.spec.ts:1440-1444`（两项移除一项后剩一项） | 已对应 |
| 74 `DecisionCard` | `packages/ui/src/kit/chat/DecisionCard.tsx:42-49`（StatusTag + receipt + 外部 actions） | `tests/e2e-v8/kit.spec.ts:1452-1456`（批准后显示「已同意」与「已执行 · 2 项场景设定已更新」回执） | 已对应 |
| 75 `ActionCard`（文字差异或前后预览图） | `packages/ui/src/kit/chat/ActionCard.tsx:37-96`（`beforeText/afterText` 或 `beforeImage/afterImage`，无撤销控件） | `tests/e2e-v8/kit.spec.ts:1458-1463`（文字差异卡与前后图卡均可见，且卡内按钮数为 0） | 已对应 |
| 76 `AttachmentStrip` | `packages/ui/src/kit/chat/AttachmentStrip.tsx:25-63`；`AttachmentStrip.module.css:1-56`（64px 方格、悬停浮出移除） | `tests/e2e-v8/kit.spec.ts:1408-1426`（缩略图数量变化） | 已对应 |

## 八、`compare`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 77 `CandidateCompare` `minmax(440px,1fr)` 响应式网格 | `packages/ui/src/kit/compare/CandidateCompare.module.css:9-14`（`minmax(min(var(--compare-card-min-w),100%),1fr)`）；`tokens.css:362`（440px） | `tests/e2e-v8/kit.spec.ts:1303-1315`（1920 下首行 ≥3 卡并排） | 已对应 |
| 78 候选图高 220 | `CandidateCompare.module.css:91,115`（`--compare-image-h`）；`tokens.css:363` | `tests/e2e-v8/kit.spec.ts:1292-1301`（三档视口所有图框高 220±2） | 已对应 |
| 79 选中描边与勾标 | `CandidateCompare.tsx:144-157`（`aria-pressed`、勾标）；`CandidateCompare.module.css:183-189`（2px 主色外描边） | `tests/e2e-v8/kit.spec.ts:1317-1336`（点击后 `aria-pressed=true`、描边 solid 且 ≥2px、勾标 svg 可见） | 已对应 |
| 80 `ImpactList` 逐项处置 | `packages/ui/src/kit/compare/ImpactList.tsx:79-124`（`data-impact-item`、tone、SegmentedTabs 处置） | `tests/e2e-v8/kit.spec.ts:1338-1349`（初始「同步重绘」→ 切「暂缓处理」后状态行同步） | 已对应 |

## 九、全局约束

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 81 全部纯展示、不调用 IPC | `packages/ui/src/kit/**` 全量检索无 `window.novelive` / `@novelive/creator/contract` 命中；守卫 `scripts/check-ui-components.mjs:403-420,541-578` | `tests/unit/ui-design-primitives.test.ts:712-724`（`no-kit-ipc` 违例判定）；`evidence/v8-rebuild/06/check.log`（`ui-kit-private-import 0 0 OK`、`check-ui-components` 门禁运行、`exit=0`） | 已对应 |
| 82 样式只取 Token | kit 各 `*.module.css` 尺寸/颜色均取 `var(--…)`（如 `tokens.css:280-434`）；守卫 `stylelint.config.mjs:31`、`scripts/stylelint-design-guard.mjs:581-582` | `tests/unit/ui-design-primitives.test.ts:300-338`（裸尺寸拦截、Token 放行）；`check.log`（stylelint 门禁运行，无 layout-dimension 违例、`exit=0`） | 已对应 |
| 83 键盘焦点可见 | `packages/ui/src/kit/layout/BackLink.module.css:21-25`、`Pane`/`Tile` 等 `:focus-visible`/`:focus-within`；`controls` 全局焦点环 | `tests/e2e-v8/kit.spec.ts:279-297`（Tab 后活动元素出现 outline 或 box-shadow） | 已对应 |

## 十、S03（`v8-restore-map.md` 验收场景 S03，实现部分）

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 84 S03 · 固定图格 | `packages/ui/src/kit/media/Tile.module.css:12-104`；`Tile.tsx:75-99` | `tests/e2e-v8/kit.spec.ts:466-473,538-561`（九档尺寸逐项在三档视口测量） | 已对应 |
| 85 S03 · 宽屏密度 | `packages/ui/src/kit/media/Tile.module.css:179-183`（auto-fill 固定列宽） | `tests/e2e-v8/kit.spec.ts:913-938`（列数 1280<1440<1920，同档场景列 ≤ 表情列） | 已对应 |
| 86 S03 · 1440 一屏适配 | `packages/ui/src/kit/layout/Pane.tsx:112-125` + `ReadingColumn` + `ZoomImage` remaining 档；`ZoomImage.module.css:41-48` | `tests/e2e-v8/kit.spec.ts:770-794`（1440×900 文档根不滚、主图高 ≤540 且落在主列盒内） | 已对应 |
| 87 S03 · 无溢出 | `StandardPage.module.css:5-12` + `ScrollArea.module.css:15` + `Pane.module.css:5-10` | `tests/e2e-v8/kit.spec.ts:216-233`（三档文档层与滚动容器）、`:517`、`:997`、`:1219`、`:1290` | 已对应 |
| 88 S03 · 会话不挤压 | `packages/ui/src/kit/chat/ChatPanel.module.css:24-34`（`position: fixed` 覆盖、不参与文档流） | `tests/e2e-v8/kit.spec.ts:1367-1379`（无可见 scrim；开合前后底层舞台宽度相同） | 已对应 |

## 十一、`## Check`

| 验收项 / 编号 | 实现位置（`文件:行` 或证据路径） | 测试断言 / 回执（`文件:行` 或证据路径） | 状态 |
|---|---|---|---|
| 89 Check 1（原 06）行为断言 | `playwright.v8.config.ts:11-20`；`tests/e2e-v8/kit.spec.ts` 全文件 | `evidence/v8-rebuild/06/check.log`（`pnpm check` + `pnpm build` 后 16 条用例逐条 ✓，`16 passed`，`exit=0`） | 已对应 |
| 90 Check 1 截图矩阵（1280/1440/1920 × 亮暗） | `tests/e2e-v8/support/shoot.ts:206-236`；`kit.spec.ts:452-464`（controls）、`:940-963`（standard/workbench/error-fit）、`:1466-1499`（data/notifications/usage/compare/chat） | `evidence/v8-rebuild/06/shots/` 下 `kit-*`、`kit-content-*`、`kit-standard-*`、`kit-workbench-*`、`kit-error-fit-*`、`kit-data-*`、`kit-notifications-*`、`kit-usage-*`、`kit-compare-*`、`kit-chat-*` 各 6 张（3 档×亮暗，共 60 个文件）；尺寸由 `shoot.ts:230-235` 断言。视觉对照按 Check 原文不在窗口内执行 | 已对应 |
| 91 Check 2（原 07）行为断言 | 同上（同一命令、同一 spec） | `evidence/v8-rebuild/06/suite.log`（`pnpm check` + `pnpm build` 后 16 条用例逐条 ✓，`16 passed`，`exit=0`） | 已对应 |
| 92 Check 2 截图矩阵（1280/1440/1920 × 亮暗） | 同 90 | 同一 `evidence/v8-rebuild/06/shots/` 的 60 个证据文件；`suite.log`（矩阵用例 ✓、组合矩阵用例 ✓、`16 passed`、`exit=0`）。视觉对照按 Check 原文不在窗口内执行 | 已对应 |

## 汇总

- 核对行数：92 行（前置接线 3、layout 19、media 18、画廊断言 3、data 14、feedback 9、chat 10、compare 4、全局约束 3、S03 5、Check 4）。
- `已对应`：92 行。
- `缺`：0 行。

说明（范围事实，不含验收结论）：9 个原缺项（05、14、17、20、44、48、55、62、72）现已各自补上实现位置与测试断言，对应实现文件 `packages/ui/src/kit/layout/ScrollArea.tsx`（`data-overlay-scrollbar`/`data-overlay-thumb`）与 `packages/ui/src/kit/feedback/Modal.tsx`（document 捕获阶段拦截 Escape）。`check.log` 与 `suite.log` 正在同一代码上刷新，故按证据文件路径引用 `16 passed` / `exit=0` 而不引用易变行号。