# 08 独立视觉复核

## 1. 结论

存在 **4 项 blocking** 与 **4 项 major** 视觉及交互偏差（另有若干 minor 偏差），主要集中在通知浮层文字裁切与定位错位、侧栏丢失悬浮圆角骨架、欢迎页选项无选中态且第二步退化、以及成员头像与侧栏分区未按 v8/0.2.0 规格落地。

## 2. 截图对照表

| 截图组（1280 / 1440 / 1920 × 亮暗） | 08 实拍所见 | 与 v8 原型、0.2.0 基线的差异 |
| --- | --- | --- |
| `welcome-language-*` | 36px 顶栏正常；上方 56px 品牌标记 + 28px 混写 `Novelive`；居中 760px 灰底大圆角 `Panel` 内含胶囊步骤条、标题「选择界面语言」、4 张等高矮条语言卡、右下「下一步」按钮。三档分辨率无溢出。 | 4 张语言卡无任何选中态描边/底色（原型 `welcome-1440-{light,dark}.png` 中「简体中文」有高对比选中框）；卡高明显压扁且语言名偏小；外框用了灰底 `Panel` 而非白底抬起 `Card`（原型与 0.2.0 `welcome-language-light.png` 均为白卡）；字标非大写 `NOVELIVE`；缺少左下「跳过引导」与底部分隔线。 |
| `welcome-path-*` | 同上外框与品牌头；步骤 1 打勾、步骤 2 高亮；标题「你想怎样使用 Novelive？」；下方是两张单行白条按钮（小图标 +「创作」/「只游玩」）；右下紧挨着「上一步」与「进入书库」。 | 「创作」与「只游玩」同样完全没有选中态，且缺失 56×56 图标底框与一行用途说明，退化为单行窄条（对照原型 `welcome-purpose-1440-{light,dark}.png` 与 0.2.0 `welcome-create-play-light.png`）；「上一步」未左对齐分离。 |
| `library-empty-play-*` | 左侧 248px 贴边直角灰栏：顶部混写 `Novelive`（无图标）+ 铃铛、「书库」白底卡片式导航项、底部「制作槽 / 空闲」线框块与左下单个小月亮图标。主区居中展示裸 40px 书架图标、「书库还是空的」、7 个彩底单字圆圈（「制/资/编/审/导/画/监」+ 横排职务名）和「导入作品包」按钮。 | 侧栏丢失 12px 边距、20px 圆角与微影（对比原型 `library-empty-play-1440-{light,dark}.png` 与 0.2.0 `library-{light,dark}.png`），且在顶栏下形成 36px 平切错台；顶部无品牌图标；底部制作槽卡缺抬起材质、左图标、副文案与右 `>`；主题切换从三段式退化为单图标；空书库主视觉、文案与头像形式均偏离第三轮定案（未用 J 组小生物 `RoleAvatar`）。 |
| `notifications-empty-*` | 点击铃铛后在铃铛正下方弹出 380px 浮层，亮色 `sunken`、暗色 `overlay`；页头「通知」+「×」，正文仅一行「暂无通知」，但无内边距且紧贴左下 20px 圆角。 | 「暂」字左半边在全部 6 张图里被左边缘圆角裁切；浮层锚在铃铛下方，压住侧栏右边缘并直接遮挡主区大标题「书库」（原型 `notifications-1440-{light,dark}.png` 在侧栏右侧 +8px、与铃铛顶对齐向右展开，不压侧栏与标题）。 |
| `project-chat-*` | 侧栏在「书库」下方直接排布裸粗体「雾港夜色」、裸标题「制作台」、居中「空闲成员（7）」与展开的 7 条成员行（彩字圆圈 +「职务 空闲」连写）。右侧会话面板宿主宽 392px、圆角 20px、距右边与底边 12px、不透明实底无遮罩、不挤压内容，页头正确显示 J 组小生物 `RoleAvatar`「制片」+ 最大化/关闭按钮。 | 右侧会话面板宿主规格与原型 `player-chat-1440-{light,dark}.png` 一致（面板内容与背景非空书库列表属后续任务范围）；但侧栏「当前作品」丢失分组标签、封面、卷进度与卡片结构（对照原型 `studio-1440-{light,dark}.png`、0.2.0 `work-light.png`），成员行仍用彩字圈与右侧会话页头的 `RoleAvatar` 同屏分裂，「空闲成员（7）」居中且缺折叠箭头，成员状态词未右对齐。 |

## 3. 偏差清单

