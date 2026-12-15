# 64 · 阶段一验收记录（Creator 契约缺口与 35 界面去 JSON）

**Worktree:** `/home/shizuku/Project/Novelive-worktrees/v8-64`（分支 `v8/64`，基线 `9d129879b18faa6b7e1148902b7463ba22214d5e`）

## 清单逐项核对

| 卡片项 | 状态 | 说明 |
| --- | --- | --- |
| 1. 草稿结构化字段（插图 `category`/`note`；画风与造型 `notes`/`tags`/`extra`；`Illustrations.tsx` / `Visual.tsx` 去 `text` JSON） | 已完成 | `contract/drafts.ts` 扩展 `illustrations` 与 `visual` schema（`visual.candidateId` 改为可选以支持纯文字审阅修改）；`domain/impact/index.ts` 将 `category`/`note` 接入差异计算与 `screenIllustrations`，将 `notes`/`tags`/`extra` 接入差异计算、工作级设定集（`style` 的 `description`/`negativePrompts`/`supplement`，角色 `costumes[].description`）及 `asset.metadata`（采用候选图时经 `extraFiles` 与正式资产同事务原子落盘，无候选图时原子更新设定与资产修订）；`Illustrations.tsx`、`Visual.tsx`、`review/api.ts` 彻底移除 `JSON.parse/stringify`。 |
| 2. `editor.imageRevision` / `editor.regenerateImage` 解析卷内图 | 已完成 | 在 `domain/assets/registry.ts` 新增共享解析器 `resolveWorkAsset`（并拓宽 `resolveInheritedAssetRegistry` 的读取接口供 `Project` 与 `DomainProject` 共用），按 `series → volume → work` 叠加注册表并回落到 `asset` 表（覆盖与 `crew.rework.scope` 相同的全部资产集）。`editor/revisions/index.ts`（`imageState`）、`app/host/editor.ts`（`redraw`）与 `editor/revisions/editor.ts`（`resources`）均改为复用该共享解析器，删除 `imageState` 的 series 单表硬编码及冗余的 `resolveProjectRegistry` 依赖。 |
| 3. 标记提案公开生成入口与决策通道 | 已完成（creator 侧；37 UI 接线归阶段二） | 在 `contract/editor.ts` 新增 `proposedMarkSchema` 与 `markProposalCommands['editor.proposeMarks']`（聚合进 `contract/crew.ts` 的 `crewCommands`）；将标记存储/过滤/同步逻辑下沉到 `domain/script/marks.ts`（`editor/marks.ts` 薄转导出保持兼容），校验并拒绝内置保留标签；`app/handlers/editor.ts` 注册 `editor.proposeMarks`，在单事务内替换本章待确认标记、清理重复 `custom-mark` 事项、于制片会话创建 `actionKind: 'propose_marks'` 提案卡片与权威 `crew_item`/`decisionRef`；`domain/decisions/{validate,oral,write}.ts` 支持通过既有 `session.proposal.resolve`（及口头确认）原子写入 `work.json` `settings.customMarks` 或拒绝清理；`editor.resolveMark` 同步更新/关闭关联提案与事项。 |
| 4. 测试 | 已完成（creator 侧；37 E2E 归阶段二） | 新增 `tests/unit/v8/k4-contract-gaps.test.ts`（4 条回放用例），已验证在基线上 4/4 失败，修复后 4/4 通过。 |

## 变更文件

- `packages/creator/src/contract/drafts.ts`
- `packages/creator/src/contract/editor.ts`
- `packages/creator/src/contract/crew.ts`
- `packages/creator/src/domain/assets/registry.ts`
- `packages/creator/src/domain/assets/index.ts`
- `packages/creator/src/domain/assets/store.ts`
- `packages/creator/src/domain/assets/display-names.ts`
- `packages/creator/src/domain/impact/index.ts`
- `packages/creator/src/domain/script/marks.ts`（新增）
- `packages/creator/src/domain/script/index.ts`
- `packages/creator/src/domain/decisions/validate.ts`
- `packages/creator/src/domain/decisions/oral.ts`
- `packages/creator/src/domain/decisions/write.ts`
- `packages/creator/src/editor/marks.ts`
- `packages/creator/src/editor/revisions/index.ts`
- `packages/creator/src/editor/revisions/editor.ts`
- `packages/creator/src/app/host/editor.ts`
- `packages/creator/src/app/host/runtime.ts`
- `packages/creator/src/app/handlers/editor.ts`
- `packages/ui/src/features/review/api.ts`
- `packages/ui/src/features/review/Illustrations.tsx`
- `packages/ui/src/features/review/Visual.tsx`
- `tests/unit/v8/k4-contract-gaps.test.ts`（新增）

## 验证命令与结果

### 1. 基线失败证明（改动前运行新测试）
```text
$ NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k4-contract-gaps.test.ts
 ❯ tests/unit/v8/k4-contract-gaps.test.ts (4 tests | 4 failed) 248ms
   × 插图草稿的 category/note 与视觉草稿的 notes/tags/extra 经结构化字段暂存并穿透 apply 落库 — Unknown Error: 命令参数无效
   × 双卷工程中 editor.imageRevision / editor.regenerateImage / editor.selectImage 解析卷级、作品级与库内待画图 — Unknown Error: 找不到这张图。
   × editor.proposeMarks 生成标记提案并经由决策通道批准、拒绝、幂等与过期校验 — code: 'unsupported'
   × editor.proposeMarks 与 editor.resolveMark 同步状态，接受后关闭对应提案事项 — Unknown Error: 命令未注册
Test Files  1 failed (1) | Tests  4 failed (4)
exit 1
```

### 2. `rg` 检查审阅界面草稿 JSON 残留
```text
$ rg -n "JSON\.(parse|stringify)" packages/ui/src/features/review
（无任何匹配，0 条）
```

### 3. 全套门禁与构建
```text
$ NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries
- check:boundaries: 全项 OK（creator-subdomain-index: 37 -> 36, DOWN -1）
- tsc --noEmit: exit 0
- biome check && node scripts/check-ui-components.mjs: 0 errors (173 warnings, 127 infos)
- vitest run: Test Files 135 passed (135), Tests 1793 passed (1793) (34.64s)
- electron-vite build: main / preload / renderer 全部构建成功
exit 0
```

### 4. 真实 Electron Playwright E2E（`review.spec.ts`）
说明：当前 `v8/64` 工作树基线 `9d129879` 尚未合入 `Fix48E2E` 对 `tests/e2e-v8/support/studio.ts` 无 `NL_SHOTS_DIR` 时 Electron 默认 1080×720 窗口的修复（`review.spec.ts:219` 要求 `≥1280×800` 视口下「带意见重出候选」在首屏）。未越权改 `studio.ts`，改以标准三档视口（`NL_SHOTS_DIR` 指向临时目录并随后清理）实跑真实 Electron 验证：
```text
$ NL_SHOTS_DIR=/tmp/v8-64-review-shots /home/shizuku/Project/Novelive-omp-artifacts/v8-rebuild-2026-12-14/headless pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts
  ✓  1 tests/e2e-v8/review.spec.ts:7:1 › 审阅与回看：目录、插图、画风、造型 (25.7s)
  1 passed (26.2s)
exit 0
```
