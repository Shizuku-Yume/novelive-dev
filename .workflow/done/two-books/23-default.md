# 23: 未参与对照的短篇默认制作

**Effort:** two-books
**Blocked by:** 05, 07, 08, 09, 10, 11, 12, 17
**Task type:** spike
**Covers:** W7
**Files:** .workflow/specs/two-books.md
**Read first:** .workflow/specs/two-books.md
**Check:** `pnpm test tests/unit/v8/stage-performance.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2e70c274f5b6d39fc41ea8272c2b703c791d5908

- [x] 用 [契诃夫《凡卡》Garnett 英译本](https://www.gutenberg.org/files/13417/13417-h/13417-h.htm#link2H_4_0009) 完整正文，新工程、默认制作、不额外指示、不补写剧本、不手动配图。
- [x] 分开核对书信、动作和群像的自然机会、编剧或导演是否主动选择、最终是否采用和上屏。画面未出现不算成功。每次人工干预记入回执，总图数含本章不超过 40，无法恢复时如实记录停点。

## Progress

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/v8/stage-performance.test.ts` 通过。
- Review: pass (base 2e70c274f5b6d39fc41ea8272c2b703c791d5908, reviewer oracle)

## Findings

《凡卡》23 段，首稿与发布均 42 段信文和 1 个署名，7 场 105 句。真实桌面从默认样片到手动确认首章；安装包逐句走到全书完。鼻烟盒与揉眼在第 28–29、51 句实际上屏，第三书配置未指定动作。女佣只在叙述中回应，没有集体台词，未规划群像。另对《孔乙己》撤下全部调度的一次默认规划，集体酒客 5/5 在场，另有酒客仍独立；多提了一张群体笑脸，不能称仅一图或已出图。首轮两书重制用图 15，第三篇 18（含一张弃图），封存账本 33/40，无待定与未知。证据 third/desktop、third/verify、director-probe、relay/acting.sqlite.sha256。
