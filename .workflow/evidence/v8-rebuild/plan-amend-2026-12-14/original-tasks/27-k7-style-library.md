# 27: 画风库扩展（K7 画风）

**Effort:** v8-rebuild
**Blocked by:** 10
**Covers:** W2
**Files:** `packages/creator/src/style-library/**`（或迁入 `app/style-library`）, `packages/creator/src/contract/styles.ts`, `tests/unit/v8/k7-styles.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §8、K7「画风库」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-reality-audit.md` C13、C14
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts` → 全绿；`tests/unit/v8/k7-styles.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-styles.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `StyleDto.negativePrompts`：`create` 可写；`updateDescription` 省略时不变、传空数组时清空
- [ ] 本作画风参考：选中时复制描述、样张、排除要求与内容引用，与正式画风采用分开；正式采用走 10 的正式写入通道
- [ ] `styleLibrary.createFromWork({workId,styleRef,name})`：只复制已采用的样张，不反写本作，之后两端独立
- [ ] 参考图分析：逐张分类、分析步骤可重试、样本来源可见；应用级画风服务不依赖作品会话与工程库
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:614、R:615、R:616；C 项 C11、C12、C13、C14；行为规则 B14；验收场景（实现） S37
