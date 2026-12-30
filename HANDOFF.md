# Battle Report handoff

**R4 complete and reviewed** — [Scenarios](scenarios.js) own the turn limit. Both deployments remain six turns. Missing or invalid saved limits default to six. The simulation cap scales with battle length. A regression test covers ten-turn Thornford seed 3, which needs 276 orders. No unfinished R4 changes.

**Verified** — 98 Node tests, generated rules, 600 standard simulations and 150 across limits 1, 2, 6, 7 and 10 passed. Offline Chrome passed the two-turn finish, legacy saves, 22 chapters, 63 steps and narrow screens with `NAVIGATION_TIMEOUT_MS=90000 BROWSER_CHANNEL=chrome node tools/browser.cjs`. Published site unchecked.

**Next** — R5. Map the printed rules for unit standards to the timing of combat results and rout tests in [combat.js](combat.js) before implementation.
