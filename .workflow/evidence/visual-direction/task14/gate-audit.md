# visual-direction 任务 14 收口：合并审计报告（gate-audit）

- **审计基线**：worktree `/home/shizuku/Project/Novelive-worktrees/vd-14`，分支 `visual-direction/14`，集成头 `8232a6bb`（`git diff 92a7d2c4..HEAD`，覆盖任务 11–13 合并结果）。
- **来源报告**：`gate-audit-fixes.md`（修复项审计）、`gate-cassettes.md`（磁带重录门禁）、`gate-suite.md`（套件运行证据）、`gate-visual.md`（视觉复核）。
- **汇总结论**：**0 项 blocking，0 项 major，9 项 minor**。`close-review.md` 指出的 3 项阻塞（B1–B3）及 4 条文档缺口全部修复并有通过测试佐证；`pnpm check`（197 文件 / 2488 passed / 2 skipped）与 `pnpm build` 全绿；全部磁带零实质漂移；视觉复核亮/暗双主题通过。所有 minor 均为非消费者可见或一致性改进项，已记入 followups，不阻塞收口。

---

## 一、发现汇总表（全部来源）

| 编号 | 来源报告 | 分级 | 位置 | 描述 | 处置 |
| --- | --- | --- | --- | --- | --- |
| F-01 | gate-audit-fixes（B1 末行） | minor | `packages/ui/src/pages/styles/detail/StyleDetailPage.tsx:262-263` | 画风详情页「确认入库」按钮的前置条件（`referenceMode !== 'samples' \|\| confirmedSampleCount > 0`）未对齐后端 `commands.ts:454-464`：原图模式 0 确认样本时按钮未同步禁用。后端仍以 `invalid_state` 拒绝，无数据泄漏或绕过风险。 | followup |
| F-02 | gate-audit-fixes（B2 末行） | minor | `packages/ui/src/pages/library/LibraryPage.tsx:608-651`；`packages/creator/src/share/installed.ts:28-35,66-68` | 「导入的作品」页签 `PackageWorkCard` 未接收/展示包内 `mainVisual`（`installed.ts` 亦未透传）；「我的工程」已全量接通，Task 12 / close-review B2 范围聚焦工程书库列表 `library.list`，属范围外遗留。 | followup |
| F-03 | gate-visual Minor-1 | minor | `packages/ui/src/pages/work/WorkPage.tsx:258-260`；`packages/ui/src/shell/AppShell.tsx:818-820` | 作品概览页 `HeroCard` 大封面与侧边栏「当前作品」缩略图仍无条件渲染 `GradientCover`，与已接入 `mainVisual` 的书库封面不一致。规格第 35 行与任务 12 文档只规定「书库封面」与「作品主色」，不构成阻塞。 | followup |
| F-04 | gate-visual Minor-2 | minor | `packages/ui/src/pages/work/WorkSettings.tsx:500,595,646,868`；`packages/ui/src/styles/base.css:163-177` | `WorkSettings` 抽屉内四个设置分组复用 `.glass-panel`，亮色模式下在实底 `--surface-overlay` 抽屉上仍触发 `backdrop-filter: blur(16px)`，而 DESIGN.md 约定抽屉等实底界面 chrome 不再使用 `backdrop-filter`。 | followup |
| F-05 | gate-visual Minor-3 | minor | `packages/ui/src/pages/work/WorkSettings.tsx:673-717`；`packages/ui/src/components/Form.module.css:16-33` | 无主视觉且未设主色时「恢复为主视觉取色」按钮仍以禁用态占位渲染（`hasMainVisual` 为 false 时无意义）；`TextInput` 传了 `aria-invalid={accentInvalid}` 但 `Form.module.css` 未定义 `.input[aria-invalid]` 错误样式，非法 hex 仅靠 Toast，输入框本身无视觉纠错态。 | followup |
| F-06 | gate-visual Minor-4 | minor | `packages/ui/src/pages/library/LibraryPage.module.css:355` | 无法读取作品列表信息行使用字面量 `gap: 2px` 而非 `var(--space-px-2)`，违反 DESIGN.md 间距只用 `--space-*` 的约定。 | followup |
| F-07 | gate-cassettes（原报告列 major，本报告降级为 minor） | minor | `tests/fixtures/cassettes/m2-gate/relay.mjs:241-257`；`tests/fixtures/cassettes/m2-gate/record.mjs` README 命令 | Electron 重录链 `record.mjs`+`relay.mjs` 腐烂：relay 的 `dispatchChat` 只认识 `submit_summary`/`submit_title`/`submit_rule_drafts`，不识别 kernel 化 `scene.write` 的 `submit_scene` finish tool，README 的重录命令必然 exit 1。**降级依据**：属预先存在（pre-existing）腐烂——relay.mjs 自 4175be28（2026-11-28）起从未认识 `submit_scene`，scene-write kernel 自 48b1f2b6（2026-11-29）起即用 `submit_scene`，均早于本 effort 基线 0773c093；本 effort diff 未触碰该路径，没有任何任务改了请求字节而漏重录；进程内 `author.ts` 重录与已提交磁带逐字节一致（仅 `recordedAt` 噪声），strict 回放链（`m2-gate.spec.ts` 1 passed）完好，断的只是将来的再生能力。 | followup |
| F-08 | gate-suite（§8.4，经 §9 run4 终验复核） | minor | `tests/e2e/support/window-manager.ts:63` | e2e 测试基础设施 flake：`startWindowManager` 等待 openbox 注册 `_NET_SUPPORTING_WM_CHECK` 的 10s 预算在 8 worker 并行 + `/tmp/.X*-lock` 残留（83 个，display 号被迫升高）的竞争下超时。run3 中击中 `m4-single-instance.spec.ts:152`（失败发生在 `privateDisplay()` 阶段，测试尚未启动被测应用）；run4 终验中该测试**通过**，坐实其随机落点特征（minor 定性维持）。分支完全未触碰 `apps/desktop/src/main`，非消费者可见问题，纯属 harness 健壮性。 | followup |
| F-09 | gate-suite（§8–9，run4 终验） | minor（环境问题，非产品 finding） | `tests/e2e/m3-controls.spec.ts:239`；`tests/e2e/m4-window-state.spec.ts:95` | 并行套件下的 X11/WM 时序 flake：`m3-controls` 整测试 30s 超时、`m4-window-state` maximized 轮询 5s 超时。run4 终验（低负载 2.8）仍仅这两项失败；两者隔离重跑各 3/3 通过、干净基线全量（92a7d2c4）以完全一致的方式失败，严格满足 environmental 两条规则——**非分支引入、非产品 bug**（触发不依赖极端负载，8 worker 并行本身即可制造竞争窗口），作为 harness 健壮性问题与 F-08 一并跟进。 | followup |

