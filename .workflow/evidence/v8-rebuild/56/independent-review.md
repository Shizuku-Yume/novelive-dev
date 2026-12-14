# 56 第 2 轮视觉复核

## 1. 结论

**可以放行**：第 1 轮复核的全部 4 项 blocking、4 项 major 与 3 项 minor 均已修复，且本次外壳与 kit 改动未引入新的 blocking 或 major 回归。

## 2. 逐条对照表

| 条目 | 第 1 轮级别 | 结论 | 证据（截图文件名与实测描述） |
| --- | --- | --- | --- |
| 1. 通知浮层空态裁切与锚点遮挡 | blocking | **已修** | `notifications-empty-{1280,1440,1920}-{light,dark}.png`、`kit-notifications-{1280,1440}-{light,dark}.png`：通知浮层在侧栏右侧展开（`placement="right-start"`、`boundaryRef={sidebar}`），顶边对齐铃铛、与侧栏右缘保留 8px 间距、不压侧栏；正文区补齐水平与底部内边距（「暂无通知」与页头「通知」左对齐，三档分辨率亮暗均完整无裁切）；主标题「书库」按 `DESIGN.md:30` 自动右移避让（`--shell-title-inline-offset`），无重叠遮挡。 |
| 2. 侧栏丢失悬浮圆角骨架 | blocking | **已修** | `library-empty-play-{1280,1440,1920}-{light,dark}.png`、`studio-crew-*`、`project-chat-*`、`sidebar-small-700-{light,dark}.png`：248px 侧栏四周留 12px 边距，采用 20px 圆角（`--radius-shell`）、`--surface-sunken`、1px `--hairline` 边框与 `--shadow-glass`，顶部在 36px 标题栏下方平滑悬浮，与 `project-chat-*` 右侧 392px 圆角实底 `ChatPanel` 成套。 |
| 3. 两步欢迎选项卡缺失选中态与第二步退化 | blocking | **已修** | `welcome-language-{1280,1440,1920}-{light,dark}.png`、`welcome-path-{1280,1440,1920}-{light,dark}.png`：第一步 4 张语言卡恢复 120px 高、18px/700 语言名 + 13px 问候语，「简体中文」选中态在亮/暗主题分别呈现清晰高对比黑/白描边与微影；第二步「创作」「只游玩」两卡补齐 56×56 圆角图标底框（`PenLine`/`PackageOpen`）、18px 粗体标题与一行用途说明，「只游玩」选中态在双主题与三档分辨率下清晰可辨。 |
| 4. 空书库与侧栏成员行误用单字彩圈 | blocking | **已修** | `library-empty-play-{1280,1440,1920}-{light,dark}.png`、`studio-crew-{1280,1440,1920}-{light,dark}.png`、`project-chat-*`、`sidebar-small-700-{light,dark}.png`：空书库 7 位成员统一改为 56px（`lg`）J 组小生物 `RoleAvatar`，侧栏成员行统一改为 24px（`sm`）`RoleAvatar`，与 `project-chat-*` 右侧会话页头头像完全一致，单字彩圈已全部消除。 |
| 5. 空书库主视觉结构与文案偏离第三轮定案 | major | **已修** | `library-empty-play-{1280,1440,1920}-{light,dark}.png`：已移除顶部裸书架图标，居中呈现 7 位 J 组小生物大头像 + 下方职务名横排，标题为「接上模型，制作组就能开工」，副标题为「只想游玩？导入作品包就能开始，无需模型。」，下方为「导入作品包」按钮（设置页未登记前不显示「前往模型设置」符合范围说明）。 |
| 6. 侧栏当前作品卡与制作台成员行骨架/对齐 | major | **已修** | `studio-crew-{1280,1440,1920}-{light,dark}.png`、`project-chat-*`、`sidebar-small-700-{light,dark}.png`：依次呈现 12px 次级小标题「当前作品」、60px 抬起当前作品卡（32px `WorkCover` +「雾港夜色」+「第一卷 · 0 / 2 章」+ 右侧 `>`）、带 `Clapperboard` 图标的 40px「制作台」行、左对齐带向下箭头「空闲 · 7」折叠行、以及 7 条左 24px `RoleAvatar` + 职务名、右对齐 12px「空闲」成员行；700×500 小窗 `sidebar-small-700-{light,dark}.png` 中仅成员列表独立滚动，顶部导航与底部槽位/主题栏稳定留在视口内。（注：`Crew.module.css:30` 给「制作台」行设了常驻浅灰底，当前位于「书库」页时与「书库」激活块同色，待 `/studio` 路由接入后由 `<SlidingIndicator>` 接管即可，属 minor 观感。） |
| 7. 侧栏顶部缺失品牌 Logo 图标与字标样式不统一 | major | **已修** | `library-empty-play-*`、`notifications-empty-*`、`studio-crew-*`、`project-chat-*`、`sidebar-small-700-*`：亮/暗双主题分别渲染 22px 自适应书页图标（`novelive-mark.svg` / `novelive-mark-dark.svg`），右侧配 16px/700 全大写宽字距（`0.12em`）字标 `NOVELIVE`。 |
| 8. 侧栏底部制作槽状态卡与主题切换退化 | major | **已修** | `library-empty-play-*`、`studio-crew-*`、`project-chat-*`、`sidebar-small-700-*`：制作槽采用 60px `--surface-raised` 抬起可点卡（左状态图标 + 粗体「空闲」+ 12px「没有排队的作品」+ 右 `>`）；底栏主题切换恢复为铺满侧栏宽度的三段式 `SegmentedTabs`（「亮色 / 暗色 / 跟随系统」），248px 侧栏内单行完整不截断。 |
| Minor ① 欢迎页白底卡、字标、底栏与步骤条文案 | minor | **已修** | `welcome-language-1440-{light,dark}.png`、`welcome-path-1440-{light,dark}.png`：外框已换用白底抬起 `Card`（16px 圆角），顶栏为全大写 `NOVELIVE`；第一步补齐副说明「选择界面语言，随时可以在设置里改。」、底部分隔线、左下「跳过引导」与右下「→ 继续」；第二步「上一步」左对齐分离，步骤条文案改为「创作还是只游玩」。 |
| Minor ② 侧栏激活导航项样式与 `<SlidingIndicator>` | minor | **已修** | `library-empty-play-1440-{light,dark}.png`、`studio-crew-1440-{light,dark}.png`、`V8Shell.tsx:124-140`：激活项「书库」已接入 `<SlidingIndicator>`，双主题下呈 `--color-surface-container-highest` + `--radius-inset` + hairline 选中态，与原型一致。 |
| Minor ③ 通知浮层圆角口径与空态垂直留白 | minor | **已修** | `notifications-empty-{1280,1440,1920}-{light,dark}.png`、`kit-notifications-1440-{light,dark}.png`、`Popover.module.css:20,82-84`：浮层圆角已改为 `--radius-card`（16px），正文上下留白均衡，空态不再显胶囊化。 |
| 附：kit 控件回归与 G1 B6 复核 | 回归检查 | **无退化** | `kit-1440-{light,dark}.png`、`kit-compare-{1280,1440}-{light,dark}.png`、`kit-notifications-{1280,1440}-{light,dark}.png`、`kit-{standard,workbench,chat,chat-max,error-fit,content,usage,data}-1440-light.png`：按钮、表单、工作台、通知浮层、会话面板及候选比较卡片布局、描边与圆角均正常无退化；G1 B6 的独立键盘焦点环规则已在源码核实（`packages/ui/src/kit/compare/CandidateCompare.module.css:207-214`，`.option:focus-visible` 外偏 `calc(2 * var(--focus-ring-offset) + var(--focus-ring-width))` 避让内部选中描边，[INFERENCE]，因 `56/shots/` 未包含带键盘聚焦态的 `kit-candidate-focus.png` 截图）。 |

## 3. 新问题

无。