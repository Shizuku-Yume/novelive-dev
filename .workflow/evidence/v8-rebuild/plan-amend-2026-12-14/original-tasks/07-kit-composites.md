# 07: 界面控件库：目录、反馈、会话与比较原语

**Effort:** v8-rebuild
**Blocked by:** 06
**Covers:** W3
**Delivers:** kit 复合原语（`ChapterNav`、`ChatPanel`、`Popover`、`CandidateCompare`、`ImpactList` 等）
**Files:** `packages/ui/src/kit/{data,feedback,chat,compare}/**`, `packages/ui/src/kit/index.ts`, `packages/ui/src/dev/KitGallery.tsx`, `tests/e2e-v8/kit.spec.ts`, `DESIGN.md`（控件规格节）
**Read first:** `.workflow/specs/v8-rebuild.md`「五」data、feedback、chat、compare 四行；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.5、三.7、三.10、三.12、二.8；`/home/shizuku/Project/Novelive/.workflow/research/prototype-v8/``kit.js`（`chapterNav`、`openChat`）
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/07/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/kit.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `script-*`、`studio-*`、`redraw-candidates-*`、`notifications-*`、`player-chat-*`、`usage-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/07/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] `data`：`ChapterNav`（唯一卷章场目录：行模型与稳定身份、展开场次、批量选择、拆合调序与「不参与改编」操作槽、500 章流畅）、`VolumeList`、`NeedGrid`、`KpiGrid`、`SeriesChart`（只用 `--c1…--c6`）、`DataTable`、`SortableList`（拖动让位）、`SelectionToolbar`、`Citation`
- [ ] `feedback`：`Toast`、`Banner`、`Dialog`、`Popover`（宽 380、最高 70vh、锚定）、`Drawer`、`Skeleton`、`LoadingState`、`ConfirmBar`
- [ ] `chat`：`ChatPanel`（右侧覆盖、不透明、无遮罩、最大化同底色）、`MessageList`、`Composer`（面板内向上展开 ≤ 一半、粘贴图片与预览）、`ContextChips`、`DecisionCard`、`ActionCard`（文字差异或前后预览图）、`AttachmentStrip`
- [ ] `compare`：`CandidateCompare`（`minmax(440px,1fr)`、图高 220、选中描边与勾标）、`ImpactList`（逐项处置选择）
- [ ] 全部纯展示、不调用 IPC，样式只取 Token；画廊在三档宽度下无溢出，键盘焦点可见
