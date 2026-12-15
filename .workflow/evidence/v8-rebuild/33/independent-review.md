# Task 33 独立设计审查（Studio · Workflow Rail · Needs-You · Queue · Session Panel · Crew）

## 结论

**整体未达到 0.2.0 工艺底线与 v8 原型一致性，存在 3 类阻断项（blocking）与 7 类主要缺陷（major），需在合入定型前优先修复共性原语与特性层布局。**

- **做得好的地方（保持不动）**：亮/暗双主题不透明表面阶梯（`#ffffff` / `#f4f5f7` 与 `#0f0f12` / `#131316` / `#18181c`）层次清晰，未滥用模糊；实测 `--color-outline` 与 `--color-error` 在亮暗下沉面对比度均 ≥ 4.75:1（满足 WCAG AA）；T2 悬浮面板与右侧 392px `ChatPanel` 覆盖架构成立、圆角外无遮罩、未出现系统原生滚动条。
- **最影响观感与任务效率的三大根因**：
  1. **会话原语细节失真（blocking）**：`SessionListItem` 缺失选中态且头像与副标题错列；`MessageList` 纵向 `align-items: stretch` 把「引用」和「重试尾轮」按钮撑成居中/356px 通栏白条；`DecisionCard` 内「补充意见」缩至 56% 宽（实测 184px / 356px）且「待确认/已处理」同色；悬浮滚动条压进卡片内部 7px；附件预览错用带标题栏的普通 `Dialog` 且图片 0px 直角。
  2. **制作队列术语违规与布局退化（blocking）**：作品状态与分组使用了仅限章节的「需要处理」及「等待制作」，违背 `DESIGN.md` 统一状态用词；运行中主卡退化为普通单行、封面仅 48×64px、进度条仅 4px 细线；排队行多出无关「立即停止」且缺少「拖动调整顺序」提示。
  3. **制作台与侧栏结构糙感（major）**：侧栏「制作台」导航项永久常亮（在书库与队列页双高亮）；章节缩略图错用竖版 `<WorkCover>`（实测 `32×63px`）而非 `64×36px` 16:9 横图，且缺章节分隔线；单作品卷仍展开冗余子按钮；页头「开始/继续制作」缺少 `variant="primary"` 主操作层级；预检横幅堆砌 3 行重复角色名单；`ChapterChain` 按钮错位且 1280 宽下孤项折行。

---

## 跨屏共性根因汇总

将多屏同源问题按根因归并，修改对应原语或特性文件即可成片消除：

