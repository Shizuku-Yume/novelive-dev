# 47: 门禁终态、清旧与真实入口端到端（W1、W4）

**Effort:** v8-rebuild
**Blocked by:** 30, 35, 40, 42, 45, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84
**Covers:** W1, W4
**Files:** `scripts/boundaries-baseline.json`, `scripts/design-guard-allowlist.json`, `scripts/check-boundaries.mjs`, `scripts/check-ui-components.mjs`, `tests/e2e-v8/leak.spec.ts`, 全仓残留, `tests/e2e-v8/journey*.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md` W1、「五」样式门禁、「六」；`.workflow/research/v8-architecture-audit.md`「门禁与违规」；`.workflow/research/v8-plan-review.md` 阻断 4（泄漏扫描）；`.workflow/specs/v8-rebuild.md` W4；`.workflow/research/ux-direction-v7.md`「验收边界与真实路径」；`.workflow/research/v8-restore-map.md`「验收场景」中验收列为 47 的各行；`/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/tasks/agent-crew/23-e2e-on-real-creator-and-followups.md`（本任务取代它）
**Base commit:** b1f5b562557be266f466d8f58682d66b91ef6a41

- [x] 本任务由原 47、49 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] 对照 `gates/G3.md` 核验 69、71–73 真实修复并取得独立复检结论；G4 通过后再执行最终门禁。
- [x] 删除不再引用的组件、样式、locale 键与测试夹具
- [x] 清空 `boundaries-baseline.json` 与 `design-guard-allowlist.json`；仍超限的文件全部拆分
- [x] 精简 `scripts/check-boundaries.mjs`、`scripts/check-ui-components.mjs`，只保留规格要求的规则：
  - 规格「一」「W1」：包级与层级导入方向；目录归层；creator 同层跨能力只能导入对方的 `index.ts`（232 行）；静态与动态依赖环；单文件最多 1500 行。
  - 规格「五」：kit 的导出出口；禁止 feature 深层导入；kit 不得访问 IPC，也不得导入 contract 命令，但非命令的纯类型导入可以保留（333 行）；kit 原语都有真实屏幕使用（334 行）；样式门禁。
  - 两份基线清空后，删掉为假想输入加的分支、分类统计和基线棘轮，改为违规即失败。基线文件保留为空。
  - 同步删掉只测棘轮、基线比较和 `--update-baseline` 的测试（如 `tests/unit/repo-boundaries.test.ts` 的 `baseline ratchet` 段）。这些断言随机制一起退役，不算 common.md 说的「弱化断言」。
  - 每条保留的规则各有一个违规即失败的测试。
- [x] 泄漏扫描基于真实渲染文案（不是正则扫源码），覆盖正常与异常卡片；`tests/unit/leak-scan.ts` 若保留，需改为可执行入口并修正对正常英文界面的误判
- [x] 逐条走完规格 W4 列出的路径与 `.workflow/research/v8-restore-map.md` 中验收列为 47 的每一行，断言重新读取后的数据
- [x] 接管 IPC 只保留给异常卡片渲染（生图失败、模型卡死），并断言零原始 JSON、零英文内部错误码
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项（复核） C02、C07、C10、C11、C12、C15、C17、C18、C19、C20、C25、C27、C28、C32、C35、C36、C44；验收场景（实现） S01、S02、S03、S04、S05；验收场景（复核） S01、S06、S07、S08、S09、S10、S11、S12、S13、S14、S15、S16、S17、S18、S19、S20、S21、S23、S24、S25、S26、S28、S35、S41、S43、S45、S47

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 47）`NL_REPLAY=strict pnpm check && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/leak.spec.ts` → W1 全部条件成立：基线与豁免清单为空、所有目录归层、零依赖环、kit 原语全部有真实屏幕使用、lint 0 warning、无超过 1500 行的源文件；泄漏扫描遍历四种语言下各屏的真实渲染文案，零原始 JSON、内部字段名与英文错误码 (on base: fails：基线与豁免清单非空，`tests/e2e-v8/leak.spec.ts` 尚不存在)
2. （原 49）`pnpm build && xvfb-run -a pnpm exec playwright test && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` → 全绿；`rg -n "novelive:port|MessageChannelMain" tests/e2e tests/e2e-v8` 只剩专门渲染异常卡片的一个 spec（文件头注明原因） (on base: fails：journey spec 尚不存在)

## Progress

- Review: blocked (base 7fb72f6f) — G4 初审 11 项，见 `gates/G4.md`。
- Review: blocked (base 30349c04) — 75–80 合并后 typecheck、边界、样式、构建、真实 Electron 13/13 通过（`accept-g4/joined.log`），独立复检仍有 #3、#8、#9，未放行 47。
- 2026-12-15 所有者同意继续修复 G4 #3、#8、#9，按 82–84 联合实测，必要时追加一轮定向审查。
- Check after: a2d51116 — NL_REPLAY=strict pnpm check 1856/1856，lint 零警告、依赖环与分层违规为零，构建及样式通过；Electron 四语扫描 4/4，默认 12/12，修正 500 章目录的首次观察滚动后 v8 81/81、1082 张截图。两套 E2E 均无 IPC 接管。证据见 47/{strict,build,leak,default-final,directory,v8-matrix}.log。
- Review: pass (base b72af4dd, reviewer oracle) — 所有者授权的 G4 定向复检三项均关闭，见 gates/G4-targeted.md；G3 两项按 71、81 实测。
