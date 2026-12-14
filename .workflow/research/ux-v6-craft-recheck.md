# v6 工艺复查：对照上次工艺评审与 16 项检查表（2026-12-12）

范围：`shots-v6/` 全部 128 张截图，共 64 屏。每屏都有亮色和暗色的 1400×900 截图，其中 7 屏另有 1100×800 截图：`studio`、`session-writer`、`session-producer`、`review-outline`、`script`、`script-with-conflict`、`bible`。依据是上次的 `ux-v6-craft-review.md`（B1–B2、M1–M12、m1–m17）和 `ux-craft-v6.md` 第 4 节的 16 项检查表。下面的结论都来自我亲自打开截图并逐条核对，没有采用构建者的自评。颜色和尺寸由截图取色、量像素得出，样式来源取自原型 `agent-crew-prototype-v6.html` 第 45–67 行新增的覆盖块，以及 `packages/ui/src/components/Form.module.css`、`tokens.css`。

## 结论

上次提出的 30 条问题：**修复 23 条，部分修复 7 条，未修复 0 条，回退 0 条**。不过 M2 的修复在播放器控件条上引入了一处回退，单列为下文的 N1。

两条阻断都已解决。剧本页在 1100 宽下，场次选择器完整显示；导出页的「包含原文」已换成 0.2.0 Toggle。选中态、状态卡、看板连续列表、勾标、错误区按钮、成员浮层这几处主要问题也都按建议落地了。

本轮修改引入了 15 处新问题（N1–N15），其中 4 处属于主要问题：

1. **N1（主要，回退）** 试玩控件条的场次选择器坏了：`play` 中下拉箭头脱离了选择框；`play-panel` 和 `review-play` 中箭头不见了，文字顶到框的右边缘。
2. **N2（主要）** 换成 Form `.select` 以后，同一张表单里的文本框和下拉框尺寸、底色、宽度都不一样：文本框高 36px、白底、宽 181px；下拉框高 42px、`--white-60` 底、宽 264px。
3. **N5（主要）** 同一状态的颜色不一致：「需要处理」（出错）在页头和队列里是灰色，「待确认」反而是红色，严重程度倒置；同一屏还会把「需要处理」说两次。
4. **N7（主要）** `review-redraw` 是新增屏，审阅对象只有两行纯文字，主区 60% 是空白。

逐屏判定：**达标 52 屏 · 接近 9 屏 · 不达标 3 屏**。不达标的 3 屏都只是 N1 一个原因：`play`、`play-panel`、`review-play`。上次的结果是达标 22、接近 34、不达标 2，共 58 屏。本轮的 64 屏中有 6 屏是新增的：`install-multiple`、`review-redraw`、`review-outline-1100`、`script-with-conflict`、`script-with-conflict-1100`、`studio-model-idle`。

剩下的修改合计约半天，除 N7 外都是 S 级。全部做完后，我预计 64 屏都可以达标。

---

## 1. 上次问题逐条状态

