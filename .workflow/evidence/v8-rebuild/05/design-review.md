# 任务 05 控件库基础：第 1 轮视觉审查（design-advisor）

审查对象：`/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/05/shots/` 下全部 12 张截图（`/__dev/kit` 控件画廊，由 `tests/e2e-v8/kit.spec.ts` 拍摄）。
审查方式：逐张打开全图，再对关键控件做 2–4 倍裁切、像素量测和对比度计算（WCAG 相对亮度公式）。裁切和量测文件放在 `/tmp/design-kit05/`。没有改动任何项目文件。

## 1. 核查范围与对照基准

**被审截图（12 张）**
- 控件视图：`kit-1280-light.png`、`kit-1280-dark.png`、`kit-1440-light.png`、`kit-1440-dark.png`、`kit-1920-light.png`、`kit-1920-dark.png`
- 内容与表面视图：`kit-content-1280-light.png`、`kit-content-1280-dark.png`、`kit-content-1440-light.png`、`kit-content-1440-dark.png`、`kit-content-1920-light.png`、`kit-content-1920-dark.png`

**v8 原型截图**（`agent-crew/direction-2026-12-12/shots-v8/`）
- `settings-1440-light.png`、`settings-1440-dark.png`：分段选择器、开关（开/关两态）、次级按钮、卡片行
- `settings-providers-1440-light.png`：输入框、下拉框、标签、卡片
- `studio-1440-light.png`：流程轨、分段选择器、列表行、安静状态词
- `library-1440-light.png`：卡片、4px 进度条、安静状态词（制作中 / 待确认 / 排队中 / 已停止）
- `library-empty-1440-dark.png`：暗色空态与主次按钮

**v8 原型样式**
- `research/prototype-v8/kit.css`（`.field`、`.btn`、`.ib`、`.tabs`、`.card`、`.row`、`.kv`、`select.field`、`* {scrollbar-width:none}`）
- `screens/group-d.js:849`（`.d-switch` 开关）、`screens/group-d.js:866`（`input[type=range]{flex:1;min-width:0}`）、`screens/studio.js:94-95`（`.flow-rail`）

**0.2.0 基线**（`agent-crew/baseline-0.2.0/`）
- `settings-light.png`、`settings-dark.png`：用来对照下拉框文字居中、卡片描边与微影、表单行、暗色曜石层次

**约束文档**
- `DESIGN.md`：第 9、12、17、19、22、81、95 行，以及第 119–129 行的 kit 规格表
- `.workflow/tasks/v8-rebuild/05-kit-foundation.md`

## 2. 逐张截图观察记录

### 2.1 共性事实（12 张都成立，下文不再重复）
- **画布与层次**：亮色画布实测 `#ffffff`，下沉面 `#f4f5f7`，卡片 `#ffffff`，卡片外有 1px 描边加柔和投影（卡底向下 8px 的渐变阴影实测 237→254）。暗色画布 `#0f0f12`，下沉面 `#131316`，卡片 `#18181c`。三个值都和 DESIGN.md 第 9 行的 token 一致，没有灰雾、浮雕或斜面。
- **页头**：品牌标、20px / 700 标题、两组 sm 分段选择器（语言、主题）和 36px 搜索图标，底部有一条 hairline。窗口三键没有遮挡页头。
- **字体**：中文 500 / 700 字重笔画清楚，没有发虚的假粗体（`base.css` 已设 `font-synthesis-weight: none`）。数字（12 / 3 / 9、3,200、66%）是等宽数字。
- **禁令项**：没看到系统原生滚动条、状态圆点、卡片底边滑条或实线聚焦描边（截图里没有任何聚焦态，这一项无法证实）。圆角药丸见 major M2。

### 2.2 控件视图

