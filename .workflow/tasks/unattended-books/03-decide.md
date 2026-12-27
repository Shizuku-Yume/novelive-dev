# 03: 按书数筛选共性问题

**Effort:** unattended-books
**Blocked by:** 02
**Task type:** spike
**Covers:** W3
**Files:** packages/creator/src/crew/, tests/unit/v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)

- [ ] 只对至少两本均有独立证据的同一问题提出共性修复。保留单本和读者分歧，不能计作通过或以样例硬编码。
- [ ] 每个候选列出书、实际位置和原因，区分共同上游缺陷与仅症状相似。确认后再拆修复任务，不先修同一本。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
