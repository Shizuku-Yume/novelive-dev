# task01 contract — FINAL, authoritative (supersedes any earlier partial draft)

Written by s1-contract. This is the exact contract implemented in this worktree.
If the implementation ever diverges from this file, this file is updated first —
treat it as the source of truth.

## Where things live (verified)

- There is NO `packages/creator/src/contract/bible.ts`. Bible commands are defined in
  **`packages/creator/src/contract/editor.ts`** inside `editorCommands` (`bible.get`,
  `bible.patch`), spread into the master `commands` object in `contract/index.ts`.
- Runtime registration: **`packages/creator/src/runtime.ts`**
  (`registry.register('bible.get' …)` ~line 828, `registry.register('bible.patch' …)` ~line 845).
- `packages/creator/src/index.ts` does NOT exist; the package only exports
  `@novelive/creator/contract` (= `src/contract/index.ts`).
- `apps/desktop/src/main/ipc.ts` does NOT exist; preload
  (`apps/desktop/src/preload/index.ts`) forwards commands generically by name.
  **No desktop-side edits are needed** — adding the command to the contract +
  registry is the entire wiring.
- Targeting convention of `bible.get`/`bible.patch`: `{ workId, volumeId: entityId }`.
  `bible.confirmBatch` uses the same.

## 1. New command `bible.confirmBatch` (added to `editorCommands`)

```ts
const bibleCategory = oneOf([
	'characters', 'locations', 'relations', 'timeline',
	'foreshadowing', 'styles', 'glossary',
])
// ^ factored shared const in editor.ts — the exact same union bible.patch uses
// for its `category` field. This is the "BibleCategoryKey" of the task brief.

'bible.confirmBatch': {
	input: obj({
		...workTarget,                       // { workId }
		volumeId: entityId,
		expectedRevision: revisionSchema,
		entries: opt(arr(
			obj({ kind: bibleCategory, id: entityId }),
			{ minItems: 1 },
		)),
		category: opt(bibleCategory),
	}),
	output: obj({
		revision: revisionSchema,
		confirmedCount: int({ minimum: 0 }),
		skippedConflictIds: arr(text),       // entry id strings only (not kind/id pairs)
	}),
},
```

### Selection semantics

- `entries` present → confirm exactly those `{kind, id}` entries; `category` is ignored.
- `entries` omitted, `category` present → confirm all unreviewed candidates of that
  category in the volume.
- both omitted → confirm all unreviewed candidates of ALL categories incl. `glossary`.

### `confirmBibleBatch` implementation contract (slice 3, in `packages/creator/src/bible/editing/patch.ts`)

```ts
export async function confirmBibleBatch(
	project: Project,
	input: CommandInput<'bible.confirmBatch'>,
): Promise<CommandOutput<'bible.confirmBatch'>>
```

Behavior, in order:

1. Run under `withResourceLock(project, 'bible', …)` — the same lock
   `applyBibleProposal` uses.
2. **Bridge first**: call `bridgeBibleSources(project, input, bible, work.chapterIds)`
   exactly as `getBible` does (input has workId+volumeId, the shape fits), so
   conflict proposals from the latest synthesis are recorded in the store before
   conflict detection runs. (Slice 2 owns what bridging records; slice 3 just calls it.)
3. Stale check: `bibleRevision(bible) !== input.expectedRevision` → throw the same
   stale error `patchBibleEntry`'s `failStale()` throws (follow its exact
   `{ code, message }` shape).
4. Map plural category → singular bible kind exactly like `kindFor` in
   patch-entry.ts (`characters→character`, `locations→location`, `relations→relation`,
   `timeline→timeline`, `foreshadowing→foreshadowing`, `styles→style`,
   `glossary→glossary`).
5. **Conflict detection rule** (the one decision you asked for): an entry
   `{kind, id}` is conflicted iff the ChatStore has a **pending** proposal for
   this work whose payload is `kind: 'bible'|'glossary'` with
   `payload.volumeId === input.volumeId` and whose `changes` include that entry
   (bible payload: `changes.some(c => c.kind === kind && c.entry.id === id)`;
   glossary payload: `changes.some(e => e.id === id)` with kind glossary).
   Since slice 2 removes the candidate fan-out AND cleans up legacy non-conflict
   `bible-source:` proposals inside `getBible`/`bridgeBibleSources` (see §4),
   pending proposals are exactly: genuine conflicts + user/agent-created ones.
   Both count as "unresolved conflict" for skip purposes — a user/agent proposal
   targeting the entry means its final state is undecided, so batch confirm must
   not silently override it.
