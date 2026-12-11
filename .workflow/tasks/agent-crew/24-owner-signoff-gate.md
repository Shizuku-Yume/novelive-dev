# 24: 返工终审：证据汇总提交所有者签收（agent 不给结论）

**Effort:** agent-crew
**Blocked by:** 16, 17, 18, 19, 20, 21, 22, 23
**Covers:** W1, W3, W4, W5, W6, W7
**Files:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task24/**`（只写证据与评审包，不改产品代码；发现问题时开新返工任务，不在本任务里修）
**Read first:** `.workflow/specs/agent-crew.md`（W1–W7）；`/home/shizuku/Project/Novelive/.workflow/decisions.md` 2026-12-11 返工条目；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/` 全部审计报告（逐条核对是否已解决）
**Check:** 按顺序运行并留存日志到 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task24/`：`pnpm check`（W1，0 warning、设计门禁白名单为空）；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task24/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "."`（W3 全部界面亮/暗）+ `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准整体复核；`pnpm build && xvfb-run -a pnpm exec playwright test`（W4）；打包 AppImage 后 `NL_REAL_APP=<解包目录> NL_REAL_STOP_PROBE=1 set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=chapter1 NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task24/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts`（W6，用 TXT 与 EPUB 各跑一次）；`~/novelive-testbooks/` 有书时跑 W5，没有则如实写阻塞 → 产出 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task24/owner-review.md` 并把任务状态停在「待所有者签收」 (on base: W3 复核严重偏离，W6 停在资料员阶段)

- [ ] `owner-review.md`：W1–W6 每项的命令、结果与证据路径；每个界面新旧截图并排（新图在左、0.2.0 在右）；审计 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/` 里每条 blocking/major 的处理结果（已修 + 证据，或仍未解决）；已知限制
- [ ] 不写「通过 / GO / PASS」结论；完成标准是评审包齐全并交给所有者。所有者签收后由主会话记录签收、合回 `main`
