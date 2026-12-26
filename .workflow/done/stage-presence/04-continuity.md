# 04: 纠正退场、表情与图文矛盾

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W1, W2
**Files:** packages/creator/src/crew/tools/art/screening.ts, packages/creator/src/contract/screening.ts, packages/ui/src/features/script/Screening.tsx
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes，12 项)
**Base commit:** 2c672398d2e8db0293e7b4f031adc4fd8a4351b0

- [x] 检查按实际播放顺序还原人物占槽、退场和表情生效的那拍。人物刚走又回来不能凭词判错。区分已有图可换、可调站位或撤人、需要事件图三类，给出前后句与局部改法。
- [x] 复看退场后仍占 22 拍及 6 拍、笑容晚一拍、勒马无马、日景夜图。可跳转、保留、复查；不得自动删词、新增付费图或整章重排。

本地对照：`tracks.continuity`。按每场的正文拍号（从 1 起，含首尾）取窗，预先恢复继承状态：

- `f73ddcd8` · 7–31
- `98ed512c` · 5–14
- `7fc5342b` · 4–9
- `edd0252b` · 1–6
- `94538e11` · 1–7
- `ceed65ae` · 1–3
- `51d51504` · 3–7
- `0e746705` · 16–20

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过。19 项含移动后位置；8 窗本地回放检出两次滞留（22、6 句）与延迟表情，动作和场景只提示抽查。Electron 2 项通过，18 张截图。见 04-continuity.json、cues-e2e.log、cue-shots。
- Review: pass (base 2c672398d2e8db0293e7b4f031adc4fd8a4351b0, reviewer oracle)
