# 51: W6 AppImage 真实模型短篇

**Effort:** v8-rebuild
**Blocked by:** 49
**Covers:** W6
**Delivers:** 接收 `NL_REAL_BOOK` 的共享真实实跑入口
**Files:** `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/51/**`, `tests/e2e-real/**`（TXT 与 EPUB 各自从真实导入入口进入）
**Read first:** `.workflow/specs/v8-rebuild.md` W6；`.workflow/decisions.md` 2026-12-11「agent-crew 返工」(3)；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`「验收场景」中验收列为 51 的各行
**Check:** `pnpm build && pnpm --filter @novelive/desktop package:linux`，解包 AppImage 后 `set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && NL_REAL_APP=<解包目录> NL_REAL_STOP_PROBE=1 NL_REAL=1 NL_REAL_UNTIL=chapter1 NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/51/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 干净用户目录下原创三章短篇的 TXT 与带图 EPUB 各自跑到首章发布并试玩，截图、会话导出与实际请求记录写入证据 (on base: fails：新界面与流程尚未落地)

- [ ] 把真实实跑入口改为接收 `NL_REAL_BOOK=<文件>`（TXT / EPUB / 样书共用），不再固定导入短篇；本任务用它分别跑 TXT 与 EPUB
- [ ] 核对备料与落笔两轮的实际请求：落笔无工具、预设首段、采样参数
- [ ] 停止与继续实测生效；全程截图；会话记录可读，无原始 JSON、英文推理或工具名
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（复核） S21、S22
