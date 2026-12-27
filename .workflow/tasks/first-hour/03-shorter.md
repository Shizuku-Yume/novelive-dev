# 03: 一次填好首个文字模型，保留试写确认

**Effort:** first-hour
**Blocked by:** None
**Covers:** W3
**Files:** packages/ui/src/features/settings/, tests/e2e-v8/
**Read first:** .workflow/specs/first-hour.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 5cfa00bc0d4198052652f3fa9bba03d9dce5369d
**Status:** active

- [ ] 无需起供应商名称或先配角色；在同一个入口填地址、必要凭据和模型名，可按需获取列表或进入完整设置。不能保存明文密钥到额外位置。
- [ ] 同一份首段和空配置复走，核对点击、填写、显式确认、错误恢复和已有配置。

## Progress

- Check before: 5cfa00bc0，`.workflow/evidence/next/continuation-base.log`。
