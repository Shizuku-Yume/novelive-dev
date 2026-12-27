# 03: 展开查看图片服务的错误原文

**Effort:** image-quota
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/agent-runtime/, packages/creator/src/contract/, packages/creator/src/crew/tools/art/, packages/ui/src/features/sessions/, packages/ui/src/format/, tests/unit/
**Read first:** .workflow/specs/image-quota.md，DESIGN.md
**Check:** `pnpm test tests/unit/ui-format.test.ts tests/unit/agent-crew-runtime.test.ts tests/unit/v8/g3-73.test.ts` → 专项通过 (on base: passes)
**Base commit:** cac289b43851e8ccd90aec7c8755d41a6c1fd1ff
**Status:** active

- [ ] 从结构化错误的 providerCode、providerType、providerMessage 取脱敏原文；只记录实际返回的字段，不记录请求和凭据。
- [ ] 桌面实际图片失败后，概要仍简短，展开有详情，重开作品仍可见。检查常规 429、额度耗尽、非结构化回复与泄密样本；保留本地截图。

## Progress

- Check before: cac289b43，`.workflow/evidence/unattended/diagnostic-base.log`。
