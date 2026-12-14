# Task 14 视觉复核报告（书库封面、作品设置主色与 DESIGN.md 对照）

**复核结论：** 通过（0 项 blocking，0 项 major，4 项 minor）
**复核范围：** Task 12 既有截图（含本次 Headless 重跑复测）+ Task 14 亮/暗双主题新截图（书库卡片/空态/长标题溢出、作品设置抽屉主色来源/手动修改/聚焦态），对照 `DESIGN.md`、`.workflow/specs/visual-direction.md` 与 `.workflow/done/visual-direction/12-main-visual-cover.md` 逐项核查。

---

## 一、截图清单与逐张观察

### 1. Task 12 既有截图与同用例重跑复测

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task12/library-dark.png`
- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/task12-recheck/library-dark.png`
  - **观察**：暗色黑曜石画布（`--surface-canvas: #0f0f12`）与冷色渐变底纹一致；左侧边栏为下沉实底（`--surface-sunken`），无顶栏系统边框，仅右上角自绘透明窗口控件。上方「风铃记」卡片正确展示 3:4 裁切后的海风灯塔主视觉封面，圆角 `--radius-md`、1px `--hairline` 描边、`object-fit: cover` 无变形；下方「星夜草稿」正确回退为 `GradientCover`。状态行使用静态 lucide 线框图标（`CircleCheck` / `BookOpen`），进度条为单条 `ProgressBar`，无圆点指示器、无细长胶囊文字标签、无系统滚动条。重跑复测截图与 Task 12 原图像素表现完全一致。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task12/library-light.png`
- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/task12-recheck/library-light.png`
  - **观察**：亮色暖灰纸底（`--surface-canvas: #faf9f7`）与纸张细颗粒/横向纤维底纹清晰可见；玻璃卡片与侧边栏边界柔和；「风铃记」主视觉封面与「星夜草稿」`GradientCover` 对比度良好，文字、`⋯` 圆形图标按钮、状态图标及进度条均清晰可读。重跑复测截图与 Task 12 原图一致。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task12/work-settings-accent.png`
- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/task12-recheck/work-settings-accent.png`
  - **观察**：暗色下右侧「作品设置」抽屉为 `--surface-overlay`（`#1f1f24`），投影 `--shadow-overlay` 与左缘 hairline 层次清楚；「播放器」分组下「作品主色」行右侧依次为 `22px` 圆形色块（`#225595`）与等宽字体十六进制输入框，下方左侧为 `Palette` 细线图标 +「来自主视觉」，右侧为禁用的「恢复为主视觉取色」次要按钮（`opacity: 0.5` 可读）。**同时注意到**：抽屉背后「风铃记」概览页 `HeroCard` 大封面与左侧边栏「当前作品」缩略图仍显示 `GradientCover` 而非主视觉（见 Minor-1）。