**kit-1440-light.png**
- **按钮**：主按钮是墨黑实底；次级按钮白底加描边和微影；幽灵按钮无底；危险按钮是浅红底、红描边、深红字。sm 次级按钮约 30px 高；禁用按钮浅字带描边；加载按钮转为 primary-disabled 灰底，带转圈；独立转圈图标正常。
- **图标按钮**：ghost 32、secondary 32、primary 32、页头 36 带描边、sm 28 的 ×。尺寸梯度可辨。
- **分段选择器**：容器是下沉底加 hairline，高约 36px。激活项「进行中 3」高约 28px，实测圆角约 7px，与容器圆角同心，符合 `--radius-control-inset`。
- **流程轨**：「导入 / 目录 / 插图」是绿色对勾加绿字；当前步「画风」加粗，底下有灰色滑动底块；后续步骤是灰字；阶段之间用 1px×12px 竖向 hairline 分隔。底块形状有问题，见 M2。
- **步骤条**：当前步「1 整理目录」有描边和浅底，并加粗；2–4 步底色几乎和白底一样，在亮色下看不出边界。
- **表单卡**：左侧标签宽 88px。输入框、多行文本框、数字框、密码框都是下沉灰底加 hairline-strong 描边。「文风预设」下拉框的文字明显偏上，见 M3。
- **滑杆**：右侧读数「66%」被卡片右边缘裁掉，见 M1。
- **开关**：关态是浅灰轨道配深灰滑块，滑块带投影光晕，见 M4。
- **选框**：未选中的复选框和单选框边界很淡，见 M4。选中的复选框是黑底白勾，选中的单选框是黑色粗环。
- **单选组**：「逐字对照、段落通读」一行，「摘要浏览」折到第二行。
- **密码框**：「模型密钥」在 KvRow 标签和 Field 标签里各出现一次。提示文字末尾只剩一个「口」字落在第二行。
- **拖放区**：下沉底、虚线描边、圆角 12，图标盒是白色抬起样式，「选择文件」是白色次级按钮。拖放区底部延伸到视口之外，属于正常滚动。
- **左列空白**：按钮区和流程区之间有约 280px 空白。这是网格行被右侧表单撑高造成的。

**kit-1440-dark.png**
- **按钮**：主按钮反相为暖白底、深字；次级按钮是抬起面加描边；危险按钮是深红棕底、浅红字，可读。
- **分段选择器与流程轨**：分段激活项是 container-highest 底。流程轨已完成阶段是浅绿字，当前底块问题和亮色相同（M2）。
- **步骤条**：暗色下 2–4 步有 hairline 描边，能看出是块。和亮色不一致，见 m3。
- **输入类控件**：输入框是抬起面上的白 6% 玻璃层加描边，边界清楚。下沉面与卡片层次分明。
- **开关、选框、滑杆**：开关关态是深灰轨道配浅灰滑块。未选中的选框和单选框边界很弱（M4）。滑杆读数被裁的问题和亮色相同（M1）。

**kit-1280-light.png**
- **版式**：容器收窄。表单右列的单选组改为三行纵排，在窄列里布局合理。
- **滑杆**：读数「66%」完全看不见。滑杆轨道顶到右列边缘，读数整体被裁，比 1440 更严重（M1）。
- **下拉框**：「再创作（精简）」文字偏上（M3）。
- **密码框提示**：拆成「仅保存在本机，用于调用模型」和「型接口」两行。
- **流程轨与步骤条**：流程轨当前底块同 M2。步骤条在视口底部被直接切断，没有 16px 滚动渐隐（m8）。

**kit-1280-dark.png**
- 与 1280 亮色结构相同：读数整段消失（M1），下拉文字偏上（M3），未选中的选框和单选框以及开关轨道对比弱（M4），流程轨当前项是药丸形（M2）。
- 暗色按钮、分段选择器、卡片层次清楚，没有发灰。

**kit-1920-light.png**
- **版式**：内容在 1280 宽的容器里居中，两侧留白均匀。这个视口能看到表单卡底部。
- **拖放区与文件状态**：「已选择 2 个文件：第一卷.txt、第二卷.txt」紧贴拖放区下沿。
- **跟随全局字段（FollowGlobalField）**：标签「制作节奏」重复出现两次。分段选择器的激活项文案是「跟随全局（匀速推进（全局默认））」，括号嵌套，见 m5。
- **滑杆**：读数「66%」被卡片边缘裁掉右半（M1）。
- **其他**：下拉框文字偏上（M3），流程轨当前项是药丸形（M2）。页面底部露出下一组章节标题的上沿，属于正常滚动。

