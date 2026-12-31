# Battle Report handoff

**A4 · Complete and reviewed.** [Rule hooks and the decision registry](ARCHITECTURE.md#rule-hooks-decisions-and-continuations-a4) keep all 13 pending choices with their computer plans. Serializable continuations resume interrupted turns and phases. Existing saves and replay trials migrate on load. No unfinished A4 files.

Neon audited hook order and legacy saves, then added checks for unknown continuations and compulsory volley pursuit across trial reloads.

**Checks passed** — 184 Node tests, TypeScript, generated rules, 2,400 simulations (266,496 orders) and offline Chrome including all 26 lessons, trials, saves and mobile. All 240 comparison battles and 81 lesson steps matched A3 after save migration.

**Next** — For [R8c](ROADMAP.md#r8c--proposed), compare four-file Orc openings with the current approach at Bolt Pass using identical seeds and both faction rules.
