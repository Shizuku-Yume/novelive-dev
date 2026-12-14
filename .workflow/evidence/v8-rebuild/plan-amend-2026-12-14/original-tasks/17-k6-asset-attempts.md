# 17: 单图尝试、处理认领与占位（K6 单图）

**Effort:** v8-rebuild
**Blocked by:** 10, 15, 16
**Covers:** W2
**Files:** `packages/creator/src/domain/assets/attempts/**`, `packages/creator/src/crew/workflow/steps/{paint,inspect}/**`, `packages/creator/src/crew/tools/art/**`（候选事件部分）, `packages/creator/src/contract/assets.ts`（尝试与处理部分）, `packages/creator/src/app/handlers/assets.ts`, `tests/unit/v8/k6-attempts.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §9.1、K6 前半；`.workflow/specs/v8-rebuild.md`「6」素材出错
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k6-attempts.test.ts` → 全绿；`tests/unit/v8/k6-attempts.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k6-attempts.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 新增 `asset_attempt`、`asset_resolution`、`asset.placeholder_ref`；`workflow.asset.retry({mode: same | rephrase})`、`usePlaceholder`、`skip`、`workflow.assetChanged`
- [ ] 改画面：按失败图、原方案与意见生成新方案并保存，交创作者比较（批准走 13 的决定，返工执行在 21）
- [ ] 测试：同一次失败只有一个处理认领生效（原图重试与改画面竞合）；重试再失败以新失败身份延续原事项；另一张失败图不挡这张重试
- [ ] 单图插话：`session.send` 的 `imageTiming: interrupt_one | next_image` 只取消或推迟所选尝试，批内其他图保留
- [ ] 未采用候选只发 `asset.candidateCreated`
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:610、R:613；C 项 C21、C24；行为规则 B15；验收场景（实现） S36、S38、S39、S40、S41
