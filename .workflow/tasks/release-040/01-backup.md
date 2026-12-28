# 01: 升级旧工程前备份可还原的 v1 数据库

**Effort:** release-040
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/domain/project/database.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/project-recovery.test.ts` → 定向检查通过 (on base: passes)

- [ ] 含 WAL 未落盘内容，失败不升级，不覆盖已有备份。隔离副本回退后用真实 0.3.8 打开。
- [ ] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
