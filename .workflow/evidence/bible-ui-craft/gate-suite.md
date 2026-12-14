# Gate: full-suite results (bible-ui-craft, worktree bc-05)

Date: 2026-12-05. Worktree: `/home/shizuku/Project/Novelive-worktrees/bc-05` @ `ec64da04`.
All browser/Electron runs went through the `headless` wrapper (xvfb-run). No code was fixed; investigation read-only.

## Commands and exit codes

| # | Command | Exit | Log |
|---|---------|------|-----|
| 1 | `pnpm install --frozen-lockfile` | skipped — `node_modules/.modules.yaml` newer than `pnpm-lock.yaml` | — |
| 2 | `pnpm build` | **0** | `/tmp/bc-05/suite-runner/build.log` (`✓ built in 11.75s`; `/tmp/bc-05/build.done` touched) |
| 3 | `pnpm check` (= `tsc --noEmit` && `biome check && stylelint` && `vitest run`) | **1** | `/tmp/bc-05/suite-runner/check.log` |
| 4 | `headless npx playwright test` (full suite, no filters) | **1** | `/tmp/bc-05/suite-runner/e2e.log` |

## pnpm check detail

- `tsc --noEmit`: passed (no output, chain continued).
- `biome check`: passed with warnings only (23 warnings, 2 infos, no errors — chain continued to vitest).
- `vitest run`: **1 failed suite, 177 passed**; tests: **2221 passed, 8 skipped, 0 failed** (the failure is a suite-level `beforeAll` assertion):

```
FAIL  tests/integration/m3-upscale.test.ts
AssertionError: expected undefined to be 'strict' // Object.is equality
 ❯ tests/integration/m3-upscale.test.ts:20:32
     expect(process.env.NL_REPLAY).toBe('strict')
```

Classification: **pre-existing / environmental, unrelated to tasks 01–04.** The assertion has existed since the very first commit (`9687b7bc feat: Novelive v0.1.0`), and `README.md:134` documents the correct invocation as `NL_REPLAY=strict pnpm check`. Bare `pnpm check` without the env var always fails this suite. Suggested fix (not applied): either skip the suite when `NL_REPLAY` is unset, or set the env var in the `check` script / CI invocation. This is maintainer workflow semantics, not a regression.

## Playwright e2e detail

`Running 115 tests using 8 workers` → **103 passed, 9 failed, 3 skipped** in 3.6m (exit 1). No retries configured, so "flaky" below = passed on isolated rerun.

### Failure classification (each failure rerun individually)

| Test | Full suite | Isolated rerun(s) | Verdict |
|------|-----------|-------------------|---------|
| `m3-controls.spec.ts:239` persistent slots… survive restart | fail (30s test timeout) | **passed** | **flaky** under 8-worker load |
| `m4-gate.spec.ts:527` W2–W3 continuous series… | fail | failed again (×2, incl. solo run) | **deterministic** |
| `m4-single-instance.spec.ts:19` same-profile second instance… | fail (openbox exited before managing :2) | **passed** | **flaky** — private-Xvfb/openbox startup race under parallel load |
| `m4-single-instance.spec.ts:215` package open before renderer mounts… | fail (openbox exited before managing :3) | **passed** | **flaky** — same cause |
| `m4-usage-cost.spec.ts:29` usage page renders cost… | fail | failed again | **deterministic** |
| `m4-usage.spec.ts:37` M4 usage and stale assets | fail (30s test timeout) | failed again | **deterministic** (timeout) |
| `m4-window-state.spec.ts:13` window bounds persist… | fail (got 1080x720, wanted 700x500) | **passed** | **flaky** under parallel load |
| `m4-window-state.spec.ts:76` maximized state persists… | fail | **passed** | **flaky** under parallel load |
| `prototype-parity.spec.ts:220` sidebar switches project → installed work | fail | failed again | **deterministic** — root-caused, see below |

Totals for the full run, adjusted by rerun classification: 103 passed + 5 flaky-pass-on-rerun; 4 genuinely failing tests.

### Deterministic failure 1 — `m4-usage-cost.spec.ts:29` (pre-existing, NOT tasks 01–04)

```
Locator: getByRole('region', { name: '按模型汇总' })
Expected substring: "$"
Received: "按模型汇总模型调用次数输入输出缓存命中缓存写入图片深度求索 / Flash3223,00080,000328,000——…"
at tests/e2e/m4-usage-cost.spec.ts:219:26
```