| 编号 | 状态 | 核对证据（截图） | 剩余问题与改法 |
|---|---|---|---|
| B1 场次选择器裁切 | **已修复** | `script-1100-light/dark`：「第 4 章 · 第 3 场 · 潮声停了一瞬」完整显示，有 lucide 箭头；版本记录已收进 `⋯` | — |
| B2 导出开关画坏 | **已修复** | `export-*`：40×23 Toggle 右对齐，左侧「包含原文 / 默认不含原作原文及原书插图」 | — |
| M1 选中态两套语言 | **已修复** | 导航、成员行、Tabs、设定集分区、审阅步骤的选中项都是 `--color-surface-container-highest` 加 inset hairline；侧栏里白色的只剩状态卡（`studio-interrupted-light`） | 带来一个副作用，见 N4 |
| M2 原生下拉框 | **部分修复** | 表单和紧凑页头的下拉框都改成了自绘选择器，带 lucide 箭头：`welcome`、`import`、`settings`、`work-settings`、`script`、`bible-1100` | 试玩控件条坏了（N1）；文本框和下拉框不同规格（N2） |
| M3 状态卡与停止各两处 | **部分修复** | 状态卡尾部统一为 `›`，整卡打开队列；页头「立即停止」改用 `circle-stop` 图标；通知只在页头（`studio`、`studio-stopped`） | `studio-interrupted`：页头已标「已停止」，却没有「继续制作」。恢复入口被搬进了面板的「恢复本章制作」（原型 :414、:721），继续操作的位置随面板状态变化。改法：`w.stopped` 时页头总是显示 `▷ 继续制作`（次按钮）；面板只保留会话级的 `继续这次对话`，删掉 `恢复本章制作` |
| M4 看板分页 | **已修复** | `studio`、`studio-long`（251–257 连续）、`review-outline`（01–12 连续，无分页条） | 区块标题吸顶只能从 CSS（:54 `.sticky`）推断，截图里看不出来 |
| M5 孤字与字重 | **已修复** | `studio-1100` 改为「两张候选已交付，/ 选一张试试。」；`chapter` 的「编写演出提示」变成一行；`script` 1400 宽也是一行；`review-illustrations` 中「EPUB」与汉字同为 700 | 带来一个副作用，见 N3 |
| M6 阶段条 | **部分修复** | 未开始段在亮色下是 #cfd4dd，对白底 1.49:1；暗色下是 #45443f，对卡面 1.81:1，都能看到了。跳过段是空心的 | 复用段（`studio` 第 03 行后两段）用 outline 色乘 `.45` 透明度：亮色 #bec0c5，对未开始段 1.2:1；暗色 #4c4c4b，对未开始段 1.1:1。复用和未开始几乎分不出来。改法：`.seg.r{opacity:.7}`，结果亮色 #9a9da5、暗色 #696865，与完成段、未开始段的差都在 1.6–1.8:1 左右。也可以直接让复用段等同完成段：行尾说明「沿用书店背景」已经交代了复用 |
| M7 勾标看不见 | **已修复** | `review-illustrations`、`review-visual`、`bible`、`bible-style`、`bible-locations`，亮暗两色都有 2px 画布色外圈，夜景上能看清 | — |
| M8 等待门禁时主区无操作 | **已修复** | `studio-waiting`：「目录 · 第 1 版 · 待确认」行尾有 sm 主按钮「↗ 去审阅」，会话里只剩文字 | — |
| M9 七个按钮 | **已修复** | `chapter-error`：重试这张图（主）、选用已有候选、用占位图继续，再加「更多处理」 | 小瑕疵见 N12 |
| M10 队列 Chip 不对齐 | **已修复** | `queue`：Chip 右缘都在 x1188 | Chip 的颜色问题见 N5 |
| M11 单选卡过重 | **已修复** | `work-settings`、`work-adaptation`：选中卡是 1px 墨色内描边，暗色是 1px 纸白 | — |
| M12 成员卡全屏遮罩 | **已修复** | `member`：360 宽浮层锚定在侧栏右侧，没有遮罩 | — |
| m1 停靠时左右留白不对称 | **已修复** | `studio-prep`：主区内容 x298–958，两侧都是 38px | — |
| m2 上下文 Chip 重复 | **已修复** | `session-producer`、`studio-prep` 不再显示和副标题相同的 Chip | — |
| m3 暗色选中描边过亮 | **已修复** | `review-visual-dark`、`bible-dark` 改为 1.5px | — |
| m4 「继续这次对话」是通栏白块 | **已修复** | `studio-interrupted`：sm 次按钮和文字按钮在同一行，缩进到正文列 | — |
| m5 看板标题列过宽 | **已修复** | 标题列改为 `minmax(140px,220px)`，阶段条从 x655 开始 | — |
| m6 「查看本作用量」居中 | **已修复** | `studio-cost`：左对齐的 sm 文字按钮 | — |
| m7 页标题 y 坐标跳动 | **已修复** | 书库、制作台、审阅、导出、设置的标题都在 y≈134 | — |
| m8 模型错误页 | **已修复** | 6+1 个模型错误屏都采用了信息架构方案：错误卡放在「需要你」，下方保留看板；「其他待处理」与列表间距正常 | 状态说两次的问题见 N5 |
| m9 步骤序号 | **已修复** | `review-*`：「制作台 — ✓ 画风 — [主要角色]」，没有序号，也删掉了「待审 1 项」 | — |
| m10 文本框套卡 | **部分修复** | `work-adaptation` 去掉了外层卡 | 文本框仍是原型自写的样式，右下角露出浏览器原生的缩放手柄；`studio-model-loop` 也一样。并入 N2 处理 |
| m12 切换器头像无名 | **已修复** | `session-switcher`：选中项下方有 2px 短条，头像带 `title` | — |
| m13 剧本当前行黑竖条 | **部分修复** | 黑竖条已去掉 | 新的行底出现了别的问题，见 N6 |
| m14 「替换背景」被拉宽 | **已修复** | `bible-locations`：两个 sm 按钮都是自动宽度 | — |
| m15 CG 列表标题折行 | **部分修复** | `bible-cg`：56×36 缩略图，标题单行省略，第二行写来源 | 原书插图只剩「原书插图 · …」，见 N13 |
| m16 世界关系是裸文字 | **部分修复** | `bible-glossary`：已改为带 hairline 的字段行 | 两段的值列不对齐，见 N10 |
| m17 说明性小字 | **已修复** | `export` 底注、`settings` 模型卡说明、`style-library` 顶部引导句都已删除 | `bible-versions` 右栏出现了新的说明段，见 N14 |

