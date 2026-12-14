# Reverify code — bible-ui-craft/integration @ c45851ba

bc-05 worktree HEAD `c45851ba` == `bible-ui-craft/integration` `c45851ba` ✅ — reviewed working-tree files directly (only unrelated local modification: `docs/bible.md`). Compared against previous gate head `ec64da04`. Review is static/read-only; no tests executed.

## Rework items

| # | Item | Fixed? | Evidence (file:line on integration) |
|---|------|--------|-------------------------------------|
| 1 | projectMemoryStale / packageRef transitional render | ✅ Yes | `packages/ui/src/shell/work-nav.ts:18-24` `projectMemoryStale` returns false for refs `parsePackageMemoryRef` parses (guard at line 20), with a comment naming the prototype-parity regression. Unit test: `tests/unit/ui-work-nav.test.ts` — `'never treats a package ref as stale project memory (transitional render)'` asserts `projectMemoryStale('package:w9:3', [], true) === false` and with a listed work. AppShell cleanup effect at `AppShell.tsx` (~309-319) double-gates with `workIsPackageRef`. |
| 2 | Stale deferred VT navigation no longer clobbers newer location | ✅ Yes (architecture replaced) | `packages/ui/src/shell/route-transition.ts` — `runNavigationWithViewTransition` now calls `routerNavigate()` **synchronously** in the event handler (lines ~101-112), so pushState ordering is strict and a later `location.hash` write is always a real change that wins. The deferred-callback clobber class is eliminated rather than patched. Capture correctness moved to the render-hold lock: `navigationHoldActive`/`subscribeNavigationHold` + popstate pre-release + `updateCallbackDone` rejection fallback, consumed by new `packages/ui/src/shell/HeldRoutes.tsx` wired in `main.tsx` (`<HeldRoutes>`). Unit tests: `tests/unit/ui-route-transition.test.ts` — `'导航同步执行：历史写在调用返回前落地（写湮灭/覆盖不存在）'` and end-to-end ordering test `'端到端顺序：写地址在点击后发生时永远胜出'` plus 3 HeldRoutes pin/release/popstate tests. |
| 3 | Glossary table layout | ✅ Yes | `GlossaryTable.module.css`: `.colSource{width:9.5em}` (real width, no more `1%;nowrap` clip), `.colPronunciation{width:17%;min-width:7em}` (≥7em), widths moved onto `thead th` (fixed-layout first-row sizing). `GlossaryTable.tsx:180-206` — colgroup removed, classes on `th`. `EditableText.module.css` `.placeholder`: `overflow:hidden;text-overflow:ellipsis;white-space:nowrap` (was `pre-wrap`). Note column is the flexible remainder; `overflow-wrap:anywhere` on body cells prevents overflow. See regression R1. |
| 4 | IndexPane search input design-system tokens | ✅ Yes | `BiblePage.module.css` `.indexSearchBox input` (lines 115-126): `height:36px`, `border:1px solid var(--white-80)`, `border-radius:var(--radius-md)`, `background:var(--white-60)`, `box-shadow:var(--shadow-glass)`, `color:var(--color-on-surface)` — exact same tokens as `Form.module.css .input` (lines 16-25). No hardcoded colors. |
| 5 | m4-usage.spec.ts propose() → inline-conflict UI | ✅ Yes | `tests/e2e/m4-usage.spec.ts:211-253` — drives `bible-conflict-cta` → `bible-conflict-compare` (filtered by prompt id) → `bible-adopt-new`. Chip/drawer block removed. Trailing assertions remapped: negative assertions `bible-conflict-cta`/`bible-conflict-compare` count 0 and `dialog[name=候选与冲突]` count 0 (lines 303-310). `已接受候选`/`已标记过期` status assertions retained — still valid because `packages/ui/src/pages/bible/approval-notice.ts:54` still composes that status text. Testids verified in `ConflictCompare.tsx:116,159,168` and `BibleProjectionView.tsx:389`. |
| 6 | m4-gate.spec.ts 河岸过期提醒 segment | ✅ Yes | `tests/e2e/m4-gate.spec.ts:947-960` — same migration: `bible-conflict-cta` click → compare filtered by `河岸过期提醒` → asserts `雨后的河岸` → `bible-adopt-new` click; `已接受候选`/`已标记过期` assertion retained. Old chip/`接受候选` block deleted. |
| 7 | m4-usage-cost.spec.ts `$` assertion | ✅ Yes | `tests/e2e/m4-usage-cost.spec.ts:222-225` — inverted to `not.toContainText('$')` plus page-wide `getByText('$')` count 0, with comment citing 40ad379f. Test not deleted; title updated, connection-split assertions (`深度求索 / Flash`, `中继站 / Flash`, `devin-swe-2-1 (relay.invalid)`, `火山方舟 / seedream`) and the connection filter round-trip all retained. |

