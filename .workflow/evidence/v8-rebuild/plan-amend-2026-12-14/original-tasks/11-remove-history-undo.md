# 11: 删除版本历史、撤销与恢复旧版

**Effort:** v8-rebuild
**Blocked by:** 10
**Covers:** W2
**Files:** `packages/creator/src/domain/project/{schema,stores}/**`（历史表）, `packages/creator/src/agent-runtime/proposals.ts`, `packages/creator/src/app/handlers/**`（撤销与恢复处理器）, `packages/creator/src/editor/{history,revisions}/**`, `packages/creator/src/domain/script/**`（接收编辑算法）, `packages/creator/src/contract/{sessions,editor,events,slow}.ts`, `packages/creator/src/crew/tools/**`（撤销）, 相关测试, `tests/unit/v8/no-history.test.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「二」删除的机制；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K4 首段；`/home/shizuku/Project/Novelive/.workflow/research/v8-architecture-audit.md`「遗留物」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/no-history.test.ts` → 全绿；`tests/unit/v8/no-history.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/no-history.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 先把编辑算法（`editor/history/index.ts` 的写入逻辑）提取到 `domain/script`；保留 `pending_action`、线性会话、播放器回看与编辑器内存 Ctrl+Z
- [ ] 删除 `asset_version`、`history` 表与索引、旧指针、撤销快照、`proposal` 可撤销分级，以及 `session.proposal.undo`、`bibleAssets.restoreVersion`、`editor.undo/history/resolveHistoryAsset` 和相关事件、工具、文件归档与旧测试断言；`rg -n "asset_version|restoreVersion|proposal\.undo|editor\.undo|editor\.history|resolveHistoryAsset|undo_snapshot" packages/` 无结果
- [ ] 正式动作在提交时把文字差异或两张前后缩略图写入消息卡，不从当前内容回算；测试覆盖
- [ ] 删除前端文字写入设定集的入口（03 已收成一处）
