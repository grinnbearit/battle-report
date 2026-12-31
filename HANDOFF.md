# Battle Report handoff

**A3 · Complete and reviewed.** [Button dispatch](ARCHITECTURE.md#button-dispatch-and-type-checks-a3) reads `data-act` and separate fields. Existing CSS and Playwright selectors retain `data-do`. The game still opens offline without a build. No unfinished A3 files.

Neon audited 81 actions, checked trial header changes and ensured optional fields are omitted when undefined. [browser.d.ts](browser.d.ts) supplies browser globals for type checking.

**Checks passed** — TypeScript 5.6.3, 178 Node tests, generated rules, 900 simulations and offline Chrome including trials, mobile and hyphenated IDs. All 240 comparison battles (28,060 orders) and 81 tutorial steps matched A2.

**Next** — For [R8c](ROADMAP.md#r8c--proposed), compare four-file Orc openings with the current approach at Bolt Pass using identical seeds and both faction rules.
