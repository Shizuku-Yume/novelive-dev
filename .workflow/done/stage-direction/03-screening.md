# 03: 按真实舞台检查并复核选中画面

**Effort:** stage-direction
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/stage-direction.md
**Check:** `pnpm test tests/unit/v8/staging.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/stage-five/base.log)
**Base commit:** 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd

- [x] 制作台与预览进入；本地归并、按证据跳转、忽略与复查；只发送明确选中的实际连续画面，区分失败和未查。

## Progress

- Check before: b99f890a，8 个专项文件 71 项通过，见 `.workflow/evidence/stage-five/base.log`。
- Check after: staging 与 screening 专项通过。桌面拍摄转场和选帧；另由真实视觉服务核对原创样例三帧，指出占位素材和名字不一致，见 `.workflow/evidence/stage-five/{paired.log,trial-vision.log,vision.json}`。
- 首帧、黑场停顿、整章忽略后局部复查，以及意见自动滚入可见区域，见 `positioning.log` 和 `shots/screening-*`。 见 `.workflow/evidence/stage-five/` 下的 `final-units.log`、`integrated.log`、`*-release.log` 和 `shots/`。
- Review: pass (base 75982b74d7a242ccfd00de06cc1ae6106bfaf8bd, reviewer oracle)
