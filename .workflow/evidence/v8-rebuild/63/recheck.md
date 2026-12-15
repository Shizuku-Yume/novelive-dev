# Task 63 独立设计复检报告（对照 Task 33 `independent-review.md`）

## 结论

**所有 blocking / major 项是否全部关闭：否（No）**

- **原始 11 项问题（R1–R11）中，10 项已完全关闭（R1–R8、R10–R11），1 项为部分关闭（R9）**；整体视觉工艺、状态术语一致性、制作队列主卡层级、会话原语与滚动条避让已有大幅提升。
- **尚未放行的唯一阻断/主要原因**：R9 将附件预览由 `Dialog` 切换为 `ImageLightbox` 后，`ZoomImage.module.css:74` 写死 `inset: 0`（未按 `DESIGN.md:37` 让开 36px `--titlebar-height`），导致深色 `--stage-scrim` 垫在亮色窗口按钮（`--color-on-surface-variant: #4a4e57`）正下方，右上角最小化/最大化/关闭按钮对比度跌至 **1.05:1**、肉眼几乎不可见（**major** 新回归，2 行 CSS 可修）。
- **另需注意**：
  1. R8 引入的 `<Details summary="查看明细">` 在 `<Banner kind="warning">` 内沿用 `--color-outline`，暗色实算对比度 **3.74:1**、亮色 **4.49:1**，均低于 WCAG AA 4.5:1（**minor** 新问题，2 行 CSS 可修）。
  2. 本轮 `.workflow/evidence/v8-rebuild/63/shots/` 共实拍 19 屏 × 6 变体（114 张 PNG，已逐张在 1280 / 1440 / 1920 × light / dark 全部核验），但**缺少 `studio-crew-*` 与 `project-chat-*` 两屏截图**（R1 在非 `/studio` 路由的去常亮已由全部 5 组 `queue*` 实拍与 `Crew.tsx` 源码交叉确认，书库路由两屏为 `[INFERENCE]`）。
  3. `player-chat*` 在真实 T3 播放器舞台上的补拍按约定延后至播放器任务，本轮仅核验布局且不计入未关闭项。

---

## 原审问题（R1–R11）逐项复检表

