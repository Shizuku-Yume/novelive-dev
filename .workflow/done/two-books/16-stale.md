# 16: 清除已恢复的旧错误

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/app/handlers/crew.ts, tests/unit/v8/k2-sessions.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/k2-sessions.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 优先同一作品和职责下的后续成功；保留历史和真正待处理的其他工作，验证失败再成功。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/k2-sessions.test.ts` 通过。桌面真实样片入口确认失败→重试→空闲，历史错误仍可查看。修复后续追问与成功时间混用，二审通过。原两书离线复核，历史仍在。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
