# Review round 2 — visual-direction/08 fix-round delta (uncommitted working tree over 431d0b3c)

Scope: delta against round-1 findings only. All round-1 items re-verified in code; fix-round diff reviewed for new bugs.

## Verdicts on round-1 items

### B1 (stale-count closure) — FIXED, correct
- `reopenCard` (`packages/creator/src/project/visual-workbench/index.ts:~520-560`) now flips drawn asset rows to stale via `markReopenedAssetsStale`; scope logic `drawnAssetsInScope` matches `bible/staleness` semantics exactly: three-segment character keys under `<id>/` prefix (locations are two-segment — excluded, consistent with staleness `character` family matching), CGs via `depicts.characters` entries being the character itself or a costume pin `<char>/<costume>` (bidirectional-nesting analysis in the comment is sound: target is always the character-level prefix so the two `under()` directions collapse to the same set). Style card unions all character cards including already-draft ones — correct because their assets were drawn in this same style.
- Count/query identity: `reopenStaleCount` uses the same `drawnAssetsInScope` query the flip uses — the count shown pre-confirm is exactly what will flip. No double-counting (CG depicting two characters counted once — verified in test). Snapshot wiring `visual.cards[].staleCount` (`session.ts:~743-749`) fresh per emission; UI reads `card.staleCount` directly in `CardHeader.tsx:153`; dead `staleCount` prop removed. Contract `production.ts:86-93` documents the opt field.
- Boundary honesty verified: pre-production there are no asset rows → count 0 → no-count copy; installed neutral registry entries are not asset-table chapter素材 and correctly excluded (they are the effective-pointer mechanism covered by restore/redraw).
- Tests: `tests/unit/visual-workbench-state.test.ts` three new tests cover per-character counts, style-card union (CG counted once), pending rows untouched, gate exemption. `tests/unit/ui-visual-workbench.test.ts` covers the count in the dialog. e2e pins the zero-count exclusion (`not.toContainText('张图会标为过期')`).

