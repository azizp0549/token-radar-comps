[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/azizp0549/token-radar-comps/reward.svg)](https://make.fun/bounty/token-radar-01)

# Token Radar — fitted, held-out, and costed (radar-4)

A token launch radar for [make.fun's token-radar-01 bounty](https://make.fun/bounty/token-radar-01):
it reads a sealed snapshot of every protocol DefiLlama tracks, finds the ones that record no
token yet, ranks them by what their launch would be worth, and hands a reader a dashboard with
the board, a detail view for each protocol, and the steps to farm it.

## The model (radar-4)

Nothing in the model names a protocol. Every coefficient is fitted on the snapshot at run time,
and every term is kept only when it lowers the held-out miss in both tests.

**Launch value** — a log-log size curve over the priced live-token protocols, a shrunk category
effect, and one curvature term:

```
log10(mcap) = 3.3823 ± 0.8501 + (0.4721 ± 0.1105) · log10(TVL) + category effect
              + 0.0034 − 0.0357 · (log10 TVL − 7.61)²
```

Fitted on the FULL priced set: 119 live-token protocols. The ladder is reported on that full set
(typical miss ×3.23 leave-one-out, ×3.46 walk-forward), with the trimmed-set ladder alongside
(92 comps, 27 protocols more than 10× from the curve set aside: ×2.20 / ×1.99, nothing but the
base curve kept). The full set is noisier, and the numbers say so instead of hiding it. A flat
median multiple misses by ×4.94 / ×4.99 on the same tests. 7-day growth, age and chain count were
tested and not kept; the family effect was tested and not kept; a control term (the growth of an
unrelated row, chosen by a seeded shuffle) does not help on either test (×3.44 / ×3.89).

The range is the P25–P75 band of the leave-one-out residuals (×0.32–×3.88), calibrated on the
walk-forward test: 51.9% of the 27 later listings land inside P25–P75 (stated 50%), 81.5% inside
P10–P90 (stated 80%).

**Token odds** — a ridge-regularised logistic model on the 645 dated protocols: years listed +
7-day growth (ridge λ=1), Brier 0.217 leave-one-out / 0.233 walk-forward, against a base rate of
0.251 / 0.281. 42 candidates were tested — every single, pair, triple and the full set. The
family and category token shares win on Brier (best 0.168 / 0.196) and are REJECTED anyway: they
saturate the odds at the clamps and price the giants at 0.02 or 0.98. The guard is the rule that
stops that: the peer group is 64 protocols aged ≥ 1 year with TVL ≥ $500M, 59.4% of which record
a token, and a model whose odds for them do not all sit in 0.30–0.90 does not get to rank the
board, whatever its Brier score. The kept model's peer odds run 0.354–0.869, all inside the
guard, and the top-10 board odds run 0.354–0.852.

**Farm economics** — the plan deposits the ticket ($10,000 at the defaults), the same money the
verdict is computed on, in nine steps with a cost and a time each, on the protocol's cheapest
chain. Net is the drop slice minus gas only. FARM needs the net to clear the T-bill return on
the ticket over the horizon and $25 an hour; time is reported and used in net per hour, never
subtracted from the net. At the defaults ($10,000, 7% drop, 12 weeks, T-bill 4%) the board
reads 65 FARM, 108 marginal, 25 skip. Top of the board: Steakhouse Financial, $22,088,977
implied, odds 0.418, MARGINAL +$4.81.

## The board

198 rows: 40 watchlist, 138 early (below the $50M floor), 20 off-list (DefiLlama records a
parent protocol for them; they rank at half value). All 758 snapshot protocols sit in exactly
one accounting group. The never-ranked giants are named on the dashboard with their reason:
Bybit $13.82B, Bitfinex $12.57B and Robinhood $12.17B are exchanges; WBTC $7.91B and Coinbase
Bridge $7.23B are bridges; Binance staked ETH $7.45B is a staked form of a token that already
trades.

## Run it

Node 22, standard library only:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

That writes `board.json`, `data.js`, `dashboard/` (3 files), `screenshots/` (3 images) and
`dossier.json` into the output directory. `main.ts` only creates directories and writes files;
it never deletes or changes the permissions of the output directory itself.

## Verify it

`check-entry-v4.py` rebuilds the entry twice into two output directories and checks
determinism, the board rules, the regression checks, the dashboard caps, the dossier and the
source tree. It must pass 100% (0 failed) before the entry is handed in.

## Honest limits

There is no local house-grade run for this competition, so the dev rating is only known after
submitting. The fitted numbers above are the model's own held-out tests, not a judge's score.
The value target the design set (miss ≤ ×2.20 / ×1.99) is met on the trimmed set but not on
the full set (×3.23 / ×3.46), and the odds target (Brier ≤ 0.20 / ≤ 0.22) is not met at all
(0.217 / 0.233) once the giant guard rejects the share-feature models that would have met it.
Those are the real numbers, reported as fitted.

- `main.ts` — the entrypoint: reads the snapshot, writes the board, the data, the dashboard,
  the screenshots and the dossier.
- `lib/model.ts` — the radar-4 model: value ladder, odds ladder with the giant guard, farm
  plans, the board, the accounting.
- `vendor/makefun-board.ts` — make.fun's dossier library, copied verbatim from the kit.
- `dashboard/` — the page: `index.html`, `app.css`, `app.js` (41,439 bytes in total, under the
  65,536-byte cap the dossier's text allows).
- `screenshots/` — the three screenshots of the page: the board, a protocol's detail view,
  and the FARM-filtered view.
