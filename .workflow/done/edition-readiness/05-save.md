# 05: 让阅读位置比空位醒目

**Effort:** edition-readiness
**Blocked by:** 01
**Covers:** W5
**Files:** packages/ui/src/features/player/controls/, tests/e2e-v8/player.spec.ts
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-progress-ipc.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f

- [x] 存档以画面和可辨识的台词或自定名称为主，空位轻量，保存前后格子稳定。读档、覆盖、改名、删除、分页和键盘均可用。
- [x] 空白、单档、六档及翻页的格子不跳；鼠标和键盘均能改名、删除与覆盖。

## Progress

- Check before: cf5bf4483，`.workflow/evidence/next/Q12-base.log`。
- Check after: `pnpm test tests/unit/player-progress-ipc.test.ts` 通过。Q2 每档实存不同句，空、单、满六格稳定，回读首句。Q3 英文 30 个焦点，T3 四语 1280×720 分页、删除、Esc 取消及焦点恢复；T4 英日确认明确标出槽号或快存，删完回当前页。640 快存不推挤六个手动槽，旧版存档升级删除不改阅读进度。桌面 final13 五项均过。
- Review: pass (base cf5bf4483634c6ab35fa69f9abef624203f1946f, reviewer oracle)
