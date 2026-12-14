# 27: 画风库扩展、导出清单与选择性安装（K7 画风、K8 包）

**Effort:** v8-rebuild
**Blocked by:** 17, 59, 60
**Covers:** W2
**Files:** `packages/creator/src/style-library/**`（或迁入 `app/style-library`）, `packages/creator/src/contract/styles.ts`, `tests/unit/v8/k7-styles.test.ts`, `packages/creator/src/domain/share/**`, `packages/creator/src/share/**`, `packages/format/src/package/**`, `packages/player/src/{progress,contract}/**`, `apps/desktop/src/{main/share.ts,preload/index.ts,save-data/**}`, `packages/creator/src/contract/{share,player-progress}.ts`, `tests/unit/v8/k8-share.test.ts`, `tests/e2e-v8/host-share.spec.ts`
**Read first:** `.workflow/research/ux-direction-v7.md` §8、K7「画风库」；`.workflow/research/ux-v8-reality-audit.md` C13、C14；`.workflow/research/ux-direction-v7.md` §12.2、K8「导出清单」「安装与另存」；`.workflow/research/ux-v8-reality-audit.md` C42；`.workflow/research/v8-plan-review.md` 重要问题「21 缺 Desktop 实际调用链」
**Base commit:** 5dd024deb1ced18ae971610059b917418179c1fb

- [x] 本任务由原 27、28 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] `StyleDto.negativePrompts`：`create` 可写；`updateDescription` 省略时不变、传空数组时清空
- [x] 本作画风参考：选中时复制描述、样张、排除要求与内容引用，与正式画风采用分开；正式采用走 09 的正式写入通道
- [x] `styleLibrary.createFromWork({workId,styleRef,name})`：只复制已采用的样张，不反写本作，之后两端独立
- [x] 参考图分析：逐张分类、分析步骤可重试、样本来源可见；应用级画风服务不依赖作品会话与工程库
- [x] `previewExport` 生成一次不可变清单；`export` 只写该清单，快照不可得返回 `stale_export`；测试：解包后的字节与清单逐条一致；未发布章只留目录位置；附件与参考原图不入包；勾选原文也只写已发布章的提取正文和可归属原图
- [x] `inspectImport` 每作返回 `coverRef` 与按类 `assetStats`；`import` 接受逐作批准的版本对子集，`stale_import` / `invalid_selection`；测试：同包两部更新只批准一部，另一部安装与存档都不变
- [x] `host.installed.outline`、`chapter` 按发布快照读取；`importAsProject` 读取完整目录并重映射身份，零可玩章也能建索引
- [x] 删除存档数量上限（手动 60、总数 61）；安装更新时按复合身份迁移进度与存档
- [x] Desktop main、preload 与 host 契约的实际调用链同步改为清单与逐作批准
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C11、C12、C13、C14、C03、C39、C40、C41、C42、C43、C44、C45；行为规则 B14、B12；0.2.0 恢复 R:614、R:615、R:616、R:595、R:596、R:622、R:623、R:624、R:625、R:626；验收场景（实现） S37、S25、S46、S47、S48

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 27）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-styles.test.ts` → 全绿；`tests/unit/v8/k7-styles.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-styles.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)
2. （原 28）`NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k8-share.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/host-share.spec.ts` → 全绿；`tests/e2e-v8/host-share.spec.ts` 在真实 Electron 中经 preload 与 Desktop host 调用导出、查验与安装；`tests/unit/v8/k8-share.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k8-share.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

## Progress

- 实现：Slack `#shizuku-dots` 上的 dot4（Astra Ultra 子任务），补丁基于 `0c033472`，改动 39 个文件。授权扩展了 creator 的 contract/style-library、contract/novelive（只改 `host.installed.outline`）、app/host/style-library，format 的 `src/model`、`src/playback`，Desktop 的分享 IPC 常量，以及受新契约影响的既有测试；清单见 `acceptance-map.md`。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries` 和 k7-styles、k8-share 两组定向测试，均退出 0（vitest 1726 项、定向 6 项）；完整 v8 Playwright 20/20，其中 `host-share.spec.ts` 在真实 Electron 中经 preload 与 Desktop host 完成导出、查验与安装。之后 rebase 到 61 之上（`fcdd63b4`）复跑：vitest 1732 项，k7/k8 与 k5/k6 共 5 组定向 55 项，均通过。
- 证据：`.workflow/evidence/v8-rebuild/27/{check,check-rebased,suite}.log`、`acceptance-map.md`
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map），运行时语义留给 G3 关口; user, 2026-12-14
