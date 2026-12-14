# 52: W5 真书实跑

**Effort:** v8-rebuild
**Blocked by:** 51
**Covers:** W5
**Files:** `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/52/**`
**Read first:** `.workflow/specs/v8-rebuild.md` W5
**Check:** `ls ~/novelive-testbooks/` 非空时，对其中一本样书运行 51 的实跑命令并加 `NL_REAL_BOOK=<样书路径>`（证据目录 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/52/real`），在真实模型接口下跑通首卷首章并试玩；目录不存在或为空时任务标 `Status: blocked`（等书） (on base: fails：新界面与流程尚未落地)

- [ ] wire 共享真实实跑入口 from 51
- [ ] 首卷首章可玩，会话记录可读；不得在缺书时声称通过
