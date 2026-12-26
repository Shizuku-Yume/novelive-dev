# 09: 连续章节制作测量

**Effort:** creative-production
**Blocked by:** None
**Covers:** W6
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/k8-usage.test.ts` → 专项通过 (on base: passes)
**Base commit:** b4ba1eaa536ec75bd01c55007c1964b9417327aa

- [x] 用现有留存项目进行只读连续章核验，报告事实依据、耗时、返修及素材复用；无数据就标记缺失，不把请求跨度冒充端到端时间。

## Progress

- Check before: 640ff099，四文件 42 项通过，见 `.workflow/evidence/creative-production/followup-base.log`。
- Check after: `pnpm test tests/unit/v8/k8-usage.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。只读核对三组 20 章与 17 处邻章边界。未覆盖的 27 段实际已写，是标注偏移；另有 43 拍中 42 拍重复、两句说话人变化。259 次相邻复用字节相同。没有可靠整章工时，未用接口跨度代替。见 continuity09.json、drift/metrics.json。
- Review: pass (base b4ba1eaa536ec75bd01c55007c1964b9417327aa, reviewer oracle)
