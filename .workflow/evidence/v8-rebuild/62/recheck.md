# Task 62 独立视觉复检报告（对照 Task 30 独立评审）

## 结论（Verdict）

- **所有原 blocking / major 问题是否全部关闭（all blocking/major closed）：否（no）**
- **精确拆解**：
  - 原 **1 项 blocking**（G1 `import-series` 弹窗过窄与统计表头单字竖排）：**已关闭（closed）**。
  - 原 **major** 项：共 9 项独立条目中 **8 项完全关闭（closed）**，仅 `library-details` 为 **部分关闭（partly）**（左列进度/底栏缩进、右列 `ListRow` 分隔线、限高 160px `ScrollArea` 与工具按钮顺序等核心结构缺陷均已关闭，仅余行尾 `▷ 游玩` 文本重复未收敛为图标，残余影响属 minor）。
  - **但本次返工引入 1 项 major 级新回归**：在 `Create.tsx:556-573` 为「加入已有系列」回填的系列名增加 `className={s.fill}` 后，未将右侧全宽 `<Select>`（`.selectShell { width: 100% }`）改为紧凑宽度，导致原 2 行折行（`雾港夜\n色`）恶化为 **4 行单字竖排（`雾\n港\n夜\n色`）**（见 `import-series-1920-light.png`、`import-series-1920-dark.png` 弹窗左侧背景）。
- **放行建议**：先修复 `Create.tsx:559` 卷序 `<Select>` 改用 `<CompactSelect>`（S，<10 分钟），顺手把 `BookCard.tsx:360-367` 章节行尾 `▷ 游玩` 收敛为 `<IconButton icon={Play} size="sm" label={t('游玩')} />`（S，<5 分钟），补拍 `import-series`（或已选系列关闭弹窗后的 `import` 态）与 `library-details` 截图即可放行。

---

## 一、原始评审问题逐条复检表

> 覆盖范围：`62/shots/` 下全部 15 组屏幕 × 3 宽度（1280 / 1440 / 1920）× 2 主题（light / dark），共 90 张真实 Electron 截图均已逐张查验；空书库三态（`library-empty`、`library-empty-configured`、`library-empty-play`，18 张）保持无缺陷、无回归。

