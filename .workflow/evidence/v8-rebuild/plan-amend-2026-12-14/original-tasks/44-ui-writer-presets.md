# 44: 编剧预设页

**Effort:** v8-rebuild
**Blocked by:** 26, 42
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{writer}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/writer.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「9」编剧预设；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.14；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.3、K7 C33–C37；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/44/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/writer.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `writer-preset-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/44/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] T2 三列：预设列表（新建、复制、删除、设为默认、导入、导出）、提示块管理器（拖动、启用、名称、角色、位置与深度，选中就地编辑）、采样与试写
- [ ] 列顶分段「落笔 / 备料 / 正则」：备料勾选只读工具；正则逐行编辑名称、匹配、标志、替换、作用范围、启用并可排序；独立正则 JSON 导入
- [ ] 文风说明与输出约束；试写走真实请求，正则页显示替换前后对照，校验问题给出可读位置；导入错误指出位置，不显示原始文件内容
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:607；C 项 C33、C34、C35、C36、C37
