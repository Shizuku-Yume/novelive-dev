# 视觉设定工作台(task 08)设计复核 R2 — design-advisor,2026-12-07

复核重截图(45 PNG),逐项确认 R1 的 M1/M2/M3 与 minors 的修复,并检查新状态(画风库来源+补充、带计数的重开警示、锁定卡、宽参考 slot、窄宽度网格、浅色)。像素级测量用于截断与对齐判断。

## R1 发现修复确认

**M1(定稿卡没有锁定态)— 已修复。**
`char-final-dark-1440x900-agent-closed/open.png`、`char-final-after-start-dark-1440x900-agent-closed.png`、`char-final-light-1440x900-agent-open.png`、`char-final-light-1920x1080-agent-closed.png`:发色/瞳色/服装渲染为「标签小字 + 值」的定义式纯文本,性别/年龄段(女 / 少年)去掉了 chevron 和控件形态,空字段显示「—」。锁定感清晰,整卡可读为只读。✔

**M2(参考图 caption 截断/不对齐)— 已修复。**
像素测量 `char-final-after-start-dark-1440x900-agent-closed.png`:全身 caption x546–684 收在缩略图 x545–708 内、左缘对齐;脸部 caption x742–849 收在缩略图 x741–860 内、左缘对齐。均用省略号结尾,不再有切半个字的硬截断。✔

**M3(窄宽度候选格按钮竖排)— 已修复。**
`style-textonly-dark-1440x900-agent-open.png`、`style-textonly-light-1440x900-agent-open.png`:格内操作按钮水平排列不再逐字折行,网格节奏稳定,同行格高一致。✔

**m1(页头标题与 eyebrow 重复)— 已修复。** 各截图页头标题现为「视觉设定」,eyebrow 保留「雾港双人舞 · 第 1 卷 · 视觉设定」,作品名不再重复。✔
**m2(只读空字段「未填写」输入框)— 已修复。** 空字段显示「—」(`char-final-after-start` 外貌、`char-final-light-1920x1080` 外貌)。✔
**m4(版本历史「恢复这一版」居中)— 已修复。** 像素测量 `version-history-dark-1440x900-agent-closed.png`:label x1063–1137 居中于缩略图 x1041–1160(中心均约 1100)。✔

**m3(1920 参考图偏小)与 m5(「去制作页」链接样式)— 部分/未变,见下方 minors。**

## 本轮新发现

### Blocking
无。

### Major
无新增 major。下面 M-a 介于 major/minor 之间,按「真实清晰度缺陷但范围单一」归入 minor 上沿,由维护者定夺。

### Minor

**n1. 本作补充 textarea 草稿态没有可见字段标签,且与只读画风描述盒子视觉几乎相同**
`style-library-dark-1440x900-agent-closed/open.png`、`style-library-light-1440x900-agent-open.png`、`style-library-light-1920x1080-agent-closed.png`、`style-library-dark-1920x1080-agent-closed.png`。
「画风描述」只读框与下方的本作补充 textarea 都是带边框的盒子、底色接近,两者之间只隔一行「在画风库中编辑」链接。补充框只有 placeholder/aria-label(代码 `StyleCard.tsx:243-256`),没有渲染出的「本作补充」字段标签——创作者难以一眼分辨哪个能改、这个空框是干什么的;定稿态则有「本作补充:xxx」明文(`style-library-final-dark-1440x900-agent-closed.png`),草稿态反而没有。另外只读描述框仍是 `Card.descriptionReadonly` 的输入式外观,与可编辑框同形,弱化了「这段在库里改、那段在这儿改」的界限。
修复方向:`StyleCard.tsx` 在 `.supplement` 内 textarea 上方加 `<SectionLabel>本作补充</SectionLabel>`(与「画风描述」「参考图」一致的标签层级);`descriptionReadonly` 去边框/底、改为说明性段落或加 lock/库来源标记,让只读与可编辑不再同形。

**n2. 窄宽度下纯文字告警 banner 文字被挤压成竖条、断词别扭**
`style-textonly-light-1440x900-agent-open.png`(对比深色同状态 `style-textonly-dark-1440x900-agent-open.png` 略好但仍偏窄)。banner 右侧两个操作按钮(「选插图重跑」类 + 次要)占掉大量行宽后,左侧说明文字列被压成窄条,「没有参考/图,画风会/偏 AI 默认」逐行断在词中间,可读性差。
修复方向:banner 在窄宽度让操作按钮换到文字下方一行(flex-wrap,按钮行右对齐),或缩短按钮文案/收窄按钮 padding,保证文字列最小宽度。

**n3. 空槽位「没有参考图」与下方「还没有参考图」语义重复**
`char-final-light-1920x1080-agent-closed.png`(1920 布局):虚线空槽内已有「没有参考图」图标+文字,槽外下方又一行 caption「还没有参考图」。两处说同一件事,且措辞不一致(「没有」/「还没有」)。
修复方向:`CharacterReferences.tsx` 空槽 caption 与槽内占位取其一;若都要,统一措辞(建议槽内放操作引导如「上传全身参考」,槽外一行说明状态)。

**n4(原 m3 残余). 1920 宽屏参考图仍偏小、卡右半留白大**
`char-final-dark-1920x1080-agent-closed.png`、`char-final-light-1920x1080-agent-closed.png`:卡片已放宽铺满中列,但参考图仍是小缩略图聚集在左半,右半大面积空白;「图片是主角」在大屏仍不充分。较 R1 有改善(slot 横排、卡片变宽),仍属优化空间,不阻塞。

**n5(原 m5 未变). 页头「去制作页」仍是 underline 文字链接**
`char-final-after-start-dark-1440x900-agent-closed.png` 等:与玻璃 chrome 语言略不协调。建议改悬停提亮文字按钮。很轻微。

**n6. 对话框 scrim 使用 backdrop-filter 模糊,与 DESIGN.md 字面约定相抵(全局组件问题,非本工作台引入)**
`dialog-reopen-dark-1440x900-agent-closed.png`、`dialog-reopen-stale-dark-1440x900-agent-closed.png`、`dialog-start-confirm-*.png`:弹窗背后内容明显模糊。`Modal.module.css:17` `.scrim` 设了 `backdrop-filter: blur(4px)`。DESIGN.md 规定实底 chrome(含弹窗、抽屉)不用 backdrop-filter。弹窗 scrim 严格说属于「叠在画面上的浮层」,是否算豁免存在解释空间;且这是全局 Modal 组件、影响面超出本工作台。仅作记录,供维护者裁决是否按字面收紧。注意 `Extended.module.css:291` 注释明确「不透明暗色表面不用 backdrop-filter(纯浪费 GPU)」,项目内部对此已有自觉。

## 做得好(一句话)

修复轮质量高:锁定卡的定义式只读排版、参考 caption 的精确对齐与省略、窄宽度网格的稳定性、画风库来源的来源标记(「你的选择 · 画风库(harbor-noir)」)与「在画风库中编辑」链接、带计数的重开警示(「已用它画好的 1 张图会标为过期」)、空态的「画风定稿后开始画造型候选 + 去定稿画风」引导,都准确落到了研究意图上。

## 结论

**无 blocking/major 存留。** 剩余为 minor:n1(补充框无标签+只读/可编辑同形,建议优先)、n2(告警 banner 窄宽度断词)、n3(空槽重复文案)、n4(宽屏参考图偏小)、n5(链接样式)、n6(全局 scrim 模糊,待裁决)。
