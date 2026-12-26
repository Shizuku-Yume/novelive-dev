# 06: 成片对照与集成验收

**Effort:** creative-production
**Blocked by:** None
**Covers:** W1, W2, W3, W4
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/w2-loop.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
**Base commit:** 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e

- [x] 同组材料真实回放，匿名评审；未胜不默认。真实桌面与受影响调用方验收。

## Progress

- 集成验收：同一构建两批真实 Electron 入口 8 + 10 项全过。`.workflow/evidence/creative-production/{fixed-desktop,completion-desktop}.log`。逐组盲评判因见同目录 `judgments.json`，最终界面经独立视觉审查。

- Check before: 4c065d51，10 文件 162 项通过，四条原桌面路径可用。对照片段和判据已预先固定于 `.workflow/evidence/creative-production/frozen.json`。
- Check after: `pnpm test tests/unit/v8/w2-loop.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。独立审读及实拍判断见 evaluation.json、motion/、holdout/。旧稿仅在本机副本中处理；安静样本之一为留存分离稿，复测使用在册场次。真实文字与图像另以授权接口验证，未据少量样本外推整书胜率。真实操作见 chapter-selection.log、fixed-desktop.log；后续界面修改复跑 8 个专项文件 156 项通过。构建、类型、代码检查和边界分别见 passing-build.log、ui-types.log、passing-lint.log、ui-bounds.log。
- Review: pass (base 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e, reviewer oracle)
