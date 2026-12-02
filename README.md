# Token Radar — comps-calibrated

Entry for make.fun `token-radar-01`: build the best token launch radar.

## What it does

`main.ts` reads the sealed DefiLlama snapshot (`input/snapshot.json`), ranks
every pre-token protocol by an implied launch value, and writes a static
dashboard a reader can use: a board, a detail view for each protocol, and a
filter — plus a 7-step farm plan per protocol.

## Model — radar-2

A protocol with no token yet is worth what the market already pays for the
same kind of protocol that does have one.

```
peer       = median(mcap / TVL) of live-token protocols in the same category
             (n >= 3), else the median over all live protocols, clamped [0.05, 1.50]
growth     = clamp(change_7d, -60, 120)%
growthMult = 1 + (growth / 100) * 0.5
maturity   = 0.6 + min(age_days, 1095) / 1095 * 0.4   (age unknown: 365 days)
chainMult  = 1 + min(chains, 5) * 0.03                (at most 1.15)
implied    = max(1, round(TVL * peer * growthMult * maturity * chainMult))
```

Both medians are computed from the snapshot at run time. No protocol name is
ever special-cased. The board covers the snapshot's 40-protocol watchlist
plus 186 early pre-token protocols below the $50M floor, by TVL — 226 rows.
Live-token protocols are shown apart with the market's own values.

## Run it

Node.js 22.18 or later, no install:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

This writes `out/board.json`, `out/data.js`, `out/dashboard/`,
`out/screenshots/` and `out/dossier.json`. The program runs twice and both
runs write the same bytes.

## Layout

- `main.ts` — entrypoint: snapshot in, board + dashboard + dossier out
- `lib/model.ts` — the radar-2 model, farm plans, snapshot parsing, gate checks
- `vendor/makefun-board.ts` — make.fun's dossier library, as shipped in the kit
- `dashboard/` — the static page (index.html, app.css, app.js), renders offline
- `screenshots/` — board, detail view, filtered view (1440×900)