| 编号 | 严重度 | 根因与证据 | 影响屏幕 | 具体修复方案与改动文件 | 工作量 |
| --- | --- | --- | --- | --- | --- |
| **R1** | **major** | **侧栏「制作台」永久高亮 + 成员状态用词/色阶偏离规范**：`Crew.module.css:26-31` 对 `.heading` 无条件写死 `background: var(--color-surface-container-highest); font-weight: 700`，导致书库、队列页双高亮；`Crew.tsx:26-32,59` 将 `error` 写成灰字「出现错误」、`interrupted` 写成「已停止」，违背 `DESIGN.md:107`（「出错 / 中断」）及原型红字提示。 | `studio-crew`、`project-chat`、`queue`、`queue-interrupted`、`queue-running`、`queue-stopped`、`queue-waiting`、`sessions-error`、`sessions-stopped` | `packages/ui/src/features/studio/Crew.tsx` 读取 `useLocation().pathname === '/studio'` 挂 `data-active` 与 `aria-current="page"`；`Crew.module.css` 改为常态透明、`font-weight: 500`，仅 `[data-active="true"]` 给高亮底与 `700`。`Crew.tsx` 状态词改为 `error: t('出错')`（加 `color: var(--color-error)`）与 `interrupted: t('已中断')`。 | S |
| **R2** | **major** | **制作台三处结构回归（分卷冗余子项 / 竖条章图 / 无行分隔线）**：① `VolumeList.tsx:66-69` 用 `works.length > 0` 展开作品子按钮（原型 `studio.js:27` 为 `> 1`），单作品卷下多出同底色冗余药丸（`studio-skip` 连出两行「第二卷 海港灯影」）；② `Studio.tsx:539-545` 错用 `<WorkCover size="sm">`，实测章节缩略图为 `32×63px` 竖条（原型 `studio.js:105` 为 `64×36px` 16:9 横图）；③ `ChapterNav.module.css:63-67` 章节行间无 `1px --hairline` 分隔线，1920 宽下左右断层。 | `studio`、`studio-chain`、`studio-preflight`、`studio-skip`、`studio-stopped`、`sessions*`、`proposal*`、`player-chat` | `packages/ui/src/kit/data/VolumeList.tsx:67,78` 改为 `item.works.length > 1`；`packages/ui/src/features/studio/Studio.tsx:539-545` 改用 16:9 固定横格（在 `kit/media/Tile` 复用或新增 `64×36px`、`--radius-media-thumb`、`object-fit: cover` 变体）；`packages/ui/src/kit/data/ChapterNav.module.css`（或看板变体 prop）为章节行间补 `border-top: 1px solid var(--hairline)`。 | S–M |
| **R3** | **major** | **制作台缺主 CTA + `ProducerDock` 结构割裂**：① `Studio.tsx:354-370`「开始制作/继续制作」未传 `variant="primary"`，与「重画」平权；且 preflight 阻断时未禁用/隐藏；② `ProducerDock.tsx:35-73` 将头像和会话按钮甩到 `Composer` 卡片外，中间套厚重多行卡片，面板打开时又塌成无边框裸文字按钮（对比原型 `studio-1440-light.png` 一体式单行 `--surface-sunken` 输入条）。 | `studio`、`studio-chain`、`studio-preflight`、`studio-skip`、`studio-stopped`、`sessions-error`、`sessions-oral`、`proposal` | `packages/ui/src/features/studio/Studio.tsx:354` 设 `variant={stop ? 'secondary' : 'primary'}`，且 `!preflight.ok && !stop` 时隐藏或禁用；重构 `packages/ui/src/features/sessions/ProducerDock.tsx` 与 `Sessions.module.css`，将头像、单行输入、会话入口图标与主色发送按钮整合进同一块圆角条（限宽 `--reading-w-820`）。 | M |
| **R4** | **blocking** | **会话消息流 / 决策卡 / 滚动条共性缺陷**：① `MessageList.module.css:19-24` `.row { align-items: stretch }` 使 `Timeline.tsx:331,394-404` 塞入 `slot` 的「引用」「重试尾轮」按钮撑满 356px（分别居中悬空与拉成长白条），未复用 `MessageList` 原生 `.tail` 重试条；② `DecisionCard.module.css:43-49` `.actions` 为横排 flex 且 `Timeline.tsx:130` `.stack` 未设满宽，实测「补充意见」仅 `184px`（卡片 `356px` 的 56%），且未传 `statusTone` 致「待确认」与「已处理」同为灰标签；③ `MessageList` 悬浮滚动条实测绘制在 `x=1402..1405`，压进 `x=1409` 卡片内部 7px；④ `Timeline.tsx:438` 未传 `empty`，新会话整屏空白；⑤ `Sessions.tsx:280` 报错无容器直接贴顶切气泡、`Sessions.tsx:253` 副标题重复职务名、`Draft.tsx:274` 出现「页面 当前页面」。 | `sessions-error`、`sessions-oral`、`sessions-preview`、`sessions-stopped`、`player-chat`、`player-chat-max`、`proposal`、`proposal-held`、`project-chat` | `packages/ui/src/features/sessions/Timeline.tsx`：重试改走 `MessageList` `failed/interrupted + onRetry`（或与状态词同行 `.spread`），「引用」包左对齐行容器，为 `DecisionCard` 按状态传 `statusTone`（待确认 `warning`），传入 `empty` 成员开场语；`Sessions.module.css` 为决策卡 `.stack` 加 `width: 100%; flex: 1 1 100%`；`packages/ui/src/kit/chat/MessageList.module.css:9-11` 给 `.viewport` 增加 `padding-inline-end: var(--space-3)`（并协同收窄 `ChatPanel` 右内边距）避免轨道压卡；`Sessions.tsx:280` 报错改用 `Banner kind="error"`，副标题去掉重复角色前缀；`Draft.tsx:274` 缺省时不发无意义的「当前页面」chip。 | M |
| **R5** | **blocking** | **`SessionListItem` 无选中态高亮 + 头像与副标题错列**：`SessionListItem.module.css:1-3` 将选中底色推给调用方 `<SlidingIndicator>`，而 `SwitchList.tsx` 未挂载，导致激活会话完全不可辨；`SessionListItem.tsx:88-94` 将 `leading` 塞进 `.head`，使 `subtitle` 掉到头像正下方；`Sessions.tsx:240` 返回用了 `ArrowLeft`（`←`）而非 `ChevronLeft`（`‹`）或列表图标切换态。 | `sessions` | `packages/ui/src/kit/chat/SessionListItem.tsx` 与 `SessionListItem.module.css`：将 `leading` 拆为 `.main` 左侧独立 flex 列、右侧 `.body` 纵排标题与副标题；为 `[data-active="true"] .main` 补默认高亮底色（`background: var(--color-surface-container-highest); box-shadow: inset 0 0 0 1px var(--hairline)`）；`SwitchList.tsx:96` 去除副标题重复角色前缀；`Sessions.tsx:240` 改用列表按钮激活态切换或 `ChevronLeft`。 | S |
| **R6** | **blocking** | **制作队列违反统一状态术语 + 主卡布局退化 + 排队行按钮冗余**：① `QueuePage.tsx:73,77,226` 把作品写成「等待制作」「需要处理」，违背 `DESIGN.md:104-105`（作品状态只能用「排队中 / 待确认 / 制作中 / 已停止 / 已完成 / 尚未开始」，「需要处理」仅用于章）；② `QueuePage.tsx:98-190` 运行中主卡复用普通单行布局，封面仅 48×64px、进度条仅 4px、中间拉出大片空白（对比原型 `queue-1440-light.png` 75px 大封面 + 三层纵排 + 6px 全宽进度条）；③ `queue-waiting` 缺组头「拖动调整顺序」提示、首位 `01` 仍出「排到下一位」、排队项多出「立即停止」按钮。 | `queue`、`queue-interrupted`、`queue-running`、`queue-stopped`、`queue-waiting` | `packages/ui/src/features/queue/QueuePage.tsx` 与 `QueuePage.module.css`：修正状态词 `queued: t('排队中')`、`needs_attention: t('待确认')`；将待确认与排队作品合入「等待制作 · N」分组（或保持清晰语义）并在组头右端加「拖动调整顺序」；为 `active` 拆分独立三层主卡布局（`ProgressMeter size="md"`）；排队行移除「立即停止」，无运行中作品且位于首位时隐藏「排到下一位」。 | M |
| **R7** | **major** | **`ChapterChain`「查看会话」错位居中 + 1280 宽孤项换行**：`Studio.module.css:49-54` `.step` 未设 `justify-items: start`，`ChapterChain.tsx:104` 按钮撑满列宽后居中，与左对齐头像/状态呈锯齿错位；`.steps` 最小列宽 96px 导致 6 个角色在 1280 宽下「制片」掉行孤悬（对比原型 `studio-chain-1440-light.png` 整步直接可点，单行齐平）。 | `studio-chain`、`studio-skip`、`proposal`、`proposal-held`、`sessions`、`player-chat` | `packages/ui/src/features/studio/ChapterChain.tsx:89-122` 将每个步骤卡片本身改为 `<button>` 直接进入该步会话，删去每格重复的「查看会话」行；`Studio.module.css:41-54` 为 `.step` 设 `justify-items: start` 并下调最小列宽使 5–6 步在 1280 宽下保持单行。 | S |
| **R8** | **major** | **预检横幅堆砌 3 行重复角色墙**：`Studio.tsx:414-431` 直接把 `formatPreflightSummary(preflight)` 塞进黄色 `<Banner>`，7 个角色名连写 3 遍；未采用原型 `studio-preflight-1440-light.png` 的白卡红标题+主按钮，也未复用仓库已有的折叠摘要 `ModelPreflightBanner`（`usePreflight.tsx:145-167`）。 | `studio-preflight`、`studio-skip`、`studio-stopped` | `packages/ui/src/features/studio/Studio.tsx:414-431` 改为单行摘要（单职务指名带原因，多职务只报数「N 个职务尚未完成模型配置」）+ `<Details summary="查看明细">` 折叠详细清单，按钮用 `variant="primary"`「检查配置」。 | S |
| **R9** | **blocking** | **图片附件预览违反媒体圆角与模态规范**：`Draft.tsx:368-376` + `Sessions.module.css:29-32` 用普通 `Dialog` 框住无圆角（`0px`）、无限高裸 `<img>`，违背 `DESIGN.md:18,63,69`（大图预览圆角 `--radius-media-hero`、限高 `--image-max-h`、`Modal` 仅用于系列选择等中断场景）。 | `sessions-preview` | `packages/ui/src/features/sessions/Draft.tsx:368-376` 改为在 `ChatPanel` 内联预览（参照原型 `sessions.js:163` + `kit.css:167`）或灯箱 + `ZoomImage`（`cap="default"`，`border-radius: var(--radius-media-hero)`，去掉模态标题条）。 | S |
| **R10** | **major** | **提案时间线泄露内部同步词 + `ActionCard` 占位图留黑边 + `NeedGrid` 单卡过度拉伸**：① `proposal`/`proposal-held` 顶部连排 2–3 条居中灰字「同步更新 / 流程派发」（对比原型左对齐「✓ 已核对 3 个场次的素材引用」）；② `ActionCard.module.css:56` 写死 `height: 220px` + `object-fit: contain`，16:9 占位图上下露 20px 深色空边且图像四角直角；③ `NeedGrid` 仅 1 卡时在 1920 宽拉成 1120px 巨幅白条，且「返工确认」缺说明行。 | `proposal`、`proposal-held`、`studio`、`sessions-oral` | `packages/ui/src/features/sessions/Timeline.tsx` 过滤无人类可读文本的纯同步条目，工具进度行改为左对齐带 `Check` 图标；`packages/ui/src/kit/chat/ActionCard.module.css:53-76` 单图模式改 `height: auto; max-height: var(--compare-image-h)` 使图贴合 `--radius-media-tile` 圆角；`Studio.tsx:465` 为返工项补摘要 `detail`；`NeedGrid.module.css:17-20` 限制单卡最大宽度或采用原型 3 列网格避免 1920 单卡拉满 1120px。 | S–M |
| **R11** | **minor** | **上下文标题重复 & FlowRail 全勾无当前步**：`Studio.tsx:326` 未去重致 `studio-skip` 显示「第二卷 海港灯影 · 第二卷 海港灯影」；`studio-1440-light.png` 流程轨全部 5 步皆灰勾无加粗落点。 | `studio-skip`、`studio`、`sessions-error`、`sessions-stopped` | `Studio.tsx:326` 当 `volume?.title === overview.title` 时只显示一次；`Studio.tsx:378-382` 当末步「连续制作」处于当前/已完成阶段时保持加粗态（参照原型 `studio-1440-light.png`）。 | S |