| 编号 | 原严重度 | 子项与检查要点 | 状态 | 实证截图（均核验 1280 / 1440 / 1920 × light / dark） | 剩余修复（如未关闭） |
| --- | --- | --- | --- | --- | --- |
| **R1** | major | ① 侧栏「制作台」仅在 `/studio` 高亮（非制作台页去常亮）<br>② 成员状态词改 `error` 红字「出错」、`interrupted`「已中断」 | **closed** | ① `queue-*`、`queue-interrupted-*`、`queue-running-*`、`queue-stopped-*`、`queue-waiting-*`（侧栏「制作台」常态透明、`font-weight: 500`）；`studio-*` 正常高亮（注：`studio-crew-*`、`project-chat-*` 未在本轮补拍，`Crew.tsx:20,40-41` 源码确认同源生效 `[INFERENCE]`）<br>② `sessions-error-*`（制片红字「出错」）、`sessions-stopped-*`、`queue-interrupted-*`（「已中断」） | —（建议补拍 `studio-crew` 与 `project-chat` 留档） |
| **R2** | major | ① `VolumeList` 仅 `works.length > 1` 展开子项，单作品卷无冗余药丸<br>② 章节缩略图改 `64×36px` 16:9 横格 `Tile variant="thumb"`（`object-fit: cover`、`--radius-media-thumb`）<br>③ 章节行间补 `1px --hairline` 分隔线 | **closed** | ① `studio-*`、`studio-skip-*`、`studio-preflight-*`、`studio-stopped-*`、`studio-chain-*`<br>② `studio-*`、`studio-chain-*`（01、02 章均为 64×36 横格；01 章为透明底立绘测试素材故居中显蓝块，容器本身确为 `cover`）<br>③ `studio-*`、`studio-chain-*`、`studio-preflight-*`、`studio-skip-*`、`studio-stopped-*` | — |
| **R3** | major | ① 「开始制作 / 继续制作」升为 `variant="primary"`；`!preflight.ok` 时隐藏「开始制作」，停止态仅保唯一主操作<br>② `ProducerDock` 重构为一体式单行 `--surface-sunken` 输入条，面板打开时不塌成裸文字按钮 | **closed** | ① `studio-*`（主色「开始制作」）、`studio-stopped-*`（主色「继续制作」，横幅「前往设置」自动退为次按钮）、`studio-preflight-*`、`studio-skip-*`（隐藏「开始制作」，横幅「前往设置」为唯一主按钮）<br>② `studio-*`、`studio-chain-*`、`sessions-*`、`sessions-error-*`、`sessions-oral-*`、`sessions-stopped-*`、`proposal-*`、`proposal-held-*`、`player-chat-*` | — |
| **R4** | blocking | ① 「引用」左对齐、「重试尾轮」改用紧凑同行布局（消除 356px 通栏白条）<br>② `DecisionCard` 内「补充意见」100% 满宽；`StatusTag` 区分待确认（warning 琥珀）/ 已处理（success 苔绿）<br>③ `MessageList` 悬浮滚动条避让卡片右缘<br>④ 空会话传入成员开场引导语<br>⑤ 顶部报错改 `Banner kind="error"`、副标题去重角色与章号、消除「页面 当前页面」冗余芯片 | **closed** | ① `sessions-oral-*`（「引用」左对齐）、`sessions-error-*`、`sessions-stopped-*`（紧凑同行「执行失败/已中断 + 重试尾轮」）<br>② `sessions-oral-*`、`proposal-*`、`proposal-held-*`<br>③ `sessions-error-*`、`sessions-oral-*`、`proposal-*`、`proposal-held-*`（轨道位于卡片与用户气泡外侧右沟槽）<br>④ `player-chat-*`、`player-chat-max-*`（显示「想怎么调整？」）<br>⑤ `sessions-error-*`（红底圆角 `Banner`）、`player-chat-*` / `player-chat-max-*`（副标题「第二章 雨中的提灯」）、`sessions-oral-*` / `sessions-error-*` / `sessions-stopped-*`（「页面 制作台」或无冗余芯片） | — |
| **R5** | blocking | ① `SessionListItem` 选中态高亮底色 + `1px --hairline` 描边 + 700 字重<br>② `leading` 头像与 `.body` 标题/副标题拆为左右两列；`SwitchList` 去除重复角色前缀<br>③ 返回按钮改 `ChevronLeft`（`‹`） | **closed** | `sessions-{1280,1440,1920}-{light,dark}.png`（激活项「编剧 · 第二章 雨中的提灯」亮暗均清晰高亮、头像与文字两列对齐、「资料员」副标题为「原文导入与目录核对」、页头返回为 `‹`） | — |
| **R6** | blocking | ① 作品状态与分组改用 `DESIGN.md:104` 规范词（「待确认」「排队中」，禁用「需要处理」「等待制作」作作品状态）<br>② 运行中主卡拆分为独立大封面 + 三层纵排 + 6px 全宽 `ProgressMeter size="md"`<br>③ 排队组头补「拖动调整顺序」、无前置可插队首位 `01` 隐藏「排到下一位」、移除排队行「立即停止」、去重「已停止」副标题 | **closed** | ① `queue-*`（「待确认 · 1」与行状态「待确认」）、`queue-waiting-*`（行状态 12px 纯文字「排队中」）<br>② `queue-running-*`（大封面 + 20px 标题/「制作中」+ 成员头像行 + 全宽 6px 进度条与「已发布 0 / 2 章」+ 右侧「立即停止」）<br>③ `queue-waiting-*`、`queue-stopped-*`、`queue-interrupted-*`（注：`queue-1280-*` 后端阻塞长句在 1280 宽下末字「项。」孤行折行，属轻微文案细节，不阻塞本项） | — |
| **R7** | major | `ChapterChain` 整步卡片可点、删去重复居中「查看会话」、`.step` 左对齐、1280 宽下 6 步单行不折行 | **closed** | `studio-chain-*`、`studio-skip-*`、`sessions-*`、`proposal-*`、`proposal-held-*`、`player-chat-*`（1280 宽下 6 角色单行齐平，出错步红字「出错」） | — |
| **R8** | major | 预检横幅改单行摘要（`N 个职务尚未完成模型配置`）+ `<Details summary="查看明细">` 折叠明细 + 主按钮「前往设置」 | **closed** | `studio-preflight-*`、`studio-skip-*`、`studio-stopped-*`（3 行重复角色墙已消除；折叠文字在警告底上的对比度不足单独列为新 minor 问题） | —（见下文新问题 #2） |
| **R9** | blocking | 移除普通 `Dialog` 标题栏与 0px 直角裸图，改用灯箱 + `ZoomImage`（`cap="default"`、`--radius-media-hero`） | **partly** | `sessions-preview-{1280,1440,1920}-{light,dark}.png`（已改为毛玻璃灯箱 + `ZoomImage`，无模态标题条、有圆角；**但亮色 3 宽下 `.lightbox` 覆顶 `inset: 0` 导致右上角窗口控件对比度跌至 1.05:1 近乎隐身**） | `packages/ui/src/kit/media/ZoomImage.module.css:74` 将 `.lightbox` 的 `inset: 0` 改为 `inset: var(--titlebar-height) 0 0;`；同文件 `:99` 将 `.lightboxClose` 的 `top: calc(var(--titlebar-height) + var(--space-4))` 改为 `top: var(--space-4);`（与 `Modal.module.css:3`、`Drawer.module.css:5` 保持一致）。工作量：**S（<15m）**。 |
| **R10** | major | ① 过滤提案时间线裸内部同步词（「同步更新 / 流程派发」），工具进度行左对齐带 `Check`<br>② `ActionCard` 单图去固定 `220px` 高，消除 16:9 占位图上下黑边与直角<br>③ `NeedGrid` 单卡限宽（`--pane-w-420`）且「返工确认」补摘要 `detail` | **closed** | ① `proposal-*`、`proposal-held-*`（居中系统同步噪音已清除）<br>② `proposal-*`、`proposal-held-*`（「已写入占位图」16:9 完整贴合 `--radius-media-tile` 圆角，零黑边）<br>③ `studio-1920-*`（单卡收束至 420px）、`sessions-oral-*`、`proposal-*`（「返工确认」已显示「打开会话查看提案并确认」） | — |
| **R11** | minor | ① 页头 `context` 卷名与作品名相同时去重<br>② `FlowRail` 末步「连续制作」在全部完成后保持 700 加粗当前态 | **closed** | ① `studio-skip-*`、`sessions-error-*`、`sessions-stopped-*`（仅显示一次「第二卷 海港灯影」）<br>② `studio-*`、`studio-chain-*`（「连续制作」呈 700 加粗无灰勾） | — |

