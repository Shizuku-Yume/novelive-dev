# 33: 制作台、流程轨、需要你与队列

**Effort:** v8-rebuild
**Blocked by:** 13, 14, 16, 19, 21
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{studio,queue}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/studio.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「3」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.4–5、三.15 队列；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §3–5；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/33/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/studio.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `studio-*`、`queue-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/33/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] T2：页头（作品设置、导出与分享、重画、停止或继续）、流程轨、左列卷与作品列表、右列需要你与 `ChapterNav` 看板、底部制片输入条（属于工作台，Ctrl/⌘+J）
- [ ] 「需要你」只读事项索引，点击直达；章展开显示真实步骤链、执行细节、会话与可用操作（单章 / 批量重试、重做本章、设置 / 取消优先）；准备状态与预检故障直达设置
- [ ] 停止、继续、恢复本章制作直接调用契约，不经模型；行为断言：停止后不再出现新写入，停止中批准显示「继续制作后执行」
- [ ] 队列页：顶部正在制作的大卡、等待原因、异常与已停止分组、拖动调序、排到下一位、立即切换
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:608、R:609；C 项 C08、C21；验收场景（实现） S18、S31
