# Visual Gate 审查报告（Task 19 — `visual-direction`）

- **被测提交（Integration Head）：** `6d5e89a3fadda29e15c35fb1207c4ee993788e2f`（`visual-direction/integration` == `HEAD`）
- **视口规格：** `1440×900`（Electron 无头窗口）
- **参照规范：** `DESIGN.md`、`.workflow/done/visual-direction/15-style-reference-fill.md`、`.workflow/done/visual-direction/16-main-visual-surfaces.md`

---

## 一、审查截图清单

### Part A：Task 16 既有截图复核（`/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task16/`）
1. `library-projects-dark.png` — 书库「我的工程」暗色
2. `library-projects-light.png` — 书库「我的工程」亮色
3. `library-imported-dark.png` — 书库「导入的作品」暗色
4. `library-imported-light.png` — 书库「导入的作品」亮色
5. `work-overview-dark.png` — 作品概览（含主视觉封面与侧栏缩略图）暗色
6. `work-overview-light.png` — 作品概览（含主视觉封面与侧栏缩略图）亮色
7. `work-overview-fallback-dark.png` — 作品概览（无主视觉回退 `GradientCover`）暗色
8. `work-overview-fallback-light.png` — 作品概览（无主视觉回退 `GradientCover`）亮色

### Part B：Task 19 画风详情页新拍截图（`/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task19/`）
9. `style-detail-disabled-dark.png` — 画风详情页「确认入库」禁用态（0 确认样本，常驻禁用原因可见）暗色
10. `style-detail-disabled-light.png` — 画风详情页「确认入库」禁用态（0 确认样本，常驻禁用原因可见）亮色
11. `style-detail-enabled-dark.png` — 画风详情页「确认入库」可用态（样本已确认，提示消失）暗色
12. `style-detail-enabled-light.png` — 画风详情页「确认入库」可用态（样本已确认，提示消失）亮色

> 另于临时目录采样悬停 Tooltip 截图（`role="tooltip"`）与 DOM 计算样式，核实禁用按钮外层 `.confirmDisabledShell` 悬停触发的 Tooltip 在亮暗两套主题下均正确弹出并清晰可读。

---

## 二、`DESIGN.md` 逐项核对结论

| 检查项 | Part A（Task 16） | Part B（Task 19 画风详情页） | 结论 |
| --- | --- | --- | --- |
| **设计 Tokens 与表面阶梯** | 亮色暖灰纸纹 + `--surface-canvas` / `--surface-sunken` / `--surface-raised` / `--hairline` 层次清晰；暗色黑曜石实色阶梯 + 冷色角反光，无无意义模糊 | 同左；Stepper、参考图框、`⋯ 更多操作` 玻璃按钮、标签芯片均从 Tokens 取值 | 通过 |
| **双主题对比度与禁用可供性** | 禁用侧栏项（`游玩`）柔和可辨；正文与状态标签清晰 | 启用「确认入库」约 `13.2:1`（暗）/ `17.8:1`（亮）；禁用态（`opacity: 0.5`）约 `4.15:1`（暗）/ `3.43:1`（亮），禁用可供性明确；常驻禁用原因 `.confirmHint` 约 `8.8:1`（亮暗均清晰）；悬停 Tooltip（`.tipBubble`）约 `13.2:1`（暗）/ `17.8:1`（亮） | 通过（亮色禁用对比度见 Minor #3 备注） |
| **禁用细长 `radius-full` 文字胶囊** | `v1`、`等待`、Tabs、Toast 均为紧凑圆角矩形（`--radius-sm` / `--radius-md`）；`radius-full` 仅用于 `⋯` 圆形图标按钮与进度条 | `待确认`、Stepper、`女·少女`、`黑白`、`未标`、Tooltip 均为紧凑圆角矩形；`radius-full` 仅用于卡片右上角删除图标按钮 | 通过 |
| **禁用圆点状态指示器** | 全部采用 lucide 细线图标（`✓`、`🕒`、`📖`、`🌙`） | 全部采用 lucide 细线图标（`✓`、`✎`） | 通过 |
| **禁用卡片底边滑动线** | 书库与侧栏使用 `<SlidingIndicator>` 背景面板切换，无底边滑动线 | 无底边滑动线 | 通过 |
| **禁用原生粗线输入框聚焦框** | 搜索框样式取 `.nl-input`（`outline: none` + `--white-90` + `--shadow-focus`） | 描述区文本域与列表页输入框一致 | 通过 |
| **禁用系统默认滚动条** | 画面无浏览器/OS 灰色默认滚轮 | 自动化检测原生滚轮泄漏为 `[]`，右侧可见自定义细线 `OverlayScrollbar` | 通过 |
| **对齐、间距与空态/回退封面** | 2:3 缩略封面与 `GradientCover`（波纹 / 罗盘徽记、书脊压线）在列表、概览、侧栏均一致且亮暗不变色 | 见 Minor #1、#2（页头操作区禁用态纵向错位与折行） | 存在 Minor 项 |