计数：已修复 23（B1、B2、M1、M4、M5、M7–M12、m1–m9、m12、m14、m17）；部分修复 7（M2、M3、M6、m10、m13、m15、m16）；未修复 0；回退 0（M2 的修复引起的回退记为 N1）。

---

## 2. 16 项检查表（本轮）

| # | 项 | 结果 | 说明 |
|---|---|---|---|
| 1 | 字体 | ✓ | Hanken 数字、Manrope 标题与字标；h1–h3 统一为 700，中英文字重一致 |
| 2 | 外壳 | ✓ | — |
| 3 | 层级 | ✓ | — |
| 4 | 页头 | ✓ | 标题 y 坐标统一 |
| 5 | 主操作 | ✓ | 每屏的墨色按钮都 ≤1；`studio-waiting` 只有行内的 sm 主按钮 |
| 6 | 按钮 | ✓ | 例外是 N11：「跟随主视觉」是没有图标的选项按钮 |
| 7 | 字号 | ✓ | — |
| 8 | 卡片 | △ | `bible-versions`、`bible-references`：设定集大框的中栏里又套了带描边的卡（打磨项） |
| 9 | 列表行 | ✓ | 只剩复用段的问题（M6） |
| 10 | 头像 | ✓ | — |
| 11 | 图片 | ✓ | — |
| 12 | 会话 | ✓ | 回复正文的行宽被压窄，见 N3 |
| 13 | 输入框 | ✓ | 指底部的会话输入框；表单控件的问题见 N2 |
| 14 | 暗色 | ✓ | — |
| 15 | 对比度 | ✓ | 下沉面上的次要文字都改用了 variant 色 |
| 16 | 1100 宽 | ✓ | 7 屏都没有横向滚动、没有裁切，页头操作也没有换行；会话面板在 1100 宽下是浮层抽屉 |

---

## 3. 本轮的新问题

### 主要（Major）

**N1 · 试玩控件条的场次选择器坏了（回退）**（修改量 S）

截图：`play-light/dark`、`play-panel-light/dark`、`review-play-light/dark`。

- `play`：选择框大约在 x350–560，箭头却在 x≈670，离开框约 110px，看起来是个孤立的符号。
- `play-panel`、`review-play`：箭头完全看不见，「雾里的来客」的「客」字贴着框的右边缘。

原因：原型里 `.sty-ctl .compactSelectShell` 有两条规则，`{min-width:0;flex:1}` 和 `{flex-basis:100%}`，使外壳和里面的 select 宽度不一致。剧本页用的是 `.script-body .compactSelectShell{min-width:200px;max-width:280px;flex:1}`，显示正常。

改法：删掉上面两条规则，换成

```css
.sty-ctl .compactSelectShell{flex:0 1 280px;min-width:200px}
.sty-ctl .compactSelect{width:100%}
```

验收：三屏亮暗共 6 张截图里，箭头都在框内、距右边缘 9px；文字过长时在箭头前用省略号截断。

**N2 · 表单控件两套规格**（修改量 S–M）

