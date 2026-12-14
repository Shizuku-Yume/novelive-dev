# 54 第 2 轮视觉复核

## 1. 结论

第 1 轮复核的 2 条 blocking、7 条 major、全部 minor 与补拍项均已修毕，未引入新的 blocking 或 major 问题，**放行任务 08**。

## 2. 逐条核对表

| 条目 | 结论 | 证据 |
|---|---|---|
| B1 · `CandidateCompare` 图框比例与 1440 一屏四卡 | 已修 | `kit-compare-1440-light.png` / `-dark.png` 实测：立绘 3:4 为 `165×220`（比 `0.750`，与原型 `redraw-candidates-1440-light.png` 一致）、场景 16:9 为 `232×130` / `231×130`（比 `1.785` / `1.777`，与原型一致）、表情 1:1 为 `220×220`（比 `1.000`）、失败态单图（场景 16:9）为 `323×182`（比 `1.775`，卡宽 `519`，未铺满整卡）；面板底边 `y=887`，第二行卡片底边 `y=871`（底部留白 `16px`），四张卡一屏放下。`kit-compare-1280-{light,dark}.png`（立绘 `165×220`、场景 `196×109` 比 `1.798`、失败场景 `251×141` 比 `1.780`）与 `kit-compare-1920-{light,dark}.png`（立绘 `165×220`、场景 `221×124` 比 `1.782`、表情 `220×220`、失败场景 `301×169` 比 `1.781`）比例与 `≤220` 高度上限均达标。 |
| B2 · 1280 下「怎么处理」列消失 | 已修 | `kit-error-fit-1280-light.png` / `-dark.png` 实测三列完整显示：左列「出错图片」宽 `240px`（x `285..524`）、中列「本场画面」宽 `469px`（x `526..994`）、右列「怎么处理」宽 `260px`（内底 x `996..1254` + 1px 分隔线），与原型 `asset-error-1280-light.png` 一致；1440/1920 同为三列（`kit-error-fit-1440-light.png`、`kit-error-fit-1920-{light,dark}.png`）。1440 收起演示与断言已迁至 T1 双列 420 右列（`packages/ui/src/dev/KitLayoutMediaViews.tsx:435-480`、`tests/e2e-v8/kit.spec.ts:615-628`）。 |
| M1 · 用户气泡引用行对比度 | 已修 | `kit-chat-{1280,1440,1920}-{light,dark}.png` 像素实测：亮色气泡底 `(22,24,29)` 上引用字色 `(196,197,198)`，对比度 **10.27:1**（修复前 `2.13:1`）；暗色气泡底 `(227,225,220)` 上引用字色 `(78,78,74)`，对比度 **6.40:1**（修复前 `1.63:1`），三档宽度亮暗均 ≥ 4.5:1。 |
| M2 · `ZoomImage` remaining 档高视口浮空 | 已修 | `kit-error-fit-1920-light.png` / `-dark.png` 实测：错误横幅底 `y=398` 至主图顶 `y=415` 间距 **16px**（修复前 `81px`，原型 `asset-error-1920-light.png` 为 `16px`）；主图底 `y=875` 至说明顶 `y=896` 间距 **20px**（修复前 `85px`，原型为 `24px`）；主图高 `461px`（≤ `1080-360`）。 |
| M3 · 通知浮层结构与材质 | 已修 | `kit-notifications-{1280,1440,1920}-{light,dark}.png`（对照原型 `notifications-1440-{light,dark}.png`）：已用新增原语 `NoticeGroup` / `NoticeRow` 按作品分组（「雾港来信」「北岸旧信」），组头含 28px 封面、作品名与红色待处理数；每条单行透明底（≥44px 高、24px 头像 + 事项 + 相对时间）、组间 1px hairline 分隔、带「已处理」折叠区、页头有关闭按钮 `×`、底栏居中「全部标为已读」。暗色浮层实测宽 `380px`（内底 `378px` + 2px 描边）、底色 `(31,31,36)`，无修复前 `(24,24,28)` 倒挂暗卡。 |
| M4 · `CandidateCompare` 卡片与主列底色分层 | 已修 | `kit-compare-{1280,1440,1920}-{light,dark}.png` 实测：`Pane` 使用 `tone="sunken"` 后，亮色主列 `(244,245,247)`、卡片 `(255,255,255)`（修复前均为 `(255,255,255)`）；暗色主列 `(19,19,22)`（1280 为 `(18,18,21)`）、卡片 `(24,24,28)`，亮暗两档卡片与底色阶梯清晰可分。 |
| M5 · `NeedGrid` 右侧留空与右沿对齐 | 已修 | `kit-data-{1280,1440,1920}-{light,dark}.png` 像素实测：1280 最右卡右沿 `x=1230` vs 下方 `ChapterNav` 选中条右沿 `x=1230`（差 **0px**）；1440 为 `x=1382` vs `x=1382`（差 **0px**，修复前 `-283px`）；1920 为 `x=1769` vs `x=1770`（差 **1px**，修复前 `-283px`），右侧无空轨道。 |
| M6 · `FlowRail` 外观与分段控件区分 | 已修 | `kit-1440-light.png`、`kit-1280-dark.png`、`kit-workbench-{1280,1440,1920}-{light,dark}.png`、`kit-error-fit-*`：步骤间改为 `flex:1` 的 1px `hairline-strong` 横向连接线，已完成步骤用灰色 `circle-check`，当前步仅加粗、无滑动块底色，与同屏 `SegmentedTabs` 视觉明确区分。 |
| M7 · 画廊 T2 外框与 1280 真实宽度 | 已修 | `kit-{workbench,error-fit,data,chapternav-280,notifications,compare,chat}-1280-{light,dark}.png` 及 1440/1920 实测：均套上 `248px` 侧栏占位（内底 x `13..258` 宽 `246` + 2px 描边）、1280 右留白 `24px`（1440/1920 为 `32px`）、底留白 `12px`，1280 实际内容宽 `972px`，各组无贴边与横向溢出。 |
| minor 汇总（kit 5 项 + 画廊 8 项） | 已修 | kit：`kit-usage-1440-{light,dark}.png` 图例为 `12×12`、`3px` 圆角方块，KPI 顶部彩色短横已移除；`kit-data-1440-{light,dark}.png`「不参与改编」实测对比度亮 **8.34:1** / 暗 **8.32:1**，选中场次元信息实测亮 **6.55:1** / 暗 **6.71:1**；`kit-compare-{1440,1920}-{light,dark}.png` 失败态仅在图右显示一次错误说明；`kit-content-1440-light.png` / `kit-content-1280-dark.png`「已发布」统一为 `circle-check`。画廊：`kit-workbench-1440-light.png` 主列元素与段落间距清晰，meta 条 `x=561` 与「角色档案」`x=562`/立绘 `x=561` 对齐，左列改用 `ChapterNav`；列标题统一 18/700；`kit-error-fit-1280-light.png` 处理按钮整列宽 `209px`、高 `36px`（内填 `34px` + 2px 边框）、带图标；`kit-data-1440-light.png` 目录默认非多选、卷行 13px 灰字、无摘要行；`kit-chat-1440-{light,dark}.png` 去掉 `overStage` 后窗口右上三钮未被压住；`kit-standard-1440-light.png` 与 `kit-compare-1920-light.png` 调试文字已删；`kit-1440-light.png` 左列空白空洞消除。 |
| 缺的截图补拍（4 项） | 已修 | `kit-chat-max-{1280,1440,1920}-{light,dark}.png` 实测全屏保持 sunken 同底色（亮 `(244,245,247)` / 暗 `(19,19,22)`）、内容与输入卡居中限宽 `820px`（内宽 `818px` + 2px 描边），与原型 `player-chat-max-1440-light.png` 一致；`kit-chapternav-280-{1280,1440,1920}-{light,dark}.png` 实测左列宽 `280px`、非多选态；套外框 T2 1280 全组与 1440 四卡一屏均已补齐。 |

## 3. 新问题

无。