---

## 逐屏审查表

### 1. `studio`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio` · 1280/1440/1920 · light/dark | 章节缩略图错用竖版 `<WorkCover size="sm">`，实测 `32×63px` 细长竖条；章节行间缺少 `1px --hairline` 分隔线（1920 宽下视觉断层）（见 R2） | **major** | `shots-v8/studio-1440-light.png`、`studio-1920-light.png`、`baseline-0.2.0/production-real-light.png` | `packages/ui/src/features/studio/Studio.tsx:539-545` 换为 16:9 `64×36px` 横格缩略图；`packages/ui/src/kit/data/ChapterNav.module.css` 补行间 `border-top: 1px solid var(--hairline)` |
| `studio` · 1280/1440/1920 · light/dark | 左列 `VolumeList` 单作品卷下多出冗余子按钮「雾港夜色」（见 R2）；页头「开始制作」为次按钮缺主 CTA、底部 `ProducerDock` 头像与图标外置显臃肿（见 R3） | **major** | `shots-v8/studio-1440-light.png`、`studio-1440-dark.png` | `packages/ui/src/kit/data/VolumeList.tsx:67` 改 `works.length > 1`；`Studio.tsx:354` 设 `variant="primary"`；`packages/ui/src/features/sessions/ProducerDock.tsx` 改为原型一体式单行条 |
| `studio` · 1920 · light/dark | 「需要你」仅 1 张卡时被 `auto-fit` 撑至整行 `1120px` 宽，右侧大片留白（见 R10）；`FlowRail` 全部 5 步为灰勾、缺少当前步 700 字重落点（见 R11） | **minor** | `shots-v8/studio-1920-light.png` | `packages/ui/src/kit/data/NeedGrid.module.css:17-20` 限制单卡最大宽度或固定三列基准；`Studio.tsx:378-382` 保留当前步加粗 |