截图：`import-light`、`work-settings-light`、`work-adaptation-light`、`studio-model-loop-*`。

现状（实测）：

| 控件 | 高 | 底色 | 描边 | 宽（`work-settings`） |
|---|---|---|---|---|
| 文本框（原型自写 `.field`） | 36px | #fff | `--glass-border`，取色 #ededed | 181px |
| 下拉框（Form `.select`） | 42px | `--white-60`，取色 #f7f8f9 | `--hairline-strong`，取色 #d7d8d9 | 264px |

`import` 的六个字段在两种规格之间交替：「作品名」「工程位置」是白色细框，其余是灰色高框。`work-settings` 右列的控件左缘也参差不齐。文本域 `work-adaptation`、`studio-model-loop` 右下角露出浏览器原生的缩放手柄。

改法：

- 表单里的文本框改用 0.2.0 Form 的 `.input`：`padding:10px 14px; border:1px solid var(--hairline-strong); border-radius:var(--radius-control); background:var(--white-60); font-size:14px`。它和 `.select` 同高同底。
- 文本域改用 Form 的 `.textarea`，并加上 `resize:none; field-sizing:content; min-height:96px`。
- 设置类的右对齐行统一为 `.fieldrow>.input, .fieldrow>.selectShell {width:min(264px,100%); justify-self:end}`。
- 原型自写的 `.field` 只留给会话输入框（规格 2.9），以及侧栏、设定集里的搜索框。

**N5 · 状态颜色不统一，同一状态在同一屏说两次**（修改量 S）

截图：`queue`、`studio-error`、`studio-model`、`chapter-error`。

- `queue`：「远潮 · 需要处理」（出错）是灰色中性 Chip，「山茶落雪 · 待确认」却是红色，出错看起来比待确认还轻。
- `studio-error`、`studio-model`、`chapter-error`：页头标题后的「需要处理」是灰色；`studio-model` 错误卡右上角、`chapter-error` 场次标题后又各有一个红色的「需要处理」。

改法：

- 全应用只用一套状态色：
  - 「需要处理 / 出错」：`--color-error-container` 底，`--color-on-error-container` 字，Chip 前加 12px `CircleAlert`（即 `.tag.alert` 加图标）。
  - 「待确认」：同样的底色，不加图标。
  - 「制作中 / 排队中 / 已停止 / 已完成」：中性底。
- 同一状态在一屏里只说一次：
  - 页头 Chip 改用上面的出错色。
  - 删掉 `studio-model*` 错误卡右上角的 Chip。
  - 删掉 `chapter-error` 场次标题后的 Chip。

**N7 · `review-redraw`（更改画面）的审阅对象没有分量**（修改量 M，属于判断）

现状：主区只有一张小卡，里面两行纯文字「原方案 · 浪头打碎船窗的近景 / 新方案 · 雾中摇晃的渡船远景」，加一行说明，下方约 60% 是空白。这一屏审阅的是一次构图变更，主区却看不到原来的画面。

改法：主体改成左右两栏，中间放 `ArrowRight 16`。

- 左栏：当前（未通过审核的）候选图，中图档，16:9，宽 300，`--radius-inset`，加内描边。图下写「原方案」（12/500 `--color-outline`），再写方案文字（14/400）。
- 右栏：只放文字，「新方案」（12/500）加方案文字（16/600），是整屏最重的元素。
- 「仅重画这一张…」移到页头眉题右侧的元信息里（「第 4 版 · 1 次图片请求」）。

如果所有者认为这一屏只需要确认文字，至少把两行做成 2.8 节的差异样式：「原」行用 `--color-surface-container` 底，「新」行用 `--color-success-container` 底，行间距 4。

### 次要（Minor）

- **N3 · 会话回复被 `text-wrap: balance` 压成半宽**（`review-play`、`review-visual`、`studio-prep`、`session-writer` 的差异块）。
  - 例：`review-play` 回复的正文列可用约 320px，实际只用了 154px（x1051–1205），读成三行短句；差异块文字在 x1280 就换行，块本身却宽到 x1358。
  - 改法：原型第 48 行的 balance 规则里去掉 `.reply>div>div`、`.act .diff`、`.bubble`，这三处只保留第 47 行的 `pretty`；`.card p`、`.notice p`、`.empty p` 继续用 balance。
