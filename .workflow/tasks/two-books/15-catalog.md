# 15: 校验实际模型 ID

**Effort:** two-books
**Blocked by:** None
**Covers:** W6
**Files:** packages/ui/src/features/settings/, tests/unit/v8/k7-settings.test.ts
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md，04-read 的冻结问题
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)

- [ ] 已取到目录时区分不存在的名称和匹配能力；允许合法自定义、离线或目录未知，不能提示虚假成功。
- [ ] 保留实际入口与复核回执；成片效果未经盲评净胜不默认，不改原工程，不加隐性出图请求。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