6. Skip conflicted entries → their **id strings** go into `skippedConflictIds`
   (deduplicated). Entries already `confirmed` and entries not found at all are
   silent no-ops: not counted anywhere, not an error (batch confirm is
   idempotent/retry-friendly).
7. Promote remaining `status: 'candidate'` entries to `status: 'confirmed'`; write
   changed files atomically via `writeAuditedFiles` — per-entry files for
   character/location, whole-file for relation/timeline/foreshadowing/style/
   glossary via `fileFor` (mirror `apply()` in editing/index.ts). A pure
   status flip does not change any description text, so `prepareStaleness`
   is NOT needed (verify against what patch-entry does for non-appearance edits;
   if patch-entry runs staleness unconditionally, follow suit and note it).
8. Return `{ revision: bibleRevision(after), confirmedCount, skippedConflictIds }`.
   If nothing was promoted (all skipped or nothing matched), return success with
   the UNCHANGED revision and `confirmedCount: 0` — no write, no error.
9. The runtime registration in runtime.ts (wired by s1-contract) publishes exactly
   ONE `bible.changed` event per successful call:
   `publishBibleChanged(publish, { workId, volumeId, reason: 'confirm' })` — but ONLY
   when `confirmedCount > 0`. Zero confirmations means zero writes, and no write means
   no event (an open bible page must not reload for a no-op batch confirm).

## 2. `bible.get` output — additions (all three REQUIRED, not optional)

```ts
proposals: arr(proposalSchema),   // proposalSchema imported from './chat' — see §5
conflictCount: int({ minimum: 0 }),
unreviewedCount: int({ minimum: 0 }),
```

- `proposals` elements are EXACTLY the `proposalSchema` shape `proposal.get`
  returns (same object as `store.proposal(id).proposal`), ordered identically to
  `proposalIds` (`ORDER BY created_at, proposal_id`), so `proposals[i].id === proposalIds[i]`.
  "Same actionability/staleReason computation as proposal.get" caveat:
  `proposal.get` returns the bare proposal record — actionability is NOT part of
  the proposal object, it lives in the separate `proposalActions` map which
  `bible.get` already returns and keeps returning unchanged. So consumers get the
  full picture from `proposals` + `proposalActions` with zero extra IPC calls.
- Counts cover entries of the volume's committed bible across ALL categories
  incl. glossary:
  - `conflictCount` = number of ENTRIES of the committed bible (not proposals)
    targeted by at least one pending conflict proposal (same detection rule as
    §1.5). An `add` conflict proposal for a not-yet-existing entry is NOT
    counted — it targets no committed-bible entry.
  - `unreviewedCount` = number of entries with `status === 'candidate'` that are
    NOT conflicted. The two sets are disjoint: a conflicted candidate counts only
    in `conflictCount`; a clean candidate counts only in `unreviewedCount`.
- `proposalIds` and `proposalActions` stay exactly as before (backward compat).

## 3. Events — single `bible.changed`, reason strings

- `bibleChangedEventSchema`'s `reason` oneOf gains **`'confirm'`** in
  `packages/creator/src/contract/events.ts`. Full union after the change:
  `'proposal' | 'synthesis' | 'patch' | 'asset' | 'keep' | 'preparation' | 'confirm'`.
- `bible.confirmBatch` → exactly one event per call, `reason: 'confirm'`, with
  `volumeId` set — gated on `confirmedCount > 0` (no write, no event).
- `bible.patch` on a candidate (implicit confirm, slice 2) → still `reason: 'patch'`,
  once per patch as before. NO new reason value for implicit confirm — consumers
  treat reason as diagnostic-only, and 'patch' already means "direct edit write".
- Legacy cleanup (§4) does not emit its own event — it happens inside a `bible.get`
  read; the state the reader receives already reflects it.

## 4. Legacy `bible-source:` cleanup semantics (observable contract for tests)

