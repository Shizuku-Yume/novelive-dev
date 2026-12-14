# 56: 外壳视觉返工（08 独立复核）与 G1 界面项

**Effort:** v8-rebuild
**Blocked by:** 08
**Covers:** W3
**Delivers:** 修完 08 独立视觉复核的 4 条 blocking、4 条 major 和 minor，以及 G1 关口的 B3–B6 和同文件的 M1、M2、M4，放行 09（与 55 一起）
**Files:** `packages/ui/src/shell/**`、`packages/ui/src/routes/**`、`packages/ui/src/main.tsx`、`packages/ui/src/features/**`、`packages/ui/src/locales/**`、`packages/ui/src/kit/**`、`packages/ui/src/styles/**`、`packages/ui/src/dev/**`、`scripts/check-ui-components.mjs`、`scripts/stylelint-design-guard.mjs`、`scripts/design-guard-allowlist.json`（只删修好后失效的条目）、`tests/e2e-v8/**`、`tests/unit/**` 中断言上述规则和文件的单测、`DESIGN.md`（只改控件与外壳规格节，并与实现一致）
**Read first:** `.workflow/evidence/v8-rebuild/08/independent-review.md`（视觉复核，条目 1–8 与 minor 汇总）；`.workflow/evidence/v8-rebuild/gates/G1.md` 的 B3–B6、M1、M2、M4；`.workflow/research/ux-v8-brief.md` 卷首、「二、硬规则」、三.1、三.12、「第三轮意见与定案」第 1 条；原型 `.workflow/research/prototype-v8/` 与截图 `.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/` 中的 `welcome-*`、`welcome-purpose-*`、`library-empty-play-*`、`library-empty-*`、`notifications-*`、`studio-*`、`player-chat-*`；0.2.0 基线 `.workflow/evidence/agent-crew/baseline-0.2.0/`；`DESIGN.md`「导航与外壳」「侧栏结构」
**Base commit:** 354de85fb8648587b382fd29edd6cdb0c92d63a2

验收项编号对应两份报告的条目。视觉条目以原型截图为准，原型没画到的地方以 0.2.0 基线为准。kit 已有的 `RoleAvatar`、`WorkCover`、`SegmentedTabs`、`SlidingIndicator` 直接复用，不另造。

### 视觉复核（V）

- [x] V1 通知浮层：在侧栏右侧展开，顶边与铃铛对齐，不压侧栏和主区标题（kit `Popover` 按需要增加对应的 placement）；正文区有和页头一致的内边距，「暂无通知」不被圆角裁切；圆角取 `DESIGN.md` 给 Popover 的语义圆角
- [x] V2 侧栏：悬浮圆角骨架——四周留 12px、20px `--radius-shell`、`--surface-sunken`、`--hairline` 边框与 `--shadow-glass`，顶部不再在标题栏下平切；与右侧会话面板成套
- [x] V3 两步欢迎：选中项有明确的高对比选中态（亮暗都可辨认）；语言卡为大卡（18px 粗体语言名 + 问候语，高度约 120px）；第二步「创作 / 只游玩」两卡各带 56×56 圆角图标底框、加粗标题和一行用途说明；外框用白底抬起卡；字标大写 `NOVELIVE`；第一步有副说明、底部分隔线与左下「跳过引导」；第二步「上一步」左对齐；步骤条文案「创作还是只游玩」
- [x] V4 成员头像：空书库和侧栏成员行都用 `RoleAvatar`（侧栏 24px、空书库 56–64px），不再用单字彩圈 `RoleBadge`
- [x] V5 空书库：去掉裸书架图标；7 个大头像横排、名下标职务；主标题「接上模型，制作组就能开工」，副标题「只想游玩？导入作品包就能开始，无需模型。」，按钮按原型（设置页尚未登记时不显示「前往模型设置」）
- [x] V6 侧栏中部：「当前作品」小标题 + 60px 当前作品卡（32px `WorkCover`、作品名、卷与章节进度、右 `>`）；带图标的「制作台」导航行；成员行左头像、职务名，状态词右对齐；左对齐带 chevron 的「空闲 · N」折叠行
- [x] V7 字标：22px 主题自适应品牌图标（`shell/brand/novelive-mark*.svg`）+ 16px、700、全大写、宽字距的 `NOVELIVE`
- [x] V8 侧栏底部：制作槽卡用 `--surface-raised` 抬起、整卡可点（左状态图标、状态词、占用作品或「没有排队的作品」、右 `>`）；主题切换为铺满侧栏宽的三段 `SegmentedTabs`（亮色 / 暗色 / 跟随系统）
- [x] V-minor：当前导航项用淡灰填充选中态并接入 `SlidingIndicator`；其余 minor 按报告汇总段逐条处理

