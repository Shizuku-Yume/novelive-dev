# 30: 欢迎与书库

**Effort:** v8-rebuild
**Blocked by:** 22, 28
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{welcome,library}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/library.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「2」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.1–2、第三轮 1–2；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §2.1、§2.4；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/30/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/library.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `welcome-*`、`library-*`、`library-empty-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/30/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 欢迎两步：语言 4 张卡用各自语言名称，选中即时切换外壳与欢迎文案；创作 / 只游玩都进书库
- [ ] 空书库三种状态（未配模型、只游玩、已配模型）的文案与按钮主次
- [ ] 书库：最近打开一行；「我的工程 / 导入的作品」分页；按系列分组、按卷排序；导入的作品只标版本号；制作中卡写实际动作；作品超过 20 部才有页头搜索
- [ ] 作品卡展开简介、最近阅读章，可指定可玩章进入，可发起分享；失联工程重新定位；多选批量管理、移入回收站、卸载保留存档与已读、在文件夹中显示
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:595、R:596；C 项 C02、C03、C44；验收场景（实现） S06、S07、S08