### 2. Task 14 双主题新截图（`/tmp/vd-14/visual/capture.ts` Headless 实拍）

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/library-dark.png`
  - **观察**：暗色书库包含有主视觉卡（「风铃记」）、无主视觉回退卡（「星夜草稿」）与长标题溢出测试卡（「关于我在异世界图书馆一边整理设定集一…」）。第 2 组双卡自动排成 2 列（符合每行 ≤ 3 张规则）；长标题单行 `text-overflow: ellipsis` 截断，且受 `.cardWrap .cardHead { padding-right: var(--space-6) }` 保护，未与右上角 `⋯` 圆形按钮碰撞。全部文字与背景对比度清晰，无原生滚动条。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/library-light.png`
  - **观察**：亮色暖灰纸底下的同组三卡布局、主视觉封面裁切、`GradientCover` 回退、长标题截断与 `⋯` 按钮留距均与暗色一致；`⋯` 按钮使用 `--white-90` 与 `--shadow-glass`，在亮色卡片上边界清晰；`Tabs`（「我的工程」/「导入的作品」）使用 `<SlidingIndicator>`，非底部划线滑块。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/library-imported-empty-dark.png`
  - **观察**：暗色「导入的作品」空状态使用 `<EmptyState card>` 居中呈现，配圆形图标底座、`14px` 说明文字与玻璃次要按钮「导入作品包」，表面阶梯与间距干净，无系统滚动条。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/library-imported-empty-light.png`
  - **观察**：亮色「导入的作品」空状态暖纸底 + 浅玻璃容器层次自然，文字、图标与按钮对比度清晰，无原生滚动条。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/work-settings-dark.png`
  - **观察**：暗色「作品设置」抽屉滚至「出图 / 播放器 / 本作品规则」区域。开关控件、下拉选择（`2K (默认)`）、作品主色（`#225595` 色块 + 等宽输入框 + `来自主视觉` + 禁用的 `恢复为主视觉取色`）以及底部「本作品规则」空态均对齐工整，右侧由 `<ScrollArea>` 提供隐形自定义滚动条，无系统灰滚动条。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/work-settings-light.png`
  - **观察**：亮色「作品设置」抽屉为纯白 `--surface-overlay`，内部 `.settingsPanel` 呈现浅暖灰下沉底色，`.input`（`#225595`、`标记名`、`标记样式（CSS）`）因 `--surface-sunken` + `--hairline-strong` 在亮色下轮廓清楚、对比度充足；「来自主视觉」与「恢复为主视觉取色」对齐与可读性良好。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/work-settings-manual-focus-dark.png`
  - **观察**：暗色下将主色改为 `#c44536` 且输入框处于 `:focus` 状态——色块同步变为 `#c44536`，来源指示切为 `SlidersHorizontal` 图标 +「手动设置」，「恢复为主视觉取色」变为可用态；输入框聚焦使用背景提亮（`--white-90`）叠加柔和 `--shadow-focus`，**无生硬实线描边**。

- `/home/shizuku/Project/Novelive/.workflow/evidence/visual-direction/task14/screens/work-settings-manual-focus-light.png`
  - **观察**：亮色下 `#c44536` 输入框处于 `:focus` 状态，背景提亮为 `--white-90` 并叠加柔和 `--shadow-focus` 晕影，**无生硬实线描边**；`手动设置` 与可用态 `恢复为主视觉取色` 按钮在亮色下对比度清楚，对齐与换行间距合理。

---

## 二、DESIGN.md 规范核查汇总

| 检查项 | 判定 | 依据与位置 |
| --- | --- | --- |
| Tokens 取值与表面阶梯 | 通过（含 Minor-2） | `LibraryPage.module.css` 与 `WorkPage.module.css` 均使用语义表面与色彩 Tokens；`Drawer` 使用 `--surface-overlay` + `--shadow-overlay`。仅 `WorkSettings` 抽屉内 `.settingsPanel` 复用 `.glass-panel` 在亮色下仍带 `backdrop-filter` |
| 禁止 `radius-full` 细长文字胶囊 | 通过 | `Card.module.css:49`（`.chip` 用 `--radius-sm`）、`Card.module.css:17`（`.pill` 用 `--radius-md`）；`--radius-full` 仅用于圆形图标按钮（`.cardMenuButton`）、进度条、开关与 22px 圆形色块 `.accentSwatch` |
| 禁止圆点状态指示器 / 呼吸灯 | 通过 | 书库卡片状态使用静态 lucide 细线图标 `CircleCheck` / `BookOpen`；主色来源使用 `Palette` / `SlidersHorizontal` |
| 禁止卡片底边滑动线 | 通过 | 书库「我的工程 / 导入的作品」与侧栏导航使用 `<SlidingIndicator>`（`Tabs.module.css` / `AppShell.module.css`） |
| 禁止输入框生硬实线聚焦描边 | 通过 | `base.css:146-153` 置 `outline: none` 并采用 `--white-90` + `--shadow-focus`，已在亮/暗聚焦截图中实测确认 |
| 禁止系统默认滚动条 | 通过 | `base.css:13-38` 与 `ScrollArea.module.css:13-18` 全量隐藏原生滚轮；`main-visual-cover.spec.ts` DOM 检测与全部截图确认无原生滚动条 |
| 亮/暗双主题对比度、对齐、空态与溢出 | 通过 | 书库双卡/单卡/空态/长标题截断、作品设置主色行与空规则态在亮暗主题下均对比清晰、无重叠或截断错误 |
| 主视觉封面与作品主色消费 | 通过（含 Minor-1） | 书库卡片已接入 `mainVisual` 并在无主视觉时回退 `GradientCover`；`WorkSettings` 已展示主色、来源标签与一键恢复。概览页 `HeroCard` 与侧边栏缩略图尚未接入 `mainVisual` |

