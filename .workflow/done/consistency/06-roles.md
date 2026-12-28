# 06: 缩短导演与审稿说明

**Effort:** consistency
**Blocked by:** None
**Covers:** W6
**Files:** packages/creator/src/crew/roles/prompts/
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/visible-review.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b

- [x] 导演不超过 4500 字符，审稿同步精简。删除工具强制规则，统一冲突，一事至多一个示例。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: 导演 7,030→2,794，审稿 3,465→2,039，含空白。保留动作判断与身份边界，缺资料才查阅；工具字段不在模板复述。离线专项、复查恢复与 W2 严格回放通过，最后 5 文件 100 项；`pnpm typecheck`、边界、编译和 lint 通过。实测与候选取舍单列 08。
- Review: pass (base 170251f2b, reviewer oracle)

