# 01: 保住长任务依据，精简重复输入

**Effort:** context-craft
**Blocked by:** None
**Covers:** W1
**Read first:** .workflow/specs/context-craft.md
**Check:** `pnpm test tests/unit/agent-crew-runtime.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/context-craft/base.log)
**Base commit:** 7416357321ac81dabb157c27bae035b4bbe4865a

- [x] 同一读取缩减，不同版本、片段、错误、图像与交付不混用。

## Progress

- Check before: 216e61db，基线 6 文件 240 项通过（`.workflow/evidence/context-craft/base.log`）。
- Check after: 压缩保留导演分批交付；按已完成执行区分旧审图和当前任务。溢出不能因为查过技法就丢掉本轮审稿要求。双模型按明确称呼交接均保住限制。 44 个相关测试文件共 631 项通过，Electron 7 项通过，类型、lint、依赖边界、构建通过；见 `.workflow/evidence/context-craft/` 下 `reviewed-*.log`、`shots/`、`results.tsv`。
- Review: pass (base 7416357321ac81dabb157c27bae035b4bbe4865a, reviewer oracle)