---

## 三、分级发现（Findings）

### Blocking
- 无。

### Major
- 无。

### Minor

1. **[Minor] 作品概览页 `HeroCard` 与侧边栏「当前作品」缩略图仍无条件渲染 `GradientCover`，与书库封面不一致**
   - **现象**：在 `work-settings-dark.png`、`work-settings-light.png` 与 `task12/work-settings-accent.png` 中，「风铃记」在书库页已显示灯塔主视觉封面，但点进作品概览页后，主卡片封面与侧边栏「当前作品」缩略图仍回退为默认渐变封面 `GradientCover`。
   - **说明**：`.workflow/specs/visual-direction.md:35` 与 `12-main-visual-cover.md` 当前只规定了「书库封面」与「作品主色」，因此不构成阻塞；但同一作品在书库与详情/侧栏封面不一致，建议后续一并消费 `mainVisual`。
   - **源码位置**：`packages/ui/src/pages/work/WorkPage.tsx:258-260`、`packages/ui/src/shell/AppShell.tsx:818-820`。

2. **[Minor] `WorkSettingsDrawer` 内嵌分组面板复用 `.glass-panel`，亮色模式下在实底抽屉上仍触发 `backdrop-filter`**
   - **现象**：`WorkSettings` 抽屉外层已按规范使用不透明 `--surface-overlay`（`Extended.module.css:287`），但内部四个设置卡片（`改编`、`出图`、`播放器`、`本作品规则`）挂了 `.glass-panel`（`base.css:163-169`），在亮色模式下仍保留 `backdrop-filter: blur(16px)`，而 `DESIGN.md:12` 约定抽屉等实底界面 chrome 不再使用 `backdrop-filter`。
   - **源码位置**：`packages/ui/src/pages/work/WorkSettings.tsx:500,595,646,868`、`packages/ui/src/styles/base.css:163-177`。

3. **[Minor] 作品无主视觉且未设置主色时，「恢复为主视觉取色」按钮仍占位显示（禁用态），且主色输入框缺少 `aria-invalid` 视觉边框反馈**
   - **现象**：`WorkSettings.tsx:678-717` 始终渲染 `.accentMeta` 及其中的「恢复为主视觉取色」按钮，即使 `hasMainVisual` 为 `false` 且未设置过主色也会显示一个不可用的恢复按钮；另外 `TextInput` 传入了 `aria-invalid={accentInvalid}`（`WorkSettings.tsx:673`），但 `Form.module.css` 未定义 `[aria-invalid="true"]` 的输入框错误样式，输入非法 hex 时仅靠 Toast 提示，输入框本身无视觉纠错态。
   - **源码位置**：`packages/ui/src/pages/work/WorkSettings.tsx:673-717`、`packages/ui/src/components/Form.module.css:16-33`。

4. **[Minor] `LibraryPage.module.css` 中存在一处非 Token 字面量间距 `gap: 2px`**
   - **现象**：无法读取作品列表信息行使用了 `gap: 2px;` 而非 `var(--space-px-2)`（`DESIGN.md` 第 44 行约定间距只用 `--space-*`）。
   - **源码位置**：`packages/ui/src/pages/library/LibraryPage.module.css:355`。
