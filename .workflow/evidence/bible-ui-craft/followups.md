# Followups (gate 05)

- minor: four `<img>` lack `decoding="async"`: packages/ui/src/components/regenerate/useRegenerate.tsx:431, packages/ui/src/pages/confirm/ConfirmFirstPage.tsx:307, packages/ui/src/pages/confirm/ConfirmVisualPage.tsx:84 and :781.
- minor: task-04 Progress claims Library cover thumbnails carry decoding=async, but LibraryPage uses CSS GradientCover (no <img>); wording only.
- minor: `transition: all` remains in packages/ui/src/pages/confirm/Confirm.module.css:297 (.characterTab → background-color, border-color, color) and packages/ui/src/pages/welcome/WelcomePage.module.css:149 (.path → background-color, border-color, box-shadow).
- minor: 9 lucide icons lack strokeWidth={1.8}: ConfirmFirstPage.tsx:227,317; ConfirmVisualPage.tsx:87,450,613; editor/RichText.tsx:117,132; work/WorkPage.tsx:269,393 (all under packages/ui/src/pages/ except noted; pre-existing).
- minor: packages/ui/src/pages/runs/ItemInspector.tsx:445 run-item drawer cold read shows centered LoadingState spinner instead of skeleton.

## Gate 05 additional

- minor (gate-visual.md finding 4): conflict pane label colour inversion.
- minor (gate-visual.md finding 5): 综合冲突 prompt copy.
- minor (gate-visual.md finding 6): conflict CTA padding.
- minor (gate-visual.md finding 7): timeline/foreshadowing row padding + rail.
- minor (gate-visual.md finding 8): light `--color-outline` contrast.
- minor (gate-visual.md finding 9): production status column + repeated preflight reasons.
- minor (gate-visual.md finding 10): usage date native calendar icon.
- minor (gate-visual.md finding 11): inline-edit field width/focus state.
- flake: `tests/unit/agent-workflows.test.ts:858` wall-clock off-by-1ms (activeMs 300019 vs 300020) seen under `NL_REPLAY=strict pnpm check`.
- flake: e2e flaky under 8 workers: m3-controls:239, m4-single-instance:19/:215 (openbox startup race), m4-window-state:13/:76.
- minor: `tests/integration/m3-upscale.test.ts` requires `NL_REPLAY=strict` so bare `pnpm check` fails.
- minor (reverify-code.md R2, pre-existing): `projectItems`/`packageItems`/`switchItems` in `packages/ui/src/shell/AppShell.tsx` are rebuilt every render without memoization; unchanged by this effort, noted for completeness.