1. **通知浮层空态文字被圆角裁切，且锚点位置遮挡侧栏与主标题** — **blocking**
   - **截图**：`notifications-empty-{1280,1440,1920}-{light,dark}.png`
   - **位置**：左上角铃铛下方弹出的通知 `Popover`
   - **现状**：`packages/ui/src/kit/feedback/Popover.module.css:79-82` 中 `.body` 无内边距，`packages/ui/src/shell/V8Shell.tsx:159` 直接渲染裸 `<p>{t('暂无通知')}</p>`，导致「暂无通知」贴死左下角、「暂」字左侧被 20px 圆角与 `overflow: hidden` 截断；同时 `V8Shell.tsx:151` 沿用默认 `bottom-start`，浮层盖住侧栏右边缘和主区标题「书库」。
   - **应为**：参照原型 `notifications-1440-{light,dark}.png`（`.workflow/research/prototype-v8/sessions.js:200`）与 `ux-v8-brief.md` 三·12，通知浮层在侧栏右侧锚定展开（顶对齐铃铛、与侧栏右缘留间距，不压侧栏与主标题），且正文区提供与页头一致的水平/底部内边距（`var(--space-4)`），空态文本完整居中或左对齐显示、不被裁切。

2. **侧栏丢失悬浮圆角骨架，退化为贴边直角栏** — **blocking**
   - **截图**：`library-empty-play-{1280,1440,1920}-{light,dark}.png`、`notifications-empty-*`、`project-chat-*`
   - **位置**：窗口左侧导航栏（`V8Shell.module.css:1-16`）
   - **现状**：`.sidebar` 零外边距紧贴窗口左、下边缘，无圆角、无阴影，仅靠右侧 1px 直线分隔；顶部在 36px 标题栏下方生硬平切，与右侧悬浮圆角的 `ChatPanel` 亦不成套。
   - **应为**：按 `DESIGN.md`「导航与外壳」（248px `--sidebar-w` 悬浮侧栏、距边 12px、圆角 20px `--radius-shell`、`--surface-sunken`、`--hairline` 边框与 `--shadow-glass`）、`ux-v8-brief.md` 卷首以及原型 `library-empty-play-1440-{light,dark}.png`、0.2.0 `library-{light,dark}.png`，侧栏在 `.nl-frame-body` 内四周留出 12px 间隙并以 20px 圆角悬浮。

3. **两步欢迎选项卡缺失选中态，且第二步卡片退化为单行窄条** — **blocking**
   - **截图**：`welcome-language-{1280,1440,1920}-{light,dark}.png`、`welcome-path-{1280,1440,1920}-{light,dark}.png`
   - **位置**：欢迎页中间卡片内的语言选项网格与「创作 / 只游玩」选项网格（`Welcome.tsx:58-98`、`Welcome.module.css:30-40`、`Button.module.css`）
   - **现状**：所有选项仅设 `aria-pressed`，但 `Button.module.css` 与 `Welcome.module.css` 均无 `[aria-pressed="true"]` 视觉规则，亮暗双主题下完全无法辨认当前选中项；第一步 4 张语言卡高度过扁（`min-height: var(--space-8)`）、语言名仅 13px；第二步「创作 / 只游玩」仅有一行小图标与标题，缺失 56×56 图标底框与用途说明。
   - **应为**：参照原型 `welcome-1440-{light,dark}.png`、`welcome-purpose-1440-{light,dark}.png`、0.2.0 `welcome-create-play-light.png` 与 `ux-v8-brief.md` 三·1，选中项须有明确高对比边框（`inset 0 0 0 1px var(--color-primary)` / `--shadow-glass`）；语言卡为 18px 粗体名称 + 问候语的大卡（`min-height` 约 120px）；第二步两卡均含 56×56 圆角图标底框、加粗标题与一行用途说明。

4. **空书库与侧栏成员行误用单字彩圈 `RoleBadge`，未用 J 组小生物头像 `RoleAvatar`** — **blocking**
   - **截图**：`library-empty-play-{1280,1440,1920}-{light,dark}.png`、`notifications-empty-*`、`project-chat-*`
   - **位置**：空书库成员排（`Library.tsx:127`）与侧栏制作台成员行（`Crew.tsx:55`）
   - **现状**：两处均渲染了旧式单字彩圈（「制/资/编/审/导/画/监」），与 `project-chat-*` 右侧 `ChatPanel` 页头已渲染的 J 组小生物头像同屏矛盾。
   - **应为**：按 `DESIGN.md`「文案原则」与「media 媒体原语规格」及原型 `library-empty-play-1440-{light,dark}.png`、`studio-1440-{light,dark}.png`，全界面制作组成员头像统一使用 `RoleAvatar`（侧栏成员行 `sm` 24px，空书库主视觉 `lg` 56px–64px）。

5. **空书库主视觉结构与文案偏离第三轮定案** — **major**
   - **截图**：`library-empty-play-{1280,1440,1920}-{light,dark}.png`
   - **位置**：书库主内容区空态（`Library.tsx:116-144`）
   - **现状**：顶部多出一个无 56×56 底框的裸 40px 书架图标；标题/副标题写为「书库还是空的」/「制作组已在这里等你。你也可以直接导入作品包。」；7 位成员挤成单行「小图标 + 横排文字」而非「大头像在上、职务名在下」的横向阵列。（注：因 `settings` 尚未登记，暂不显示「前往模型设置」次按钮属范围允许，不计入偏差。）
   - **应为**：按 `ux-v8-brief.md`「第三轮意见与定案」第 1 条与原型 `library-empty-play-1440-{light,dark}.png`、`library-empty-1440-light.png`，去掉裸书架图标，以 7 个 J 组小生物大头像（下方标职务名）作为空态主视觉，主标题用「接上模型，制作组就能开工」，副标题用「只想游玩？导入作品包就能开始，无需模型。」。

