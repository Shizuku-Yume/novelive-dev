# 23: E2E 改用真实 creator 与遗留跟进项

**Effort:** agent-crew
**Blocked by:** 19, 22
**Covers:** W3, W4
**Files:** `tests/e2e/agent-crew-onboarding-and-w3.spec.ts`, `tests/e2e/agent-crew-bible-hub.spec.ts`, `tests/e2e/agent-crew-ui.spec.ts`, `tests/e2e/m5-share*.spec.ts`, `tests/fixtures/agent-crew-*/**`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-ui-completion.md`（E2E 使用的运行时与有效断言）；`/home/shizuku/Project/Novelive-omp-artifacts/agent-crew-2026-12-10/followups.md`
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test` → 全部 E2E 通过；`rg -n "novelive:port|MessageChannelMain" tests/e2e` 只剩专门渲染错误/卡死卡片的那一个 spec（文件头注明原因） (on base: 3 个 agent-crew spec 接管 IPC)

- [ ] 前段核对、设定集维护（手改字段、本地换图、恢复旧版、带 Focus 跳角色）的 E2E 改为真实 creator + 预置工程 + 离线模型服务，断言重新读取后的数据，不只断言调用次数
- [ ] 接管 IPC 的写法只保留给异常卡片渲染（生图失败、模型卡死），并断言零原始 JSON、零英文内部错误码
- [ ] `m5-share*.spec.ts` 迁到作品设置抽屉里的导出入口
- [ ] followups.md 里其余仍成立的项逐条处理或写明已被 15–22 覆盖