### 2. `studio-chain`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio-chain` · 1280/1440/1920 · light/dark | 步骤格内「查看会话」按钮撑满列宽后居中，与左对齐的头像/角色名/状态形成锯齿错位；1280 宽下第 6 项「制片」掉到第二行孤悬（见 R7） | **major** | `shots-v8/studio-chain-1440-light.png`、`studio-chain-1280-dark.png` | `packages/ui/src/features/studio/ChapterChain.tsx:89-122` 改为整步可点按钮、去掉重复的「查看会话」；`Studio.module.css:41-54` 设 `justify-items: start` 并调小最小列宽使单行容纳 |
| `studio-chain` · 1280/1440/1920 · light/dark | 同 `studio` 的 R2（竖条缩略图、无章分隔线、分卷冗余子按钮）与 R3（缺主 CTA、臃肿底栏） | **major** | `shots-v8/studio-chain-1440-light.png` | 同 R2、R3 |

### 3. `studio-crew`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio-crew` · 1280/1440/1920 · light/dark | 当前路由在「书库」，但侧栏「书库」与「制作台」同时呈选中灰底高亮（暗色下尤明显），产生双导航焦点冲突（见 R1） | **major** | `shots-v8/library-1440-light.png`、`studio-1440-dark.png` | `packages/ui/src/features/studio/Crew.tsx:35-44` 与 `Crew.module.css:26-31` 仅在 `pathname === '/studio'` 时渲染 `.heading` 选中底色与 `font-weight: 700` |

