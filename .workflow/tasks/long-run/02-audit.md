# 02: 核对漂移与边际用量

**Effort:** long-run
**Blocked by:** 01
**Task type:** spike
**Covers:** W2
**Files:** packages/creator/src/domain/
**Read first:** .workflow/specs/long-run.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)

- [ ] 按原文核对首末章称呼、语气、动机、事件和设定，给出具体位置。逐章列耗时、输入与输出、每千字用量和重试，区分重复出现、重复建档和重复付费画同图。
- [ ] 独立复核收据和文本。不能用总等待除以章数掩盖排队、创建和重试。

## Progress

- 已有逐章 `next/L/{ledger,trace,delivery,visuals,boundaries}.json`。待 01 发布复核后再生成最终统计；先按章节净字数归一化，把全卷共用的资料与定位图、各章写作/返修和绘制分列，区分并发请求总时长、跨章排队和人工确认。首尾章用原文和成片交叉核对主角一家人的称呼与口吻。

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