**kit-1920-dark.png**
- 与 1920 亮色结构相同，M1–M4 都能复现。
- 拖放区在暗色下是比卡片更深的下沉面，虚线描边可辨。跟随全局分段控件的激活项是抬起面底，层次清楚。

### 2.3 内容与表面视图

**kit-content-1440-light.png**
- **节标题位置**：「内容与状态原语」紧贴页头 hairline 下方约 4px。这是 `scrollIntoView` 的结果，顶部没有滚动渐隐。
- **卡片与列表行**：卡片内边距 24px，带描边和投影。三条列表行高都在 52px 以上。
  - 选中的第 2 行是 container-highest 底（实测 `#e1e4ea`）加内描边。行尾标签「制作中」的底色 `#d4d7de` 与行底色只差 1.13:1，标签容器几乎消失（m12）。
  - 第 1 行行尾「已发布」是 12px 安静字加图标，没有底色。
  - 第 3 行行尾是「等待」中性标签和「需要处理」红色标签。
- **状态词（StatusWord）**：「草稿 / 排队中 / 已完成 / 待确认 / 失败」是无底色的纯色字，没有药丸。
- **状态标签（StatusTag）**：「队列空 / 绘制中 / 已发布 / 待确认 / 渲染失败 / 分析中」，实测圆角约 6px，符合 `--radius-tag`，不是全圆角。
- **StatusPill 行**：样式同为 6px 圆角标签。
- **Chip**：「场景」激活时是墨黑实底。
- **进度条**：6px 一条（左端有 active 渐变）、4px 一条（success 绿）、一条不定进度（截到的是静止段）。
- **辅助行**：MetaLine 用 · 分隔；「展开补充说明」「更多操作」是 sm 次级按钮；「最近操作：复制预设」是 13px 辅助字。
- **下沉面板**：12px 小字实测对比度 7.64:1。系列色 c1–c6（蓝、绿、琥珀、紫、红、青）六色可分。
- **其他**：右侧窗口边缘有一条 4px 宽的浮层滚动条滑块（m8）。空态在视口之外，没有拍到。

**kit-content-1440-dark.png**
- 卡片 `#18181c` 浮在画布 `#0f0f12` 上，层次清楚。选中行是抬起的灰底，行尾标签可辨。
- 状态标签暗色配色：绿 6.26:1、琥珀 8.32:1、红 8.13:1，全部满足 AA。
- 下沉面 `#131316` 与画布只差 1.03:1，面板边界几乎看不见。这是 token 本身的取值。面板上小字对比度 8.72:1。
- 系列色提亮为马卡龙色系，c1 蓝 `#56acf0` 与 c6 青 `#66cfe1` 相对接近，但仍能分辨。

**kit-content-1280-light.png**
- 与 1440 亮色构成一致，栏宽收窄，没有截断或溢出。列表行、标签、Chip、进度条、MetaLine 都完整。
- 右侧没有出现滚动条滑块，说明滑块是否入镜取决于拍摄时机。空态在视口之外。

**kit-content-1280-dark.png**
- 与 1280 亮色结构相同。暗色标签、进度条（暖白填充）、Chip 激活态（暖白底）清楚，没有溢出。

**kit-content-1920-light.png**
- **版式**：内容居中，两列。左列底部露出空态：56×56 下沉图标盒，圆角约 16，有 hairline，外框无边线，标题「暂无通知」是 20px / 700。
- **空态截断**：空态的说明文字落在视口之外，没有拍到。空态上方有约 210px 空白，来自 EmptyState 自带的 18vh 顶距（m7）。
- **滚动条**：右缘有浮层滚动条滑块（m8）。

**kit-content-1920-dark.png**
- 与 1920 亮色结构相同。暗色空态图标盒是下沉面加 hairline，标题清楚。系列色与 1440 暗色一致。

## 3. 偏差清单

### blocking
无。

### major

