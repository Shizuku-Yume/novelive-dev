# 01: 升级旧工程前备份可还原的 v1 数据库

**Effort:** release-040
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/domain/project/database.ts
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/project-recovery.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** e4ba3d8671309952c3a5355f59a2425f92e9b1b1

- [x] 含 WAL 未落盘内容，失败不升级，不覆盖已有备份。隔离副本回退后用真实 0.3.8 打开。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Review: pass (base e4ba3d8671, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/project-recovery.test.ts` 随 10 文件 146 项通过。真实 0.3.8 创建的工程包含 WAL 最新提交，在写锁下另开只读连接备份，备份后才迁移。模拟写失败保持 v1，重复恢复保留第一次副本。用 0.3.8 打开两次还原的工程并读写设置，完整性检查均为 ok。真实旧安装权限失败在四语下提示原因，恢复权限后继续读取。证据 `.workflow/evidence/v040/backup/{upgrade,failed-write,final-restored,installed-ipc}.log`。
