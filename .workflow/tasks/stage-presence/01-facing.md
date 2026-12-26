# 01: 让交谈双方看向彼此

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/direct.ts, packages/creator/src/domain/direction/, packages/format/src/model/bible.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes，15 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0
**Status:** blocked

- [ ] 造型登记左、右、正面或未知。复用同一造型的判断，换装后重核。以台上实际位置选择对向站位，不镜像，不改手动走位。
- [ ] 先看国王交谈两场，再核对佩剑、疤痕、单肩披风和文字；不确定不翻转。复查多人同框、反应切换和读档。

本地对照：`tracks.facing`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `6a0e683c` · 1–6
- `abb3391c` · 3–8
- `b2d902d6` · 10–15
- `0de011ef` · 7–12
- `630de498` · 2–6
- `edd0252b` · 2–6
- `5bc7d3b8` · 1–4
- `65cb6a57` · 4–8

独立树可临时接入播放器做原版/候选对照；正式渲染器只由 06 统一接入。未胜保留原版，提交判因而不是未使用的代码。

## Progress

- 调整：只换站位的盲评结果为 4 胜、0 负、4 平，四处朝外均已解决。未验证翻图有额外收益，保持原图，不提供没有实际用途的镜像授权。

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Review: blocked (base 2c672398d2)
- Review: blocked (base 2c672398d2)

## Blocked

原假设是编排工具可在导演提交后自动换位。重放会与用户主动调换冲突；补入退场的剧本也不能靠比较原指令可靠判等。停止此实现，不合入任何自动改写。按确认的新方向，朝向资料、导演初选、可比提案、画师构图和复核分别见 22–26。