**M1：滑杆读数溢出卡片并被裁掉**
- **截图**：`kit-1280-light/dark`（读数「66%」整段不可见）；`kit-1440-light/dark`、`kit-1920-light/dark`（「66%」越过卡片右边缘，百分号被裁）。
- **位置**：表单卡「出图密度」行的 `Slider`。
- **对照**：任务要求「三档无裁切 / 溢出」；原型 `screens/group-d.js:866` 写的是 `input[type=range]{flex:1;min-width:0}`。
- **问题**：`Slider.module.css` 的 `.sliderInput` 只写了 `flex: 1`，没有 `min-width: 0`。原生 range 控件约 129px 的固有宽度不会收缩，再加上读数 `min-width: var(--row-h)`（52px）和间距，总宽超出 KvRow 值列。超出部分被卡片裁掉。
- **最小修改**（S）：
  ```css
  .slider { min-width: 0; }
  .sliderInput { flex: 1; min-width: 0; width: 0; }
  .sliderReadout { flex: none; min-width: 4ch; }
  ```
  读数 52px 的最小宽对「66%」来说过大，`4ch` 足够放下「100%」。

**M2：流程轨当前步的滑动底块是全圆角药丸**
- **截图**：6 张控件视图全部（例：`kit-1440-light` 中 x 286–321、y 683–706 的「画风」底块）。
- **对照**：DESIGN.md:19「`--radius-full` 仅用于开关/单选圆点、圆形头像与进度条，禁止用于文字标签或胶囊按钮」；任务禁令「zero radius-full text pills」；`FlowRail.module.css` 自己声明的是 `.indicator { border-radius: var(--radius-tag) }`。
- **问题**：底块实测 35×24px，四角圆角约 12px，等于半高，视觉上就是文字药丸。原因是 `SlidingIndicator.module.css` 的 `.indicator { border-radius: var(--radius-inset) }`（12px）与 FlowRail 的 `.indicator` 选择器优先级相同，前者按加载顺序胜出，FlowRail 的 6px 声明没有生效。另外步骤内边距只有 2px/4px，底块贴着字。
- **最小修改**（S）：在 `FlowRail.module.css` 提高选择器优先级，同时把内边距放宽一档。
  ```css
  .rail .indicator { border-radius: var(--radius-tag); }
  .step { padding: var(--space-px-2) var(--space-2); }
  ```
  同时核对侧栏导航、SegmentedTabs 等其他传入 `className` 覆盖圆角的地方：SegmentedTabs 实测约 7px，结果正确。

**M3：下拉框文字没有垂直居中**
- **截图**：6 张控件视图全部（「文风预设 · 再创作（精简）」）。
- **对照**：0.2.0 基线 `settings-light/dark.png` 中的下拉框（「简体中文 / 亮 / 每次询问」）文字居中；原型 `kit.css:33` 写的是 `select.field {display:inline-flex;align-items:center;justify-content:space-between;height:36px;padding-block:0;line-height:normal}`。
- **问题**：`kit-1440-light` 中下拉框外框 y 213–248，字形 y 216–228。字形中心比框中心高约 8.5px，离上边只有 3px，而右侧箭头是居中的。外框整体还比同行的 TextInput（y 211–246）低 2px。这是相对基线的回归，三档、亮暗都能看到。
- **最小修改**（S）：在 `Select.module.css` 的 `.select` 加
  ```css
  display: inline-flex;
  align-items: center;
  padding-block: 0;
  line-height: normal;
  ```
  在 1280 / 1440 下确认字形中心与 TextInput 对齐，偏差不超过 1px。

**M4：关态和未选中控件的配色与 v8 相反，边界对比度不足**
- **截图**：6 张控件视图全部（「自动续章」开关关态；「忠实度检查」复选框、「逐字对照 / 段落通读」单选框未选中态）。
- **对照**：
  - v8 `settings-1440-light/dark.png` 中的「提示音」关态：亮色是中灰轨道配白滑块，暗色是灰轨道配深色滑块，滑块无投影（`group-d.js:849`：轨道 `--color-outline`，滑块 `--surface-raised`）。
  - 原型复选框用原生控件加 `accent-color`，未选中态有清楚的深灰边框。
