# 37: 原文阅读器与出处

**Effort:** v8-rebuild
**Blocked by:** 12
**Covers:** W3, W4
**Delivers:** 原文阅读器路由与 `Citation` 落点
**Files:** `packages/ui/src/features/{source}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/source.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「7」原文；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.11 原文；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §8.3；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/39/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/source.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `bible-source-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/39/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 卷章目录、阅读栏最宽 720、段号在左边距；原文超过 20 章时有页头搜索
- [ ] 选中文字浮出 `SelectionToolbar`：引用给制作组、查出处
- [ ] 全产品的 `Citation` 点击跳到原段并高亮，拆合调序后仍准确，返回回到原处（行为断言覆盖四类出处）
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（实现） S14、S15
