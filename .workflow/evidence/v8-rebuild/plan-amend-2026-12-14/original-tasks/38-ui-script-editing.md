# 38: 剧本：文档编辑与应用

**Effort:** v8-rebuild
**Blocked by:** 12, 20, 37
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{script}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/script.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「5」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.6；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §7.1–7.3；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/37/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/script.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `script-*`、`script-apply-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/37/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] wire 原文阅读器路由与 `Citation` 落点 from 37
- [ ] T2 三列：`ChapterNav`、文档式编辑器（最宽 820）、≥1600 宽时显示的本场画面与角色与「查看原文」，窄时收进中列顶部
- [ ] 插入行、拖动排序、`@` 说话人、多选；行内独白、显示名、注音、文字标记、停顿；自动暂存与 Ctrl+Z
- [ ] 应用前 `ImpactList`；在途下游选「按新稿重来 / 旧批次跑完」；无差异不派工；行为断言：应用后播放器读到新发布
- [ ] 「讨论这一场」块级入口与选中文字的「问制作组 / 引用到对话」
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:617；C 项 C16；行为规则 B10
