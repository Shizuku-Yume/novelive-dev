# 53: 所有者签收门禁（agent 不给结论）

**Effort:** v8-rebuild
**Blocked by:** 48, 50, 51, 52
**Covers:** W1, W2, W3, W4, W5, W6, W7
**Files:** `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/53/**`（只写证据与评审包，不改产品代码；发现问题另开返工任务）
**Read first:** `.workflow/specs/v8-rebuild.md` W1–W7；`/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/tasks/agent-crew/24-owner-signoff-gate.md`（本任务取代它）
**Check:** 依次运行并留存日志到 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/53/`：`NL_REPLAY=strict pnpm check`（W1）、48 的 W2 闭环、49 的全部 E2E、50 的对照页与 `design-advisor` 结论、51 / 52 的实跑证据 → `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/53/owner-review.md` 汇齐每项命令、结果与证据路径，以及三联截图对照 (on base: fails：前置任务未完成)

- [ ] `owner-review.md`：W1–W6 每项的命令、结果与证据路径；每个界面 v8 原型 / 实装 / 0.2.0 三联对照；已知限制
- [ ] 不写「通过 / GO / PASS」；所有者签收后由主会话记录签收，并把 `v8-rebuild/integration` 合回 `main`
