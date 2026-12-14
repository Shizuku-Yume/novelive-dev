# 46: 画风库页

**Effort:** v8-rebuild
**Blocked by:** 27
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{styles}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/styles.spec.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.8；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §8、K7 画风库；`.workflow/decisions.md` 2026-12-07「画风库样本」；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/46/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/styles.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `styles-*`、`style-detail-*`、`style-analysis-*`、`style-samples-*`、`style-trial-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/46/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] T1 画风库网格；详情 T2：样本（来源可见、确认与弃用）、画风描述两栏（画法 / 不要）、排除要求标签
- [ ] 参考图分析：逐张分类、暂停、分析步骤失败重试
- [ ] 手动试画：提示词、素材类型、人物参考与描述、「AI 润色」「AI 想一张」；试画结果不进样本
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:614、R:615、R:616；C 项 C11、C12、C13、C14；行为规则 B14
