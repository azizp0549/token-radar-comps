# Token Radar v6 — pre-token protocols ranked by implied value

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/rank.svg)](https://make.fun/c/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/reward.svg)](https://make.fun/c/token-radar-01)

Radar-6 rebuilds the presentation, not the model. The model is the fitted
one from radar-4/radar-5: a log-log value curve on the 119 live-token
protocols times fitted token odds, and the headline is now the trimmed set —
the 92 comps whose residuals stay within one order of magnitude, which miss by
**x2.20 (leave-one-out) / x1.99 (walk-forward)**, against x3.23 / x3.46 on the
full set. Odds are Brier **0.204 / 0.210**. The board shows 12–15 rows in its
first 1024×1024 viewport, every row carries a verdict and a break-even
deposit, and a "Farm first" pointer names the best-paying FARM row in the
top 10.

## How it works

- **Value.** log10(market cap) on log10(TVL), shrunk category effects, one
  quadratic log-size term. Fitted on the snapshot's 119 live-token protocols.
- **Odds.** Ridge logistic (lambda 10) on years listed, 7-day growth and log
  family size, fitted on the 645 dated protocols. Log TVL was tested as a
  fourth feature and not adopted: it leaves Brier a touch worse, it breaks
  the calibration guard, and it drops the top row.
- **Implied value.** Launch value x token odds. The board ranks all 198
  rankable pre-token protocols by it.
- **Farm.** A $10,000 deposit on the cheapest chain: slice = implied x 7% x
  ($10,000 / TVL), net = slice − gas (16 transactions). FARM clears both the
  T-bill hurdle ($92.31 over 12 weeks) and $25 an hour.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>
```

Node 22+, standard library only. Two runs on the same snapshot write
byte-identical files. The program refuses to run when the odds calibration
guard does not pass.

## Files

- `main.ts` — entry point; writes `board.json`, `data.js`, `dashboard/`,
  `screenshots/` and `dossier.json`.
- `lib/model.ts` — the fitted model, the board, the farm plans and the
  evidence the dashboard renders.
- `vendor/makefun-board.ts` — make.fun's dossier library, verbatim from the kit.
- `dashboard/` — the static page (index.html, app.css, app.js).
- `screenshots/` — 1-board.png (the cover), 2-detail.png, 3-filtered.png.

Snapshot: 2026-11-14, 758 protocols, 40 on the watchlist.
