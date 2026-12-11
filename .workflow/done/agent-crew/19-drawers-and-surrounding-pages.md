# 19: 抽屉统一与周边页面收口（成员/作品设置/侧边制片、编辑器、播放器、导入、书库）

**Effort:** agent-crew
**Blocked by:** 15, 18
**Covers:** W3
**Files:** `packages/ui/src/features/crew/drawers/**`, `packages/ui/src/features/shared-dossier/SideProducerDrawer.*`（删除）, `packages/ui/src/pages/editor/**`, `packages/ui/src/pages/player/**`, `packages/ui/src/pages/import/**`, `packages/ui/src/pages/library/**`, `packages/ui/src/components/ModelPreflightNotice.tsx`, `packages/ui/src/pages/bible/BibleProjectionView.tsx`（只改制片抽屉挂载处）, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.6/7、三.优先级 3 第 1 点、优先级 4 第 3 点）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（成员规则与模型、作品设置、侧边制片、播放器窄窗口、导入、书库）；基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/editor-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/player-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/import-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/library-*.png`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/agent-panel-*.png`
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且白名单不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task19/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "member-drawer|work-settings|editor|player|import|library"` → 截图写入，另拍 800px 宽播放器开制片抽屉一张；`design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task19/design-review.md` 且无未结 blocking/major (on base: 复核为抽屉规范分裂、编辑器挤压遮挡，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.6)

- [x] wire `Drawer` 与门禁白名单 from 15
- [x] 侧边制片只保留一个实现：删除 `shared-dossier/SideProducerDrawer`，编辑器、播放器、设定集都用 `ProducerSideDrawer`；统一 overlay 模式盖在右侧，不挤压编辑器舞台；播放器开抽屉时快捷栏在 800px 宽也完整可见
- [x] 成员规则/模型抽屉、作品设置抽屉：去掉 overlay 里再套 sunken 灰块再套白卡的倒挂层级，改透明分组 + 细分隔线 + 分组标题；只有一个主操作
- [x] 编辑器页头回到单行：删除残留的「问 Agent」，「找编剧改 / 找导演改」收进「制片 ▾」；保存 Toast 不压在抽屉输入框上
- [x] 导入页：未配模型提示回到 0.2.0 紧凑 `Banner` + 次要按钮，一页只有一个主操作；提示里只按 7 个职务说明缺什么，不出现「Agent」与内部槽位名
- [x] 书库：去掉黑色实心「导入尚未核对」标签；卡片状态词与 spec 书库状态一致且同一卡片不重复说同一件事
- [x] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task19/`

## Progress

- Base commit: `91466754cf43cadbfeb5a401b698b8d58b43527a`.
- Commits: implementation `4787a0dc7b4b251e53e7e080402a52b41a9c371d`; task archive `e3fddf9011a1b91b64806e1899609b67497de952`; integration merge `4ceb137b` resolved by keeping the task-required removal of the duplicate legacy drawer.
- Check after: `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task19/static.log` (`exit=0`, boundaries/typecheck/lint, allowlist count 0, no legacy drawer reference); `parity.log` (`exit=0`, parity surfaces and player-side-producer-800); `suite.log` (`exit=0`, strict check, build, 14/14 agent-crew E2E); `suite-extra.log` (7 extra specs, 35 passed; one clean-HEAD reproduced pre-existing player restart failure, see `suite-extra-preexisting-m3-controls.log`).
- Review: oracle `/tmp/ac-19/Review/review.md`: findings addressed (Bible focus handoff, editor shared Button primitives, library idle status, shared drawer width); design-advisor `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task19/design-review.md`: round-1 four majors fixed; 复审 no blocking/major.
- Unresolved pre-existing: the `m3-controls` restart E2E fails after relaunch in this branch and clean `git archive HEAD` at the same second-chapter playback path; baseline evidence is `suite-extra-preexisting-m3-controls.log`. The extra suite's only failure is this case; no assertion was weakened.
- Remaining design-review minors: import Banner detail-link contrast/alignment and repeated role labels; editor header wraps into three rows at 800/960px; narrow producer card's confirmation badge occupies a separate row; screenshots still do not cover Toast-under-drawer, player window controls over drawer, non-writer member drawer, drawer bottom groups, or Bible header button. Full list and status are in `task19/design-review.md`.
