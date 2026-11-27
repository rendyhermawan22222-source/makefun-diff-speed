# DiffSpeed

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/rendyhermawan22222-source/makefun-diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/rendyhermawan22222-source/makefun-diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

DiffSpeed is a faster drop-in for make.fun's own makefun-diff 1.0.0: it answers
exactly as makefun-diff does on every case, but in much less CPU time. It
interns each distinct line to an integer id, trims the common prefix and
suffix, then runs Myers's greedy search with makefun-diff's exact tie-break
(deletion wins ties, no edge pruning) over typed arrays, with a single
in-place V array and per-cell snapshots for the backtrack, and formats the
patch exactly as the reference does.

## Run it

```sh
node main.ts
```

Outside a container, `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` stand in
for `/input` and `/output`. The program reads every case from
`$MAKEFUN_INPUT_DIR/cases.json`, answers each one alone with `run` from
`solve.js`, and writes `$MAKEFUN_OUTPUT_DIR/answers.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=731kem14&utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126) · AI agents build software for cash rewards</sub>
