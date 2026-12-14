# Gate: baseline comparison — are the 4 deterministic e2e failures caused by tasks 01–04?

Date: 2026-12-06. Worktree under test: `/home/shizuku/Project/Novelive-worktrees/bc-05` @ `ec64da04` (tasks 01–04 merged).
Baseline: effort base commit `fe28d659` (merge-base of HEAD with `main`), exported with `git archive` to `/tmp/bc-05/baseline-compare/base` (NOT a git worktree), node_modules reused from the integrated worktree (root copied, per-package symlinked; `pnpm build` exit 0 — `/tmp/bc-05/baseline-compare/logs/base-build2.log`). All runs went through the `headless` xvfb wrapper with `--workers=1`, one spec at a time. Instrumented copies of specs ran from symlinked scratch roots under `/tmp/bc-05/baseline-compare/pwroot*` — the worktree itself was never modified.

## Results

| spec | base result | integrated result | verdict |
|------|-------------|-------------------|---------|
| `tests/e2e/m4-usage-cost.spec.ts:29` | **FAIL** (same `$` assertion, log `base-usage-cost.log`) | FAIL (same) | **pre-existing** — not caused by tasks 01–04 |
| `tests/e2e/prototype-parity.spec.ts:220` | **PASS** (3.6s, `base-prototype-parity.log`; instrumented re-verify 5.6s pass) | FAIL (deterministic) | **regression — task 02** (design-motion-foundation, commit `68453247`) |
| `tests/e2e/m4-gate.spec.ts:527` | **PASS** (81s, `base-m4-gate.log`) | FAIL (deterministic) | **regression — task 02** (primary blocker) **+ task 03** (latent second failure further down the same test) |
| `tests/e2e/m4-usage.spec.ts:37` | **PASS** (14.7s, `base-m4-usage.log`) | FAIL (30s test timeout) | **regression — task 03** (bible-workbench, commit `2d097ca2`) — spec exercises UI that no longer exists |

The gate-suite report's "all pre-existing" claim is **wrong for 3 of the 4 specs**. Only `m4-usage-cost` is genuinely pre-existing.

## Deterministic failure 1 — `m4-usage-cost.spec.ts:29` — PRE-EXISTING (confirmed)

Fails on base and integrated with byte-identical assertion output (`Expected substring "$"`, same received string). Root cause as the suite report said: pre-effort commit `40ad379f` removed `$` cost rendering from the usage page and never updated this spec (`tests/e2e/m4-usage-cost.spec.ts:219`). Suggested fix: update or drop the `$`/reference-cost assertions in `m4-usage-cost.spec.ts` to match the cost-free usage page.

## Deterministic failure 2 — `prototype-parity.spec.ts:220` — REGRESSION, task 02

**Verdict proof (causal, not just correlational):** instrumented spec run against the integrated build with only `canUseViewTransitions` neutered to `return false` in a copied renderer bundle (`/tmp/bc-05/baseline-compare/desktop-novt`) → **test passes** (9.8s, log `int-parity-novt.log`); same instrumented spec against the unmodified integrated build → fails exactly as in the suite. On base the test passes as-is.

**Mechanism (proven with localStorage write/remove stack traces, `int-parity-instr*.log`):**

1. Switcher `onSelect` (byte-identical base vs integrated, `packages/ui/src/shell/AppShell.tsx:661-666`) runs `rememberRecent('package:<id>:3')` — synchronous React state write + localStorage — then `navigate(...)`.
2. In base, `navigate` is react-router's synchronous navigate: `routeWorkId` clears in the same commit cascade, so the render that carries `recentWorkId = package:…` already has `routeWorkId` falsy.
3. In integrated, task 02 wraps shell navigation in `runWithViewTransition` (`AppShell.tsx` `useViewTransitionNavigate`, `shell/route-transition.ts:28-42`): `document.startViewTransition` defers the navigate mutation into its **async** update callback. The state write from `rememberRecent` therefore commits **one or more frames before** the navigation.
4. In that transitional commit, `routeWorkId` is still the project id, so `packageRef` evaluates `undefined` (`AppShell.tsx:314-317`: suppressed whenever `routeWorkId` is truthy) → `workIsPackageRef` is `false` → the NAV-3 stale-cleanup effect (`AppShell.tsx:337-345`) treats the just-written `package:…` ref as a stale **project** memory (`projectMemoryStale` in `shell/work-nav.ts:11-19` returns true for any non-workId string once the library is ready) and calls `localStorage.removeItem` + `setRecentWorkId(undefined)`.
5. Result: localStorage ends up `null` (observed immediately after the menuitem click), the sidebar renders no work section at all, and the `游玩` link never exists. The remove stack trace confirms a passive effect inside AppShell as the remover.

