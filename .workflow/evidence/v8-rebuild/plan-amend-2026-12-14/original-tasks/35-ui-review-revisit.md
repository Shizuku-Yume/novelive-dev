# 35: 前段审阅与回看：目录、插图、画风、主要角色

**Effort:** v8-rebuild
**Blocked by:** 14, 20, 27, 33, 34
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{review}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/review.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「3」「6」；`/home/shizuku/Project/Novelive/.workflow/research/ux-v8-brief.md` 三.5、三.8；`/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §4、§8.4；`.workflow/decisions.md` 2026-12-13「v7 复查后的六项取舍」(1)；`/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md`
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/35/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；再由 `design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/direction-2026-12-12/shots-v8/` 的 `review-outline-*`、`outline-bulk-*`、`review-illustrations-*`、`review-visual-*`、`review-characters-*`、`revisit-*` 同名截图和 `/home/shizuku/Project/Novelive/.workflow/research/../evidence/agent-crew/baseline-0.2.0/` 为准逐张复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/35/design-review.md`，无未结 blocking / major (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

- [ ] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、07、08
- [ ] 目录：`ChapterNav` 加拆分、合并、改名、调序、卷级拆合与恢复原始划分，以及整卷 / 整章 / 批量「不参与改编」；只在目录保留「查看原文」；已制作内容先看 `ImpactList` 再应用；未完成导入可继续核对或放弃
- [ ] 插图筛选（仅原书有图时）：保留 / 排除、全选；上传额外参考图只作参考
- [ ] 画风审阅：来源列（自由创作或画风库，引用时显示「参考：画风库 · 条目名」）、4 张样张、就地编辑描述、「不要的写法」标签、「跟画师说」、确认画风；自由创作定稿后「存入画风库」
- [ ] 主要角色：按造型采用，带意见重出候选；回看画风或造型时选「只采用新依据，保留现有画面」或「重画列出范围」
- [ ] 审阅页与会话中的口头批准同步（行为断言）；各审阅页草稿暂离保留、明确放弃才清
- [ ] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [ ] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:599、R:600、R:601；C 项 C09、C10、C14、C15、C19；行为规则 B05；验收场景（实现） S13
