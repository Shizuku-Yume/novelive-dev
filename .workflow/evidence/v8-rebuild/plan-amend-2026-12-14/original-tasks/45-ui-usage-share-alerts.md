# 45: 用量、导出与分享、通知浮层

**Effort:** v8-rebuild
**Blocked by:** 25, 28, 29
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{usage,share,alerts}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/usage-share-alerts.spec.ts`（`features/share` 只含导出，安装归 `features/install`）
**Read first:** `.workflow/specs/v8-rebuild.md`「10」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.12、三.15；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §12；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/45/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/usage-share-alerts.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `usage-*`、`export-*`、`notifications-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/45/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 用量 T1：时间范围（含自定义日期与粒度）、KPI 五格、全宽图表（高 300，`--c1…--c6`）、明细表；按作品 / 章 / 模型 / 职务切换并可下钻；未统计工程的说明；无金额
- [ ] 导出与分享 T1 两列：左列按清单预览（卷、作品、章「含正文 / 仅目录 / 未发布」、素材统计、检查项可点到对应图或章、玩家看到的样子），右列 340 选项固定；导出位置、进度、取消、失败重试、实际版本
- [ ] 铃铛浮层：按作品分组（28px 封面、名称、待处理数），每条一行（成员头像、章场摘要、相对时间），已处理折叠到组尾，「全部标为已读」；点击按事项定位到具体尝试或候选组
- [ ] wire 通知深链载荷 from 29：系统通知点击与站内同一落点
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:621、R:622；C 项 C25、C38、C39、C40；验收场景（实现） S44、S45
