# 07: 在本机验证原位更新

**Effort:** continuity-next
**Blocked by:** None
**Task type:** spike
**Covers:** W7
**Files:** tools/package/build.mjs
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-update-install.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 两个本地假版本，从旧版真实 FUSE 启动，经本地更新源下载、替换、重启后核对安装路径、版本和读取；隔绝公开更新源。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/m5-update-install.test.ts` 3 项通过。两次真实 FUSE 挂载、更新下载及重启、旧档续读见 `.workflow/evidence/continuity-next/fuse/receipt.txt` 和同目录校验收据。

## Findings

从 0.0.701 经应用的检查更新入口下载 0.0.702，两个测试包同一安装路径。隔离网络只有回环地址；本地源未支持多段范围请求，实际走完整下载。重启的只读 FUSE 挂载与旧进程不同，文件哈希与新包吻合，18 份阅读数据摘要相同。未重新导入即可续读第 0002 句并前进。退出后两处挂载消失。未测试公开源和差分下载。
