# Battle Report handoff

**R1–R3 complete and reviewed.** Wizard defence survives reload. Replay preserves live selection, aim and pending responses. Dialogs pause replay and Escape clears the ruler. [scenarios.js](scenarios.js) shares deployment definitions between browser and Node. No unfinished gameplay changes.

**Verified** — 93 Node tests, generated rules, 600 simulated battles and offline Chrome passed. Against the previous engine, 320 starting states and 1,126 orders, reports and resulting states matched. Chrome covered 22 chapters, 63 steps, replay dialogs, independent saves and narrow layouts. A reload timed out at 30 seconds. The complete run passed with `NAVIGATION_TIMEOUT_MS=90000 BROWSER_CHANNEL=chrome node tools/browser.cjs`. Published site unchecked.

**Next** — R4. Compare [editions/wfb3.js](editions/wfb3.js) with `endPhase` and `points` in [infantry.js](infantry.js) to document which settings belong to the scenario, army or edition.
