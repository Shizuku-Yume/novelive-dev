# Reverification run — bible-ui-craft integration @ c45851ba

Date: 2026-12-06. Worktree: `/home/shizuku/Project/Novelive-worktrees/bc-05`. All GUI/Electron runs through the `headless` xvfb wrapper; no real network/model calls; no maintainer data dirs touched.

## 1. Ref verification

```
$ git rev-parse HEAD
c45851ba8cfbf064be04a4bcc2b83e945015761f
$ git rev-parse bible-ui-craft/integration
c45851ba8cfbf064be04a4bcc2b83e945015761f
```

HEAD == bible-ui-craft/integration → proceeded.

`git status --short` before any work: ` M docs/bible.md` (pre-existing maintainer edit, left untouched).

## 2. Build

`node_modules` present (496 entries) → no `pnpm install` run.

```
$ pnpm build
exit 0   (✓ built in 6.65s; log /tmp/bc-05/reverify-run/build.log — deleted with scratch, see cleanup note)
```

## 3. Targeted e2e (regression specs from gate-baseline)

```
$ headless npx playwright test --workers=1 \
    tests/e2e/prototype-parity.spec.ts tests/e2e/m4-gate.spec.ts \
    tests/e2e/m4-usage.spec.ts tests/e2e/m4-usage-cost.spec.ts
exit 0 — Running 16 tests using 1 worker → 16 passed (3.0m)
```

**All 16 passed.** This is notable against `gate-baseline.md`, which documented deterministic failures at base commit `ec64da04` in all four specs (`m4-usage-cost.spec.ts:29` pre-existing, `prototype-parity.spec.ts:220` task-02 regression, `m4-gate.spec.ts:527` task-02+03 regression, `m4-usage.spec.ts:37` task-03 regression). Whatever landed in `ec64da04..HEAD` (the VT ordering fix, package-ref staleness exemption, spec migrations for the inline-conflict UI, and/or usage-cost spec fix) resolved all of them; none reproduce at `c45851ba`.

## 4. Shell unit tests

```
$ git diff --name-only ec64da04ff3ce78ca93d83febb46f780af4a9ff0..HEAD -- 'tests/**' | grep -i -E 'shell|route|work-nav'
tests/unit/ui-route-transition.test.ts
tests/unit/ui-work-nav.test.ts

$ pnpm vitest run tests/unit/ui-route-transition.test.ts tests/unit/ui-work-nav.test.ts
exit 0 — Test Files 2 passed (2); Tests 36 passed (36); 272ms
```

## 5. Strict check

```
$ NL_REPLAY=strict pnpm check
exit 0 — typecheck clean; biome: Checked 1076 files, 23 warnings (pre-existing style warnings, non-blocking), 0 errors;
         vitest: Test Files 178 passed (178); Tests 2239 passed | 2 skipped (2241)
```

## 6. Full e2e

```
$ headless npx playwright test --workers=2
exit 0 — Running 115 tests using 2 workers → 112 passed (5.8m), 3 skipped, 0 failed, 0 flaky
```

**No failures** — nothing to rerun or classify as flake vs real. The 3 skipped are Playwright `test.skip`/`test.fixme`-style skips inside the suite (not failures).

## Summary

| step | command | exit | result |
|------|---------|------|--------|
| refs | `git rev-parse` | — | HEAD == integration `c45851ba` ✓ |
| build | `pnpm build` | 0 | built in 6.65s |
| targeted e2e | 4 specs, workers=1 | 0 | **16/16 passed** (3.0m) |
| shell unit | vitest 2 files | 0 | 36/36 passed |
| strict check | `NL_REPLAY=strict pnpm check` | 0 | typecheck+lint clean; 2239 passed, 2 skipped |
| full e2e | workers=2, 115 tests | 0 | **112 passed, 3 skipped, 0 failed** |

**Verdict: integration head `c45851ba` is green across every gate.** All four baseline-documented deterministic failures are fixed (the gate-baseline verdicts were against `ec64da04`; the fixes between that commit and HEAD hold up under strict replay and the full suite).

## Cleanup

- `git status --short` after the run: unchanged — only the pre-existing ` M docs/bible.md` maintainer edit. No files in the worktree were created or modified by this run.
- `/tmp/bc-05/reverify-run/` scratch deleted after capturing results in this report.
- No stray processes: all playwright/electron/node processes from these runs exited with their parent jobs (both backgrounded bash jobs completed normally; verified no leftover processes below).
