# 25: 在新立绘构图时避免朝外

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/paint.ts, packages/creator/src/crew/workflow/steps/brief.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/f22-paint.test.ts` → 专项通过 (on base: passes)

- [ ] 画师资料写明已知的朝向与非对称。新画主立绘默认正面或轻微侧身，不覆盖用户明确要求和现有造型身份。
- [ ] 验证入口、旧版兼容、重试和作用范围；不镜像、不新增未确认的付费请求。

## Progress

- Check before: 1046b68da，五个专项 67 项通过。见 `.workflow/evidence/stage-presence/new-base.log`。
