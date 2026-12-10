# 12: 编辑器与播放器联动、原地热重载与纯玩家退化

**Effort:** agent-crew
**Blocked by:** 10
**Delivers:** 接入侧边制片与热重载的编辑器/播放器及纯玩家模式闭环
**Files:** `packages/ui/src/pages/editor/**`, `packages/ui/src/pages/player/**`, `packages/ui/src/shell/**`, `packages/creator/src/domain/share/**`, `tests/e2e/agent-crew-editor-player.spec.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 2、How it is built 四）, `.workflow/decisions.md`（2026-12-10 播放器原地热重载）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm test:e2e -- tests/e2e/agent-crew-editor-player.spec.ts` → 编辑器同步、播放器原地热重载、导出排除附件与纯玩家退化 E2E 全绿 (on base: fails — `tests/e2e/agent-crew-editor-player.spec.ts` not yet created)

- [ ] wire 前段对话化制作入口 from 10
- [ ] wire `@novelive/format` 共享播放节拍与存档快照契约导出 from 01
- [ ] 全屏编辑器接入侧边唤出制片（自动带当前章/场/句）与就地直达编剧/导演，手动保存递增 `chapter.revision` 并写轻量 `sync`（下游出图进行中时在主线提示是否按新版重来），保持原文对照浮层共用 `source-index` 接口
- [ ] 全屏播放器（工程作品）接入侧边唤出制片支持边玩边改当前句/重画当前图：收到 `chapter.changed` 时重编译当前章并按稳定 `sentenceId` 原地恢复舞台；收到 `asset.changed` 时带 `?v=<revision>` 原地替换舞台立绘/背景不回跳
- [ ] 验证 `.novelive` 作品包导出自动排除 `<project>/attachments/`，导入作品包进入纯玩家模式时侧边栏仅显示「游玩」、隐藏「制作 / 编辑 / 设定集」且播放器不暴露创作控件；在 `tests/e2e/agent-crew-editor-player.spec.ts` 完整覆盖
