# 14: 目录稀疏提交与不参与改编（K1 目录）

**Effort:** v8-rebuild
**Blocked by:** 12, 13
**Covers:** W2
**Files:** `packages/creator/src/domain/outline/**`, `packages/creator/src/crew/tools/source/**`（目录操作部分）, `packages/creator/src/contract/outline.ts`, `packages/creator/src/app/handlers/outline.ts`, `tests/unit/v8/k1-outline.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K1 目录与「目录范围」、§4.1 目录回看；`.workflow/decisions.md` 2026-12-14「v8 落地一致性」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-outline.test.ts` → 全绿；`tests/unit/v8/k1-outline.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k1-outline.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] wire `remap` from 12（拆合调序与出处映射同事务）
- [ ] 稀疏目录提交：改名、移动、`participatesInAdaptation` 都带基版；冲突时整批不写、保留稀疏草稿；整卷与批量按完整目录（含未加载部分）展开
- [ ] 只作参考的章不生成改编任务、不计入分母和首章候选；原书目录仍完整，玩家目录只列改编范围内的章
- [ ] 目录补按原段拆章、相邻章合并，卷级拆合与原始划分可见；不重置门禁
- [ ] `workflow.stage.get` 返回轨道顺序、适用性、实际结果与可改项（应用部分在 20）
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:599、R:600；C 项 C10、C19；行为规则 B05；验收场景（实现） S13