## Regressions / findings (scope: files changed since ec64da04)

Scan coverage: `test.skip`/`.only`/`fixme` in changed tests — none. `as any`/`@ts-ignore`/new disabled lint in diff — none (pre-existing `biome-ignore` comments in AppShell untouched). Hardcoded colors in added CSS — none (all `var(--*)`). Scrollbar styling — no changes in `styles/`. Locale key parity — bible.json exactly 179 keys in each of en/ja/zh-CN/zh-TW; spot-checked `出现位置（{{length}}）`, `点击补充{{label}}…`, `采用新值`, `保留原值`, `{{count}} 处冲突待处理` present in all four. Leftover chip/drawer testid references — none (`bible-candidates`, `接受候选` button queries gone; remaining `候选与冲突` mentions are negative assertions or comments). `runWithViewTransition` old symbol fully renamed, no stragglers.

| # | Severity | Finding |
|---|----------|---------|
| R1 | minor | `GlossaryTable.tsx:197` applies `className={styles.colNote}` to the 备注 header, but `.colNote` no longer exists in `GlossaryTable.module.css` (the rework deleted it when moving widths onto `th`). With CSS-modules typed/locals-unused builds this is a dead class lookup (`styles.colNote` → undefined); functionally harmless because an unsized column in `table-layout:fixed` takes the remaining width — which is exactly the intent — but it is a stale reference left by the rework and would surface as an undefined-class lint/type error in stricter setups. Either delete the className or keep it as documentation with a no-op rule. |
| R2 | minor (pre-existing, not introduced by rework) | `projectItems`/`packageItems`/`switchItems` in `AppShell.tsx` are rebuilt every render without memoization; unchanged by this rework, out of scope, noted for completeness. |

No blocking or major regressions found.

## Notes on fix quality (not regressions)

- Item 2's fix is stronger than the feedback requested: instead of no-oping a stale callback, navigation is synchronous, which also fixes the write-annihilation mode (same-fragment hash write becoming a no-op). The three release paths (VT callback `flushSync`, popstate preemption, `updateCallbackDone` rejection) are each unit-tested, and `HeldRoutes` semantics are tested with real React rendering. The popstate listener is registered at module load before react-router's own popstate handling, correctly ordering the pre-release.
- The e2e migrations are faithful to the new UI contract and their negative assertions (no leftover drawer, no compare blocks after resolution) are meaningful, not vacuous.
- Item 7 keeps the seeded cost cents in fixtures but explicitly documents they exercise nothing visible — acceptable, since the seed helper signature is shared.

## Recommended checks for the runner

`pnpm build && headless npx playwright test --workers=1 tests/e2e/prototype-parity.spec.ts tests/e2e/m4-gate.spec.ts tests/e2e/m4-usage.spec.ts tests/e2e/m4-usage-cost.spec.ts`, then `NL_REPLAY=strict pnpm check`; unit tests `tests/unit/ui-route-transition.test.ts` and `tests/unit/ui-work-nav.test.ts` cover the two blocking fixes directly.
