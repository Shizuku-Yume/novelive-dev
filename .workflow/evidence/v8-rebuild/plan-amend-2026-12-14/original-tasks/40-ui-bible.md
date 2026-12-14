# 40: 设定集档案

**Effort:** v8-rebuild
**Blocked by:** 19, 21, 37
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{bible}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/bible.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「7」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.11；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §8.1–8.2、§8.4；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-reality-audit.md` 设定集各节；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/40/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/bible.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `bible-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/40/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] wire 原文阅读器路由与 `Citation` 落点 from 37
- [ ] 分页：角色、地点、插图、画风、世界与术语、原文、待确认；页头「让制作组改」带当前对象；截至章节防剧透
- [ ] 角色：左列主要 / 其他角色（超过 20 人才有搜索），中列立绘与 `KvRow`、造型与表情 120 格、称呼、已知事实、冲突与证据、变化时间线、人物关系，右列（≥1600）新造型候选、相关角色、出现位置；1440 一屏不滚动
- [ ] 地点：主图 `min(360px,40vh)`、变体 240×135；插图：画廊与详情列
- [ ] 图片上「换成我的图」「重画这张」只在悬停或键盘聚焦时出现；上传参考资料；不提供字段手改
- [ ] 世界与术语：译名表（原文、译名、注音）；画风页显示参考来源
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:611、R:612、R:613；C 项 C17、C18、C20；行为规则 B13