- **问题**：
  - 实现用的是 `--color-outline-variant`。开关关态是浅灰轨道 `#cfd4dd` 配深灰滑块 `#4a4e57`，再加 `--shadow-raised` 光晕，明暗关系正好与 v8 相反。
  - 未选中的复选框和单选框描边，以及开关轨道，与卡片的对比度在亮色只有 1.49:1、暗色只有 1.8:1，低于 WCAG 1.4.11 对非文字 UI 边界要求的 3:1。截图中复选框和单选框只剩很淡的轮廓。
- **最小修改**（S）：
  ```css
  /* Toggle.module.css */
  .toggle { background: var(--color-outline); }
  .knob   { background: var(--surface-raised); box-shadow: none; }
  /* Checkbox.module.css（复选框与单选框的未选中描边） */
  border: 1px solid var(--color-outline);
  ```
  改后边界对比度：亮色 `#686d79` 对白约 5.2:1，暗色 `#8c8b84` 对 `#18181c` 约 5:1。开态保持 primary 底加 on-primary 滑块不变。

### minor

| 编号 | 截图 | 位置 | 对照 | 描述 / 建议 |
|---|---|---|---|---|
| m1 | 全部 6 张控件视图（亮色） | TextInput、Textarea、NumberInput、PasswordInput、Select | v8 `kit.css:25`（`.field` 为抬起白底加 glass 描边和微影）、`settings-providers-1440-light.png` | 实现沿用 0.2.0 的 D-02 决定（亮色输入用下沉灰底加 hairline-strong 描边），不是 v8 的白色抬起输入框。两种都清楚可读，但材质不同，需要负责人二选一：保留 D-02，或改为 `background: var(--surface-raised)` 加 `border-color: var(--hairline-strong)` 加 `--shadow-glass`。 |
| m2 | 全部 6 张控件视图 | 危险按钮「放弃导入」 | 原型 `.danger` 只改前景色 | 浅红底加红描边加深红字，视觉权重接近主按钮。属于主观偏好，可保持。 |
| m3 | `kit-*-light` 与 `kit-*-dark` | Stepper 的未到达 / 可回退步骤 | 亮暗主题一致性 | `Stepper.module.css` 用 `--white-50/60/70` 作底色和描边。亮色下块底 `#f9f9fb` 对白只有 1.04:1，边界不可见；暗色下却是清楚的描边块。建议边框统一改为 `var(--hairline)`，未来步骤底色改为 `transparent`。 |
| m4 | 全部 6 张控件视图 | FlowRail 已完成阶段 | v8 `studio-1440-light.png`（已完成阶段是灰字加圆形对勾，阶段之间是横向延展线） | 实现是绿字加对勾，阶段之间是 1px 竖线。竖线符合本任务规格；绿字属于取舍，可保留。 |
| m5 | `kit-1920-light/dark` | FollowGlobalField「制作节奏」 | 画廊编排 / 文案 | KvRow 标签和组件内标签重复。「跟随全局（匀速推进（全局默认））」括号嵌套，原因是画廊的 `paceGlobalValue` 本身带括号。文案交给 writer。 |
| m6 | `kit-1440-*`、`kit-1920-*`、`kit-1280-*` | 密码框 Field | 画廊编排 | 「模型密钥」标签重复。提示文字在半列宽下孤字换行（1440/1920 剩一个「口」）。 |
| m7 | 6 张控件视图；`kit-content-1920-*` | 画廊版式 | 画廊编排（非业务骨架） | 左列按钮区下方有约 280px 空白；单选组在 1440/1920 折成 2+1；EmptyState 的 18vh 顶距把空态推到视口底部，说明文字没有入镜。 |
| m8 | `kit-content-1440-*`、`kit-content-1920-*`；`kit-1280-*` | 内容区右缘滚动条；ScrollArea 顶部和底部边缘 | DESIGN.md:95 | 右缘 4px 滑块是 OverlayScrollbar，拍摄时它处于滚动后的激活态，不是原生滚动条。ScrollArea 没有实现 DESIGN.md:95 要求的 16px 上下渐隐：1280 底部步骤条和内容视图顶部标题都是硬切。ScrollArea 属于 `layout`，归任务 06。 |
| m9 | `kit-content-*-light` | ListRow 选中行内的「制作中」标签 | 层次 | 标签底色与选中行底色只差 1.13:1，标签容器消失。可让选中行内的 StatusTag 改用 `--surface-raised` 底。 |
| m10 | `kit-content-*-dark` | 下沉面板 | DESIGN.md:9 token | 暗色下沉面与画布只差 1.03:1，面板边界几乎不可见。这是 token 本身的取值，不属于实现偏差，只记录。 |
| m11 | `kit-content-*-dark` | 系列色 c1 / c6 | 原型 `kit.css:123-133` 公式 | 暗色下 c1 蓝和 c6 青比较接近，但可分辨，并且符合原型色相公式。只记录。 |