### M1 (visualPending projection) — FIXED, correct
- Queue contract `contract/queue.ts`: `awaiting_confirm.reason` narrowed to `lit('confirm_first')` with dead-reason comment; `visualPending: opt(bool())` on paused + preparing rows.
- Projection `work-queue/index.ts:visualPending` reuses `firstChapterReadyAt` — same gate logic as dispatch/afterCardFinalized (single source, db+projectRoot variants extracted for exactly this). Activity boundary matches session.ts workbenchVisual (cards/candidates rows, or preparation not idle/blocked/running). The `preparing` fallback `{status:'stopped',done:0,total:0}` when detail is absent-but-pending is contract-legit and honest (no active stage, nothing burned).
- LibraryPage: `visual-pending` state kind prioritized over preparing/paused words; **card click-through goes to `workRoute('visual', workId)`** (`LibraryPage.tsx:516-519`) — the entry-point gap is actually closed, not just the signal. Chip + status word wired. ProductionQueuePanel surfaces `视觉设定等你定稿` for both preparing and paused rows, with a dedicated 「等你定稿」 section.
- Legacy migration: persisted pre-fix `confirm_visual` rows (startup recovery doesn't touch awaiting_confirm) map to `confirm_first` on the wire. Semantic analysis: correct — such works have all chapter tasks queued-but-never-dispatched (pump excludes non-active works; old confirmVisual resumes instantly in new code so no new rows), the row truthfully means "waiting for creator confirmation before production"; `continueWork`'s confirm_first branch `resumeWork`s them into production, which matches the post-fix world where the visual gate no longer exists. The alternative (crashed/invisible) would orphan the work. Edge imperfection (redoChapter's confirm_first carve-out misfires if chapter 1 partially drew pre-crash — assets don't redraw since they're already drawn) is cosmetic and strictly better than any alternative mapping.
- Notifications (`apps/desktop`): confirm-visual notification branch removed; visual-pending correctly doesn't notify (workbench is a place the creator returns to, not a system nudge).
- Tests: `m4-production-queue.test.ts` 11 new cases including legacy-row mapping, inherited series style gate, crash-paused projection, chapter-rows-exist negative; `ui-library-queue-state.test.ts` covers all four preparation statuses + paused + gate-open negative.

### M2 (style samples) — FIXED, correct
- `prepareRedraw` exempts `cardId === 'style'` from `visual_style_not_final` (`visual-workbench/index.ts:694`); deviation from contract §3 literal recorded in task-file Notes revision §2 (contract.md itself NOT updated — see findings below).
- `production.drawStyleSamples` command wired end-to-end: contract, runtime registration, session implementation with correct guards (final → invalid_config; existing references → invalid_config; in-flight idempotent; empty first-chapter-major roster → typed failure). Count derivation caps at 4 matching the preparation-time launch.
- Button (`StyleCard.tsx:~195-215`): group exists → scroll anchor; absent →真正触发 `commands.drawSamples()`. Busy state includes the new command; sample-batch drawing projection covers the pre-first-version window via synthesized empty group + `drawing` marker (`session.ts:~786-815`) — no flicker gap.
- Concurrency guards sound: runJob serializes commands; background batches guarded by `if (sampleBatch) return` inside launch; abort path handles both regenerating and sampleBatch with groupKey scoping intact. e2e covers the full lane (`style-draw-samples` click → real candidates rendered).

### M3 (supplement structured) — FIXED, correct
- `styleSchema.supplement: opt(str())` (open object, no format-version bump needed); patch whitelist includes it (empty-string clears per existing patch-entry semantics); `styleDescriptionText` joins `description\nsupplement` with trim; all five Drawing construction sites converted (draw.ts, visual-workbench ×3, style-samples). `drawMainVisual`'s `description:` field staying raw `bible.style.description` is correct — it's the visual-brief slot not the style segment. `session.ts:1719` raw use is adoptIllustrationStyle's own seeding path (writes the description itself), not prompt assembly.
- Prompt order matches docs/visuals.md 2.4 exactly (supplement appended within the style-description segment, description first) — doc updated in same diff; work-format.md documents the field.
- UI: direct structured read/write, no more prefix-splitting; the whole fragile compose/split layer deleted. Old works with baked-in supplement text read out as-is — documented non-migration, honest.
- Note: supplement prompt assembly is source-agnostic (non-library works can write supplement via bible.patch too) — harmless superset of the spec'd library-only UI exposure, consistent with open bible patching.

### M4 (cache-copy memo) — FIXED, correct
- `cache-copy.ts` shared helper with sync/async twins; key `path:mtimeMs:size`, memo only on success, ENOENT not cached (documented). runtime.ts projectReferences now memoized — the per-keystroke re-hash is gone; workbench candidates share the same helper. Path-only key (no workId) is correct: same path = same file identity within a project root; cross-project collisions impossible since memo keys include full relative path and cache content-addressing is byte-identical anyway.

### m1 (wire test assertion) — FIXED (`toMatchObject({code:'not_found'})`)
### m2 (settings access) — FIXED, correct: `work.getSettings` reads work.json directly, revision is the same `contentRevision([settings_rev, settings])` hash `saveSettings` verifies — round-trip proven by test with no chapter file on disk. `useAutoFinalize` no longer takes chapterId; toggle now available exactly when it matters.
### m3 (e2e cosmetics) — FIXED (`02-visual-workbench` rename; dup comment removed in diff context).
### Design-advisor majors — ALL FIXED:
- M1 readonly locked state: readonly renders plain-text values (no input shell), empty fields render quiet `—` (`fieldValue[data-empty]`); CostumeSection redraw-row hidden when final. **Deliberate deviation with documented reasoning**: restore radios stay enabled post-finalize because restoreVersion is the only valid re-selection channel after finalize (finalize installs latest-version-first; changing one's mind post-finalize must move the effective pointer, which restore does and the backend doesn't gate). This is correct behavior-wise and the comment chain is honest; it softens the research's "locked card" ideal only for the version-selection affordance, which is semantically not an edit.
- M2 captions: width-constrained per-slot, ellipsis + title tooltip, left-aligned to thumbnail edge.
- M3 narrow width: `@container (max-width: 660px)` grid drops to 2 columns, buttons `white-space:nowrap` + `flex-shrink:0`, action row `overflow-x:auto` with `scrollbar-width:none` (consistent with repo overlay-scrollbar convention in ScrollArea/BiblePage/AgentPanel — not a DESIGN violation). Container anchoring verified: `Visual.module.css:244` `container-type: inline-size` on the squeezed center column — queries see the true remaining width including Agent-panel compression.
- Minors m1 (header duplication — title now just 视觉设定), m2 (empty readonly `—`), m3 (1920 slot scaling via `--ref-*` vars at ≥1100px) all landed. m4/m5 were low-confidence/cosmetic; m4 partially addressed via testid addition; not blocking.

## NEW findings in the fix-round delta

### Minor

**n1. Scratch file in working tree: `packages/ui/src/pages/visual/CharacterCard.module.css.head-test`** (untracked, 10.7 KB — a stale copy of an earlier CSS revision from probing). Must be deleted before commit; it would otherwise land in the repo. `packages/creator/src/cache-copy.ts` untracked is legitimate new source (must be added).

**n2. `task06/contract.md` not updated this round — its Revision (08-ui, s4-finalize-cleanup) §1 is now contradicted by the implementation.** The contract file still says "计数没有来源——界面按无计数实现" and "reopenCard 只翻状态不回溯图片", while the code now does the opposite, and the task-file Notes revision §1/§2 correctly record the new truth. Contract.md's own header rules say later changes must be appended as revisions, not edited in place — so the fix is appending a `Revision (08 评审修复轮) — 2026-12-07` section recording: (a) reopenCard stale flip + `visual.cards[].staleCount` snapshot field (superseding 08-ui §1); (b) prepareRedraw style-exemption (revising §3 literal); (c) `production.drawStyleSamples` command; (d) supplement structured field; (e) `work.getSettings`. Downstream task 09 reads this contract as its source of truth — the contradiction is exactly the kind the revision discipline exists to prevent. The wire contract itself (production.ts comments) is already correct, so this is documentation-only, but the file is the effort's contract of record.

**n3. Legacy confirm_visual → confirm_first mapping edge (documented in analysis above)**: works crashing mid-production before the fix can resurface with visuals un-redrawn but tasks already partially done; mapping to confirm_first is the best available honest choice and strictly better than orphaning, but redoChapter's confirm_first carve-out technically misfires for them. Pre-fix probability is tiny (the window existed only when autoFinalize was off under the old confirmWithReferences semantics); acceptable as-is, noted for the record.

**n4. `CharacterAppearance` ⓘ `original` tooltip remains dead-but-plumbed code** (never populated since the pipeline doesn't record originals — the documented honest cut). Pre-existing, not introduced this round; the round-1 review already accepted the documented cut. The tooltip rendering path (lines 230-235, 265-268) and two locale keys are inert weight; leaving them is defensible as the seam for a future original-recording pipeline, but they're technically dead code today. Non-blocking.

**n5. vitest e2e-final log shows 4 test-file failures (m2-chat ×7, m0-dev-bridge, m1a-synthesis, m4-series-production) in the latest full-suite run** — none of these files or their cassettes are touched by this fix-round diff (chat/ untouched; failures match the machine-load pattern documented in e2e/08-FINAL-SUMMARY.md, and m2 cassettes were re-recorded in the earlier round with green isolated reruns). The fix round's own checks (typecheck/lint/build/check-specs all exit 0 per e2e-final/*.exit) pass. Not a blocker for this review, but the final acceptance run on a stable, unloaded tree is still owed before the task closes — the summary file itself says exactly that.

### Verified clean in the delta
- Locale parity: exact key-set equality across zh-CN/zh-TW/ja/en for main/production/library/visual (programmatic comparison); removed dead keys (`待完成视觉设定`, `待确认第一章`, `角色设定 / 主视觉`) have zero remaining references.
- No hardcoded CJK outside `t()` in visual tsx (spot-verified lines are all i18n calls).
- No new DESIGN.md violations in CSS (no raw hex/rgb, no radius-full pills, no solid focus outlines, no system scrollbars; scrollbar-width:none matches repo overlay convention).
- No leaked secrets/book text; fixture cassettes unchanged in this round except m2 re-recording from the earlier round.
- supplement/saveSettings revision round-trip, grantSignalled exactly-once wake logic, resumeQueue crash-recovery continuation (`launchPreparation(resuming, chaptersNow)` — correctly only when chapter rows already exist, first-run preparation unaffected), stop-union schema rejection: all sound, no new races identified. `sampleBatch`/`regenerating`/`firstBatch` abort ordering correct; drawing-marker projection has no flicker window.
- `work.getSettings` wire shape matches saveSettings expectations; editor.snapshot path untouched (no regression for chapter-existing callers).

## Task-08 checklist (post-fix verdict)

- 条目 1: **MET** (m2 fixed — toggle now live in the waiting-for-finalize window)
- 条目 2: **MET** (drawStyleSamples true trigger + scroll-anchor degradation; supplement structured)
- 条目 3: **MET**
- 条目 4: **MET** (B1 closed end-to-end: backend flip + honest count + dialog copy)
- 条目 5: **MET**
- 条目 6: **MET** (shots present in /tmp/vd-08/shots + design-advisor review.md exists with all blocking/major fixed and verified in code; 4 locales parity-verified; docs/ux.md updated in earlier round) — note: screenshots live in `/tmp/vd-08/shots/`, not copied into `.workflow/evidence/visual-direction/task08/shots/` (empty dir). The task text says 存 …evidence/visual-direction/task08/ — **the evidence copy step is incomplete** (minor process gap; the advisor review itself happened and is documented).
- 条目 7: **MET**