---

## 三、分级问题清单

### Blocking（阻塞）
- 无。

### Major（主要）
- 无。

### Minor（次要）

1. **[Minor] 画风详情页「确认入库」禁用态下页头按钮纵向错位与状态切换跳动**
   - **定位：** `packages/ui/src/components/Page.module.css:70-75`（`.actions`）；`packages/ui/src/pages/styles/detail/StyleDetailPage.tsx:282-311`；`packages/ui/src/pages/styles/detail/StyleDetailPage.module.css:120-142`（`.confirmWrap`、`.confirmHint`）
   - **现象：** `.actions` 采用 `align-items: center`，而禁用态 `.confirmWrap` 将 40px 高的「确认入库」按钮与下方 36px 双行 `.confirmHint` 纵向叠放（总高 80px）。这导致同在 `.actions` 内的「⋯ 更多操作」按钮按 80px 容器垂直居中（`y = 104px`），而「确认入库」被顶至 `y = 84px`，两枚相邻按钮呈阶梯错位约 20px；确认样本后提示行消失，「确认入库」会向下跳动约 22.8px（至 `y = 106.78px`）才与「⋯ 更多操作」齐平（对比 `style-detail-disabled-*.png` 与 `style-detail-enabled-*.png` 可见）。
   - **建议：** 将 `Page.module.css` 中 `.actions` 设为 `align-items: flex-start`（单行按钮等高 40px 时视觉效果与居中一致，出现下挂提示时两枚按钮仍保持顶边平齐），或调整 `.confirmHint` 定位方式使其不顶偏按钮基线。

2. **[Minor] 禁用原因提示行 `.confirmHint` 出现三字断词孤行**
   - **定位：** `packages/ui/src/pages/styles/detail/StyleDetailPage.module.css:136-142`（`.confirmHint`）
   - **现象：** `max-width: 260px` 使「还没有确认任何样本，先在下方样本区挑出要保留的样本」在「保」与「留」之间折断，第二行仅余「留的样本」（见 `style-detail-disabled-dark.png`、`style-detail-disabled-light.png`）。
   - **建议：** 将 `max-width` 略放宽至 `280px–300px` 或添加 `text-wrap: pretty`，避免双字词从中间折行。

3. **[Minor] 亮色主题下禁用主按钮文字对比度略低于 4.5:1（观感备注）**
   - **定位：** `packages/ui/src/components/Button.module.css:16-19`（`.button:disabled { opacity: 0.5 }`）；`packages/ui/src/styles/tokens.css:16-17`
   - **现象：** 禁用态通过整层 `opacity: 0.5` 渲染，在亮色画布（`#faf9f7`）上混合后约为 `#fcfcfb` / `#898986`（对比度约 `3.43:1`，暗色下约为 `4.15:1`）。WCAG 对禁用控件豁免 4.5:1 要求且禁用态辨识度明确，同时旁侧常驻 `.confirmHint`（`8.8:1`）与悬停 Tooltip（`17.8:1` / `13.2:1`）均完全可读，属可接受范围的轻度优化空间。

4. **[Minor] 既有截图观感备注（非代码缺陷 / 轻度留白）**
   - **定位：** `packages/ui/src/pages/library/LibraryPage.tsx`（`PackageWorkCard`）；`tests/e2e/main-visual-cover.spec.ts`
   - **现象：** `library-imported-{dark,light}.png` 中未读作品「静默航线」因无阅读进度条，卡片中段留白较右侧「潮汐来信」略多；`library-projects-dark.png` 与 `work-overview*-dark.png` 顶部的两条「作品包导入完成」Toast，以及 `work-overview-{dark,light}.png` 中「已发布 0 / 1 章」与「全部章节已发布」并存属于测试夹具分段造数所致，非 UI 缺陷。