### 4. `studio-preflight`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio-preflight` · 1280/1440/1920 · light/dark | 预检横幅为浅黄 `<Banner>` 堆砌 3 行重复 7 角色名单，「前往设置」为弱次按钮；且页头「开始制作」仍处于可点击态（见 R8、R3） | **major** | `shots-v8/studio-preflight-1440-light.png` | `packages/ui/src/features/studio/Studio.tsx:414-431` 改用单行摘要 + `<Details>` 明细（参考 `ModelPreflightBanner`）配 `variant="primary"`「检查配置」，且 `!preflight.ok` 时隐藏/禁用页头「开始制作」 |
| `studio-preflight` · 1280/1440/1920 · light/dark | 沿袭 R2（左列冗余子按钮、无章分隔线）与 R3（底栏松散） | **major** | `shots-v8/studio-preflight-1440-light.png` | 同 R2、R3 |

### 5. `studio-skip`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio-skip` · 1280/1440/1920 · light/dark | 页头上下文重复显示「第二卷 海港灯影 · 第二卷 海港灯影」（见 R11）；左列 `VolumeList` 选中「第二卷 海港灯影」下方紧接一枚一模一样的「第二卷 海港灯影」子按钮（见 R2） | **major** | `shots-v8/studio-1440-light.png` | `Studio.tsx:326` 去重 `overview.title` 与 `volume?.title`；`VolumeList.tsx:67` 仅 `works.length > 1` 展开子项 |
| `studio-skip` · 1280/1440/1920 · light/dark | 沿袭 R8（预检文字墙）、R7（1280 下步骤折行）与 R3（缺主 CTA、底栏松散） | **major** | `shots-v8/studio-chain-1440-light.png` | 同 R8、R7、R3 |

### 6. `studio-stopped`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `studio-stopped` · 1280/1440/1920 · light/dark | 页头最核心恢复操作「继续制作」被渲染成普通白底次按钮，与「重画」同权（原型中为全页唯一深色主按钮）（见 R3） | **major** | `shots-v8/studio-stopped-1440-light.png` | `packages/ui/src/features/studio/Studio.tsx:354-370` 对 `stopped` / 启动态设 `variant="primary"` |
| `studio-stopped` · 1280/1440/1920 · light/dark | 沿袭 R8（预检长名单与停止横幅上下双叠挤占首屏）与 R2（左列冗余子按钮、无章分隔线） | **major** | `shots-v8/studio-stopped-1440-light.png` | 同 R8、R2 |

