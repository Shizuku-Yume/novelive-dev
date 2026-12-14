# 28: 导出清单、选择性安装与存档（K8 包）

**Effort:** v8-rebuild
**Blocked by:** 18
**Covers:** W2
**Files:** `packages/creator/src/domain/share/**`, `packages/creator/src/share/**`, `packages/format/src/package/**`, `packages/player/src/{progress,contract}/**`, `apps/desktop/src/{main/share.ts,preload/index.ts,save-data/**}`, `packages/creator/src/contract/{share,player-progress}.ts`, `tests/unit/v8/k8-share.test.ts`, `tests/e2e-v8/host-share.spec.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §12.2、K8「导出清单」「安装与另存」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-reality-audit.md` C42；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 重要问题「21 缺 Desktop 实际调用链」
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-share.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/host-share.spec.ts` → 全绿；`tests/e2e-v8/host-share.spec.ts` 在真实 Electron 中经 preload 与 Desktop host 调用导出、查验与安装；`tests/unit/v8/k8-share.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-share.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] `previewExport` 生成一次不可变清单；`export` 只写该清单，快照不可得返回 `stale_export`；测试：解包后的字节与清单逐条一致；未发布章只留目录位置；附件与参考原图不入包；勾选原文也只写已发布章的提取正文和可归属原图
- [ ] `inspectImport` 每作返回 `coverRef` 与按类 `assetStats`；`import` 接受逐作批准的版本对子集，`stale_import` / `invalid_selection`；测试：同包两部更新只批准一部，另一部安装与存档都不变
- [ ] `host.installed.outline`、`chapter` 按发布快照读取；`importAsProject` 读取完整目录并重映射身份，零可玩章也能建索引
- [ ] 删除存档数量上限（手动 60、总数 61）；安装更新时按复合身份迁移进度与存档
- [ ] Desktop main、preload 与 host 契约的实际调用链同步改为清单与逐作批准
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:595、R:596、R:622、R:623、R:624、R:625、R:626；C 项 C03、C39、C40、C41、C42、C43、C44、C45；行为规则 B12；验收场景（实现） S25、S46、S47、S48
