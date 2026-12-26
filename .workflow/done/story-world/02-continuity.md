# 02: 只从已见的一句继续

**Effort:** story-world
**Blocked by:** None
**Covers:** W1, W3
**Read first:** .workflow/specs/story-world.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 跨章、断线、返回旧线和新分支按有效句记录状态，玩家输入不重复，原作与自写角色均可接续。

## Progress

- 用户确认按交票的当句生效，关门时才离场。对保存并重开的事件顺序、持有人、关系和前后句在场状态逐项核对，见 `.workflow/evidence/stage-five/handover.log`。

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: player-reload 及分支持久化专项通过。Electron 工程与安装包开局、断线后从已见前缀续写、保留旧线均通过；留存 Re 工程副本在断网模型替身下走两位原作人物与自写角色，四线重启，未改发布和阅读进度。见 `.workflow/evidence/stage-five/{units.log,book.jsonl,trial-book.log,integrated.log,shots/}`。
- 工程和已安装作品均核对交票前、交票当句、关门后和旧线重开。按交接当句保留物品与关系，不回填后来退场。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
