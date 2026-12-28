# 12: 公开发布和真实升级验收

**Effort:** release-040
**Blocked by:** 11
**Task type:** spike
**Covers:** W12
**Files:** tools/release/tree.sh
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-update-install.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** 181d26b5f7f1021a8e66f379c97b3e6b1e7f5080

- [x] 生成并核对发布树和 origin/main 提交，维护者核对并明确放行后才推 v0.4.0；校验发布后文件、哈希与真实 0.3.8 公开源升级。发布后不换包。
- [x] 真实入口与异常路径均保留收据。

## Progress

- 维护者重启后由 6658 接续 6752，核对记录后明确放行。推送前 `origin/main` 仍为 `08d0e48ab`，快进至 `7f9bcbaae` 后推送 `v0.4.0`，未强推。开发提交 `889df78cb` 过滤后的树与公开提交相同，树为 `40eef61eb4acd0f7010dd6908adc8f0b583ca758`。见 `.workflow/evidence/v040/public/{tree.json,before.txt}`。
- [Release 52244859910](https://github.com/Shizuku-Yume/Novelive/actions/runs/52244859910) 的版本检查、CI、三平台构建和发布均成功。[0.4.0](https://github.com/Shizuku-Yume/Novelive/releases/tag/v0.4.0) 是正式版，发行说明与定稿一致。未替换制品。

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Check after: `pnpm test tests/unit/m5-update-install.test.ts` 3 项通过。正式版下载 11 个文件，全部与 GitHub 摘要一致；10 个 payload 与 `SHA256SUMS.txt` 一致，三个 latest 文件所列名称、大小、SHA-512 均匹配。全新隔离目录、无更新源覆盖，公开 0.3.8 下载并原位重启至公开 0.4.0，进程 29 → 233。正式包 SHA-256 `460c7951fbf90097e82e8ccbf2f924474b7264545fdfb41e8d6e447bfcf7385c`，内嵌应用与候选哈希一致；无 NVIDIA 设备占用，退出后挂载已释放。收据 `.workflow/evidence/v040/public/{metadata.json,workflow.json,verified.json,verified.log,update-tests.log}`、`v040/update/public.LfzbHc/{session.log,fds.jsonl,04-downloaded.png,06-verify.png,result.txt,cleanup.log}`。
- Review: pass (base 181d26b5f7, reviewer oracle)

## Findings

`pnpm test tests/unit/m5-update-install.test.ts` 3 项通过。正式版下载 11 个文件，全部与 GitHub 摘要一致；10 个 payload 与 `SHA256SUMS.txt` 一致，三个 latest 文件所列名称、大小、SHA-512 均匹配。全新隔离目录、无更新源覆盖，公开 0.3.8 下载并原位重启至公开 0.4.0，进程 29 → 233。正式包 SHA-256 `460c7951fbf90097e82e8ccbf2f924474b7264545fdfb41e8d6e447bfcf7385c`，内嵌应用与候选哈希一致；无 NVIDIA 设备占用，退出后挂载已释放。收据 `.workflow/evidence/v040/public/{metadata.json,workflow.json,verified.json,verified.log,update-tests.log}`、`v040/update/public.LfzbHc/{session.log,fds.jsonl,04-downloaded.png,06-verify.png,result.txt,cleanup.log}`。
