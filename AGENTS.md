# Battle Report working agreement

## Start here

1. Read [HANDOFF.md](HANDOFF.md) and run `git status --short --branch`. Check the relevant diff before editing. If the handoff is stale, reconcile it with the checkout and the user's latest request.
2. Resume the active task. For new work, consult just the relevant entry in [ROADMAP.md](ROADMAP.md). Astra usually leads features and design. Neon usually reviews, tests and refactors. Either can finish the current task.
3. Look up a rule in [COVERAGE.md](COVERAGE.md) to find its implementation, tests and explanation. Use [ARCHITECTURE.md](ARCHITECTURE.md) for module boundaries, state conventions and browser setup. Read only what the task needs.
4. For printed rules, Astra and Neon can use the [local rulebook search](ARCHITECTURE.md#local-rulebook-search) to find candidate pages. Verify the scan before relying on OCR or citing a ruling.

## Preserve game behaviour

- Keep `index.html` playable offline via `file://`. Browser and Node share `infantry.js`. Keep DOM code in the UI and the separate `prototype.html` game independent.
- Route player, tutorial and computer orders through `play`. Use seeded `die` rolls. Keep previews and rejected commands free of changes to the input state.
- For a new decision, cover `pending`, `actor`, validation, UI controls, AI response and save/resume. Update `types.js` when contracts change.
- Preserve saved phase IDs, scenario keys, historical rosters and lesson IDs. Migrate old snapshots in `upgrade`.
- For rules work, test a concrete example and an edge case. Cite verified printed pages and flag unresolved rulings. Edit `field-guide.js` and the coverage map in `export-rules.js`, then run `node export-rules.js` to regenerate `RULES.md` and `COVERAGE.md`.

## Verify and hand off

Use Node 22+. Start with the affected test file. Choose broader checks according to the change.

| Change | Check |
| --- | --- |
| Game code | `node --test --test-reporter=dot` |
| Rules or index | `node export-rules.js --check` |
| Engine or AI behaviour | `node tools/simulate.js 300` |
| UI, saves or lessons | `node tools/browser.cjs` with Playwright |

Before switching, **replace** the contents of HANDOFF.md. Aim for under 150 words. Include the task ID and goal, checkpoint and unfinished files, key decision or blocker, checks run or skipped, and one exact next action. Include a failing seed or command when relevant. Update the roadmap when priorities or status change. Keep history in Git.

GitHub Pages publishes the repository root from `main`. Keep handoffs safe to publish. Exclude secrets, private rulebook material, transcripts and local paths. Preserve unrelated edits and only push when authorized.