| 原编号 / 屏幕 | 原严重度 | 原始问题摘要 | 复检状态 | 证据截图（`.workflow/evidence/v8-rebuild/62/shots/`） | 剩余修复方案（未完全关闭时） |
| --- | --- | --- | --- | --- | --- |
| **G1** · `import-series` | **blocking** | 弹窗宽仅 560px，四列统计表头单字竖排、底栏拥挤、1280 裁切「共用角色」、左列缺 `--surface-sunken`。 | **closed** | `import-series-1280-light.png`、`import-series-1280-dark.png`、`import-series-1440-light.png`、`import-series-1440-dark.png`、`import-series-1920-light.png`、`import-series-1920-dark.png` | —（已接入 `--modal-picker-w: 840px`、`size="picker"`、左列 `--surface-sunken` + `ScrollArea`、右列 `PickerPreview` 紧凑横排封面与共用角色、底栏左 `选择已有工程` ghost + 右 `取消/确定`。） |
| **G2** · `install` / `install-project`（全站复选框） | **major** | 16×16 复选框使用 `--radius-tag`（6px）呈圆形，与单选框难区分。 | **closed** | `install-1440-light.png`、`install-1440-dark.png`、`install-1920-light.png`、`install-1920-dark.png` | —（`Checkbox.module.css:34` 已改为 `calc(var(--radius-tag) / 2)` 即 3px，视觉呈清晰圆角方框。） |
| **G3** · `welcome` / `welcome-purpose` | **major** | `Stepper` 沿用 0.2.0 灰底边框方块，未接入 `--stepper-dot-size`。 | **closed** | `welcome-1280-light.png`、`welcome-1280-dark.png`、`welcome-1440-light.png`、`welcome-1440-dark.png`、`welcome-1920-light.png`、`welcome-1920-dark.png`、`welcome-purpose-1280-light.png`、`welcome-purpose-1280-dark.png`、`welcome-purpose-1440-light.png`、`welcome-purpose-1440-dark.png`、`welcome-purpose-1920-light.png`、`welcome-purpose-1920-dark.png` | —（已改为 24px 圆形编号/对勾 + 细连接线 + 当前步 700 字重无框文字。） |
| **G4** · `import` 系列 | **minor** | `Tile`（`variant="style"`）下方「自由创作」左对齐偏灰，缺居中与选中加粗。 | **closed** | `import-1280-light.png`、`import-1280-dark.png`、`import-1440-light.png`、`import-1440-dark.png`、`import-1920-light.png`、`import-1920-dark.png`、`import-detected-1440-light.png`、`import-encoding-1440-light.png` | —（`Tile.module.css:177-184` 已居中且选中态 `--color-on-surface` + `700`。） |
| `welcome-purpose` | **minor** | 第二步默认预选「创作」且底栏保留「进入书库」主按钮，选「只游玩」需点两次（原型点卡直达书库、底栏仅留「上一步」）。 | **open** | `welcome-purpose-1280-light.png`、`welcome-purpose-1280-dark.png`、`welcome-purpose-1440-light.png`、`welcome-purpose-1440-dark.png`、`welcome-purpose-1920-light.png`、`welcome-purpose-1920-dark.png` | 如确定对齐 v8 原型一步完成：在 `packages/ui/src/features/welcome/Welcome.tsx:115-177` 取消 `path` 默认选中态，点击卡片直接调用 `void finish(id)`，第二步底栏仅保留「上一步」（移除「进入书库」主按钮）。工作量：S。 |
| `library` | **major** | 作品卡缺 `ProgressMeter` 进度条与当前制作动作行，状态词未分级着色（`待确认` 无警示色）。 | **closed** | `library-1280-light.png`、`library-1280-dark.png`、`library-1440-light.png`、`library-1440-dark.png`、`library-1920-light.png`、`library-1920-dark.png` | —（已接入 `ProgressMeter size="sm"` + `已发布 N / M 章`、标题下状态动作行、以及 `StatusWord` 分级着色，`待确认` 呈 `--color-error`。） |
| `library` | **minor** | 「最近打开」与作品卡在 `volumeTitle === title` 时上下重复，且「最近打开」缺阅读进度。 | **closed** | `library-1280-light.png`、`library-1280-dark.png`、`library-1440-light.png`、`library-1440-dark.png`、`library-1920-light.png`、`library-1920-dark.png` | —（「最近打开」已显示 `第一卷 · 已读 1 章` / `未读`，作品卡同名卷标已去重。） |
| `library-details` | **major** | 左列空洞、动作条悬空且未缩进对齐文字区；右列章节为裸列表缺分隔与限高滚动、行尾「▷ 游玩」文字重复、工具行「移入回收站」排在「移除工程」之前。 | **partly** | `library-details-1280-light.png`、`library-details-1280-dark.png`、`library-details-1440-light.png`、`library-details-1440-dark.png`、`library-details-1920-light.png`、`library-details-1920-dark.png` | **已关闭部分（major 主体）**：左列进度条与底对齐缩进 `.bookActions`、右列 `ListRow` 分隔线 + `--details-compact-max-h`（160px）`ScrollArea`、工具行顺序 `移除工程` 在前 / `移入回收站` 在后。<br>**残余细项（minor）**：`packages/ui/src/features/library/BookCard.tsx:360-367` 章节行尾仍用 `<Button variant="ghost" size="sm" icon={Play}>{t('游玩')}</Button>` 逐行重复「游玩」文字；改为 `<IconButton icon={Play} size="sm" label={t('游玩')} onClick={() => play(ch.chapterId)} />` 即可对齐 `shots-v8/library-details-1440-light.png`。工作量：S。 |
| `import` / `import-detected` / `import-encoding`（1280） | **major** | 1280×800 下 `@media (min-width: 1440px)` 过早折单列，把「作品设置」与「开始制作」推出首屏。 | **closed** | `import-1280-light.png`、`import-1280-dark.png`、`import-detected-1280-light.png`、`import-detected-1280-dark.png`、`import-encoding-1280-light.png`、`import-encoding-1280-dark.png` | —（`Create.module.css:7` 已调整断点至 `1200px` 且 `DESIGN.md:58` 已同步，1280×800 下三屏均保持双列且主按钮在首屏内。） |
| `import-encoding` | **major** | 编码候选复用大卡片撑高导致 1440×900 截断「改编要求」；`+ 添加文件` 跳至左侧。 | **closed** | `import-encoding-1280-light.png`、`import-encoding-1280-dark.png`、`import-encoding-1440-light.png`、`import-encoding-1440-dark.png`、`import-encoding-1920-light.png`、`import-encoding-1920-dark.png` | —（`.candidate` 已拆为无框单行水平项，`+ 添加文件` 固定右对齐，1440×900 与 1920×1080 下「改编要求」完整无裁切。） |
| `import-detected` | **minor** | 目录摘要按钮缺展开箭头、文件图标无 `--surface-sunken` 衬底、`markdown` 被大写为 `MARKDOWN`。 | **closed** | `import-detected-1280-light.png`、`import-detected-1280-dark.png`、`import-detected-1440-light.png`、`import-detected-1440-dark.png`、`import-detected-1920-light.png`、`import-detected-1920-dark.png` | —（已补 `ChevronRight`、`--surface-sunken` 40px 图标底盒与 `Markdown` 正确大小写。） |
| `import-series`（背景页） | **minor** | 弹窗背后已回填的系列名 `雾港夜色` 被挤成两行（`雾港夜\n色`）。 | **open** | `import-series-1920-light.png`、`import-series-1920-dark.png`（1280/1440 被 840px 弹窗遮挡，但同源布局在关闭弹窗后同样复现） | 未修复且因返工恶化为 4 行单字竖排（详见下方「返工引入的新问题」）。在 `packages/ui/src/features/create/Create.tsx:559` 将 `<Select>` 替换为 `<CompactSelect>`（自带 `.compactSelectShell { width: fit-content }`），或为外层包裹 `flex: none; width: fit-content`。工作量：S。 |
| `series` / `series-characters` | **major** | 按卷竖排单卡导致 1440/1920 右侧留白 ~75% 且 1280/1440 裁切「共用角色」；作品卡均写 `第 1 部` 且缺进度条、状态词与右向箭头。 | **closed** | `series-1280-light.png`、`series-1280-dark.png`、`series-1440-light.png`、`series-1440-dark.png`、`series-1920-light.png`、`series-1920-dark.png`、`series-characters-1280-light.png`、`series-characters-1280-dark.png`、`series-characters-1440-light.png`、`series-characters-1440-dark.png`、`series-characters-1920-light.png`、`series-characters-1920-dark.png` | —（已平铺入单一 `auto-fill` 网格，全系列编号 `第 1 部`/`第 2 部`、状态词、`ChevronRight`、`ProgressMeter` + `0 / 2 章` 齐全，三宽度下「共用角色」均完整落在一屏内。） |
| `series-characters` | **major** | 「共用角色」为单张 ~300px 窄卡堆叠纯文本，无圆形头像、右侧留白 ~75%。 | **closed** | `series-characters-1280-light.png`、`series-characters-1280-dark.png`、`series-characters-1440-light.png`、`series-characters-1440-dark.png`、`series-characters-1920-light.png`、`series-characters-1920-dark.png` | —（已改为全宽 `<Card>` + `auto-fit` 横向角色网格 + 44px 圆形首字头像 + 作品行与出场部数。） |
| `install` / `install-project` | **major** | 「目录与素材」折叠按钮缺展开箭头（以及 G2 圆形复选框）。 | **closed** | `install-1280-light.png`、`install-1280-dark.png`、`install-1440-light.png`、`install-1440-dark.png`、`install-1920-light.png`、`install-1920-dark.png`、`install-project-1280-light.png`、`install-project-1280-dark.png`、`install-project-1440-light.png`、`install-project-1440-dark.png`、`install-project-1920-light.png`、`install-project-1920-dark.png` | —（每部作品下方均已显示 `> 目录与素材` 展开箭头。） |
| `install-project` | **major** | 「另存独立工程」模式下左侧仍残留禁用复选框 `○ 可更新`。 | **closed** | `install-project-1280-light.png`、`install-project-1280-dark.png`、`install-project-1440-light.png`、`install-project-1440-dark.png`、`install-project-1920-light.png`、`install-project-1920-dark.png` | —（`Install.tsx:117-128` 在 `project` 模式下已改为纯 `StatusWord`「可更新」，无禁用复选框。） |
| `install` / `install-project` | **minor** | 右栏文案含禁用词「安装版」；左栏 `包内 1` 略短于原型 `包内版本 1`。 | **closed** | `install-1440-light.png`、`install-1440-dark.png`、`install-project-1440-light.png`、`install-project-1440-dark.png`（及 1280 / 1920 全部对应图） | —（已更新为「不会修改原工程或已导入作品。」与「本地 N · 包内版本 M」。） |

