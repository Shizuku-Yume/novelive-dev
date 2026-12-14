# 22: 导入识别、系列与改名（K7 导入）

**Effort:** v8-rebuild
**Blocked by:** 14, 19
**Covers:** W2
**Files:** `packages/creator/src/import/**`（识别与建档分离）, `packages/creator/src/app/import/**`, `packages/creator/src/domain/series/**`, `packages/creator/src/contract/{import,series}.ts`, `packages/creator/src/app/handlers/{import,series}.ts`, `tests/unit/v8/k7-import.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §2、K7「导入」「识别与建档分离」「改名」；`.workflow/specs/v8-rebuild.md`「2」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts` → 全绿；`tests/unit/v8/k7-import.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-import.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `import.inspect`：五种格式返回格式、编码与置信度（含候选编码）、语言、书名、作者、章与图数量、预览和可复用解析引用；不可复制文字的 PDF 返回明确原因
- [ ] `import.file` 接收解析引用、系列与阅读顺位、创作选项（含 `participatesInAdaptation` 预填）和画风参考；可取消，取消后能续办；首卷归属统一
- [ ] `crew.series` 严格按系列 → 卷 → 作品 → 章，带封面、顺位、跨作角色与去重统计；导入的作品不参与工程调序
- [ ] `work.rename({expectedOutlineRevision})` 与目录共用写入，发 `library.changed` 与 `crew.boardChanged`
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:597、R:598、R:601；C 项 C03、C04、C05、C06；验收场景（实现） S11、S12
