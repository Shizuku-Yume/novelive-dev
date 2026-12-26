# 01: 选段手法和导演语境提案

**Effort:** stage-direction
**Blocked by:** None
**Covers:** W1, W3
**Read first:** .workflow/specs/stage-direction.md
**Check:** `pnpm test tests/unit/v8/directive-anchor.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 实际草稿生成原生演出组，手动与导演建议共用校验，保护原有指令、相邻台词和取景。

## Progress

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: directive-anchor 与 direction 专项通过；实际文字服务在日常、勉强答应和动作场面分别建议保持、停顿、短促冲击，同义改写仍落在木板落地一句。见 `.workflow/evidence/stage-five/{units.log,creative.jsonl,pairs/}`，未据此开放无人自动运镜。
- 手动与模型共用选段约束；复核移动镜头、替换停顿、组间冲突，以及人物编号与站位同名时保留邻座。另见 `naming.log`。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
