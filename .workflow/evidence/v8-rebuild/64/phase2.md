# 64 阶段二与 35b 测试翻正验收记录

- 工作树：`/home/shizuku/Project/Novelive-worktrees/v8-64`（分支 `v8/64`，基线 `fc6a2d84` 已基于 `37 + 35b` 变基；阶段二改动保留在工作区未提交）
- 不动 `.workflow/` 其他文件，不提交、不推送。

## 检查项完成情况

| 检查项 | 状态 | 说明 |
|---|---|---|
| 1. 37 `PendingImages` 接通卷内图并去内部 ID | 已完成 | `packages/ui/src/features/script/PendingImages.tsx` 通过 `editor.imageRevision` / `editor.selectImage` / `editor.discardPending` 正常读取与采用/丢弃卷内（volume 注册表）背景和角色立绘；标题改为展示 `label`（人物名或「背景」/「立绘」）与改图说明 `instruction`，不展示 `assetId` 或原始 JSON。 |
| 2. 37 标记提案入口与四语词条 | 已完成 | `packages/ui/src/features/script/Script.tsx` 在「待选结果」弹窗接入「新建标记提案」表单（标记名、标记样式、逐字生效），调用 `editor.proposeMarks` 走已有提案/决策通道，待审计数纳入 `markSuggestions.length`，列表展示名称、样式、逐字/整段标签与采用/丢弃操作；`packages/ui/src/features/script/Rows.tsx` 行检查器读取 `editor.settings.customMarks` 供行内直接应用已采用自定义标记；四语 `packages/ui/src/locales/{zh-CN,zh-TW,en,ja}/script.json` 补齐 6 个词条。 |
| 3. 37 E2E 断言（卷内图待选 + 标记提案） | 已完成 | `tests/e2e-v8/script-source.spec.ts` 新增 R619 卷内背景图（`corridor/day`）与角色立绘（`alice/casual/neutral`）经 `editor.imageRevision` / `editor.regenerateImage` 生成候选、在界面采用画面 1（修订号 +1）与丢弃另一组的断言；新增通过界面表单提交 `glow`（逐字生效）并采用写入 `settings.customMarks` 且在行检查器出现按钮、提交 `fade` 并丢弃不写入设置的断言。 |
| 4. 35b `review.spec.ts` 翻正 | 已完成 | `tests/e2e-v8/review.spec.ts` 移除口头确认 `screen_illustrations` 仍停留在 `open` 的负断言，改为取消第 2 张插图并等待草稿暂存后，经 `session.send('可以')` 断言 `crew.item` 变为 `resolved`、`canvas.get('illustrations')` 回读到第 2 张 `keep: false`、且流程推进至 `choose_style`。 |
| 5. 35b `assets.spec.ts` 翻正 | 已完成 | `tests/e2e-v8/assets.spec.ts` 移除派生范围重画报 `stale` 的负断言，改为断言 `crew.rework.get` 终态 `success`、`targets` 为 `['alice/casual/smile']`、基础立绘修订号 +1 且内容更新、派生表情标为 `stale` 且修订号 +1、重画 `inputRef.assetRevision` 与 `derived.revision` 一致、`baseRef.contentId` 与新立绘 `currentContent.contentId` 一致、且至少产出 1 张候选图。 |

## 阶段二改动文件（10 个，未提交）

- `packages/ui/src/features/script/PendingImages.tsx`
- `packages/ui/src/features/script/Script.tsx`
- `packages/ui/src/features/script/Rows.tsx`
- `packages/ui/src/locales/zh-CN/script.json`
- `packages/ui/src/locales/zh-TW/script.json`
- `packages/ui/src/locales/en/script.json`
- `packages/ui/src/locales/ja/script.json`
- `tests/e2e-v8/script-source.spec.ts`
- `tests/e2e-v8/review.spec.ts`
- `tests/e2e-v8/assets.spec.ts`

（阶段一 + 35b 后端修复已提交于 `fc6a2d84`，共 23 个文件。）

## 验证命令与实际输出

1. 四语词条与样式门禁：
   - `pnpm exec vitest run tests/unit/m5-locales.test.ts` → `Test Files 1 passed (1)`, `Tests 7 passed (7)`
   - `pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `review` 目录 JSON 排查：
   - `rg -n "JSON\.(parse|stringify)" packages/ui/src/features/review` → 0 条匹配（退出 1，无残留）
3. 全量严格回放门禁、构建与边界检查：
   - `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` → 退出 0
     - `check:boundaries`：全部 OK（`creator-subdomain-index`: 37 → 36，`DOWN (-1)`）
     - `tsc --noEmit`：0 错误
     - `biome check && node scripts/check-ui-components.mjs`：0 错误（173 warnings, 149 infos）
     - `vitest run`：`Test Files 135 passed (135)`, `Tests 1795 passed (1795)` (49.79s)
     - `electron-vite build`：main / preload / renderer 全部构建成功
4. `assets.spec.ts` 最后一行微调后复核：
   - `pnpm exec biome check tests/e2e-v8/assets.spec.ts && pnpm typecheck` → 0 错误
5. 真实 Electron Playwright E2E（4 个规格全跑，临时截图目录已清理）：
   - 命令：`NL_SHOTS_DIR=/tmp/v8-64-shots /home/shizuku/Project/Novelive-omp-artifacts/v8-rebuild-2026-12-14/headless pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts tests/e2e-v8/assets.spec.ts tests/e2e-v8/script-source.spec.ts tests/e2e-v8/script.spec.ts`
   - 结果：`11 passed (2.7m)`，退出 0：
     - `assets.spec.ts`：4/4 passed（含 2 条 35b 规格与翻正后的派生范围重画断言）
     - `review.spec.ts`：3/3 passed（含翻正后的插图口头确认断言）
     - `script-source.spec.ts`：2/2 passed（含卷内图待选采用/丢弃与自定义标记提案采用/丢弃断言）
     - `script.spec.ts`：2/2 passed