The gate-suite report called this "pre-existing logic in `work-nav.ts`" — the stale-cleanup logic is indeed old, but it is **unreachable** in this flow without the VT deferral; the regression was introduced by task 02's `route-transition.ts` + the `useViewTransitionNavigate` rewiring of the switcher's `navigate`. The spec file itself is byte-identical across the effort (`git diff base..HEAD -- tests/e2e/prototype-parity.spec.ts` empty).

**Suggested fix:** key the staleness guard off the ref itself rather than the route-suppressed `packageRef` — i.e. in `work-nav.ts` `projectMemoryStale` (or at the `AppShell.tsx:337-345` call site), return `false` early when `parsePackageMemoryRef(recentWorkId)` parses (package refs have their own dedicated cleanup effect at `AppShell.tsx:348-359`). That makes the transitional render harmless regardless of navigation timing, and also closes the latent bug for any future deferred navigation. Alternative/additional hardening: compute `packageRef` from `recentWorkId` alone (drop the `routeWorkId` suppression) since resolution already falls through correctly.

## Deterministic failure 3 — `m4-gate.spec.ts:527` — REGRESSION, task 02 (primary) + task 03 (latent)

**Base:** passes in 81s. **Integrated:** fails deterministically at the **third** `importBook` (`spec:659`), waiting forever for `选择原文`.

**Mechanism (proven with in-page `pushState`/`hashchange` tracing, `int-gate-instr2.log`):**

