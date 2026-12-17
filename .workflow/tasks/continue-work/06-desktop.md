# 06: 存档、播放、分享与宿主的可恢复错误

**Effort:** continue-work
**Blocked by:** None
**Covers:** W6
**Files:** apps/desktop/src/**，packages/ui/src/{features/{player,install,share}/**,locales/*/{player,install,share,main}.json}，packages/player/src/**，tests/unit/{polish02-share-host,player-progress-ipc,m0-creator-watchdog,v8/continue-host*}.test.ts、tests/e2e-v8/{host-share,player}.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/polish02-share-host.test.ts tests/unit/player-progress-ipc.test.ts tests/unit/m0-creator-watchdog.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W6 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d
**Status:** blocked

- [ ] packages/creator/src/contract/player-progress.ts 区分明确的备份重建授权和普通保存。
- [ ] 落实 W6：损坏进度可显式备份并重建，备份失败不覆盖；播放中途素材丢失仅重试该资源，不整章打断。宿主断开不吞具体原因，保留重连；更新手动失败给可操作原因。
- [ ] 导出、包导入、旧清单/选择、读失败、空间与权限按真实原因区分，就地保留范围和重新检查、换位置等操作，取消不误报。不得回显原始异常或自动重放写命令。四语。

- [ ] 区分存档损坏与作品损坏，书库放行到播放器显式备份重建；必须从已安装作品卡和真实目录验证。

## Progress

- 损坏存档不再按空档覆盖；显式逐字节备份后重建。宿主、作品包和播放资源按故障位置处理。
- Check after: 18 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、host、workflow、assets、update；本地 503 后手动重试检查更新成功，证据复核通过）。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 旧存档分组损坏未识别，清理缩略图时出错。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 已安装作品的旧存档分组含空条目时，书库的继续游玩与目录先读存档并中止，无法进入已有的播放器修复入口。
- 工作分支：`wip/continue-work-recovery`。第二轮复核未通过，未合入开发主线。

## Blocked

已安装作品的旧存档分组含空条目时，书库的继续游玩与目录先读存档并中止，无法进入已有的播放器修复入口。

重新规划：区分存档损坏与作品损坏，书库放行到播放器显式备份重建；必须从已安装作品卡和真实目录验证。