## 4. 未拍到的状态（证据缺口，不计入偏差）

这些状态在 12 张图里都没有出现，所以无法判断它们是否符合约束：
- 开关开态（拍摄前测试已把它关掉）
- 键盘焦点环，以及输入框聚焦时的 `--shadow-focus`
- ExpandableSearch 展开到 240px 的状态
- Select 弹出列表和 Dropdown 菜单
- Collapse 展开态
- ListRow 悬停时的操作钮
- EmptyState 说明文字
- 输入框的禁用态和错误态

如果需要核对，可以补拍 1440 亮暗两张：Ctrl+K 展开搜索；Tab 聚焦到输入框；展开 Dropdown；展开 Collapse；把开关重新打开。

## 5. 结论摘要

- **已核对的内容**：12 张截图逐张核对，覆盖三档宽度与亮暗主题。画布、下沉面、抬起面的取值都与 DESIGN.md token 一致；中文字重清楚，数字等宽。
- **已通过的约束**：
  - 按钮、图标按钮、分段选择器的尺寸梯度和同心圆角
  - Card 24px 内边距与投影，ListRow 高度不小于 52px，KvRow 标签宽 88px
  - StatusWord 与 StatusTag 分级使用，StatusTag 为 6px 圆角
  - 下沉面小字对比度（亮 7.64:1，暗 8.72:1）
  - 状态标签与状态词的 AA 对比度
  - 系列色可分辨
- **未结项计数**：
  - blocking：0
  - major：4
    - M1：滑杆读数溢出并被裁
    - M2：流程轨当前底块是全圆角药丸
    - M3：下拉框文字未垂直居中
    - M4：关态和未选中控件的配色与 v8 相反，边界对比度不足
  - minor：11（m1–m11，其中 m1 需要负责人在输入框材质上做取舍）
  - 证据缺口：第 4 节列出的 8 类状态未拍到
- **修复工作量**：4 条 major 都是单文件、几行 CSS 的修复，每条预计 S 级（小于 1 小时）。
- **第 2 轮只看的内容**：修复后的同名 12 张截图，以及 `Slider` / `FlowRail` / `Select` / `Toggle` / `Checkbox` 这 5 个 CSS Module 的 diff。

---

## 第 2 轮复核

**范围**：只核实第 1 轮的 M1–M4 是否修好，以及顺手修改的 m3（Stepper）是否引入新问题。不重新审计，不复审其他 minor。

**依据**：
- 修复后重新拍摄的同名 12 张截图（`shots/` 下，时间戳 16:27）
- `Slider.module.css`、`FlowRail.module.css`、`Select.module.css`、`Toggle.module.css`、`Checkbox.module.css`、`Stepper.module.css` 的现行内容

12 张图都逐张打开，并对关键区域做了裁切和量测，文件在 `/tmp/design-kit05/r2-*.png`。

### M1 滑杆读数溢出：已修复
- **改动**：`.slider{min-width:0}`；`.sliderInput{flex:1;min-width:0;width:0}`；`.sliderReadout{flex:none;white-space:nowrap}`。
- **截图核对**：
  - `kit-1280-light/dark`：「66%」完整可见。读数墨迹右缘在 x=1205，与上方输入列右缘（约 1206）对齐，不再越出卡片。
  - `kit-1440-*`：读数右缘 x=1333，对齐值列右缘 1334。
  - `kit-1920-*`：读数右缘 x=1571，对齐值列右缘约 1574。