- After slice 2 lands: `bridgeBibleSources` no longer records proposals for
  non-conflicting candidates. Additionally, any PRE-EXISTING pending
  `bible-source:` proposal (id prefix `bible-source:`) that targets only
  non-conflicting candidate entries — i.e. it is not backed by a current
  synthesis-result conflict — is auto-dismissed during `bible.get`'s bridge pass
  (rejected with a system reason or deleted; slice 2 picks the mechanism that
  fits ChatStore best — recommended: mark `rejected` with feedback noting
  superseded-by-model-fix, since deletion loses audit history).
- Observable consequence tests can assert: a work whose synthesis produced only
  clean candidates shows `proposals: []`, `proposalIds: []`, `conflictCount: 0`,
  `unreviewedCount` = number of candidate entries after the FIRST `bible.get`
  following the upgrade (the cleanup is synchronous within that call).

## 5. Schema module-cycle resolution — FINAL

`chat.ts` today imports schema values from `./editor` (`chapterTarget`,
`sceneTarget`, `workTarget`, `revisionSchema`, `rewriteRequestSchema`,
`rewriteProposalSchema`) and `editor.ts` must now import `proposalSchema` from
`./chat` for the `proposals` field. pi-schema `obj()` composition is eager, and
ESM circular imports here would hit TDZ errors in one evaluation order or the
other — a direct editor↔chat cycle is NOT viable.

**Resolution implemented: extract the shared base schemas into a new leaf module
`packages/creator/src/contract/shared.ts`** containing:
`revisionSchema`, `workTarget`, `chapterTarget`, `sceneTarget`,
`rewriteRequestSchema`, `rewriteProposalSchema`, `RewriteRequest`, `RewriteProposal`.

- `editor.ts` imports them from './shared' and **re-exports** them
  (`export { … } from './shared'`) so every existing import site (the barrel does
  `export * from './editor'`; chat.ts previously imported them from './editor')
  is unaffected.
- `chat.ts` now imports those bases from './shared' instead of './editor' and
  keeps owning `proposalPayloadSchema` / `proposalSchema` / `Proposal` — they do
  NOT move.
- `editor.ts` imports `proposalSchema` from './chat' for `bible.get`'s output.
- Resulting dependency graph: `shared` (leaf) ← `editor` ← (nothing), `shared` ←
  `chat` ← `editor`. No cycle in any evaluation order. `contract/index.ts` barrel
  unchanged (`export * from './chat'` still surfaces the proposal schemas).

`position` in chat.ts also uses `chapterTarget.sceneId` — covered by the same move.

## 6. Command inventory after task01 (for s4-tests)

Bible-family commands in the master `commands` object: `bible.get`, `bible.patch`,
**`bible.confirmBatch`** (new) — plus `proposal.get`/`proposal.resolve` in
chatCommands, unchanged. `bible.confirmBatch` is NOT added to the soft-timeout
whitelist in `contract/slow.ts` (write commands are never whitelisted; `bible.patch`
isn't either).

Contract-testable expectations:
- `commands['bible.confirmBatch'].input` requires `workId`, `volumeId`,
  `expectedRevision`; `entries`/`category` optional; `entries` when present must
  have minItems 1 and elements `{kind ∈ 7 categories, id}`.
- output exactly `{ revision: string, confirmedCount: int≥0, skippedConflictIds: string[] }`.
- `commands['bible.get'].output` additionally requires `proposals` (array),
  `conflictCount` (int≥0), `unreviewedCount` (int≥0).
- `bibleChangedEvent` compile accepts `reason: 'confirm'`.
- Registry accepts registration of `bible.confirmBatch` (schema compiles).

## 7. Files s1-contract owns/changed

- `packages/creator/src/contract/shared.ts` — NEW leaf module.
- `packages/creator/src/contract/editor.ts` — shared re-exports, `bibleCategory`,
  `bible.confirmBatch`, `bible.get` +3 output fields.
- `packages/creator/src/contract/chat.ts` — base imports switched to './shared'.
- `packages/creator/src/contract/events.ts` — `'confirm'` in reason union.
- `packages/creator/src/runtime.ts` — `bible.confirmBatch` registration calling
  `confirmBibleBatch` from `./bible/editing/patch` (slice-3's export) + one
  `bible.changed` event with `reason: 'confirm'`.
- NOT touched (don't exist / no per-command wiring): `packages/creator/src/index.ts`,
  `apps/desktop/src/main/ipc.ts`, `apps/desktop/src/preload/index.ts`.