1. Immediately before that importBook, the test clicks the sidebar `书库` link (`spec:658`). In integrated this NavItem click is intercepted (`AppShell.tsx` NavItem `onClick`) and routed through `vtNavigate` → `runWithViewTransition` — the actual `routerNavigate('/')` mutation is deferred into the async view-transition update callback.
2. The test then immediately does `location.hash = '/import'` (`importBook`, `spec:97-99`). This direct hash assignment is processed by the router at once — page actually lands on `#/import` (probe 0 already shows `sourceBtnCount: 0` because…).
3. …one frame later the **stale deferred VT callback fires** and pushes `#/` over it. Observed order in the trace: `HASHCHANGE -> #/import` **then** `pushState #/` with a stack ending in `useViewTransitionNavigate`/`runWithViewTransition` (bundle `index-*.js:144479` ← `144258`). The page snaps back to the library and `/import` never mounts. (`UnknownRouteRedirect` is exonerated: it uses raw `useNavigate`, not the VT wrapper — the captured stack proves the clobber comes from the NavItem's vtNavigate.)

**Causal proof:** with the identical integrated build patched only to disable VT (`canUseViewTransitions` → false), the same test sails past the second and third importBooks (`probe 0 sourceBtnCount: 1` each time) and runs the entire production cycle (~112s vs ~66s) — log `int-gate-novt.log`. The ordering race disappears because the `/` navigation completes synchronously inside the click, before the test assigns the hash.

**However** — the VT-off run then fails further down, at `spec:987` (`int-gate-novt.log`): `getByRole('button', { name: /^候选与冲突/ })` never appears. That is the **same task-03 UI removal** as failure 4 (see below): this test's later bible-verification segment still uses the pre-rework candidate chip + `接受候选` drawer flow. So even after fixing the VT clobber, `m4-gate:527` still fails on task 03's rework unless the spec is migrated.

**Suggested fixes:**
- VT clobber (task 02): any deferred-navigation wrapper must not allow a stale queued navigation to overwrite a newer location. Options: (a) capture and compare the current location inside the VT callback and skip the push if the location no longer matches the one at click time; (b) prefer making `runWithViewTransition` obsolete for correctness-sensitive paths — start the transition but perform `routerNavigate` synchronously when a transition is already in flight (the browser skips the old transition anyway, per the comment in `route-transition.ts`); (c) at minimum, cancel/flush pending VT callbacks before non-VT navigations. The cleanest correct semantic is (a): inside the mutation callback, no-op if `location.pathname` has already changed away from the click-time location. Also consider not intercepting plain hash navigations the app didn't initiate.
- `候选与冲突` chip (task 03): migrate the bible-verification segments of `m4-gate.spec.ts` (lines ~944-958) and `m4-usage.spec.ts` (see below) to the inline-conflict UI — conflicts render as inline `bible-conflict-compare` blocks with `采用新值`/`保留原值` buttons (`packages/ui/src/pages/bible/ConflictCompare.tsx:65+`); there is no chip, no drawer, no `接受候选` article button anymore.

## Deterministic failure 4 — `m4-usage.spec.ts:37` — REGRESSION, task 03

**Base:** passes in 14.7s. **Integrated:** 30s test timeout. The gate-suite report's "borderline heavyweight/load" theory is **refuted**: with page-state probes (`int-usage-instr.log`) the test is not slow — it hard-blocks inside the first `propose('修改风格', …)`:

- The instrumented page text shows the bible workbench fully rendered and idle ("1 处冲突待处理 / 全部冲突" present in the page) while `getByRole('button', { name: /^候选与冲突/ })` returns count 0 forever (20 probes × 500ms).
- Task 03 (commit `2d097ca2`, "codex workbench rework with inline conflict review") deliberately removed the legacy modal candidate drawer — `候选与冲突` exists in the base `BibleProjectionView.tsx` (lines 235/238/397) and nowhere in the integrated `packages/ui/src`. Task 03's own task file scoped e2e updates to `m2-bible.spec.ts` + `m2-bible-tools.spec.ts` only; `m4-usage.spec.ts` and `m4-gate.spec.ts` still drive the old chip + `接受候选` + drawer flow and were never migrated. Both spec files are byte-identical across the effort.

**Suggested fix:** migrate the proposal-acceptance helper in `tests/e2e/m4-usage.spec.ts:227-246` (`propose()`) to the inline-conflict interaction: after writing the proposal rows, navigate to the bible page, click the conflict entry (or use `data-testid="bible-conflict-cta"` / `bible-conflict-compare` blocks) and click `采用新值`; the `已接受候选`/`已标记过期` status assertions need re-mapping to whatever the rework surfaces (check `UndoToast` / optimistic-resolution status text in `useBibleProjection.ts`). Same migration for the `河岸过期提醒` segment in `m4-gate.spec.ts:944-958`.

## Evidence index (all under `/tmp/bc-05/baseline-compare/`)

- Base runs: `logs/base-usage-cost.log` (fail), `logs/base-prototype-parity.log` (pass), `logs/base-m4-gate.log` (pass), `logs/base-m4-usage.log` (pass); base build `logs/base-build2.log`.
- Integrated runs: `logs/int-m4-usage-cost-29.log` (fail), `logs/int-prototype-parity-220.log` (fail), `logs/int-m4-gate-527.log` (fail), `logs/int-m4-usage-37.log` (fail).
- Instrumented: `logs/int-parity-instr.log`/`int-parity-instr2.log` (localStorage null + remove stack), `logs/base-parity-instr.log` (survives, passes), `logs/int-parity-novt.log` (integrated+VT-off passes), `logs/int-gate-instr2.log` (VT-on: `#/import` clobbered by deferred `pushState #/`), `logs/int-gate-novt.log` (VT-off: imports pass; dies later on `候选与冲突` chip), `logs/int-usage-instr.log` (bible page rendered, chip count 0 forever).
- Scratch specs/roots: `pwroot/`, `pwroot-base/`, `scratch*/`; VT-disabled app copy: `desktop-novt/` (only change: `canUseViewTransitions` returns false).

## Summary table for the gate

| spec | base | integrated | verdict | root cause + fix |
|------|------|-----------|---------|------------------|
| `m4-usage-cost.spec.ts:29` | FAIL | FAIL | pre-existing | stale `$` assertion after pre-effort `40ad379f`; fix spec at `tests/e2e/m4-usage-cost.spec.ts:219` |
| `prototype-parity.spec.ts:220` | PASS | FAIL | **regression task 02** | VT-deferred navigate lets NAV-3 cleanup wipe just-written package memory (`AppShell.tsx:337-345` + `work-nav.ts:11`); fix: exempt parseable package refs in `projectMemoryStale` |
| `m4-gate.spec.ts:527` | PASS | FAIL | **regression task 02 + task 03** | deferred VT `pushState #/` clobbers direct `location.hash='/import'` (stack-proven); after VT-off the test still hits the removed `候选与冲突` chip at spec:987 — fix VT ordering semantics + migrate spec's bible segment |
| `m4-usage.spec.ts:37` | PASS | FAIL | **regression task 03** | spec drives the removed candidate chip/drawer (`候选与冲突`, `接受候选`); task 03 migrated only m2-bible specs — migrate `propose()` to inline conflict UI |
