# 15: 校验实际模型 ID

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/features/settings/, tests/unit/v8/k7-settings.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 已取到目录时区分不存在的名称和匹配能力；允许合法自定义、离线或目录未知，不能提示虚假成功。
- [x] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/k7-settings.test.ts` 通过。有实际目录时按完整名称提示，保留自定义型号；唯一分隔符/大小写匹配才建议。设置页六张实拍通过，专项 10 项，目录未知不加请求。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)
