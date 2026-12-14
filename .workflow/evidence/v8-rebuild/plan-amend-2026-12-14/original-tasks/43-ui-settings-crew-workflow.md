# 43: 设置：制作组职务、制作流程、创作默认与作品设置

**Effort:** v8-rebuild
**Blocked by:** 22, 24, 27, 42
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{settings}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/settings-crew.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「9」；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.1–10.2；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/43/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-crew.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `settings-role-*`、`settings-workflow-*`、`work-settings-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/43/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 七个职务页：模型与快速模型（画师另有差分快速模型）、逐工具许可、只读内置提示与追加要求、流程职责；显示来源与生效轮
- [ ] 制作流程：预设（默认 / 全自动 / 精修 / 自存，改过未另存显示自定义）、逐步启用 / 门禁 / 停顿 / 职务 / 模型 / 返修 / 失败处理（只列允许项）、自定义检查；高级参数（文本并发、同时出图数、生图失败重试数、后处理、放大档位）
- [ ] 创作默认：改编方向、目标语言、演出密度、改编要求、输出分辨率、流程预设、忠实度检查、文风审稿
- [ ] 作品设置：有全局来源的字段用 `FollowGlobalField`；作品名称、主色（清空回派生）、自定义标记（CSS 与逐字选项）、分范围规则（全组 / 职务 / 章节）、画风参考用各自控件
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:604、R:605、R:606；C 项 C06、C07、C13、C28、C29、C30、C31、C32；行为规则 B03、B04；验收场景（实现） S16、S17、S18、S19、S23
