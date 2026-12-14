# 41: 游玩与边玩边改

**Effort:** v8-rebuild
**Blocked by:** 18, 28, 34, 38
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{player}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/player.spec.ts`, `packages/player/src/**`（仅为热更与图层定位所需）
**Read first:** `.workflow/specs/v8-rebuild.md`「8」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.7；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §11；`/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/player-*.png`；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/41/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/player.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `player-*`、`review-play-*`、`play-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/41/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 舞台外观与能力完全保留 0.2.0：快存快读、已读跳过、自动播放倍率、存档（场景缩略图、无上限）、回看正序、旧档查看与删除、章末等待；覆盖层用毛玻璃；章节层用 `ChapterNav`
- [ ] 工程每个可玩章右上角两个透明图标「问制作组」「去剧本」，首章门禁时多「确认本章」；无顶栏、无遮罩；会话面板覆盖舞台，舞台不缩小（断言舞台 boundingBox 不变）；面板带当前句与场，可定位舞台图层
- [ ] 改动交付后原地刷新并提示「已更新」；只对当前发布及其实际资源热更，未采用图不热换；删除句后落到邻近句
- [ ] 导入的作品只有游玩操作；全局游玩偏好与设置页共享
- [ ] 清零 `controls.css` 的 lint 警告
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:596、R:624、R:625、R:626；C 项 C02、C27、C44、C45；行为规则 B15；验收场景（实现） S24、S25、S41、S43、S47
