# 58: 12 与 15 的跨单接线：会话出处统一类型、拆合写入锚点重定向

**Effort:** v8-rebuild
**Blocked by:** 12, 15
**Covers:** W2
**Delivers:** 补完 12 的第 4 项（成员回复、会话引用用同一种结构化出处）与 15 的锚点重定向贯通；两张卡对账表里标「缺」的合并项
**Files:** `packages/creator/src/contract/{drafts,sessions,source}.ts`、`packages/creator/src/domain/sessions/**`、`packages/creator/src/domain/drafts/**`、`packages/creator/src/app/handlers/sessions.ts`、`packages/creator/src/agent-runtime/**`（会话引用与成员回复的出处）、`packages/creator/src/import/bootstrap/{layout,revise-project}.ts`、`packages/creator/src/domain/source/**`（只为调用重定向入口）、`tests/unit/v8/{k2-sessions,k3-source}.test.ts`
**Read first:** `.workflow/evidence/v8-rebuild/15/acceptance-map.md`「合并接线、缺项与未验证范围」第 1、2 条；`.workflow/evidence/v8-rebuild/12/acceptance-map.md` 标「缺」的一行；`.workflow/research/ux-direction-v7.md` K2、K3
**Base commit:** 650bb04d7c34e4e00aa3b5ca27acc133be544c9d
**Status:** active

- [x] `contract/drafts.ts` 的 `sessionCitationSchema` 来源分支改用 `contract/source.ts` 的 `sourceCitationSchema`，删除本地同形 `range`；外层标签、节选和对象引用分支保留；会话发送、草稿、成员回复与会话引用一律用这一个类型，不解析显示文字
- [x] 卷章重排（`import/bootstrap/layout.ts` 调 `remap` 的同一事务）对被拆分、合并、删除的章节调用 `recordAnchorRedirect`：拆分写多个后继，合并逐个旧章写同一后继，删除写空数组；以章节为锚点的旧会话之后按重定向找到后继
- [x] 测试：真实运行时里一次拆分、一次合并后，旧章会话的 `session.open` 落到后继章、旧会话引用仍高亮同一原段；会话里发送的原文引用通过 `source.resolveCitation` 解析到同一原段

## Check

`NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts` → 全绿；`rg -n "const range = obj" packages/creator/src/contract/drafts.ts` 无输出（on base: fails：drafts.ts 仍有本地 range，拆合不写重定向）

## Progress

- 实现：Slack `#shizuku-dots` 的 dot4 用 Astra Ultra 子任务完成，补丁基于 `9e634fa0`。卷章重排在 `remap` 所在的同一事务里写入重定向；会话引用和成员回复的出处统一用 `SourceCitation`。
- Check after: 在本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries`、`k2-sessions` 与 `k3-source` 两组定向测试、`rg`，以及完整的 `playwright.v8.config.ts`：
  - `.workflow/evidence/v8-rebuild/58/check.log`：`exit=0`，vitest 共 1651 项通过；两组定向测试共 14 项通过；`rg` 无命中（`rg-exit=1`）
  - `.workflow/evidence/v8-rebuild/58/suite.log`：`exit=0`，v8 E2E 共 19 项通过
  - `.workflow/evidence/v8-rebuild/58/acceptance-map.md`：三项都写明了实现与断言所在的行
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md）; user, 2026-12-14
