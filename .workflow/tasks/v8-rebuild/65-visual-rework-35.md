# 65: 35 视觉复核返工：候选失败态与展开详情、插图与立绘比例、造型格、kit 原语、素材出错页、重画页、导入回看

**Effort:** v8-rebuild
**Blocked by:** 35, 64
**Covers:** W3
**Files:** `packages/ui/src/features/{review,assets,rework}/**`、`packages/ui/src/kit/{media,data,chat}/**` 中与下列项直接相关的原语（CandidateCompare、Tile 的 stripAspect、KvRow、Chip、StatusTag、TileActions）、`DESIGN.md`（同步）、对应 locales、`tests/e2e-v8/{review,assets}.spec.ts`（只在 DOM 变化时更新定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/35/independent-review.md`；`DESIGN.md`；`.workflow/research/ux-v8-brief.md`
**Base commit:** 8886ff97a87c4791158d0dbf293c4edcdfdbfad6
**Status:** active

- [x] blocking R1：单图失败时「保留当前图」不撑大整行（按 `DESIGN.md:169`）；展开详情不再套多列网格，下方大图在 1280、1440 下不被裁切；页头加「返回全部候选」
- [x] blocking R2：竖版原书插图按原比例显示，不塞进 16:9 格；立绘用 `stripAspect="cast"` 之类的竖向格，不切掉头
- [x] major R3：造型候选用 portrait 格，和当前图对齐；用 KvRow 展示，造型句不重复；查看影响时只保留一个主操作
- [x] major R4：「不要的写法」和「重画原因」用 Chip；画风、角色页底部不常驻两条通栏输入框；插图的分类与说明收进 TileActions；状态标记用 StatusTag
- [x] major R5：素材出错页左侧场景图用 thumb 格；页头补作品和章节上下文；子页返回用 ChevronLeft；「挑选候选」上移到页头；asset-retry 右列补状态标题和使用位置
- [x] major R6：「已选图片」只出现一处；原因输入框有 placeholder，页头按钮置灰时给出提示；展开按钮用向下的 Chevron；「每张候选数」压缩高度
- [x] major R7：导入回看用 KvRow；批量栏加框，不和页头抢主按钮；章序取真实章号，不按下标重算（按 `DESIGN.md:35`）
- [x] minor R8：能顺手做的一起做，不做的逐条说明原因

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/65/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts tests/e2e-v8/assets.spec.ts` → 全绿，三档亮暗截图写入
3. 换一个新的 `design-advisor`，用 65 的截图对照 `35/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/65/recheck.md`）


## Progress

- 实现：本机 senior（`Rework65`，worktree `v8-65`），关闭 R1–R8 全部 2 blocking、5 major 与 3 minor。
- 独立复检：全新 `design-advisor`（`Recheck65`）核查全部 132 张真实 Electron 截图，结论 **`PASS`**（`.workflow/evidence/v8-rebuild/65/recheck.md`：R1–R8 全部关闭，零新增 blocking/major）。
- Check after: 3192984f3eb95b092d873e61bd8621270213bfe9 — `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint` 退 0（vitest 1795/1795）；真实 Electron 运行 `review.spec.ts` + `assets.spec.ts` 7/7 全绿，132 张截图写入 `.workflow/evidence/v8-rebuild/65/shots/`。
- Review: approved — `Recheck65` 独立视觉复检 `PASS`（`.workflow/evidence/v8-rebuild/65/recheck.md`）。
