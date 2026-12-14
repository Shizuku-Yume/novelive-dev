# 47: 门禁终态与清旧

**Effort:** v8-rebuild
**Blocked by:** 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46
**Covers:** W1
**Files:** `scripts/boundaries-baseline.json`, `scripts/design-guard-allowlist.json`, `scripts/check-boundaries.mjs`, `scripts/check-ui-components.mjs`, `tests/e2e-v8/leak.spec.ts`, 全仓残留
**Read first:** `.workflow/specs/v8-rebuild.md` W1、「五」样式门禁、「六」；`/home/shizuku/Project/Novelive/.workflow/research/v8-architecture-audit.md`「门禁与违规」；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 阻断 4（泄漏扫描）
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/leak.spec.ts` → W1 全部条件成立：基线与豁免清单为空、所有目录归层、零依赖环、kit 原语全部有真实屏幕使用、lint 0 warning、无超过 1500 行的源文件；泄漏扫描遍历四种语言下各屏的真实渲染文案，零原始 JSON、内部字段名与英文错误码 (on base: fails：基线与豁免清单非空，`tests/e2e-v8/leak.spec.ts` 尚不存在)

- [ ] 删除不再引用的组件、样式、locale 键与测试夹具
- [ ] 清空 `boundaries-baseline.json` 与 `design-guard-allowlist.json`；仍超限的文件全部拆分
- [ ] 泄漏扫描基于真实渲染文案（不是正则扫源码），覆盖正常与异常卡片；`tests/unit/leak-scan.ts` 若保留，需改为可执行入口并修正对正常英文界面的误判
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（实现） S01、S02、S03、S04、S05
