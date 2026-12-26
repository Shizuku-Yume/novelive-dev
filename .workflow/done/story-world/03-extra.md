# 03: 把选定的走法制成番外

**Effort:** story-world
**Blocked by:** None
**Covers:** W4
**Read first:** .workflow/specs/story-world.md
**Check:** `pnpm test tests/unit/agent-crew-export-pure-player.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 限定本线和起止句，预览公开内容与可用画面，独立草稿可编辑和离线分享，不自动出图或发布。

## Progress

- 恢复勾选人物时只恢复公开台词，私下对话仍需逐句同意；在工程与安装包分别实跑。见 `.workflow/evidence/stage-five/side.log`。

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: agent-crew-export-pure-player 与 side-story 专项通过。Electron 选分支、剔除不公开的台词、编辑、手动发布、导出、离线读完并核对原稿和存档，见 `.workflow/evidence/stage-five/{units.log,integrated.log,shots/}`。
- 分支选段、私聊逐句授权、改稿后独立发布及离线回放通过。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
