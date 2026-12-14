# 42: 设置：通用、模型与供应商、游玩、通知、关于

**Effort:** v8-rebuild
**Blocked by:** 23, 29
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{settings}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/settings-general.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「9」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.13、第三轮 3；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.1、§10.4；0.2.0 `packages/ui/src/pages/settings/models/*`（main）；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/42/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-general.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `settings-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/42/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] T2：左列分组导航（通用、模型与供应商、制作组、制作、其他），右列表单最宽 760，0.2.0 标签 / 控件行；页头搜索图标与 Ctrl+K
- [ ] 模型与供应商：多供应商、接入点格式三选一（不显示兼容模式）、接口地址、掩码 Key 可替换、测试连接走真实请求、保存 / 还原；从接口获取（搜索多选）、手动添加、补全信息；能力标识；五个槽位跨供应商选择，能力不符写明原因，逐槽测试；从新建作品转来时显示返回横幅
- [ ] 通用：界面语言、主题、关闭窗口行为（每次询问 / 最小化到托盘 / 退出）、配置损坏时的恢复入口；游玩偏好；桌面通知四开关与提示音；关于（检查更新、开源许可、第三方许可、源代码）
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:602、R:603；C 项 C26、C27、C31；行为规则 B03；验收场景（实现） S09、S10、S16
