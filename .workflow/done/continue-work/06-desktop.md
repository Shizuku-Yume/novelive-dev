# 06: 存档、播放、分享与宿主的可恢复错误

**Effort:** continue-work
**Blocked by:** None
**Covers:** W6
**Files:** apps/desktop/src/main/**，packages/ui/src/{features/{library,player}/**,locales/*/{library,player}.json}，tests/unit/v8/continue-host-progress.test.ts、tests/e2e-v8/{library,player}.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/polish02-share-host.test.ts tests/unit/player-progress-ipc.test.ts tests/unit/m0-creator-watchdog.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W6 在集成时另验）
**Base commit:** 59b21f4cecc210789385f4307c86b1a87158acb2

- [x] packages/creator/src/contract/player-progress.ts 区分明确的备份重建授权和普通保存。
- [x] 落实 W6：损坏进度可显式备份并重建，备份失败不覆盖；播放中途素材丢失仅重试该资源，不整章打断。宿主断开不吞具体原因，保留重连；更新手动失败给可操作原因。
- [x] 导出、包导入、旧清单/选择、读失败、空间与权限按真实原因区分，就地保留范围和重新检查、换位置等操作，取消不误报。不得回显原始异常或自动重放写命令。四语。

- [x] 区分存档损坏与作品损坏，书库放行到播放器显式备份重建；必须从已安装作品卡和真实目录验证。

## Progress

- 损坏存档不再按空档覆盖；显式逐字节备份后重建。宿主、作品包和播放资源按故障位置处理。
- Check after: 18 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、host、workflow、assets、update；本地 503 后手动重试检查更新成功，证据复核通过）。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 旧存档分组损坏未识别，清理缩略图时出错。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 已安装作品的旧存档分组含空条目时，书库的继续游玩与目录先读存档并中止，无法进入已有的播放器修复入口。
- 按用户指示重开。区分已安装作品和存档各自的读取失败；从书库两入口到播放器实跑，检查确认前保留原件、确认后逐字节备份。
- Check after: polish02-share-host、player-progress-ipc、m0-creator-watchdog 共 18 项通过；m5-saves 9 项通过。旧舞台在作品包更新时按位置重建，写入前校验新槽和归档。已安装作品损坏存档从两入口进入播放器、确认前不动原件、确认后逐字节备份，见 `.workflow/evidence/continue-work/recheck.txt`。
- Review: pass (base 59b21f4cecc210789385f4307c86b1a87158acb2, reviewer oracle)
