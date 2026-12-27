# 03: 一次填好首个文字模型，保留试写确认

**Effort:** first-hour
**Blocked by:** None
**Covers:** W3
**Files:** packages/ui/src/features/settings/, tests/e2e-v8/
**Read first:** .workflow/specs/first-hour.md
**Check:** `pnpm test tests/unit/v8/k7-settings.test.ts` → 专项通过 (on base: passes)
**Base commit:** 5cfa00bc0d4198052652f3fa9bba03d9dce5369d

- [x] 无需起供应商名称或先配角色；在同一个入口填地址、必要凭据和模型名，可按需获取列表或进入完整设置。不能保存明文密钥到额外位置。
- [x] 同一份首段和空配置复走，核对点击、填写、显式确认、错误恢复和已有配置。

## Progress

- Check before: 5cfa00bc0，`.workflow/evidence/next/continuation-base.log`。
- Check after: `pnpm test tests/unit/v8/k7-settings.test.ts` 通过。首次接入按域名预填供应商名称，填地址、密钥和模型即可返回原选段；留空模型名获取列表，取不到可手填。仍需自行点击生成。相同空配置 19→12 次点击、4→3 次填写，生成到完整首句 9.786 秒，两次文字请求。真实桌面覆盖拒绝、失败重试、带凭据地址和已有多供应商设置。
- Review: pass (base 5cfa00bc0d4198052652f3fa9bba03d9dce5369d, reviewer oracle)