6. **侧栏「当前作品卡」与「制作台成员行」缺失卡片骨架与信息对齐** — **major**
   - **截图**：`project-chat-{1280,1440,1920}-{light,dark}.png`
   - **位置**：侧栏中部当前作品分区与制作台成员列表（`V8Shell.tsx:110-120`、`Crew.tsx:34-58`）
   - **现状**：「当前作品」仅输出一行裸 `<strong>雾港夜色</strong>`，无分组小标题、无 32px 封面、无卷名/章节进度与右侧 `>` 卡片交互态；「制作台」只是裸 `<h3>`（无图标与 40px 导航行样式）；「空闲成员（7）」因默认按钮居中而飘在侧栏中央且无折叠箭头；成员行将职务名与「空闲」挤在左侧连写。
   - **应为**：按 `DESIGN.md`「侧栏结构」与原型 `studio-1440-{light,dark}.png`、0.2.0 `work-light.png`，依次呈现「当前作品」小标题（12px 次级字）、60px 高当前作品卡（32px `WorkCover` + 作品名 + 卷/章进度 + `>`）、带图标的「制作台」导航行、成员行（左 24px `RoleAvatar` + 职务名，右对齐 12px 状态词）以及左对齐带 chevron 的「空闲 · N」折叠行。

7. **侧栏顶部缺失品牌 Logo 图标且字标样式不统一** — **major**
   - **截图**：`library-empty-play-*`、`notifications-empty-*`、`project-chat-*`
   - **位置**：侧栏左上角品牌区（`V8Shell.tsx:86-87`、`V8Shell.module.css:30-34`）
   - **现状**：仅渲染 24px 混写粗体文字 `Novelive`，缺失 `novelive-mark.svg` / `novelive-mark-dark.svg` 品牌书页图标，字号与大小写均偏离基线。
   - **应为**：对照原型 `library-empty-play-1440-{light,dark}.png`、`studio-1440-{light,dark}.png` 与 0.2.0 `library-{light,dark}.png`，左侧放置 22px 主题自适应品牌图标，右侧配 16px / 700 全大写、宽字距（`letter-spacing: 0.12em`）字标 `NOVELIVE`。

8. **侧栏底部制作槽状态卡与主题切换退化** — **major**
   - **截图**：`library-empty-play-*`、`notifications-empty-*`、`project-chat-*`
   - **位置**：侧栏底栏（`V8Shell.tsx:123-128`、`V8Shell.module.css:55-59`、`ProductionSlot.tsx:20-30`、`Settings.tsx:47-62`）
   - **现状**：制作槽区仅用透明底 + 1px 边框写「制作槽 / 空闲」，无 `--surface-raised` 抬起层级、无左侧状态图标、无「没有排队的作品」副文案与右侧 `>` 队列入口提示；主题切换仅在左下角放了一个无容器的月亮图标按钮，缺少「跟随系统」选项且与上方卡片右缘失衡。
   - **应为**：对照原型 `library-empty-play-1440-{light,dark}.png`、`studio-1440-{light,dark}.png` 与 0.2.0 `library-{light,dark}.png`、`DESIGN.md`「侧栏结构」，制作槽卡采用 `--surface-raised` + `--glass-border` + `--radius-inset` 整卡可点结构（左图标 + 状态词 + 占用作品/「没有排队的作品」+ 右 `>`）；主题切换采用铺满侧栏宽度的三段式 `SegmentedTabs`（亮色 / 暗色 / 跟随系统）。

**Minor 偏差汇总**：① 欢迎页（`welcome-language-*`、`welcome-path-*`）外框套用 `Panel`（`--surface-sunken` 灰底 + 20px 圆角）而非白底 `Card`（`--surface-raised` + 16px 圆角），顶栏字标用混写 `Novelive` 而非全大写 `NOVELIVE`，第一步缺副说明行、底部分隔线与左下「跳过引导」（主按钮文案为「下一步」无右箭头），第二步「上一步」未左对齐且步骤条文案写为「创作还是游玩」（原型/brief 为「创作还是只游玩」）；② 侧栏当前激活导航项「书库」（`library-empty-play-*`、`project-chat-*`）在亮色下用了白底微影 `secondary` 按钮（`V8Shell.tsx:102`），与原型/0.2.0 的淡灰填充选中态（`--color-surface-container-highest` / `--radius-inset`）不一致，且未接入 `DESIGN.md` 规定的 `<SlidingIndicator>`；③ 通知浮层空态（`notifications-empty-*`）在高度极矮时使用 `--radius-shell`（20px，`Popover.module.css:41`）显得过于胶囊化，与 `DESIGN.md` 语义圆角表对 Popover 标注的 `--radius-card`（16px）存在口径差异，且空态缺少适度的垂直留白。