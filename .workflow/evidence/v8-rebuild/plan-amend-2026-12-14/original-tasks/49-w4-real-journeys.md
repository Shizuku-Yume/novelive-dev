# 49: W4 真实入口端到端

**Effort:** v8-rebuild
**Blocked by:** 47
**Covers:** W4
**Files:** `tests/e2e-v8/journey*.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md` W4；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md`「验收边界与真实路径」；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`「验收场景」中验收列为 49 的各行；`/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/tasks/agent-crew/23-e2e-on-real-creator-and-followups.md`（本任务取代它）
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` → 全绿；`rg -n "novelive:port|MessageChannelMain" tests/e2e tests/e2e-v8` 只剩专门渲染异常卡片的一个 spec（文件头注明原因） (on base: fails：journey spec 尚不存在)

- [ ] 逐条走完规格 W4 列出的路径与 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中验收列为 49 的每一行，断言重新读取后的数据
- [ ] 接管 IPC 只保留给异常卡片渲染（生图失败、模型卡死），并断言零原始 JSON、零英文内部错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：验收场景（复核） S01、S06、S07、S08、S09、S10、S11、S12、S13、S14、S15、S16、S17、S18、S19、S20、S21、S23、S24、S25、S26、S28、S35、S41、S43、S45、S47
