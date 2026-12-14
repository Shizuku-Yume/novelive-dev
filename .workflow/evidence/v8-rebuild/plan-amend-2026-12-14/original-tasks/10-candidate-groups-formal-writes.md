# 10: 候选组与正式素材写入

**Effort:** v8-rebuild
**Blocked by:** 09
**Covers:** W2
**Files:** `packages/creator/src/domain/assets/**`, `packages/creator/src/crew/workflow/asset-pool/**`, `packages/creator/src/crew/tools/art/**`（采用与候选部分）, `packages/creator/src/contract/assets.ts`, `packages/creator/src/app/handlers/assets.ts`, `tests/unit/v8/assets-formal.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` K4「资料和图」；`.workflow/specs/v8-rebuild.md`「二」正式素材与参考资料分开；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 阻断 2、重要问题「正式图与参考资料不可混写」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/assets-formal.test.ts` → 全绿；`tests/unit/v8/assets-formal.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/assets-formal.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] wire 共同身份与事务接缝 from 09
- [ ] 候选组：每个候选保存派发时的 `styleRef`、`baseRef`；采用逐图核对，所选目标均已采用或明确放弃后结束该组
- [ ] 正式写入通道：监修通过后的采用、占位补图、「换成我的图」统一提交文件意图、登记、当前内容引用与依赖过期；素材池与现有采用路径迁到该通道，不再读写 `asset_version`
- [ ] 参考资料上传只进入本作资料：不能被采用、不发布、不清除过期；测试覆盖两者的区别
- [ ] 换基准图后旧差分保持过期
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:600、R:612；C 项 C23；行为规则 B08、B13；验收场景（实现） S35、S37
