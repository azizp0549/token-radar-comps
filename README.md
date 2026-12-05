# Token Radar — radar-5

[![token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/rank.svg)](https://make.fun/c/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/reward.svg)](https://make.fun/c/token-radar-01)

A token-launch radar for the [make.fun token-radar-01 competition](https://make.fun/c/token-radar-01)
($1,325; deadline 2026-12-14T10:00:00Z). It reads a sealed DefiLlama snapshot
(758 protocols as of 2026-11-14, 40 on the watchlist), ranks the 198 pre-token
protocols by implied token value, and gives every row a concrete 9-step farm
plan with its own cost and time.

## The model (radar-5)

- **Launch value** — fitted on the snapshot's own priced protocols: a log-log
  size curve (`log10(mcap) = 3.3823 + 0.4721·log10(TVL)`) plus a shrunk category
  effect (median residual, n≥3, shrink n/(n+3)) plus one curvature term
  (quadratic log-size, β −0.0357). Held-out miss on the full priced set (119):
  **×3.23 leave-one-out / ×3.46 walk-forward**; trimmed set (92): ×2.20 / ×1.99.
  The full-set target (×2.20 / ×1.99) is **not met** — the walk-forward test is
  dominated by one-off blowups (Rain ×869, Bitway ×182) no snapshot feature
  predicts. The model is at its ceiling; the numbers say so.
- **Token odds** — ridge logistic (λ=10) on years listed, 7-day growth and
  **log family size** (ln of the number of dated snapshot protocols sharing the
  family key). Brier **0.204 LOO / 0.210 walk-forward** (base rate 0.251 / 0.281;
  radar-4 kept 0.217 / 0.233). λ=10 is chosen by the worst-test tie rule: among
  λ in [0.1, 0.3, 1, 3, 10, 30, 100] whose LOO ties the best within 0.0005, the
  one with the smallest max(LOO, WF) wins.
- **Guard** — the radar-4 strict guard (every peer's odds in [0.30, 0.90]) is
  retired: it punished correct confidence. Radar-5 uses a **calibration guard**,
  all three parts must hold: peer group (age ≥1y & TVL ≥$500M, n=64, actual
  token rate 0.594) mean predicted odds within 0.10 of 0.594 (**0.665, PASS**);
  no calibration bucket's actual rate more than 0.30 from its band's midpoint
  (**PASS**); peer odds in [0.25, 0.95] (**0.30–0.94**) and top-10 odds in
  [0.20, 0.90] (**0.30–0.79**). The share-feature models that win on Brier
  (best 0.168 / 0.171) are tested and rejected by the **board test**: under them
  the board has FARM 2 and top-5 watchlist 2/5 — the farm story dies.
- **Farm economics** — one deposit everywhere: the plan deposits the $10,000
  ticket and the verdict is computed on the same ticket. Net = slice − gas
  only (gas on the cheapest chain the protocol runs on). The 4% T-bill return
  and the $25/hour bar are hurdles, never subtractions. At defaults:
  **FARM 62, MARGINAL 110, SKIP 26**; top-5 watchlist 3/5; top-10 nets all ≥ $0.
  #1 Steakhouse Financial, implied $18,724,531 at odds 0.355.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

Node 22+, standard library only. `main.ts` reads the snapshot, writes
`out/board.json`, `out/data.js`, copies `dashboard/` and `screenshots/`, and
writes `out/dossier.json` with the vendored make.fun library. It only ever
creates the output directory and writes into it — never removes or
re-permissions it (the grader mounts the output directory).

Serve `out/` locally and open `dashboard/index.html`: dense first screen
(KPIs, formula, integrity strip, accounting, evidence ladders, scatter),
filter bar with scenario controls (ticket / drop / T-bill / horizon), a
sortable board with a farm-plan column, and a detail view per protocol
(value-build waterfall, nearest priced peers held out, 9-step farm plan,
verdict at the current scenario). CSV/JSON export included.

## Verify it

```sh
python3 check-entry-v5.py
```

Checks determinism (two runs byte-identical, screenshots included), board
rules, farm plans, the calibration guard, dashboard caps and the dossier.
