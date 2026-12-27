# 01: 独立对照动作章节全稿

**Effort:** shot-economy
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/creator/src/crew/tools/art/, tests/unit/v8/
**Read first:** .workflow/specs/shot-economy.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** dac08bddd39699d365977030ae870a922fbaad88

- [x] 独立读者对比整章两版分镜文字，确认保留转折、物件、地点身份与揭示时间。
- [x] 用正式编译器核对同一组句子、场序、停顿和关键插画；检验新增约 39 张降至约 18 张的方案，列出损失和应恢复的画面。质量优先，以独立读者同意且待画不超过 25 张的签收稿实画。

## Progress

- Check before: dac08bddd3，`.workflow/evidence/unattended/restart-base.log`。
- Review: pass (base dac08bddd3, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过，见 `.workflow/evidence/unattended/screening-ref.log`。整章回放见 `comparison/accepted/{report,reader}.json`，正文、场次及行号与原稿一致。

## Findings

首稿把 39 张新设计减到 20 张。独立读者否决：丢失挡枪的对手，敌我双方议事的地点也混在了一起。恢复关键人物与地点、修正退场、昼夜、免战牌和花狐貂形态后，另一名读者通读两版各 373 句，确认没有新增关键画面丢失。按相同起点算，最终稿要 32 张新设计而非 39 张，未达减半目标。按当前工程存量算，43 张正文图中有 17 张已采用、1 张只需复审，剩 25 张待画。六个新编号不等于只需画六张。不用高倍率裁切的多格图充数，不把文字分镜判断当成实图验收。
