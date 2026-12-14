# W5 real-book availability check

## Verdict

**Status: blocked / deferred — waiting for owner-supplied test books.**

W5 was **not run** and must **not** be recorded as passed. The required sample-book directory `~/novelive-testbooks/` does not exist on this machine, so there is no real book available for the required first-volume/first-chapter real-model run.

## Check timestamp

- Local time: `2026-12-11T05:53:27+08:00`
- UTC: `2026-12-10T21:53:27+00:00`

## Facts observed

### Test-book directory

Check performed against `~/novelive-testbooks/` (`/home/shizuku/novelive-testbooks`):

- Directory exists: **no**
- Directory non-empty: **not applicable — directory absent**
- Book files found: **none**
- Filenames/sizes: **none to list**
- Copyrighted book text inspected or copied: **none**

### Credential/configuration presence

Check performed against `/home/shizuku/Project/Novelive/.env.local`:

- File exists: **yes**
- `NL_IMAGE_BASE_URL`: **present and non-empty**
- `NL_IMAGE_API_KEY`: **present and non-empty**
- Separate text/model-specific credential variables: **none observed in the file**
- Secret values, API keys, tokens, and relay URLs: **not printed, copied, or recorded**

Per `.workflow/standards.md`, the real interface reads `NL_IMAGE_BASE_URL` and `NL_IMAGE_API_KEY`, with text and image sharing those credentials. Therefore the credential/configuration precondition appears present, but W5 remains blocked because the mandatory test-book input is absent.

## Governing requirements

- `.workflow/standards.md` states that test books live in `~/novelive-testbooks/`, are placed there by the owner, and that when the directory is absent or empty, tasks depending on real books are marked `Status: blocked` while other work proceeds.
- `.workflow/specs/agent-crew.md` W5 requires using a sample book from `~/novelive-testbooks/` under the real model interface to complete at least the first volume's first chapter, then checking work playability and readability of each role's session records.
- The same W5 line explicitly says that if the sample-book directory does not exist, the task must be marked blocked and must not falsely claim passage (`若样书目录不存在则标注阻塞，不伪称通过`).

## Why W5 is honestly blocked/deferred

W5 is a real-book, real-model acceptance run. Its primary input is an owner-supplied sample book under `~/novelive-testbooks/`. That directory is absent, so no real-book input can be selected, imported, processed, played, or audited. Running a substitute fixture, synthetic text, mocked model, or incomplete input would not satisfy W5 and would violate the instruction not to fake a pass.

No `pnpm build` or application run was attempted: besides the missing book input, the mission instructions say legacy cleanup is concurrently modifying this worktree and `pnpm build` must not be run yet.

## Required to unblock and run W5

1. The owner places one or more suitable test-book files in `~/novelive-testbooks/`.
2. Re-check that the directory exists and is non-empty, recording only filenames and sizes, not copyrighted contents.
3. Confirm `/home/shizuku/Project/Novelive/.env.local` still contains non-empty `NL_IMAGE_BASE_URL` and `NL_IMAGE_API_KEY` without exposing their values. If the implementation later introduces separate text/model credential names, confirm those names are present and non-empty as well.
4. After the concurrent legacy cleanup is finished and the worktree builds cleanly, run the required build/check entry point (`pnpm build` or the then-current project-approved equivalent).
5. Launch the real application entry point, import a real sample book from `~/novelive-testbooks/`, and complete at least the first volume's first chapter using the real model interface.
6. Verify and record:
   - the produced work is playable;
   - the first volume's first chapter completes end to end;
   - all participating role session records are present and human-readable;
   - failures, if any, are reported with reproducible evidence rather than hidden or softened.