### 7. `queue`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `queue` · 1280/1440/1920 · light/dark | 分组标题与作品行状态词写作「需要处理」，违反 `DESIGN.md:104-105` 统一状态术语（「需要处理」仅用于章，作品应为「待确认」）（见 R6） | **blocking** | `shots-v8/queue-1440-light.png`、`queue-1440-dark.png` | `packages/ui/src/features/queue/QueuePage.tsx:77,226` 作品状态改为 `t('待确认')`，与排队项同归「等待制作」或明确使用作品术语 |
| `queue` · 1280/1440/1920 · light/dark | 侧栏「制作台」错误常亮（见 R1）；作品说明文案过长（「所有章节已处理完毕，但存在待处理的占位美术资产或需人工确认项。」）在 1280 下折行显冗长 | **major** | `shots-v8/queue-1280-light.png`、`queue-1440-light.png` | 同 R1；缩短/提炼队列阻塞原因为一句简明结果（如「存在待处理占位图或待确认项」） |

### 8. `queue-interrupted`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `queue-interrupted` · 1280/1440/1920 · light/dark | 侧栏「制作台」错误常亮，且侧栏成员「画师」状态写作「已停止」而非 `DESIGN.md:107` 规范词「已中断」（见 R1） | **major** | `shots-v8/studio-stopped-1440-light.png`、`queue-1440-light.png` | `packages/ui/src/features/studio/Crew.tsx:31` 改为 `interrupted: t('已中断')`，并修复 `.heading` 常亮 |
| `queue-interrupted` · 1280/1440/1920 · light/dark | 卡片副标题直接重复「已停止」，与右端状态词「已停止」同字重复，未像原型给出中断位置/原因（如「停在第 5 章 · 向晚」） | **minor** | `shots-v8/queue-1440-light.png` | `packages/ui/src/features/queue/QueuePage.tsx:83-84,121` 当 `detail === label[state]` 时隐藏重复副标题，有 `resumeRefs` 时优先展示停顿章节与原因 |

### 9. `queue-running`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `queue-running` · 1280/1440/1920 · light/dark | 当前运行中作品主卡退化为普通单行布局：封面仅 48×64px、标题与进度条间大片留白、进度条仅 4px 细线，明显弱于原型三层主卡视觉重心（见 R6）；侧栏「制作台」错误常亮（见 R1） | **major** | `shots-v8/queue-1440-light.png`、`queue-1920-light.png` | `packages/ui/src/features/queue/QueuePage.tsx:98-190` 与 `QueuePage.module.css` 为 `active` 主卡实现独立大封面 + 三行主区（标题/制作中 → 成员头像/动作 → 全宽 6px `ProgressMeter size="md"` 与「已发布 X / Y 章」）+ 右侧「立即停止」；同 R1 |

### 10. `queue-stopped`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `queue-stopped` · 1280/1440/1920 · light/dark | 侧栏「制作台」错误常亮（见 R1）；每张卡片左侧副标题「已停止」与右侧状态词「已停止」逐字重复 | **major** | `shots-v8/queue-1440-light.png` | 同 R1；`QueuePage.tsx:121` 去除与 `label[state]` 完全一致的 `detail` |

### 11. `queue-waiting`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `queue-waiting` · 1280/1440/1920 · light/dark | 行状态词写「等待制作」而非 `DESIGN.md:104` 规定的「排队中」（与分组名重复）；每行多出原型不存在的「立即停止」按钮，且 `01` 首位在无运行中作品时仍显示「排到下一位」；组头右端缺「拖动调整顺序」提示（见 R6） | **blocking** | `shots-v8/queue-1440-light.png`、`queue-1920-dark.png` | `packages/ui/src/features/queue/QueuePage.tsx:73,162-184,272-274` 改 `queued: t('排队中')`、去掉排队行「立即停止」、首位无前置可插队时隐藏「排到下一位」、组头右侧加 `拖动调整顺序`；同 R1 |

### 12. `sessions`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `sessions` · 1280/1440/1920 · light/dark | ① 当前选中会话「编剧 · 第二章 雨中的提灯」完全没有选中高亮底色；② `SessionListItem` 把头像放进标题行，导致副标题掉到头像正下方左边缘错位（见 R5） | **blocking** | `shots-v8/sessions-1440-light.png`、`sessions-1440-dark.png` | `packages/ui/src/kit/chat/SessionListItem.tsx` 与 `SessionListItem.module.css`：拆出左列 `leading` + 右列 `.body`，并为 `[data-active="true"] .main` 补默认高亮背景 |
| `sessions` · 1280/1440/1920 · light/dark | 面板页头返回用了 `ArrowLeft`（`←`）偏离 `DESIGN.md:64` 单左箭头规范且与原型列表切换键不一致；「资料员」行副标题重复「资料员 · 原文导入与目录核对」（见 R5）；1280 宽下背景 `ChapterChain` 折行（见 R7） | **minor** | `shots-v8/sessions-1440-light.png` | `packages/ui/src/features/sessions/Sessions.tsx:240` 改用 `List` 激活态切换或 `ChevronLeft`；`SwitchList.tsx:96` 剥离重复角色前缀 |

