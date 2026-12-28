<!-- workflow:start -->
# Technical Debt

Track code friction worth fixing later, backed by concrete evidence. Remove entries in the commit that fixes them. If the user declines a fix, delete the entry; log in `decisions.md` (`Decided by: user`) only if future agents are likely to re-propose the same cleanup.

## Format

Add `## <Concrete symptom>` headings under `## Entries`:

```markdown
## Order total computed in three places

- **Where:** <files or modules>
- **Added:** <YYYY-MM-DD>
- **Priority:** fix-now | worth-doing | only-if-grows
- **Problem:** <what is wrong, with evidence>
- **Solution:** <plain-language fix and rough cost>
```
<!-- workflow:end -->

## Entries

## 已处理的多行规则在会话历史中折成一段

- **Where:** `packages/ui/src/features/sessions/DecisionHistory.tsx`
- **Added:** 2026-12-26
- **Priority:** only-if-grows
- **Problem:** 待确认卡保留规则换行，确认后的历史卡以普通文本显示，同一条多行规则在前后两处排版不同。规则原文未改动。
- **Solution:** 历史卡的规则正文和示例复用待确认卡的换行样式，补一例多行规则确认后的界面核对。

## 短章里明确写出的笑容没有演出来

- **Where:** `packages/creator/src/crew/roles/prompts/director.md`，`packages/creator/src/crew/tools/art/direct.ts`
- **Added:** 2026-12-28
- **Priority:** only-if-grows
- **Problem:** 《风铃归位》第 6 句「她笑着抽掉棉线。」（`#6d47`）仍用开场的 `linxia/apron/neutral`，9 句共用一张立绘，没有表情差分。导入时要求「同一套衣服和自然神情」。原始理由已随临时档清掉，未知。不能据此判定是导演取舍还是规则漏判。
- **Solution:** 下一版用 `.workflow/evidence/v040/candidate/ZH/` 中的同名原文、导入截图和导出包对照，只重跑一次文字导演规划，保留 `art_direct.summary` 与该句的 `decisions`，再判断是否需要调整安静场景的表情规则。
