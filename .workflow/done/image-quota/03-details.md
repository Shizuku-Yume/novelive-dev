# 03: 展开查看图片服务的错误原文

**Effort:** image-quota
**Blocked by:** None
**Covers:** W4
**Files:** packages/creator/src/agent-runtime/, packages/creator/src/contract/, packages/creator/src/crew/tools/art/, packages/ui/src/features/sessions/, packages/ui/src/format/, tests/unit/
**Read first:** .workflow/specs/image-quota.md，DESIGN.md
**Check:** `pnpm test tests/unit/ui-format.test.ts tests/unit/agent-crew-runtime.test.ts tests/unit/v8/g3-73.test.ts` → 专项通过 (on base: passes)
**Base commit:** cac289b43851e8ccd90aec7c8755d41a6c1fd1ff

- [x] 从结构化错误的 providerCode、providerType、providerMessage 取脱敏原文；只记录实际返回的字段，不记录请求和凭据。
- [x] 桌面实际图片失败后，概要仍简短，展开有详情，重开作品仍可见。检查常规 429、额度耗尽、非结构化回复与泄密样本；保留本地截图。

## Progress

- Check before: cac289b43，`.workflow/evidence/unattended/diagnostic-base.log`。
- Check after: `pnpm test tests/unit/ui-format.test.ts tests/unit/agent-crew-runtime.test.ts tests/unit/v8/g3-73.test.ts` 127 项通过；桌面当前失败与历史失败展开并重开 2 项通过。大小写域名修复后的 HTTP 落库与重开回归随 201 项通过。见 `.workflow/evidence/unattended/{details-after.log,cards-after.log,details-after/,receipt-final.log}`。
- Review: waived — 已二审，末项大小写域名修正后以专项回归验收，不再开第三轮；维护会话授权自行处理，2026-12-28。