### 13. `sessions-error`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `sessions-error` · 1280/1440/1920 · light/dark | ① 底部「重试尾轮」按钮被拉成 356px 通栏白条（暗色下尤显空洞）；② 顶部报错为无底框裸红字直接贴在滚动区上方并切掉首条气泡；③ 悬浮滚动条压在错误卡片右边框内部 7px（见 R4） | **blocking** | `shots-v8/proposal-1440-light.png`、`baseline-0.2.0/agent-panel-light.png` | `packages/ui/src/features/sessions/Timeline.tsx:394-404` 改用 `MessageList` 原生 `.tail` 紧凑重试条；`Sessions.tsx:280` 改用 `Banner kind="error"`；`MessageList.module.css:9-11` 右侧留出 `--space-3` 避让滚动条 |
| `sessions-error` · 1280/1440/1920 · light/dark | 侧栏「制片」状态显示灰字「出现错误」而非红字「出错」（见 R1）；底部背景 `ProducerDock` 退化成无框文字按钮（见 R3） | **major** | `shots-v8/studio-1440-light.png` | 同 R1、R3 |

### 14. `sessions-oral`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `sessions-oral` · 1280/1440/1920 · light/dark | ① 成员消息下方的「引用」按钮被 `.row` 拉伸并居中悬空；② `DecisionCard` 内「补充意见」输入框仅占 56% 宽（实测 184px），且「待确认」与「已处理」`StatusTag` 同为灰底无区分；③ 悬浮滚动条压在两张决策卡右缘上；④ 输入区上下文芯片显示同义重复「页面 当前页面」（见 R4） | **blocking** | `shots-v8/proposal-1440-light.png` | `Timeline.tsx:113,130,331` 左对齐「引用」、给 `DecisionCard` 传 `statusTone="warning"` 并使 `.stack` 占满 `100%` 宽；`MessageList.module.css` 补右侧滚动条避让；`Draft.tsx:274` 去掉「当前页面」冗余芯片 |
| `sessions-oral` · 1280/1440/1920 · light/dark | 背景「需要你」中制片的「返工确认」卡片缺失 `detail` 说明行，显得空洞（见 R10） | **minor** | `shots-v8/studio-1440-light.png` | `Studio.tsx:465` 补充提案摘要/章节名作 `detail` |

### 15. `sessions-preview`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `sessions-preview` · 1280/1440/1920 · light/dark | 附件预览弹出了带「图片附件」标题栏的厚重普通 `Dialog`，且内部预览图四角为 `0px` 生硬直角、无限高，违背 `DESIGN.md:18,63,69`（大图必须 `--radius-media-hero`、限高 `--image-max-h`，非选择型场景不滥用 `Modal`）（见 R9） | **blocking** | `prototype-v8/sessions.js:163`、`kit.css:167` | `packages/ui/src/features/sessions/Draft.tsx:368-376` 改为 `ChatPanel` 内联预览或毛玻璃灯箱 + `ZoomImage`（`cap="default"`，`--radius-media-hero` 圆角） |
| `sessions-preview` · 1280/1440/1920 · light/dark | 背景会话面板同存 R4（「引用」居中、滚动条压卡、输入框缩窄） | **major** | `shots-v8/proposal-1440-light.png` | 同 R4 |

### 16. `sessions-stopped`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `sessions-stopped` · 1280/1440/1920 · light/dark | 底部「已中断」下方的「重试尾轮」被拉成 356px 通栏白条（见 R4）；侧栏「制片」显示「已停止」而非规范词「已中断」（见 R1）；背景页头上下文重复「第二卷 海港灯影 · 第二卷 海港灯影」（见 R11） | **major** | `shots-v8/studio-stopped-1440-light.png`、`prototype-v8/sessions.js:145` | 同 R4、R1、R11 |