- **N4 · 侧栏同时有两个选中项**（`studio-waiting`、`review-*`、`session-long`、`session-switcher`、`studio-cost`、`review-redraw`、`member`）。
  - 「制作台」导航和正在打开会话的成员行用了同一种实心选中底，上下两块分量相同，读不出哪个是「当前页」。
  - 改法：成员行只表示「右侧面板正在显示谁」，改成 `.role[aria-current=true]{background:transparent; box-shadow:inset 0 0 0 1px var(--hairline-strong)}`，只描边；实心底只留给导航。
- **N6 · 剧本行的底色**（`script-light/dark`，`script-1100` 有一半症状）。
  - `.sty-lines{max-width:68ch}` 让行底止于 x840，而上方横幅和内容列到 x958，右侧差了 118px。
  - 「阿雾」行（当前行）和「顾潮」行（未保存行）的整行底色相同。「顾潮」行内还有一块 `--accent-wash` 字段底，形成两层框。
  - 改法：`.sty-lines{max-width:none}`，加上 `.sty-line.dirty:not(.cur){background:none}`。未保存只由行内字段底和 caption 里的「未保存 · 1 处」表达。
- **N8 · `bible-locations` 同一句话出现两次**：标题下的副标题「渡船停靠的长堤，雾里最先听见桨声的地方。」和下方「说明」字段一字不差。删掉副标题，保留字段行。
- **N9 · `bible`、`bible-1100` 的表情列错行**：「回眸」下的「待更新」Chip 把它的「重绘」按钮挤到 y324，前两张在 y299。把 Chip 移到图片说明那一行（「回眸」右侧，11/500），三个按钮回到同一条基线。
- **N10 · `bible-glossary` 两段的值列不对齐**：「术语」的值从 x670 开始，「世界关系」从 x657 开始；「沈默 · 潮声书店」与「经营」之间只有 12px。两段统一为 `grid-template-columns:112px 1fr`。
- **N11 · `work-settings` 的「作品主色」**。
  - 「跟随主视觉」的选中态是按钮外再套一圈 2px 墨色描边，读起来像焦点环。
  - 色板在暗色下变了色相：墨/灰/绿/砖红变成了纸白/灰/浅绿/浅橙。作品主色是作品数据，不应该随界面主题变化。
  - 改法：选中的色块和选项都用 `box-shadow:0 0 0 2px var(--surface-raised), 0 0 0 3.5px var(--color-primary)`，与头像工作环同一种语言；色块颜色固定写成字面值（和角色头像图片一样，作为内容豁免）。
- **N12 · `chapter-error`**：「∨ 更多处理」的箭头在文字前面。改成 `更多处理 ∨`，`ChevronDown 12` 放在文字后。
- **N13 · `bible-cg` 原书插图条目**：标题被截成「原书插图 · …」，同一行又有「原书」Chip，第二行还写着「原书插图」，来源说了三遍。改成：标题「第 1 章 · 雾港码头」，第二行「原书插图」，删掉 Chip。
- **N14 · `bible-versions` 右栏的「说明」段**是说明性小字，违反规格。删除这一段，把这句话放进「恢复此版」按钮的 tooltip。
- **N15 · `work-usage` 标题后的「雾港夜色」Chip**和眉题「雾港夜色 · 灯塔卷」重复，删掉 Chip。

还有一处可做可不做：`bible-versions` 的「待处理 · 3」和 `bible-references` 的选段卡都是卡套卡（检查表第 8 项）。中栏本身已经是白底，可以去掉这两处的外描边和阴影，只保留行间 hairline。

---

## 4. 逐屏判定

判定标准：

- **达标**：只剩打磨项。
- **接近**：有一条所有者第一眼会注意到的主要问题。
- **不达标**：有控件坏掉。

没有单独写出暗色或 1100 宽的屏，表示与亮色同一等级。