- **结论**：三档宽度、亮暗主题都没有裁切。轨道在 1280 下缩到约 107px，仍可操作。没有新问题。

### M2 流程轨当前项药丸形：已修复
- **改动**：`.rail .indicator{border-radius:var(--radius-tag)}`；`.step` 内边距改为 `2px 8px`。
- **截图核对**：`kit-1440-light/dark` 中「画风」底块现为 y 682–704（约 23px 高），宽约 46px。逐行掩码显示圆角只占约 3 行，形状是小圆角标签，不再是半高圆角药丸。
- **对照**：与同屏 SegmentedTabs 的激活项和 StatusTag 圆角一致，符合 DESIGN.md:19 和「禁止 radius-full 文字药丸」。字与底块左右各留约 8px。
- **结论**：6 张控件视图表现一致，没有新问题。

### M3 下拉框文字没有垂直居中：已修复
- **改动**：`.select` 与 `.compactSelect` 改为 `display:inline-flex; align-items:center; justify-content:space-between; line-height:normal`。
- **截图核对**：
  - `kit-1440-light`：「文风预设」下拉框外框 y 211–246，字形 y 223–235；同行 TextInput 外框 y 211–246，字形 y 223–235。两者完全一致，第 1 轮的 2px 外框错位也消失了。
  - `kit-1280-light` 与 `kit-1440-dark`：量测结果相同。
  - 紧凑下拉框「4K」：外框 y 267–299，字形 y 278–287，字形中心与框中心相差不到 1px。
- **对照**：与 0.2.0 基线 `settings-light/dark.png` 的下拉框一致。
- **结论**：没有新问题。

### M4 关态和未选中控件配色与 v8 相反、对比度不足：已修复
- **改动**：开关关态轨道改为 `--color-outline`，滑块改为 `--surface-raised`，去掉投影；未选中复选框和单选框的描边改为 `--color-outline`。
- **截图核对**（`kit-1440-*`）：

| 主题 | 开关关态轨道对卡片 | 开关滑块对轨道 | 未选中复选框描边 | 未选中单选框描边 |
|---|---|---|---|---|
| 亮色 | 中灰轨道 `#686d79` 对白卡，5.18:1 | 白色滑块，5.18:1 | 5.18:1 | 5.11:1 |
| 暗色 | 灰轨道 `#8c8b84` 对 `#18181c`，5.18:1 | 深色滑块，5.18:1 | 5.18:1 | 5.04:1 |

- **对照**：明暗关系与 v8 `settings-1440-light/dark.png` 的「提示音」关态一致。所有边界都达到 3:1 以上。
- **其他视口**：1280、1920 截图目视一致。选中态（黑底白勾 / 暗色反相）没有变化。
- **结论**：没有新问题。

### m3 Stepper（顺手修改，只检查是否引入新问题）
- **改动**：未到达步骤改为 `--surface-sunken` 底加 `--hairline-strong` 描边。
- **截图核对**：`kit-1440-light/dark` 中 2–4 步在亮暗下都显示为清楚的描边块，亮暗表现已经一致；数字和文字可读，没有折行或截断。
- **说明**：描边对画布约 1.4:1。这是装饰性分组边界，步骤靠文字识别，不构成新缺陷。

### 修复引入的新缺陷
无。内容与表面视图 6 张（`kit-content-*`）不涉及本轮改动，目视与第 1 轮一致，没有回归。

### 第 2 轮计数
- **blocking**：0
- **major**：0。M1–M4 均已在截图中确认修复；修复本身没有引入新的 blocking 或 major。
- **minor**：沿用第 1 轮 m1、m2、m4–m11，本轮不复审。m3 已随 Stepper 修改处理。m1（输入框材质沿用 D-02 还是改用 v8 的白色抬起底）仍待负责人决定。
- **证据缺口**：第 1 轮第 4 节列出的未拍摄状态仍未补拍，本轮不处理。