---

## 重做引入的新问题

### 1. [major] `ImageLightbox` 未避让 36px 窗口顶栏，亮色模式下右上角窗口控件几乎不可见

- **影响**：用户点击预览图片附件后，在亮色模式下窗口右上角的最小化 / 最大化 / 关闭按钮（`— □ ×`）视觉上几乎消失，无法直接识别窗口控制区，并违背 `DESIGN.md:37`（「弹窗、抽屉与通知从顶栏下方开始，全屏时顶栏隐藏」）。
- **证据**：
  - 截图：`sessions-preview-1280-light.png`、`sessions-preview-1440-light.png`、`sessions-preview-1920-light.png` 右上角顶栏窗口控件不可辨（对比 `sessions-preview-*-dark.png` 可见白色控件）。
  - 源码：`packages/ui/src/kit/media/ZoomImage.module.css:73-76` 使用 `inset: 0; z-index: 60; background: var(--stage-scrim);`（`rgba(10, 14, 19, 0.72)`）；`packages/ui/src/shell/TitleBar.module.css:3` 为 `z-index: 400`，窗口按钮前景色取 `IconButton.module.css:12` 的 `--color-on-surface-variant`（亮色 `#4a4e57`）。
  - 实算对比度：`rgba(10, 14, 19, 0.72)` 叠加在 `#ffffff` 画布上为 `rgb(79, 81, 85)`，与 `#4a4e57` 的对比度仅 **1.05:1**（即使悬停至 `--color-primary: #16181d` 也仅 **2.29:1**，远低于 3:1 图标下限）。