| 屏 | 判定 | 本轮问题 |
|---|---|---|
| studio | 达标 | M6 复用段 |
| studio-1100 | 达标 | — |
| studio-prep | 达标 | N3 |
| studio-waiting | 达标 | N4 |
| studio-long | 达标 | — |
| studio-error | 接近 | N5（页头「需要处理」是灰色） |
| studio-interrupted | 接近 | M3 部分修复（页头没有「继续制作」） |
| studio-stopped | 达标 | — |
| studio-cost | 达标 | N4 |
| studio-model | 接近 | N5（页头和卡里重复说「需要处理」） |
| studio-model-loop | 达标 | N2（文本域缩放手柄） |
| studio-model-config / -capability / -network / -output / -idle | 达标 | — |
| session-writer | 达标 | N3（差异块） |
| session-producer | 达标 | — |
| session-long | 达标 | N4 |
| session-switcher | 达标 | N4 |
| session-writer-1100 | 达标 | — |
| session-producer-1100 | 达标 | — |
| review-outline | 达标 | N4 |
| review-outline-1100 | 达标 | — |
| review-illustrations | 达标 | — |
| review-visual | 达标 | N3 |
| review-characters | 达标 | — |
| review-play | **不达标** | N1（选择框没有箭头，文字贴边）、N3 |
| review-redraw | 接近 | N7 |
| chapter | 达标 | — |
| chapter-error | 接近 | N5（「需要处理」说了两次，颜色还不同）、N12 |
| script | 接近 | N6（两行底色、行底止于 x840） |
| script-1100 | 达标 | N6（只有双层框） |
| script-with-conflict | 达标 | N6（行底宽度） |
| script-with-conflict-1100 | 达标 | — |
| bible | 达标 | N9 |
| bible-1100 | 达标 | N9 |
| bible-locations | 达标 | N8 |
| bible-cg | 达标 | N13 |
| bible-style | 达标 | — |
| bible-glossary | 达标 | N10 |
| bible-references | 达标 | 卡套卡（打磨） |
| bible-versions | 达标 | N14、卡套卡 |
| library | 达标 | — |
| library-first-run | 达标 | — |
| welcome | 达标 | — |
| import | 接近 | N2（两种字段交替） |
| install | 达标 | — |
| install-multiple | 达标 | — |
| export | 达标 | — |
| queue | 接近 | N5（出错为灰，待确认为红） |
| notifications | 达标 | — |
| series | 达标 | — |
| settings | 达标 | — |
| work-settings | 接近 | N2、N11 |
| work-adaptation | 达标 | N2（文本域缩放手柄） |
| usage | 达标 | — |
| work-usage | 达标 | N15 |
| style-library | 达标 | — |
| work-style-library | 达标 | — |
| play | **不达标** | N1（箭头脱离选择框约 110px） |
| play-panel | **不达标** | N1（选择框没有箭头） |
| player-package | 达标 | — |
| member | 达标 | N4 |

统计：达标 52 · 接近 9 · 不达标 3。

---

## 5. 修复顺序与修改量

1. N1 播放器选择器：两行 CSS，修改量 S。修完 3 屏从不达标变为达标。
2. N2 表单控件统一为 Form `.input`、`.select`、`.textarea`：修改量 S–M。
3. N5 状态色和「只说一次」：修改量 S。
4. M3 的余项：`studio-interrupted` 页头总是显示「继续制作」，面板删掉「恢复本章制作」。修改量 S。
5. N7 更改画面主体改为图文对照：修改量 M。
6. N6 剧本行宽，以及 N3 balance 范围：两条 CSS，修改量 S。
7. 其余打磨项：N4、N8–N15、M6 复用段 `.seg.r{opacity:.7}`，合计约 1h。

合计约半天。第 1–4 项和第 6 项做完后，9 屏「接近」里有 8 屏变为达标，剩下的 `review-redraw` 等 N7。

## 6. 需要所有者确认的判断

- **N4**：成员行选中改为只描边，是我的判断。依据是「当前页」只能有一个实心指示，成员行表示的是右侧面板的状态。如果所有者希望成员行与导航同权，就保留现状，但要接受侧栏常常有两块同样的选中底。
- **N7**：更改画面要展示原图，前提是失败的候选图在数据上可用。如果该次尝试根本没有产出图片，就用差异行样式的文字方案。
- **M6 复用段**：有两个方案。一是保留独立的复用段，用 `.7` 透明度；二是并入完成段，靠行尾说明交代复用，这个方案界面更少一种状态。两者都可行，我默认用前者，以保留 tooltip 入口。