**未发现项说明**：blocking 0 项、major 0 项。gate-cassettes 原报告将 F-07 列为 major，本报告按「预先存在 + 回放链完好 + 非本 effort 引入」的既定裁决降级为 minor 并转入 followups；gate-suite 第一轮分诊曾将 m3-controls 暂列 finding，第 8 节干净基线对照后正式改判为环境问题（见 F-09）。

## 二、裁定（verdict）

**通过，可收口。** 理由：

1. **阻塞修复全落地**：B1（向导原图不进包 / 原图模式样本门槛 / 导出重导回环）、B2（主视觉接通书库封面与默认主色）、B3（裁切与分类覆盖全部已知角色并与工作台入卡规则分离）逐条有 PASS 测试佐证；文档四处缺口已修；`pnpm typecheck && pnpm lint` 退出 0，diff 内无 `.skip`/`.only`、无削弱断言、无新增豁免注释。
2. **套件全绿**：`NL_REPLAY=strict pnpm check` 197 文件 / 2488 passed / 2 skipped（2 个均为条件跳过，非回归）；`pnpm build` 退出 0。
3. **磁带健康**：11 个重录命令 exit 0，所有磁带重录后与已提交版本逐行一致（仅 `recordedAt` 预期噪声），无任务漏重录。
4. **e2e 无分支引入的失败**：run4 终验（`pw-run4.log`）121 passed / 3 skipped / 2 failed，退出码 1 仅因两个失败——`m3-controls` 与 `m4-window-state` maximized 均经严格规则确认为 environmental flake（隔离 3/3 通过 + 基线 92a7d2c4 同样方式失败），无 finding；run3 中受 harness flake 波及的 `m4-single-instance` 在 run4 通过（F-08 minor 定性维持）。分支 diff 未触碰任一失败路径的应用代码。
5. **视觉复核通过**：亮/暗双主题书库封面、空态、长标题溢出、作品设置主色行与聚焦态全部符合 DESIGN.md，4 项 minor（F-03 至 F-06）均为一致性/打磨项。
9 项 minor 全部转入 `/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/followups.md`「任务 14」节，不阻塞本次收口。
