# 32: 导入作品包与安装预览

**Effort:** v8-rebuild
**Blocked by:** 28, 30
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{install}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/install.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「2」导入作品包；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §12.2、K8「安装与另存」；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/32/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/install.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `install-*`、`import-package-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/32/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 多包查验，逐包逐作列新作 / 可更新 / 当前版 / 旧版，每作显示封面与按类素材统计
- [ ] 逐作勾选更新，只安装新作与选中的新版并迁移其存档；当前不重装、旧版不覆盖
- [ ] 进度、取消（清半成品）、失败重试；另存为独立工程；系统双击包只提示查看
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:623；C 项 C41、C42、C43；验收场景（实现） S08、S48