### 17. `player-chat`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `player-chat` · 1280/1440/1920 · light/dark | 空会话消息区整片空白无开场引导语；页头副标题「编剧 · 第 2 章「第二章 雨中的提灯」」同时重复了角色名与章序号（见 R4） | **major** | `shots-v8/player-chat-1440-light.png`、`player-chat-1440-dark.png` | `packages/ui/src/features/sessions/Timeline.tsx:438` 为 `MessageList` 传入成员开场 `empty` 文案；`Sessions.tsx:253` 去除副标题中的重复角色与章号 |
| `player-chat` · 1280/1440/1920 · light/dark | **缺证提示**：本轮截图底页为制作台而非 T3 播放器舞台，T3 上的 `overStage` 顶距与播放器右上角按钮避让尚未实拍验证 | **minor** | `shots-v8/player-chat-1440-light.png` | 播放器页面落地后补拍真实 T3 舞台上的 `player-chat` 亮暗三尺寸截图验证 |

### 18. `player-chat-max`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `player-chat-max` · 1280/1440/1920 · light/dark | 全屏最大化后因缺 `empty` 引导语，在 1440 与 1920 下超过 85% 面积为空白灰幕；副标题重复角色名与章序号（见 R4）；底色与常态面板一致、窗口按钮无碰撞（合格） | **major** | `shots-v8/player-chat-max-1440-light.png` | 同 `player-chat` 修复 `empty` 与副标题；播放器落地后补齐最大化顶部当前画面条 `.chat-frame` 并实拍验证 |

### 19. `proposal`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `proposal` · 1280/1440/1920 · light/dark | ① `DecisionCard` 内「补充意见」仅 `184px` 宽（卡片 `356px` 的 56%），「待确认」标签与「已处理」同色；② 悬浮滚动条实测在 `x=1402..1405` 压进卡片内部 7px（见 R4） | **blocking** | `shots-v8/proposal-1440-light.png`、`proposal-1440-dark.png` | 同 R4（`.stack` 设满宽、`statusTone="warning"`、`MessageList` 右留白避让滚动条） |
| `proposal` · 1280/1440/1920 · light/dark | ① 顶部连排裸系统词「流程派发 · 同步更新」「流程派发」，形同内部事件日志；② `ActionCard`（「已写入占位图」）固定 220px 高度致 16:9 占位图上下露深色空条、四角生硬直角（暗色尤刺眼）（见 R10）；③ 1280 宽下背景 `ChapterChain` 折行（见 R7） | **major** | `shots-v8/proposal-1440-light.png`、`proposal-1440-dark.png` | `Timeline.tsx` 过滤纯内部同步条目、工具进度行改左对齐带 `Check` 图标；`ActionCard.module.css:56` 单图改 `height: auto; max-height: var(--compare-image-h)`；同 R7 |

### 20. `proposal-held`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `proposal-held` · 1280/1440/1920 · light/dark | 顶部连排 3 条内部系统词「同步更新」「流程派发 · 同步更新」「流程派发」；`ActionCard` 上下留黑边与直角（见 R10）；悬浮滚动条同时压在 `DecisionCard` 与底部「已确认并记录本次决定。」主色气泡右缘上（见 R4） | **major** | `shots-v8/proposal-1440-light.png`、`proposal-1440-dark.png` | 同 R10、R4 |

### 21. `project-chat`
| 屏幕 · 宽 · 主题 | 问题 | 严重度 | 原型 / 0.2.0 参考图 | 具体修复（组件/文件） |
| --- | --- | --- | --- | --- |
| `project-chat` · 1280/1440/1920 · light/dark | 在「书库」页打开侧栏成员会话时，侧栏「书库」与「制作台」同时高亮（见 R1）；右侧 `ChatPanel` 覆盖无遮罩、卡片排印与留白整体干净 | **major** | `shots-v8/sessions-1440-light.png`、`library-1440-dark.png` | 同 R1（修复 `Crew.tsx` / `Crew.module.css` `.heading` 仅在 `/studio` 高亮） |

---

## 待补证截图清单

- `player-chat` 与 `player-chat-max` 在真实 T3 播放器全屏舞台上的 `1280 / 1440 / 1920` × `light / dark` 截图（用于验证 `overStage` 顶距、舞台右上角透明图标避让以及最大化顶部当前画面上下文条）。