### G1 界面项

- [x] B3 返回：feature 路由登记带父级或返回目标；返回按钮与 Esc 统一走这条轨迹，回到父页时恢复对应内容分区的滚动位置；保留当前同页会话退出的断言，不恢复 `/work/:id` 占位页。用已登记页面之间的真实跳转断言跨页返回与滚动恢复
- [x] B4 小窗：侧栏里可变高度的成员列表放进 kit `ScrollArea` 并允许父级收缩；字标、导航、制作槽和主题切换固定。用现有工程夹具在 700×500 窗口展开空闲成员断言底部仍可见
- [x] B5 裸尺寸：`TitleBar`、`ClosePromptModal`、kit `Modal`、`Drawer`、`Feedback` 的固定宽高与内边距改由 Token 与 CSS Module 承担，控件用语义尺寸变体；`check-ui-components.mjs` 覆盖 JSX 行内写死的版面尺寸和 kit 的固定样式，不拦滚动位置、拖动位移等实测值；单测覆盖这几处原本漏报的写法
- [x] B6 候选焦点：`CandidateCompare` 的选中态和键盘焦点同时可见；`kit.spec.ts` 的焦点检查覆盖已选候选
- [x] M1：欢迎页保存语言不再经 `features/settings` 公开出口调用业务函数（由入口装配传回调，或欢迎页自己的 `api.ts` 持有该契约调用）
- [x] M2：locale 按命名空间登记一次，同一份登记生成 `namespaces` 与 `resources`，保留四语完整性检查
- [x] M4：减弱动效时 `usePresence` 直接完成退场，覆盖层不再截获点击；正常模式的卸载时序与动效 Token 一致

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/56/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` → 全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入，至少包含 `welcome-language`、`welcome-path`、`library-empty-play`、`notifications-empty`、`project-chat`、`studio-crew`（侧栏展开成员）以及 700×500 的 `sidebar-small` 各组。第 2 轮视觉复核由主会话在合入后做，只核对上面的条目和更新过的截图（on base: fails：B3、B4、B6 的新断言尚不存在）

## Progress

- 实现：Slack `#shizuku-dots` 的 dot2（Astra Persistent 子任务），补丁基于 `07af8627`。为了让制作槽卡能点、并能在两个已登记页面之间断言 B3，它加了一个读真实队列快照的最简队列页 `/queue`；正式队列界面由 33 整页替换。
- Check after: 本机在无头 Xvfb 上用真实 Electron 运行本任务 Check（含完整 `playwright.v8.config.ts`）：
  - `.workflow/evidence/v8-rebuild/56/check.log`：`exit=0`（vitest 1619 项通过，构建、边界检查通过，v8 E2E 19 项通过）
  - `.workflow/evidence/v8-rebuild/56/shots/`：外壳 6 组按三档 × 亮暗拍摄，另有 700×500 `sidebar-small` 亮暗各一张，以及 kit 各组
  - `.workflow/evidence/v8-rebuild/56/acceptance-map.md`：每一项都有对应，没有标「缺」的项
  - 第 2 轮独立视觉复核 `.workflow/evidence/v8-rebuild/56/independent-review.md`：第 1 轮的 4 条 blocking、4 条 major 和 3 条 minor 都已修好，没有新问题
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md）; user, 2026-12-14
- 剩余事项：「制作台」行有常驻的浅灰底，在书库页时和「书库」的激活块同色。等 33 接入 `/studio` 路由后改由 `SlidingIndicator` 接管。