- **最小修复（S）**：
  - `packages/ui/src/kit/media/ZoomImage.module.css:74`：`inset: 0;` → `inset: var(--titlebar-height) 0 0;`（对齐 `Modal.module.css:3` 与 `Drawer.module.css:5`）。
  - `packages/ui/src/kit/media/ZoomImage.module.css:99`：`top: calc(var(--titlebar-height) + var(--space-4));` → `top: var(--space-4);`。

### 2. [minor] 警告预检横幅内 `<Details summary="查看明细">` 文字对比度低于 WCAG AA

- **影响**：暗色模式（及亮色临界）下预检横幅内的「查看明细」12px 折叠入口偏暗发灰，弱于主文案可读性。
- **证据**：
  - 截图：`studio-preflight-1440-dark.png`、`studio-skip-1440-dark.png`、`studio-stopped-1440-dark.png`（及对应 1280 / 1920 亮暗图）。
  - 源码：`packages/ui/src/kit/feedback/Feedback.module.css:33` 将 `.detailsToggle` 固定为 `color: var(--color-outline)`；嵌套于 `Banner.module.css:15-18` `.bannerWarning`（`background: var(--color-warning-container)`）。
  - 实算对比度：暗色 `#8c8b84` 在 `#3a3123` 上仅 **3.74:1**，亮色 `#686d79` 在 `#f5eedf` 上仅 **4.49:1**，均低于 12px 正文 WCAG AA 4.5:1（若继承 `--color-on-warning-container`，暗色可达 **8.32:1**、亮色 **6.54:1**）。
- **最小修复（S）**：
  - `packages/ui/src/kit/feedback/Feedback.module.css:33`：`color: var(--details-toggle-color, var(--color-outline));`（hover 取 `var(--details-toggle-hover, var(--color-on-surface-variant))`）。
  - `packages/ui/src/kit/feedback/Banner.module.css`：在 `.bannerWarning` / `.bannerError` 内设置 `--details-toggle-color: var(--color-on-warning-container);`（错误横幅对应 `--color-on-error-container`），或直接令 `.detailsToggle` 取 `color: inherit`。

---

## 附注（不计入阻断的观察与待补证截图）

- **测试夹具尺寸观察**：`sessions-preview-*` 中灯箱中央仅呈现一枚 `48×32px` 的蓝色胶囊，成因是 `tests/e2e-v8/sessions.spec.ts:266` 构造了 `48×32` 极小纯色 PNG，叠加 `ZoomImage` `width: auto` 与 `--radius-media-hero`（16px）所致；真实用户截图/立绘不会出现该比例失真，但建议 e2e 夹具改用常见尺寸（如 `640×360`），以便截图有效校验大图限高与圆角观感。
- **缺证截图清单**：
  - `sessions-preview-{1280,1440,1920}-{light,dark}.png`（修复 `ImageLightbox` 顶栏避让后补拍验证）。
  - `studio-crew-{1280,1440,1920}-{light,dark}.png` 与 `project-chat-{1280,1440,1920}-{light,dark}.png`（本轮 `63/shots/` 未生成，用于最终实拍闭环 R1 在书库路由的侧栏态）。
  - `player-chat*` 在真实 T3 播放器舞台上的实拍仍按约定延后至播放器任务验收。
