# 08: 同造型表情的规划复用

**Effort:** creative-production
**Blocked by:** None
**Covers:** W5
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/k6-attempts.test.ts` → 专项通过 (on base: passes)
**Base commit:** b4ba1eaa536ec75bd01c55007c1964b9417327aa

- [x] 同批可用的表情共享不变的底图和造型规划，逐张出图、独立验收和重试，不等齐其他图。用实测区分规划与图片请求。

## Progress

- Check before: 640ff099，四文件 42 项通过，见 `.workflow/evidence/creative-production/followup-base.log`。
- Check after: `pnpm test tests/unit/v8/k6-attempts.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。四个同造型表情并发时，同一画风文档读取 8 → 2，仍逐图生成、复核和重试。另以真实接口画出一张常态与两张差分，三张均可辨认；透明轮廓一致，衣服仍有轻微色差，未合并付费请求。见 live-art/{metrics,comparison}.json。
- Review: pass (base b4ba1eaa536ec75bd01c55007c1964b9417327aa, reviewer oracle)
