# 31: 新建作品与系列

**Effort:** v8-rebuild
**Blocked by:** 22, 23, 24, 27, 30
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{create,series}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/create.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「2」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.3、三.15 系列；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §2.2–2.3；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/31/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/create.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `import-*`、`series-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/31/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 新建 T1 两列：拖放与多文件列表（可移除、排序）、识别卡（格式、编码与候选、PDF 不可复制提示、真实处理阶段、取消与续办）、工程位置
- [ ] 三张归属卡；系列选择对话框（左列表、右按卷的作品与共用角色；系列多时出现搜索）
- [ ] 作品设置：改编方向分段（忠实 / 均衡 / 精简）、目标语言、流程预设、画风格子 120×90（自由创作为默认）
- [ ] 无可用模型时转「设置 → 模型与供应商」并带返回目标与原选择（返回后的往返断言在 49）
- [ ] 系列总览：按卷列出作品与共用角色、统计与顺位
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:597、R:598；C 项 C04、C05、C06；验收场景（实现） S09、S11、S12