---

## 二、返工引入的新问题（New issues introduced by the rework）

1. **[major] 新建作品页「加入已有系列」回填行系列名被挤压为单字 4 行竖排（`雾\n港\n夜\n色`）**
   - **影响**：用户选定已有系列并关闭弹窗后，新建作品页「作品归属」下方回填的系列名称被压缩至约 1 个汉字宽度、逐字竖排，右侧卷序下拉框异常占满几乎整行宽度，在所有宽度下均会直接破坏表单阅读。
   - **证据**：
     - 截图：`import-series-1920-light.png`、`import-series-1920-dark.png` 弹窗左缘下方可见 `雾 / 港 / 夜 / 色` 四行竖排（对比返工前 `30/shots/import-series-1920-light.png` 尚为两行 `雾港夜 / 色`，返工后明显恶化）。
     - 代码根因：`packages/ui/src/features/create/Create.tsx:556-573` 给 `<strong className={s.fill}>` 加上了 `flex: 1; min-width: 0; overflow-wrap: anywhere;`（`flex-basis: 0%`），但同行的 `<Select>` 使用 `kit/controls/Select.module.css:3-7` 的 `.selectShell { width: 100%; }`（在 flex 容器中 `flex-basis: auto` 即抢占 100% 宽度），导致 `s.fill` 被压到最小内容宽约 `1ch`。
   - **最小修复（S）**：
     - 在 `packages/ui/src/features/create/Create.tsx:559` 将该卷序选择器的 `<Select>` 改为 kit 已导出的 `<CompactSelect>`（`.compactSelectShell { width: fit-content; }`），并确保系列名行仅在极端超长时单行截断或自然换行而非被下拉抢宽（如给系列名加 `min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` 或保持 `s.fill` 配合 `<CompactSelect>` 的 `flex: none`）。