Root cause: commit `40ad379f refactor(usage): drop reference cost from the usage page` (pre-dating the bible-ui-craft effort, an ancestor of the effort's base) removed all `$` cost rendering from the usage page and updated `tests/e2e/m4-usage.spec.ts` but **never updated `tests/e2e/m4-usage-cost.spec.ts`**, which still asserts `await expect(byModel).toContainText('$')` at line 219. Suggested fix: update or drop the `$`/reference-cost assertions in `m4-usage-cost.spec.ts` to match the cost-free usage page. Not caused by tasks 01–04 (none of them touched usage cost display or this spec).

### Deterministic failure 2 — `prototype-parity.spec.ts:220` (pre-existing logic bug; exposed regardless of tasks 01–04)

```
Locator: getByRole('navigation', { name: '作品导航' }).getByRole('link', { name: '游玩' })
Error: element(s) not found  — expected href "#/package/…/3"
at tests/e2e/prototype-parity.spec.ts:297:23
```

Root cause (reproduced with an instrumented scratch spec, since removed): after the user picks the installed package in the switcher, `rememberRecent('package:<id>:3')` does write `localStorage['novelive.recentWork']` — but immediately afterwards a `localStorage.removeItem` fires from a React passive effect. In `packages/ui/src/shell/AppShell.tsx`:

- Line 316: `packageRef` is computed as `undefined` whenever `routeWorkId` is truthy.
- Lines 336–344: the project-memory stale cleanup effect calls `projectMemoryStale(recentWorkId, works, worksLoaded)` (packages/ui/src/shell/work-nav.ts), which treats **any** string not equal to a project workId as stale — including `package:<id>:<version>` refs.
- In the transitional render where `recentWorkId` has already switched to the package ref but `routeWorkId` is still the project id (the navigate and the setState are not in the same commit), `workIsPackageRef` evaluates `false` because `packageRef` is suppressed by the still-truthy `routeWorkId`; the cleanup then wipes the just-written memory. The sidebar consequently renders no work/package section at all on return to the library.

Both the cleanup effect and `projectMemoryStale` originate in `791bc153 feat(journey): …` (polish2612 era, before this effort) and the switcher `onSelect` is byte-identical then vs now — the bug is **pre-existing logic**, not introduced by tasks 01–04. (Whether the transitional render occurs depends on React commit interleaving; it reproduces deterministically in the current build.) Suggested fix: make `projectMemoryStale` return `false` for refs matching `parsePackageMemoryRef` (package refs have their own cleanup effect), or key the guard off parsing `recentWorkId` itself rather than the route-suppressed `packageRef`.

### Deterministic failure 3 — `m4-gate.spec.ts:527` (timeout waiting for `选择原文` on second import; cause undetermined, likely pre-existing)

```
TimeoutError: locator.click: Timeout 30000ms exceeded.
 - waiting for getByRole('button', { name: '选择原文', exact: true })
at importBook (tests/e2e/m4-gate.spec.ts:100:64) — invoked from line 659
```

Fails deterministically (full suite, batch rerun, and solo rerun) at the **second** `importBook` call (the join-existing-series import), deep inside a 180s-budget test after a full production cycle. The `/import` page never renders the step-1 button. `packages/ui/src/pages/import/**` was last touched in polish2612 (`de0782f3`, `791bc153`) — **no task 01–04 commit touched the import wizard** — so this is most likely pre-existing, but the precise mechanism (wizard resume state vs. render failure after heavy production activity) was not fully isolated in the time available. Suggested investigation: capture the page snapshot/console at the second `importBook`; check `import.resume`/wizard-state handling in `ImportPage.tsx` after the first completed import.

### Deterministic failure 4 — `m4-usage.spec.ts:37` (30s test timeout; borderline heavyweight test)

`Test timeout of 30000ms exceeded.` — the test runs a full recording pass plus the art pipeline inside the default 30s timeout. It fails both in the full suite and in a 7-test batch rerun. No `test.setTimeout` is set. Given the recent commit history (`96b52e69 test(production): budget preparation-leg waits starved under full-suite load`, `4c657fa6 test(ui): poll outcomes instead of wall-clock sleeps starved under load`) this looks like a load/performance-borderline test rather than a logic regression; not investigable to a definitive tasks-01–04 link — nothing in the failure signature implicates bible/design/perf task changes. Suggested fix: raise the test timeout or reduce the in-test pipeline workload.

### Flaky cluster — window-manager / parallel-load sensitive (all passed isolated)

`m4-single-instance.spec.ts` (both tests) failed in the full run with `openbox exited (code 1) before managing :N` from `tests/e2e/support/window-manager.ts:48` — openbox is installed and working (verified manually on a private Xvfb); this is a startup race when 8 workers spawn concurrent Xvfb+openbox instances. `m4-window-state.spec.ts` (both tests) and `m3-controls.spec.ts:239` also passed in isolation. Suggested fix: retry/serialize the private-display window-manager tests, or add openbox startup resilience in `startWindowManager`.

## Hygiene

`git status --short` after all runs: only ` M docs/bible.md` — **not created by these runs** (a one-line wording edit predating/parallel to this run, left untouched). Test artifacts (`test-results/`) produced by the runs were untracked and have been deleted. No other untracked/modified files were created; scratch lived in `/tmp/bc-05/suite-runner/`.

## Summary

- **build: PASS**
- **typecheck+lint: PASS** (warnings only)
- **vitest: FAIL** — 1 suite (`m3-upscale`) fails only because `NL_REPLAY=strict` was not set; README documents `NL_REPLAY=strict pnpm check`. Pre-existing, environmental. 2221 tests passed.
- **e2e: FAIL** — 9 failed of 115 in the full run; on isolated reruns 5 pass (flaky under 8-worker load, mostly Xvfb/openbox/timeout races) and 4 are deterministic:
  1. `m4-usage-cost` — stale `$` assertion after pre-effort cost-removal commit `40ad379f` (pre-existing).
  2. `prototype-parity` — real pre-existing sidebar memory bug in `AppShell.tsx`/`work-nav.ts` stale-cleanup logic (root-caused above).
  3. `m4-gate` — `/import` step-1 button never appears on second import; most likely pre-existing, mechanism not fully isolated.
  4. `m4-usage` — 30s timeout on a heavyweight pipeline test; borderline/load-related.

No evidence that any deterministic failure stems from tasks 01–04 changes; the strongest candidate (prototype-parity) traces to `791bc153` (pre-effort) logic, and `m4-usage-cost` traces to pre-effort commit `40ad379f`.
