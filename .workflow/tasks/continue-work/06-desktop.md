# 06: 存档、播放、分享与宿主的可恢复错误

**Effort:** continue-work
**Blocked by:** None
**Covers:** W6
**Files:** apps/desktop/src/**，packages/ui/src/{features/{player,install,share}/**,locales/*/{player,install,share,main}.json}，packages/player/src/**，tests/unit/{polish02-share-host,player-progress-ipc,m0-creator-watchdog,v8/continue-host*}.test.ts、tests/e2e-v8/{host-share,player}.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/polish02-share-host.test.ts tests/unit/player-progress-ipc.test.ts tests/unit/m0-creator-watchdog.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W6 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d
**Status:** active

- [ ] 落实 W6：损坏进度可显式备份并重建，备份失败不覆盖；播放中途素材丢失仅重试该资源，不整章打断。宿主断开不吞具体原因，保留重连；更新手动失败给可操作原因。
- [ ] 导出、包导入、旧清单/选择、读失败、空间与权限按真实原因区分，就地保留范围和重新检查、换位置等操作，取消不误报。不得回显原始异常或自动重放写命令。四语。
