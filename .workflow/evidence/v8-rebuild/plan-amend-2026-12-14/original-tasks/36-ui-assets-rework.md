# 36: 素材出错、重画与重画候选

**Effort:** v8-rebuild
**Blocked by:** 21, 33
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{assets,rework}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/assets.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「6」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.9–10；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §9；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/36/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/assets.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `asset-error-*`、`redraw-*`、`redraw-candidates-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/36/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 素材出错在 1440×900 一屏内：左列出错图、中列本场画面条与错误说明与按剩余空间缩放的出错图、右列 260 列出本次失败的可用处理与后果；提交后显示处理中，成功后才消项
- [ ] 六种处理（原图重试、换说法重试、改画面并比较新方案、占位、跳过、挑候选）各有行为断言
- [ ] 重画：按章、角色、地点、单图与过期 / 失败筛选，选择跨筛选保留；格子 160×120；右列 300 汇总实际图集与原因；可指定候选来源与数量、停止重画、查看实际使用范围
- [ ] 重画候选：`CandidateCompare` 逐对象采用或放弃；部分失败只重试失败项；1920 宽一行至少 3 个对象
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:610、R:613；C 项 C21、C22、C23、C24；验收场景（实现） S38、S39、S40、S42
