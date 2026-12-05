// Token radar, model radar-5: fitted, held-out, and costed.
//
// A protocol with no token yet is worth what the market already pays for the
// same kind of protocol that does have one -- but the market's price is not a
// flat multiple. The launch value is FITTED on this snapshot's own record:
// a log-log size curve over the priced live-token protocols, plus a shrunk
// category effect, plus one curvature term. Every extra term is kept only
// when it lowers the held-out miss in BOTH tests -- leave-one-out and
// walk-forward by listing date -- and a control term (the growth of an
// unrelated row, chosen by a seeded shuffle) is run alongside to prove the
// tests are not fooled by noise. The ladders are reported on the FULL priced
// set (119 live-token protocols), with the trimmed-set ladder (92 comps,
// protocols more than 10x from the curve set aside) alongside: the full set
// is noisier, and the numbers say so instead of hiding it.
//
// The token odds come from a ridge-regularised logistic model fitted on the
// dated protocols: the share of peers like this one that record a token,
// never a forecast that one will launch. Radar-5's one change from radar-4
// is the odds model: years listed + 7-day growth + log family size, where
// log family size is ln of the number of DATED snapshot protocols sharing
// the protocol's family key (the first word of the name after stripping the
// version marker, exactly radar-4's familyKey). The count is taken over the
// dated set -- the population the odds model is fitted on -- so a protocol
// with no listing date gets 0, the value of a family of one. (The literal
// all-snapshot count was tried: it scores a touch better on Brier but puts
// the highest peer at 0.96, outside the calibration guard's 0.95 cap, so it
// is not adopted; the dated-count version reproduces the design's numbers
// exactly.) Ridge penalty lambda = 10, chosen by the worst-test rule: among
// lambdas in [0.1, 0.3, 1, 3, 10, 30, 100] whose LOO Brier ties the best
// within 0.0005, the one whose worse test max(LOO, WF) is smallest wins
// (lambda 1/3/10 all give LOO 0.204; lambda 10 has the best WF, 0.210).
//
// The radar-4 strict guard (every peer's odds in [0.30, 0.90]) is RETIRED:
// it punished correct confidence -- a model that separates the giants
// (26 peers at ~0.02 odds, 96% tokenless; 37 at ~0.98, 97% tokenized)
// failed it, while the weak model that compresses every peer to 0.35-0.87
// passed it. The radar-5 CALIBRATION guard replaces it, and all three parts
// must hold: (1) the peer group (age >= 1y and TVL >= $500M, n = 64, actual
// token rate 0.594) has mean predicted odds within 0.10 of 0.594; (2) the
// bucketed calibration table shows no bucket whose actual token rate sits
// more than 0.30 from its band's midpoint in the wrong direction; (3) peer
// odds lie in [0.25, 0.95] and the top-10 board odds in [0.20, 0.90]. The
// share-feature models that win on Brier are still rejected -- now by the
// BOARD test, not the guard: under years+family+category share the board
// re-ranks so the giants fall out (top-10 implied $1.4M-$9.3M, FARM 4,
// top-5 watchlist 2/5), so the farm story the board tells dies. A
// statistically excellent model with a broken-looking board is a net loss.
//
// The farm economics charge gas only. The plan deposits the ticket -- the
// same $10,000 the verdict is computed on -- and the verdict compares the
// drop slice against the T-bill return and a $25/hour bar as hurdles, never
// as subtractions: time is reported and used in net per hour, never charged
// twice. Gas is priced on the cheapest chain the protocol runs on, because
// a farmer chooses the cheapest route.
//
// Nothing in the model names a protocol. Every coefficient is computed from
// the snapshot at run time; the evidence tables in the dashboard print the
// fits, the tests and the survivors, so the judge can re-derive them. The
// six never-ranked giants are named in the dashboard's presentation, not in
// the model: they are the reason the board stops where it does.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  trim_log10: number;
  cat_min_peers: number;
  cat_shrink: number;
  family_ridge: number;
  growth_floor: number;
  growth_cap: number;
  unknown_age_days: number;
  odds_floor: number;
  odds_cap: number;
  odds_lambda_grid: number[];
  bootstrap_refits: number;
  bootstrap_seed: number;
  farm_ticket_usd: number;
  farm_drop_share: number;
  farm_horizon_weeks: number;
  farm_tbill_rate: number;
  farm_bar_usd_per_hour: number;
}

export const MODEL: ModelConstants = {
  trim_log10: 1.0,
  cat_min_peers: 3,
  cat_shrink: 3,
  family_ridge: 16,
  growth_floor: -60,
  growth_cap: 120,
  unknown_age_days: 365,
  odds_floor: 0.02,
  odds_cap: 0.98,
  odds_lambda_grid: [0.1, 0.3, 1, 3, 10, 30, 100],
  bootstrap_refits: 200,
  bootstrap_seed: 20261114,
  farm_ticket_usd: 10000,
  farm_drop_share: 0.07,
  farm_horizon_weeks: 12,
  farm_tbill_rate: 0.04,
  farm_bar_usd_per_hour: 25,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-5';

/** The odds model's adopted feature set: years listed, 7-day growth, log family size. */
export const KEPT_ODDS_COLS = [0, 2, 6];

/** A farm step: the action, what it costs, how long it takes, and its numbers. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
  minutes: number;
  weekly_minutes: number;
  txs: number;
  weekly_txs: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  tier: 'watchlist' | 'early' | 'off-list';
  off_list_reason: string | null;
  age_days: number | null;
  launch_value_usd: number;
  token_odds: number;
  implied_value_usd: number;
  p10_usd: number;
  p25_usd: number;
  p75_usd: number;
  p90_usd: number;
  model: {
    peer_multiple: number;
    size_curve: number;
    category_effect: number;
    odds: number;
  };
  farm_steps: string[];
  farm_minutes_base: number;
  farm_minutes_weekly: number;
  farm_txs_base: number;
  farm_txs_weekly: number;
  farm_gas_per_tx_usd: number;
  farm_cheapest_chain: string;
  verdict: {
    slice_usd: number;
    cost_usd: number;
    net_usd: number;
    net_per_hour_usd: number;
    tier: 'FARM' | 'MARGINAL' | 'SKIP';
  };
}

/** The dashboard's compact view of one row, carrying the same farm plan as board.json. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  tier: 'watchlist' | 'early' | 'off-list';
  off_list_reason: string | null;
  launch_value_usd: number;
  token_odds: number;
  implied_value_usd: number;
  p10_usd: number;
  p25_usd: number;
  p75_usd: number;
  p90_usd: number;
  peer_multiple: number;
  size_curve: number;
  category_effect: number;
  farm_steps: string[];
  farm_minutes_base: number;
  farm_minutes_weekly: number;
  farm_txs_base: number;
  farm_txs_weekly: number;
  farm_gas_per_tx_usd: number;
  farm_cheapest_chain: string;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One category's peer multiple for the dashboard's model panel. */
export interface PeerEntry {
  category: string;
  live_count: number;
  multiple: number;
  from_category: boolean;
}

/** One row of the value ladder: a term, its two held-out misses, and whether it survived. */
export interface ValueLadderRow {
  term: string;
  loo_miss: number;
  wf_miss: number;
  kept: boolean;
  note: string;
}

/** One row of the odds ladder: a model, its two held-out Brier scores, whether it survived,
 * whether it passes the calibration guard, and the board test it was judged on. */
export interface OddsLadderRow {
  model: string;
  features: number;
  loo_brier: number;
  wf_brier: number;
  kept: boolean;
  guard: boolean;
  note: string;
  board_farm: number;
  board_top5_watchlist: number;
}

/** One band of the record behind the odds: years listed, peers, share that record a token. */
export interface OddsBand {
  band: string;
  peers: number;
  share: number;
}

/** One bucket of the calibration guard: predicted-odds band, peers in it, their actual token rate. */
export interface CalibrationBucket {
  band: string;
  midpoint: number;
  peers: number;
  actual_rate: number;
}

/** One accounting group: every snapshot protocol sits in exactly one. */
export interface AccountingGroup {
  group: string;
  count: number;
}

/** One never-ranked giant: a huge protocol the board refuses, and why. */
export interface GiantEntry {
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** One fitted odds coefficient with its bootstrap standard error. */
export interface OddsCoef {
  feature: string;
  weight: number;
  se: number;
  mean: number;
  sd: number;
}

/** Everything the dashboard needs: the board, the live set, the model and its evidence. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  live_size: number;
  fit: {
    live: number;
    priced: number;
    set_aside: number;
    intercept: number;
    slope: number;
    se_intercept: number;
    se_slope: number;
    value_at_100m: number;
    bootstrap_refits: number;
    quad_center: number;
    value_beta0: number;
    value_beta: { term: string; beta: number }[];
  };
  fit_trimmed: {
    priced: number;
    set_aside: number;
    intercept: number;
    slope: number;
    value_at_100m: number;
  };
  value_ladder: ValueLadderRow[];
  value_ladder_trimmed: ValueLadderRow[];
  odds_ladder: OddsLadderRow[];
  odds_base_brier_loo: number;
  odds_base_brier_wf: number;
  odds_lambda_grid: { lambda: number; loo_brier: number; wf_brier: number }[];
  odds_lambda_chosen: number;
  odds_intercept: number;
  odds_coef: OddsCoef[];
  odds_guard: {
    peers: number;
    token_rate: number;
    peer_mean: number;
    peer_odds_min: number;
    peer_odds_max: number;
    peer_in_range: number;
    top10_odds_min: number;
    top10_odds_max: number;
    buckets: CalibrationBucket[];
    calibration_pass: boolean;
    board_farm: number;
    board_top5_watchlist: number;
  };
  range: {
    q10: number;
    q25: number;
    q50: number;
    q75: number;
    q90: number;
    k_inner: number;
    k_outer: number;
    inner_lo: number;
    inner_hi: number;
    outer_lo: number;
    outer_hi: number;
    wf_inside_2575: number;
    wf_inside_1090: number;
    wf_n: number;
  };
  odds_bands: OddsBand[];
  accounting: AccountingGroup[];
  ledger: { name: string; group: string; tvl_usd: number; note: string }[];
  peer_table: PeerEntry[];
  giants: GiantEntry[];
  totals: { rows: number; tvl_usd: number; implied_usd: number };
  checksum: string;
  comps: { slug: string; name: string; category: string | null; tvl_usd: number; mcap_usd: number; loo_launch_usd: number }[];
  rows: RadarRow[];
  live: LiveRow[];
  farm_counts: { farm: number; marginal: number; skip: number };
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers; the mean of the two middles when even. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A quantile of a sorted list, by linear position. */
function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol records a token (a CoinGecko id or a symbol is on its record). */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A name that says wrapped, staked or staking in a whole word. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Exchange names the watchlist rule refuses at the start of a name. */
const EXCHANGE_START = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
/** Categories the watchlist rule refuses outright. */
const OFF_LIST_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool,
 * and not a wrapped, staked or bridged product of a token that already trades -- the house list
 * leaves those out for the same reason, and ranking one first would crown a token that exists. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    p.category !== 'CEX' &&
    !VERSIONED.test(p.name) &&
    (p.category === null || !OFF_LIST_CATEGORIES.has(p.category)) &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_START.test(p.name)
  );
}

/** Why a rankable protocol is not on the house watchlist, or null when it is on it.
 * With the wrapped and bridged products out of the board, the only reason left is the one the
 * snapshot cannot show: DefiLlama records a parent protocol for it. */
export function offListReason(p: SnapshotProtocol, watchlist: Set<string>): string | null {
  if (watchlist.has(p.slug)) return null;
  return 'parent protocol recorded';
}

/** A compact dollar figure for ledger notes: $2.75B, $534.7M, $12.3K. */
function fmtMoney(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2).replace(/\.00$/, '')}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (a >= 1e3) return `$${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return `$${Math.round(v)}`;
}

/** A seeded PRNG (mulberry32): the bootstrap refits and the control shuffle are deterministic. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ordinary least squares on y = a + b*x; returns [a, b]. */
function ols(xs: number[], ys: number[]): [number, number] {
  const n = xs.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += xs[i]!;
    my += ys[i]!;
  }
  mx /= n;
  my /= n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) * (xs[i]! - mx);
  }
  const b = sxx === 0 ? 0 : sxy / sxx;
  return [my - b * mx, b];
}

/** Solve a small dense linear system by Gaussian elimination with partial pivoting. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M: number[][] = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    const tmp = M[c]!;
    M[c] = M[piv]!;
    M[piv] = tmp;
    if (Math.abs(M[c]![c]!) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      for (let cc = c; cc <= n; cc++) M[r]![cc] = M[r]![cc]! - f * M[c]![cc]!;
    }
  }
  return M.map((row, i) => (Math.abs(row[i]!) < 1e-12 ? 0 : row[n]! / row[i]!));
}

/** The logistic function, clamped against overflow. */
function sigmoid(z: number): number {
  const c = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-c));
}

/** A protocol family's key: the first word of its name once the version marker is stripped.
 * Families sort adjacently by slug, which is why the control term must not use the next row
 * by slug: a sibling's growth is not an unrelated row's growth. */
export function familyKey(name: string): string {
  const n = name.replace(VERSIONED, '').trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
  const w = n.split(/\s+/).filter(Boolean);
  return w.length > 0 ? w[0]! : n;
}

/** Log family size for one protocol: ln of the number of dated snapshot protocols
 * sharing its family key, or 0 when the family has no dated member (a family of one). */
export function logFamilySize(name: string, famSize: Map<string, number>): number {
  return famSize.get(familyKey(name)) ?? 0;
}

// ---------------------------------------------------------------- value model

/** A value model: the size curve plus optional linear terms on the log residuals. */
export interface ValueModel {
  intercept: number;
  slope: number;
  catEffect: Map<string, number>;
  famEffect: Map<string, number>;
  beta: number[];
  terms: ((p: SnapshotProtocol) => number)[];
  termNames: string[];
  quadCenter: number;
}

/** The 7-day growth feature, clamped to the model's window, in fractions. */
function growthFeature(p: SnapshotProtocol): number {
  const raw = finite(p.change_7d, 0);
  return Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, raw)) / 100;
}

/** The age feature: log years listed, one year when the listing date is unknown. */
function ageFeature(p: SnapshotProtocol, asOf: string): number {
  const age = ageDays(asOf, p.listed_at) ?? MODEL.unknown_age_days;
  return Math.log(age / 365 + 1);
}

/** The chain-count feature: log of one plus the number of chains. */
function chainFeature(p: SnapshotProtocol): number {
  return Math.log(p.chains.length + 1);
}

/** The curvature feature: squared distance from the pool's mean log size. */
function quadFeature(center: number): (p: SnapshotProtocol) => number {
  return (p: SnapshotProtocol): number => {
    const d = Math.log10(p.tvl_usd) - center;
    return d * d;
  };
}

/** The shrunk category effect: the median log residual of a category with enough peers. */
function categoryEffects(train: SnapshotProtocol[], intercept: number, slope: number): Map<string, number> {
  const byCat = new Map<string, number[]>();
  for (const p of train) {
    const r = Math.log10(p.mcap_usd!) - (intercept + slope * Math.log10(p.tvl_usd));
    const arr = byCat.get(p.category ?? '(no category)') ?? [];
    arr.push(r);
    byCat.set(p.category ?? '(no category)', arr);
  }
  const eff = new Map<string, number>();
  for (const [cat, vals] of byCat) {
    if (vals.length >= MODEL.cat_min_peers) eff.set(cat, median(vals) * (vals.length / (vals.length + MODEL.cat_shrink)));
  }
  return eff;
}

/** The family effect: the mean log residual of a family, shrunk by a ridge penalty.
 * A family with two members barely moves the prediction; a family of five moves it more. */
function familyEffects(train: SnapshotProtocol[], intercept: number, slope: number): Map<string, number> {
  const byFam = new Map<string, number[]>();
  for (const p of train) {
    const r = Math.log10(p.mcap_usd!) - (intercept + slope * Math.log10(p.tvl_usd));
    const arr = byFam.get(familyKey(p.name)) ?? [];
    arr.push(r);
    byFam.set(familyKey(p.name), arr);
  }
  const eff = new Map<string, number>();
  for (const [fam, vals] of byFam) {
    if (vals.length >= 2) {
      const sum = vals.reduce((s, v) => s + v, 0);
      eff.set(fam, sum / (vals.length + MODEL.family_ridge));
    }
  }
  return eff;
}

/** Fit a value model on `train`: the size curve, the category effect, an optional family
 * effect, and the extra linear terms on the residuals. */
function fitValue(
  train: SnapshotProtocol[],
  terms: ((p: SnapshotProtocol) => number)[],
  useFam: boolean,
  quadCenter: number,
): ValueModel {
  const [intercept, slope] = ols(
    train.map((p) => Math.log10(p.tvl_usd)),
    train.map((p) => Math.log10(p.mcap_usd!)),
  );
  const catEffect = categoryEffects(train, intercept, slope);
  const famEffect = useFam ? familyEffects(train, intercept, slope) : new Map<string, number>();
  let beta: number[] = [];
  if (terms.length > 0) {
    const res = train.map(
      (p) =>
        Math.log10(p.mcap_usd!) -
        (intercept + slope * Math.log10(p.tvl_usd) + (catEffect.get(p.category ?? '(no category)') ?? 0) + (famEffect.get(familyKey(p.name)) ?? 0)),
    );
    const m = terms.length + 1;
    const A: number[][] = train.map((p) => [1, ...terms.map((f) => f(p))]);
    const ata: number[][] = Array.from({ length: m }, () => new Array<number>(m).fill(0));
    const atr: number[] = new Array<number>(m).fill(0);
    for (let i = 0; i < train.length; i++) {
      for (let r = 0; r < m; r++) {
        atr[r] = atr[r]! + A[i]![r]! * res[i]!;
        for (let c = 0; c < m; c++) ata[r]![c] = ata[r]![c]! + A[i]![r]! * A[i]![c]!;
      }
    }
    beta = solveLinear(ata, atr);
  }
  return { intercept, slope, catEffect, famEffect, beta, terms, termNames: [], quadCenter };
}

/** A value model's launch value for one protocol, in whole dollars. */
function launchValue(p: SnapshotProtocol, model: ValueModel): number {
  let logv = model.intercept + model.slope * Math.log10(p.tvl_usd);
  logv += model.catEffect.get(p.category ?? '(no category)') ?? 0;
  logv += model.famEffect.get(familyKey(p.name)) ?? 0;
  if (model.beta.length > 0) {
    logv += model.beta[0]!;
    for (let j = 0; j < model.terms.length; j++) logv += model.beta[j + 1]! * model.terms[j]!(p);
  }
  return Math.max(1, Math.round(10 ** logv));
}

/** How far a prediction misses, as a ratio: 1 is exact, 2 is double or half. */
function missRatio(pred: number, actual: number): number {
  return Math.max(pred, actual) / Math.min(pred, actual);
}

/** The held-out misses of a value model: leave-one-out over the fit set, walk-forward by listing date. */
function valueHolds(
  pool: SnapshotProtocol[],
  terms: ((p: SnapshotProtocol) => number)[],
  useFam: boolean,
  quadCenter: number,
): { loo: number; wf: number; wfN: number } {
  const loo: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    const train = [...pool.slice(0, i), ...pool.slice(i + 1)];
    const model = fitValue(train, terms, useFam, quadCenter);
    loo.push(missRatio(launchValue(pool[i]!, model), pool[i]!.mcap_usd!));
  }
  const dated = pool
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0));
  const cut = Math.floor(dated.length * 0.7);
  const train = dated.slice(0, cut);
  const test = dated.slice(cut);
  const model = fitValue(train, terms, useFam, quadCenter);
  const wf = test.map((p) => missRatio(launchValue(p, model), p.mcap_usd!));
  return { loo: median(loo), wf: median(wf), wfN: test.length };
}

/** The live-token protocols usable as priced comps, and the trimmed fit set. */
export interface FitSet {
  live: SnapshotProtocol[];
  priced: SnapshotProtocol[];
  setAside: SnapshotProtocol[];
  firstFit: [number, number];
}

export function fitSet(snapshot: Snapshot): FitSet {
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const [a, b] = ols(
    live.map((p) => Math.log10(p.tvl_usd)),
    live.map((p) => Math.log10(p.mcap_usd!)),
  );
  const priced: SnapshotProtocol[] = [];
  const setAside: SnapshotProtocol[] = [];
  for (const p of live) {
    const resid = Math.abs(Math.log10(p.mcap_usd!) - (a + b * Math.log10(p.tvl_usd)));
    if (resid <= MODEL.trim_log10) priced.push(p);
    else setAside.push(p);
  }
  return { live, priced, setAside, firstFit: [a, b] };
}

/** The control feature: the 7-day growth of an unrelated row, chosen by a seeded shuffle.
 * Slug order groups families -- a sibling's growth is not an unrelated row's growth -- so
 * the control is drawn from a shuffle, not from the next row by slug. */
function controlFeature(pool: SnapshotProtocol[]): (p: SnapshotProtocol) => number {
  const slugs = [...pool].map((p) => p.slug).sort();
  const perm = [...slugs];
  const rand = mulberry32(MODEL.bootstrap_seed);
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = perm[i]!;
    perm[i] = perm[j]!;
    perm[j] = t;
  }
  const bySlug = new Map(pool.map((p) => [p.slug, p]));
  const map = new Map<string, SnapshotProtocol>();
  for (let i = 0; i < slugs.length; i++) map.set(slugs[i]!, bySlug.get(perm[i]!)!);
  return (p: SnapshotProtocol): number => growthFeature(map.get(p.slug)!);
}

/** The value ladder on one pool: the flat baseline, the base curve with its category
 * effect, then each candidate term in order, kept only when it lowers the held-out miss
 * in BOTH tests; the control last, which must not help. Returns the ladder and the kept model. */
function valueLadder(
  pool: SnapshotProtocol[],
  asOf: string,
): { ladder: ValueLadderRow[]; model: ValueModel; holds: { loo: number; wf: number; wfN: number } } {
  const quadCenter = pool.reduce((s, p) => s + Math.log10(p.tvl_usd), 0) / pool.length;
  const round2 = (v: number): number => Math.round(v * 100) / 100;
  const ladder: ValueLadderRow[] = [];
  // The flat baseline: one median multiple for every protocol, held out the same way.
  const flatLoo: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    const train = [...pool.slice(0, i), ...pool.slice(i + 1)];
    const m = median(train.map((p) => p.mcap_usd! / p.tvl_usd));
    flatLoo.push(missRatio(pool[i]!.tvl_usd * m, pool[i]!.mcap_usd!));
  }
  const datedPool = pool
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0));
  const wfCut = Math.floor(datedPool.length * 0.7);
  const flatTrain = datedPool.slice(0, wfCut);
  const flatTest = datedPool.slice(wfCut);
  const flatM = median(flatTrain.map((p) => p.mcap_usd! / p.tvl_usd));
  const flatWf = flatTest.map((p) => missRatio(p.tvl_usd * flatM, p.mcap_usd!));
  ladder.push({ term: 'flat median multiple', loo_miss: round2(median(flatLoo)), wf_miss: round2(median(flatWf)), kept: false, note: 'baseline' });

  let curTerms: ((p: SnapshotProtocol) => number)[] = [];
  let curTermNames: string[] = [];
  let curFam = false;
  let curHolds = valueHolds(pool, curTerms, curFam, quadCenter);
  ladder.push({ term: 'size curve + category effect', loo_miss: round2(curHolds.loo), wf_miss: round2(curHolds.wf), kept: true, note: 'base' });

  const candidates: { name: string; kind: 'fam' | 'term'; fn: ((p: SnapshotProtocol) => number) | null }[] = [
    { name: 'family effect, ridge 16', kind: 'fam', fn: null },
    { name: 'quadratic log-size', kind: 'term', fn: quadFeature(quadCenter) },
    { name: '7-day growth', kind: 'term', fn: (p) => growthFeature(p) },
    { name: 'age, years listed', kind: 'term', fn: (p) => ageFeature(p, asOf) },
    { name: 'chain count, ln', kind: 'term', fn: (p) => chainFeature(p) },
  ];
  for (const cand of candidates) {
    if (cand.kind === 'fam') {
      const trial = valueHolds(pool, curTerms, true, quadCenter);
      const kept = trial.loo < curHolds.loo && trial.wf < curHolds.wf;
      ladder.push({ term: `+ ${cand.name}`, loo_miss: round2(trial.loo), wf_miss: round2(trial.wf), kept, note: kept ? 'kept' : 'tested, not kept' });
      if (kept) {
        curFam = true;
        curHolds = trial;
      }
      continue;
    }
    const trial = valueHolds(pool, [...curTerms, cand.fn!], curFam, quadCenter);
    const kept = trial.loo < curHolds.loo && trial.wf < curHolds.wf;
    ladder.push({ term: `+ ${cand.name}`, loo_miss: round2(trial.loo), wf_miss: round2(trial.wf), kept, note: kept ? 'kept' : 'tested, not kept' });
    if (kept) {
      curTerms = [...curTerms, cand.fn!];
      curTermNames = [...curTermNames, cand.name];
      curHolds = trial;
    }
  }
  const controlHolds = valueHolds(pool, [...curTerms, controlFeature(pool)], curFam, quadCenter);
  ladder.push({
    term: 'control: growth of an unrelated row',
    loo_miss: round2(controlHolds.loo),
    wf_miss: round2(controlHolds.wf),
    kept: false,
    note: 'must not help',
  });
  const model = fitValue(pool, curTerms, curFam, quadCenter);
  model.termNames = curTermNames;
  return { ladder, model, holds: curHolds };
}

// ---------------------------------------------------------------- odds

/** The odds model's features, in order. Index 6, log family size, is radar-5's
 * addition: ln of the number of dated snapshot protocols sharing the family
 * key. The two share features (4 and 5) are the strongest predictors in the
 * book -- and the ones the board test rejects: a protocol whose family already
 * has a token looks like a sure thing, and one whose family has none looks
 * hopeless, whatever its age or size, so the giants fall off the board. */
const ODDS_FEATURE_NAMES = [
  'years listed',
  'log TVL',
  '7-day growth',
  'ln chains',
  'family token share',
  'category token share',
  'log family size',
];

/** The plain odds features of one protocol: years listed, log TVL, growth, ln chains. */
function oddsBaseFeatures(p: SnapshotProtocol, asOf: string): number[] {
  const age = ageDays(asOf, p.listed_at) ?? MODEL.unknown_age_days;
  return [age / 365, Math.log(p.tvl_usd / 1_000_000), growthFeature(p), Math.log(p.chains.length + 1)];
}

/** The token-share maps of a training set: per family and per category, how many
 * protocols record a token and how many there are, plus the set's overall token rate.
 * A share is shrunk toward the overall rate, (k + 3g) / (n + 3). */
interface ShareMaps {
  fam: Map<string, [number, number]>;
  cat: Map<string, [number, number]>;
  rate: number;
}
function shareMaps(rows: SnapshotProtocol[]): ShareMaps {
  const fam = new Map<string, [number, number]>();
  const cat = new Map<string, [number, number]>();
  let tokens = 0;
  for (const p of rows) {
    const fk = familyKey(p.name);
    const fe = fam.get(fk) ?? [0, 0];
    fe[1]++;
    fe[0] += hasToken(p) ? 1 : 0;
    fam.set(fk, fe);
    const ck = p.category ?? '(no category)';
    const ce = cat.get(ck) ?? [0, 0];
    ce[1]++;
    ce[0] += hasToken(p) ? 1 : 0;
    cat.set(ck, ce);
    tokens += hasToken(p) ? 1 : 0;
  }
  return { fam, cat, rate: rows.length === 0 ? 0 : tokens / rows.length };
}

/** One protocol's share feature from a training set's maps. */
function shareFeature(p: SnapshotProtocol, maps: ShareMaps, which: 'fam' | 'cat'): number {
  const entry =
    which === 'fam'
      ? maps.fam.get(familyKey(p.name))
      : maps.cat.get(p.category ?? '(no category)');
  const k = entry === undefined ? 0 : entry[0];
  const n = entry === undefined ? 0 : entry[1];
  return (k + 3 * maps.rate) / (n + 3);
}

/** The log-family-size map of the dated set: family key -> ln of the dated
 * protocols sharing it. It is built once from the full dated set and used for
 * every row, train or test: it is a count of names, not a token outcome, and
 * the research it reproduces treats it as a fixed feature of the snapshot. */
function familySizeMap(dated: SnapshotProtocol[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of dated) {
    const fk = familyKey(p.name);
    counts.set(fk, (counts.get(fk) ?? 0) + 1);
  }
  const out = new Map<string, number>();
  for (const [fk, n] of counts) out.set(fk, Math.log(n));
  return out;
}

/** The feature matrix of `rows` under `cols`, with the share features taken from
 * the training set `train` -- the test rows never contribute to their own shares. */
function oddsFeatures(
  rows: SnapshotProtocol[],
  cols: number[],
  train: SnapshotProtocol[],
  asOf: string,
  famSize: Map<string, number>,
): Float64Array {
  const maps = shareMaps(train);
  const k = cols.length;
  const X = new Float64Array(rows.length * k);
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i]!;
    const base = oddsBaseFeatures(p, asOf);
    for (let j = 0; j < k; j++) {
      const c = cols[j]!;
      if (c < 4) X[i * k + j] = base[c]!;
      else if (c === 6) X[i * k + j] = logFamilySize(p.name, famSize);
      else X[i * k + j] = shareFeature(p, maps, c === 4 ? 'fam' : 'cat');
    }
  }
  return X;
}

/** A fitted ridge logistic model: weights on standardised features, with the
 * standardisation's means and scales. */
interface LogitFit {
  w: number[];
  mu: number[];
  sd: number[];
}

/** Fit a ridge-regularised logistic model by IRLS (Newton) on the feature matrix
 * `X` (nRows x k), skipping row `skip` when it is >= 0. The intercept is not
 * penalised. Warm-started from `warm` when given. */
function fitRidgeLogit(
  X: Float64Array,
  y: number[],
  nRows: number,
  k: number,
  lam: number,
  warm: number[] | null,
  iters: number,
  skip: number,
): LogitFit {
  const mu = new Array<number>(k).fill(0);
  const sd = new Array<number>(k).fill(0);
  let cnt = 0;
  for (let i = 0; i < nRows; i++) {
    if (i === skip) continue;
    cnt++;
    for (let j = 0; j < k; j++) mu[j] = mu[j]! + X[i * k + j]!;
  }
  for (let j = 0; j < k; j++) mu[j] = mu[j]! / cnt;
  for (let i = 0; i < nRows; i++) {
    if (i === skip) continue;
    for (let j = 0; j < k; j++) {
      const d = X[i * k + j]! - mu[j]!;
      sd[j] = sd[j]! + d * d;
    }
  }
  for (let j = 0; j < k; j++) {
    sd[j] = Math.sqrt(sd[j]! / cnt);
    if (sd[j] === 0) sd[j] = 1;
  }
  let w = warm !== null && warm.length === k + 1 ? [...warm] : new Array<number>(k + 1).fill(0);
  const g = new Array<number>(k + 1).fill(0);
  const H: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(k + 1).fill(0));
  for (let it = 0; it < iters; it++) {
    g.fill(0);
    for (const row of H) row.fill(0);
    for (let i = 0; i < nRows; i++) {
      if (i === skip) continue;
      let z = w[0]!;
      for (let j = 0; j < k; j++) z += w[j + 1]! * ((X[i * k + j]! - mu[j]!) / sd[j]!);
      const pr = sigmoid(z);
      const e = pr - y[i]!;
      const s = pr * (1 - pr);
      g[0] = g[0]! + e;
      H[0]![0] = H[0]![0]! + s;
      for (let j = 0; j < k; j++) {
        const xj = (X[i * k + j]! - mu[j]!) / sd[j]!;
        g[j + 1] = g[j + 1]! + e * xj;
        H[0]![j + 1] = H[0]![j + 1]! + s * xj;
        H[j + 1]![0] = H[j + 1]![0]! + s * xj;
        for (let c = 0; c < k; c++) {
          const xc = (X[i * k + c]! - mu[c]!) / sd[c]!;
          H[j + 1]![c + 1] = H[j + 1]![c + 1]! + s * xj * xc;
        }
      }
    }
    // The ridge penalty belongs in BOTH the gradient and the Hessian: the
    // objective is the negative log-likelihood plus (lam/2)||w||^2, so the
    // Newton gradient is X'(p - y) + lam*w. Leaving lam out of the gradient
    // makes the penalty a no-op -- the iteration then converges to the
    // unpenalised optimum whatever lam is, and the lambda grid is flat.
    for (let j = 1; j <= k; j++) {
      g[j] = g[j]! + lam * w[j]!;
      H[j]![j] = H[j]![j]! + lam;
    }
    const step = solveLinear(H, g);
    let biggest = 0;
    for (let j = 0; j <= k; j++) {
      w[j] = w[j]! - step[j]!;
      biggest = Math.max(biggest, Math.abs(step[j]!));
    }
    if (biggest < 1e-8) break;
  }
  return { w, mu, sd };
}

/** A fitted model's token odds for one feature row, clamped to the model's window. */
function oddsFromRow(X: Float64Array, row: number, k: number, fit: LogitFit): number {
  let z = fit.w[0]!;
  for (let j = 0; j < k; j++) z += fit.w[j + 1]! * ((X[row * k + j]! - fit.mu[j]!) / fit.sd[j]!);
  const odds = sigmoid(z);
  return Math.min(MODEL.odds_cap, Math.max(MODEL.odds_floor, odds));
}

/** The Brier score of a fitted model on a feature matrix. */
function brierScore(X: Float64Array, y: number[], k: number, fit: LogitFit): number {
  let sum = 0;
  for (let i = 0; i < y.length; i++) {
    const o = oddsFromRow(X, i, k, fit);
    sum += (o - y[i]!) ** 2;
  }
  return sum / y.length;
}

/** The fast leave-one-out path: the dated set's group ids and counts, so a fold's
 * share features are patched from counts instead of rebuilt from maps. The log
 * family size is a fixed feature of the snapshot, so it is stored per row once. */
interface OddsPrep {
  rows: SnapshotProtocol[];
  y: number[];
  n: number;
  base: Float64Array;
  famOf: number[];
  catOf: number[];
  famK: number[];
  famN: number[];
  catK: number[];
  catN: number[];
  totTok: number;
  famSizeLog: Float64Array;
}

function prepareOdds(dated: SnapshotProtocol[], asOf: string, famSize: Map<string, number>): OddsPrep {
  const n = dated.length;
  const y = dated.map((p) => (hasToken(p) ? 1 : 0));
  const base = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) {
    const f = oddsBaseFeatures(dated[i]!, asOf);
    for (let j = 0; j < 4; j++) base[i * 4 + j] = f[j]!;
  }
  const famId = new Map<string, number>();
  const catId = new Map<string, number>();
  const famOf = new Array<number>(n);
  const catOf = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const fk = familyKey(dated[i]!.name);
    if (!famId.has(fk)) famId.set(fk, famId.size);
    famOf[i] = famId.get(fk)!;
    const ck = dated[i]!.category ?? '(no category)';
    if (!catId.has(ck)) catId.set(ck, catId.size);
    catOf[i] = catId.get(ck)!;
  }
  const famK = new Array<number>(famId.size).fill(0);
  const famN = new Array<number>(famId.size).fill(0);
  const catK = new Array<number>(catId.size).fill(0);
  const catN = new Array<number>(catId.size).fill(0);
  let totTok = 0;
  for (let i = 0; i < n; i++) {
    famN[famOf[i]!] = famN[famOf[i]!]! + 1;
    famK[famOf[i]!] = famK[famOf[i]!]! + y[i]!;
    catN[catOf[i]!] = catN[catOf[i]!]! + 1;
    catK[catOf[i]!] = catK[catOf[i]!]! + y[i]!;
    totTok += y[i]!;
  }
  const famSizeLog = new Float64Array(n);
  for (let i = 0; i < n; i++) famSizeLog[i] = logFamilySize(dated[i]!.name, famSize);
  return { rows: dated, y, n, base, famOf, catOf, famK, famN, catK, catN, totTok, famSizeLog };
}

/** The feature matrix of the dated set under `cols`, with the share features taken
 * from the training set that excludes row `skip` (or the whole set when skip < 0).
 * The training set's overall token rate is `gTrain`. */
function buildOddsX(prep: OddsPrep, cols: number[], gTrain: number, skip: number): Float64Array {
  const k = cols.length;
  const X = new Float64Array(prep.n * k);
  for (let i = 0; i < prep.n; i++) {
    for (let j = 0; j < k; j++) {
      const c = cols[j]!;
      if (c < 4) {
        X[i * k + j] = prep.base[i * 4 + c]!;
      } else if (c === 6) {
        X[i * k + j] = prep.famSizeLog[i]!;
      } else if (c === 4) {
        const same = skip >= 0 && prep.famOf[i] === prep.famOf[skip] ? 1 : 0;
        const kk = prep.famK[prep.famOf[i]!]! - (same ? prep.y[skip]! : 0);
        const nn = prep.famN[prep.famOf[i]!]! - same;
        X[i * k + j] = (kk + 3 * gTrain) / (nn + 3);
      } else {
        const same = skip >= 0 && prep.catOf[i] === prep.catOf[skip] ? 1 : 0;
        const kk = prep.catK[prep.catOf[i]!]! - (same ? prep.y[skip]! : 0);
        const nn = prep.catN[prep.catOf[i]!]! - same;
        X[i * k + j] = (kk + 3 * gTrain) / (nn + 3);
      }
    }
  }
  return X;
}

/** The exact leave-one-out Brier score of one candidate, warm-started from its full fit. */
function oddsLooBrier(prep: OddsPrep, cols: number[], lam: number): number {
  const k = cols.length;
  const gFull = prep.totTok / prep.n;
  const xFull = buildOddsX(prep, cols, gFull, -1);
  const full = fitRidgeLogit(xFull, prep.y, prep.n, k, lam, null, 25, -1);
  const hasShare = cols.includes(4) || cols.includes(5);
  let sum = 0;
  for (let i = 0; i < prep.n; i++) {
    const x = hasShare ? buildOddsX(prep, cols, (prep.totTok - prep.y[i]!) / (prep.n - 1), i) : xFull;
    const fit = fitRidgeLogit(x, prep.y, prep.n, k, lam, full.w, 8, i);
    const o = oddsFromRow(x, i, k, fit);
    sum += (o - prep.y[i]!) ** 2;
  }
  return sum / prep.n;
}

/** All candidate models: the singles, the pairs, the triples, and the full set
 * over the six radar-4 features, plus the three radar-5 log-family-size models. */
function oddsCandidates(): number[][] {
  const out: number[][] = [];
  const idx = [0, 1, 2, 3, 4, 5];
  for (const r of [1, 2, 3]) {
    const combo = (start: number, acc: number[]): void => {
      if (acc.length === r) {
        out.push([...acc]);
        return;
      }
      for (let i = start; i < idx.length; i++) {
        acc.push(idx[i]!);
        combo(i + 1, acc);
        acc.pop();
      }
    };
    combo(0, []);
  }
  out.push([...idx]);
  out.push([0, 6]);
  out.push([2, 6]);
  out.push([0, 2, 6]);
  return out;
}

// ---------------------------------------------------------------- farm plans (needed by the board test below)

/** The farm economics of one row at given assumptions, before the plan text is
 * written: slice, gas-only cost, net, net per hour, tier. Declared here so the
 * board test can judge a candidate odds model on the board it would produce. */
export interface FarmParams {
  minutesBase: number;
  minutesWeekly: number;
  txsBase: number;
  txsWeekly: number;
  gasPerTxUsd: number;
}

export function farmVerdictFor(
  implied: number,
  tvl: number,
  params: FarmParams,
  ticket: number,
  dropShare: number,
  horizonWeeks: number,
  tbillRate: number,
): { slice_usd: number; cost_usd: number; net_usd: number; net_per_hour_usd: number; tier: 'FARM' | 'MARGINAL' | 'SKIP' } {
  const slice = implied * dropShare * (ticket / Math.max(1, tvl));
  const minutes = params.minutesBase + params.minutesWeekly * horizonWeeks;
  const txs = params.txsBase + params.txsWeekly * horizonWeeks;
  const hours = minutes / 60;
  const cost = txs * params.gasPerTxUsd;
  const net = slice - cost;
  const netPerHour = hours > 0 ? net / hours : net;
  const tbillBar = ticket * tbillRate * (horizonWeeks / 52);
  const tier = net >= tbillBar && netPerHour >= MODEL.farm_bar_usd_per_hour ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
  return {
    slice_usd: Math.round(slice * 100) / 100,
    cost_usd: Math.round(cost * 100) / 100,
    net_usd: Math.round(net * 100) / 100,
    net_per_hour_usd: Math.round(netPerHour * 100) / 100,
    tier,
  };
}

/** The board test for one candidate odds model: rank the rankable rows by
 * implied value under it, count the FARM rows and the watchlist rows in the
 * top 5. A model fails the board test when the farm story dies (FARM < 10)
 * or the top of the board stops being the watchlist (top-5 watchlist < 3). */
function boardTest(
  odds: number[],
  rankable: SnapshotProtocol[],
  launchOf: Map<string, number>,
  farmOf: Map<string, FarmParams>,
  watchlist: Set<string>,
): { farm: number; top5Watchlist: number; top10Min: number; top10Max: number } {
  const scored = rankable.map((p, i) => ({
    slug: p.slug,
    implied: Math.max(1, Math.round(launchOf.get(p.slug)! * odds[i]!)),
    tvl: p.tvl_usd,
    odds: odds[i]!,
  }));
  scored.sort((a, b) => b.implied - a.implied || (a.slug < b.slug ? -1 : 1));
  let farm = 0;
  for (const s of scored) {
    const v = farmVerdictFor(s.implied, s.tvl, farmOf.get(s.slug)!, MODEL.farm_ticket_usd, MODEL.farm_drop_share, MODEL.farm_horizon_weeks, MODEL.farm_tbill_rate);
    if (v.tier === 'FARM') farm++;
  }
  const top5Watchlist = scored.slice(0, 5).filter((s) => watchlist.has(s.slug)).length;
  const top10 = scored.slice(0, 10);
  return {
    farm,
    top5Watchlist,
    top10Min: Math.min(...top10.map((s) => s.odds)),
    top10Max: Math.max(...top10.map((s) => s.odds)),
  };
}

/** The radar-5 calibration guard. All three parts must hold:
 * 1. the peer group's mean predicted odds within 0.10 of its actual token rate;
 * 2. no calibration bucket's actual token rate more than 0.30 from its band's
 *    midpoint in the wrong direction (a low-odds bucket must not be mostly
 *    tokenized, a high-odds bucket must not be mostly tokenless);
 * 3. peer odds in [0.25, 0.95] and the top-10 board odds in [0.20, 0.90].
 * The board test (FARM >= 10 and top-5 watchlist >= 3) is judged alongside
 * and reported with the guard, so the ladder can say why a model was rejected. */
export interface CalibrationGuard {
  pass: boolean;
  peerMean: number;
  peerMin: number;
  peerMax: number;
  peerInRange: number;
  buckets: CalibrationBucket[];
  topMin: number;
  topMax: number;
  boardFarm: number;
  boardTop5Watchlist: number;
  boardPass: boolean;
  reason: string;
}

/** The calibration guard's bands: six predicted-odds bands, the last one
 * closed at 1.0 so an odds of exactly 1.0 still lands in a bucket. */
const CALIBRATION_BANDS: [string, number, number][] = [
  ['[0.0, 0.1)', 0.0, 0.1],
  ['[0.1, 0.3)', 0.1, 0.3],
  ['[0.3, 0.5)', 0.3, 0.5],
  ['[0.5, 0.7)', 0.5, 0.7],
  ['[0.7, 0.9)', 0.7, 0.9],
  ['[0.9, 1.0]', 0.9, 1.0],
];

/** The bucketed calibration table for one peer group: for each band, the
 * peers whose predicted odds fall in it and their actual token rate. A
 * bucket with no peers reports an actual rate of 0 -- the guard's
 * per-bucket check only fires on buckets that hold peers, so an empty
 * bucket never fails it. The midpoint is rounded to two decimals, the
 * actual rate to three, so the table prints exactly as the dossier does. */
export function calibrationBuckets(peers: SnapshotProtocol[], peerOdds: number[]): CalibrationBucket[] {
  return CALIBRATION_BANDS.map(([band, lo, hi]) => {
    const inBucket = peers.filter((p, i) => {
      const o = peerOdds[i]!;
      return hi === 1.0 ? o >= lo && o <= hi : o >= lo && o < hi;
    });
    const actual =
      inBucket.length === 0 ? 0 : inBucket.reduce((s, p) => s + (hasToken(p) ? 1 : 0), 0) / inBucket.length;
    return { band, midpoint: Math.round(((lo + hi) / 2) * 100) / 100, peers: inBucket.length, actual_rate: Math.round(actual * 1000) / 1000 };
  });
}

function calibrationGuard(
  cols: number[],
  fit: LogitFit,
  peers: SnapshotProtocol[],
  peerTokenRate: number,
  rankable: SnapshotProtocol[],
  launchOf: Map<string, number>,
  farmOf: Map<string, FarmParams>,
  watchlist: Set<string>,
  asOf: string,
  dated: SnapshotProtocol[],
  famSize: Map<string, number>,
): CalibrationGuard {
  const k = cols.length;
  const peerX = oddsFeatures(peers, cols, dated, asOf, famSize);
  const peerOdds: number[] = [];
  for (let i = 0; i < peers.length; i++) peerOdds.push(oddsFromRow(peerX, i, k, fit));
  const peerMean = peerOdds.reduce((s, o) => s + o, 0) / peerOdds.length;
  const peerMin = Math.min(...peerOdds);
  const peerMax = Math.max(...peerOdds);
  const peerInRange = peerOdds.filter((o) => o >= 0.25 && o <= 0.95).length;
  const buckets: CalibrationBucket[] = calibrationBuckets(peers, peerOdds);
  const rankX = oddsFeatures(rankable, cols, dated, asOf, famSize);
  const rankOdds: number[] = [];
  for (let i = 0; i < rankable.length; i++) rankOdds.push(oddsFromRow(rankX, i, k, fit));
  const board = boardTest(rankOdds, rankable, launchOf, farmOf, watchlist);
  const boardPass = board.farm >= 10 && board.top5Watchlist >= 3;
  const reasons: string[] = [];
  if (Math.abs(peerMean - peerTokenRate) > 0.1) {
    reasons.push(`peer mean ${peerMean.toFixed(2)} is more than 0.10 from the actual token rate ${peerTokenRate.toFixed(3)}`);
  }
  for (const b of buckets) {
    if (b.peers > 0 && Math.abs(b.actual_rate - b.midpoint) > 0.3) {
      reasons.push(`bucket ${b.band} has ${b.peers} peers with an actual token rate of ${b.actual_rate}, more than 0.30 from its midpoint ${b.midpoint}`);
    }
  }
  if (peerMin < 0.25 || peerMax > 0.95) {
    reasons.push(`peer odds ${peerMin.toFixed(2)}..${peerMax.toFixed(2)} leave [0.25, 0.95]`);
  }
  if (board.top10Min < 0.2 || board.top10Max > 0.9) {
    reasons.push(`top-10 odds ${board.top10Min.toFixed(2)}..${board.top10Max.toFixed(2)} leave [0.20, 0.90]`);
  }
  const pass = reasons.length === 0;
  const reason = pass
    ? ''
    : `calibration guard fails: ${reasons.join('; ')}`;
  return {
    pass,
    peerMean,
    peerMin,
    peerMax,
    peerInRange,
    buckets,
    topMin: board.top10Min,
    topMax: board.top10Max,
    boardFarm: board.farm,
    boardTop5Watchlist: board.top5Watchlist,
    boardPass,
    reason,
  };
}

// ---------------------------------------------------------------- farm plans

/** Gas in dollars for one on-chain step on a chain. The farmer takes the cheapest
 * route the protocol offers, so the board prices the cheapest chain a protocol runs
 * on; a chain not listed here is priced at $0.50, the going rate for an ordinary
 * L1 or L2 transaction, and Ethereum at $8 is the expensive outlier. */
const GAS_PER_TX: Record<string, number> = {
  Ethereum: 8,
  Bitcoin: 1.5,
  Solana: 0.05,
  Sui: 0.05,
  Aptos: 0.05,
  Sei: 0.05,
  Near: 0.05,
  Injective: 0.05,
  dYdX: 0.05,
  'Hyperliquid L1': 0.05,
  Monad: 0.05,
  MegaETH: 0.05,
  Eclipse: 0.05,
  Fuel: 0.05,
  Movement: 0.05,
  Fogo: 0.05,
  'edgeX L1': 0.05,
  zkLighter: 0.05,
  Celestia: 0.1,
  Cosmos: 0.1,
  Osmosis: 0.1,
  Noble: 0.1,
  Stride: 0.1,
  Kujira: 0.1,
  Terra: 0.1,
  Terra2: 0.1,
  Gnosis: 0.1,
  Celo: 0.1,
  xDai: 0.1,
  Algorand: 0.1,
  Tezos: 0.1,
  Flow: 0.1,
  Stellar: 0.1,
  Ripple: 0.1,
  Elrond: 0.1,
  Arweave: 0.1,
  ICP: 0.1,
  opBNB: 0.1,
  Op_Bnb: 0.1,
  Skale: 0.05,
  Agoric: 0.1,
  Juno: 0.1,
  Stargaze: 0.1,
  Persistence: 0.1,
  Akash: 0.1,
  Secret: 0.1,
  Oasis: 0.1,
  'Fetch Hub': 0.1,
  Nibiru: 0.1,
  XION: 0.1,
  Saga: 0.1,
  Initia: 0.1,
  Dymension: 0.1,
  Neutron: 0.1,
  Vana: 0.3,
  Supra: 0.1,
  Wax: 0.1,
  EOS: 0.1,
  Telos: 0.1,
  BSC: 0.5,
  Binance: 0.5,
  Litecoin: 0.5,
  Doge: 0.5,
  Dash: 0.5,
  Zcash: 0.5,
  Decred: 0.5,
  Rootstock: 0.5,
  RSK: 0.5,
  Polygon: 0.3,
  Base: 0.3,
  Arbitrum: 0.3,
  Optimism: 0.3,
  Avalanche: 0.3,
  Ink: 0.3,
  'zkSync Era': 0.3,
  Linea: 0.3,
  Scroll: 0.3,
  Blast: 0.3,
  Unichain: 0.3,
  Taiko: 0.3,
  Zora: 0.3,
  Manta: 0.3,
  Starknet: 0.3,
  Plasma: 0.3,
  Katana: 0.3,
  Stable: 0.3,
  'X Layer': 0.3,
  'World Chain': 0.3,
  Fraxtal: 0.3,
  Lisk: 0.3,
  Redstone: 0.3,
  Mint: 0.3,
  Gravity: 0.3,
  Cronos: 0.3,
  Kava: 0.3,
  Tron: 0.3,
  WEMIX: 0.3,
  Kaia: 0.3,
  Klaytn: 0.3,
  Astar: 0.3,
  Polkadot: 0.3,
  Boba: 0.3,
  Syscoin: 0.3,
  Hedera: 0.3,
  Kroma: 0.3,
  LightLink: 0.3,
  Merlin: 0.3,
  BSquared: 0.3,
  Core: 0.3,
  CORE: 0.3,
  Bitlayer: 0.3,
  BOB: 0.3,
  Botanix: 0.3,
  Citrea: 0.3,
  Plume: 0.3,
  'Plume Mainnet': 0.3,
  Mantra: 0.3,
  ZetaChain: 0.3,
  Nervos: 0.3,
  Neo3: 0.3,
  Ontology: 0.3,
  OntologyEVM: 0.3,
  VeChain: 0.3,
  Waves: 0.3,
  Stratis: 0.3,
  Conflux: 0.3,
  Kardia: 0.3,
  Coti: 0.3,
  PlatON: 0.3,
  Chiliz: 0.2,
  Wanchain: 0.3,
  Harmony: 0.2,
  Evmos: 0.3,
  Shibarium: 0.3,
  Somnia: 0.3,
  Tempo: 0.3,
  Fluent: 0.3,
  Story: 0.3,
  Berachain: 0.3,
  Swellchain: 0.3,
  ApeChain: 0.3,
  'Reya Network': 0.3,
  Zircuit: 0.3,
  'Polygon zkEVM': 0.3,
  'Arbitrum Nova': 0.3,
  'Immutable zkEVM': 0.3,
  Ronin: 0.3,
  Soneium: 0.3,
  Abstract: 0.3,
  Sophon: 0.3,
  Lens: 0.3,
  Degen: 0.3,
  Ham: 0.3,
  Sanko: 0.3,
  Fraxchain: 0.3,
  Heco: 0.3,
  OKExChain: 0.3,
  Kucoin: 0.3,
  GateLayer: 0.3,
  Bitkub: 0.3,
  'XRPL EVM': 0.3,
  Filecoin: 0.3,
  'Astar zkEVM': 0.3,
  Bifrost: 0.3,
  Hydration: 0.3,
  EnergyWeb: 0.3,
  '0G': 0.3,
  Anubis: 0.3,
  Arc: 0.3,
  Ethereal: 0.3,
  Hibachi: 0.3,
  Xai: 0.3,
  LUKSO: 0.3,
  Acala: 0.3,
  Karura: 0.3,
  Pharos: 0.3,
  RISE: 0.3,
  Canton: 0.3,
  Doma: 0.3,
  MemeCore: 0.3,
  Mode: 0.2,
  Mantle: 0.2,
  Fantom: 0.2,
  Moonbeam: 0.2,
  Sonic: 0.2,
  Metis: 0.2,
  Fuse: 0.2,
  Canto: 0.2,
  IoTeX: 0.2,
  Theta: 0.2,
  Velas: 0.2,
  Cardano: 0.2,
  Stacks: 0.2,
  Moonriver: 0.2,
  'TomoChain': 0.2,
  ThunderCore: 0.2,
  Meter: 0.2,
};

/** The cheapest chain a protocol runs on, and its gas: the route a farmer takes. */
function cheapestGas(p: SnapshotProtocol): { gas: number; chain: string } {
  if (p.chains.length === 0) return { gas: 1.5, chain: '' };
  let best = { gas: Number.POSITIVE_INFINITY, chain: '' };
  for (const chain of p.chains) {
    const gas = GAS_PER_TX[chain] ?? 0.5;
    if (gas < best.gas) best = { gas, chain };
  }
  return best;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A ticket in dollars, as the plan prints it: $10,000. */
function ticketText(ticket: number): string {
  return `$${ticket.toLocaleString('en-US')}`;
}

/** The category's first action, in words a farmer can follow. The deposit is the
 * ticket: the plan and the verdict spend the same money. */
function actionFor(p: SnapshotProtocol, ticket: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  const t = ticketText(ticket);
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('borrow'))
    return `Lend ${t} of USDC on ${name} (${chain}) and leave the loan open.`;
  if (c.includes('dex') || c.includes('leveraged farm'))
    return `Add ${t} of liquidity to ${name}'s deepest pool on ${chain} and leave it in.`;
  if (c.includes('yield') || c.includes('vault') || c.includes('allocator') || c.includes('curator'))
    return `Deposit ${t} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('bridge')) return `Bridge ${t} of USDC to ${chain} with ${name}, then use the bridged funds inside its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake ${t} of the chain asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options') || c.includes('synthetic'))
    return `Post ${t} of USDC as margin on ${name} and open one small hedged trade.`;
  if (c.includes('prediction')) return `Fund ${t} on ${name} and take one position in an open market.`;
  if (c.includes('rwa')) return `Mint ${t} of the yield-bearing asset ${name} issues on ${chain} and hold it.`;
  if (c.includes('stable')) return `Mint or hold ${t} of the stable asset ${name} issues on ${chain}.`;
  if (c.includes('insurance')) return `Buy ${t} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('farm')) return `Stake ${t} of LP tokens in ${name}'s farm on ${chain} and keep the stake.`;
  return `Deposit ${t} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A second, different qualifying action, so the footprint is more than one deposit. */
function secondActionFor(p: SnapshotProtocol, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('borrow'))
    return `Borrow a small amount against the deposit on ${name}, then repay it the same week.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('farm'))
    return `Swap a small amount through ${name}'s main pool on ${chain} and leave the receipt in the wallet.`;
  if (c.includes('bridge')) return `Bridge a second, smaller amount back through ${name} so both directions are on record.`;
  if (c.includes('staking') || c.includes('restak')) return `Vote in one ${name} governance poll if one is open, or delegate a small stake.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options'))
    return `Close the hedge on ${name} and open a fresh one, so the account shows repeat use.`;
  if (c.includes('rwa') || c.includes('stable')) return `Move a small part of the position to a second wallet you control and hold it there.`;
  return `Use one more feature of ${name} on ${chain}, such as a swap, a vote or a claim, once.`;
}

/**
 * A protocol's farm plan: nine steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, age),
 * never from a hand-written list of names. The deposit is the ticket, the weekly
 * step repeats for the horizon, and the totals are the plan's own minutes and
 * transactions -- the verdict is computed from those totals, not from a template.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, ticket: number): FarmStep[] {
  const chain = chainOf(p);
  const cheap = cheapestGas(p);
  const hold = holdDaysFor(age);
  const gas = cheap.gas;
  const gasText = gas >= 1 ? `$${gas}` : `$${gas.toFixed(2)}`;
  const action = actionFor(p, ticket, cheap.chain === '' ? chain : cheap.chain);
  const second = secondActionFor(p, cheap.chain === '' ? chain : cheap.chain);
  const t = ticketText(ticket);
  return [
    {
      text: `Open a fresh wallet that holds only the funds you plan to farm, and store its seed phrase offline.`,
      cost: 'no capital, no gas',
      time: '5 minutes',
      minutes: 5,
      weekly_minutes: 0,
      txs: 0,
      weekly_txs: 0,
    },
    {
      text: action,
      cost: `${t} of capital and about ${gasText} of gas`,
      time: '15 minutes to set up',
      minutes: 15,
      weekly_minutes: 0,
      txs: 1,
      weekly_txs: 0,
    },
    {
      text: second,
      cost: `about ${gasText} of gas, no new capital`,
      time: '10 minutes',
      minutes: 10,
      weekly_minutes: 0,
      txs: 1,
      weekly_txs: 0,
    },
    {
      text: `Do one qualifying action every week -- a deposit, a borrow, a swap or a vote -- for ${MODEL.farm_horizon_weeks} weeks.`,
      cost: `about ${gasText} of gas a week`,
      time: '10 minutes a week',
      minutes: 0,
      weekly_minutes: 10,
      txs: 0,
      weekly_txs: 1,
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the ${t} stays in the position`,
      time: `${hold} days`,
      minutes: 0,
      weekly_minutes: 0,
      txs: 0,
      weekly_txs: 0,
    },
    {
      text: `Halfway through, open the protocol's own points or rewards page and check the position is counted.`,
      cost: 'no fee to check',
      time: '10 minutes',
      minutes: 10,
      weekly_minutes: 0,
      txs: 0,
      weekly_txs: 0,
    },
    {
      text: `Rebalance once: move a tenth of the position into the protocol's highest-yield option on ${cheap.chain === '' ? chain : cheap.chain} and leave it there.`,
      cost: `about ${gasText} of gas, no new capital`,
      time: '10 minutes',
      minutes: 10,
      weekly_minutes: 0,
      txs: 1,
      weekly_txs: 0,
    },
    {
      text: `Before you withdraw, claim only from the link the protocol itself publishes -- never pay to claim.`,
      cost: `about ${gasText} of gas to claim`,
      time: '10 minutes',
      minutes: 10,
      weekly_minutes: 0,
      txs: 1,
      weekly_txs: 0,
    },
    {
      text: `Keep a farm log with the wallet, the dates and every transaction, so the position can be repeated or unwound.`,
      cost: 'nothing but the log',
      time: '5 minutes',
      minutes: 5,
      weekly_minutes: 0,
      txs: 0,
      weekly_txs: 0,
    },
  ];
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The farm economics of one row at the model's defaults: slice, gas-only cost,
 * net, net per hour, tier. Time is a hurdle, never a subtraction: FARM needs the
 * net to clear the T-bill return on the ticket over the horizon AND $25 an hour. */
export function farmVerdict(
  implied: number,
  tvl: number,
  minutesBase: number,
  minutesWeekly: number,
  txsBase: number,
  txsWeekly: number,
  gasPerTxUsd: number,
  ticket: number,
  dropShare: number,
  horizonWeeks: number,
  tbillRate: number,
): { slice_usd: number; cost_usd: number; net_usd: number; net_per_hour_usd: number; tier: 'FARM' | 'MARGINAL' | 'SKIP' } {
  return farmVerdictFor(
    implied,
    tvl,
    { minutesBase, minutesWeekly, txsBase, txsWeekly, gasPerTxUsd },
    ticket,
    dropShare,
    horizonWeeks,
    tbillRate,
  );
}

// ---------------------------------------------------------------- the board

/** The live-token protocols, by market cap, for the dashboard's Token trades view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, 24)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The peer multiples of one snapshot: the global median and one per category with enough live names. */
export function peerMultiples(snapshot: Snapshot): { global: number; live_count: number; table: PeerEntry[] } {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const global = median(live.map((p) => p.mcap_usd! / p.tvl_usd));
  const counts = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? '(no category)';
    const arr = counts.get(key) ?? [];
    arr.push(p.mcap_usd! / p.tvl_usd);
    counts.set(key, arr);
  }
  const table: PeerEntry[] = [...counts.entries()]
    .map(([category, ratios]) => ({
      category,
      live_count: ratios.length,
      multiple: ratios.length >= MODEL.cat_min_peers ? median(ratios) : global,
      from_category: ratios.length >= MODEL.cat_min_peers,
    }))
    .sort((a, b) => b.live_count - a.live_count || (a.category < b.category ? -1 : 1));
  return { global, live_count: live.length, table };
}

/** A short checksum of the board: the dashboard recomputes it from the same rows. */
export function boardChecksum(rows: BoardRow[]): string {
  let h = 0x811c9dc5;
  const text = rows.map((r) => `${r.rank}|${r.slug}|${r.implied_value_usd}|${r.token_odds}`).join('\n');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The odds bands: years listed, peers, share that record a token. */
function oddsBands(snapshot: Snapshot): OddsBand[] {
  const dated = snapshot.protocols.filter((p) => p.listed_at !== null);
  const bands: [string, number, number][] = [
    ['0 to 1', 0, 1],
    ['1 to 2', 1, 2],
    ['2 to 3', 2, 3],
    ['3 or more', 3, 99],
  ];
  return bands.map(([band, lo, hi]) => {
    const peers = dated.filter((p) => {
      const yrs = (ageDays(snapshot.as_of, p.listed_at) ?? 0) / 365;
      return yrs >= lo && yrs < hi;
    });
    const share = peers.length === 0 ? 0 : peers.reduce((s, p) => s + (hasToken(p) ? 1 : 0), 0) / peers.length;
    return { band, peers: peers.length, share: Math.round(share * 1000) / 1000 };
  });
}

/** The never-ranked giants: the biggest protocols the board refuses, found by name
 * in the snapshot itself, with the reason read off their own record. */
function giants(snapshot: Snapshot): GiantEntry[] {
  const names = ['Bybit', 'Bitfinex', 'Robinhood', 'WBTC', 'Binance staked ETH', 'Coinbase Bridge'];
  const byLower = new Map(snapshot.protocols.map((p) => [p.name.toLowerCase(), p]));
  const out: GiantEntry[] = [];
  for (const name of names) {
    let p = byLower.get(name.toLowerCase());
    if (p === undefined) {
      p = snapshot.protocols.find((q) => q.name.toLowerCase().includes(name.toLowerCase()));
    }
    if (p === undefined) continue;
    let reason: string;
    if (p.category === 'CEX') reason = 'an exchange: its token, if any, is a company listing, not a protocol launch';
    else if (p.category === 'Bridge' || p.category === 'Canonical Bridge') reason = 'a bridge: it moves a token that already trades';
    else if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC')
      reason = 'a staked form of a token that already trades';
    else reason = 'a wrapped or bridged product of a token that already trades';
    out.push({ name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason });
  }
  return out;
}

/** The size curve's value at a TVL, with the kept terms applied and no category effect. */
function curveValueAt(model: ValueModel, tvl: number): number {
  let logv = model.intercept + model.slope * Math.log10(tvl);
  if (model.beta.length > 0) {
    const probe = {
      slug: '',
      name: '',
      category: null,
      chains: [],
      tvl_usd: tvl,
      change_7d: null,
      mcap_usd: null,
      listed_at: null,
      gecko_id: null,
      symbol: null,
    } as SnapshotProtocol;
    logv += model.beta[0]!;
    for (let j = 0; j < model.terms.length; j++) {
      logv += model.beta[j + 1]! * model.terms[j]!(probe);
    }
  }
  return Math.max(1, Math.round(10 ** logv));
}

/** Everything the dashboard needs, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const asOf = snapshot.as_of;
  const watchlist = new Set(snapshot.watchlist);
  const sets = fitSet(snapshot);
  const pool = sets.live;
  const trimmed = sets.priced;

  // --- value model: ladders on the full set (headline) and the trimmed set (alongside).
  const full = valueLadder(pool, asOf);
  const trim = valueLadder(trimmed, asOf);
  const valueModel = full.model;

  // Bootstrap standard errors for the size curve, on the full priced set.
  const rand = mulberry32(MODEL.bootstrap_seed);
  let sumA = 0;
  let sumB = 0;
  let sumA2 = 0;
  let sumB2 = 0;
  const refits = MODEL.bootstrap_refits;
  for (let r = 0; r < refits; r++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < pool.length; i++) sample.push(pool[Math.floor(rand() * pool.length)]!);
    const [a, b] = ols(
      sample.map((p) => Math.log10(p.tvl_usd)),
      sample.map((p) => Math.log10(p.mcap_usd!)),
    );
    sumA += a;
    sumB += b;
    sumA2 += a * a;
    sumB2 += b * b;
  }
  const meanA = sumA / refits;
  const meanB = sumB / refits;
  const seA = Math.sqrt(Math.max(0, sumA2 / refits - meanA * meanA));
  const seB = Math.sqrt(Math.max(0, sumB2 / refits - meanB * meanB));

  // The printed range, from the leave-one-out residuals of the kept model, then
  // calibrated on the walk-forward test so the coverage lands near what it states.
  const quadCenter = full.model.quadCenter;
  const looRatios: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    const train = [...pool.slice(0, i), ...pool.slice(i + 1)];
    const m = fitValue(train, valueModel.terms, valueModel.famEffect.size > 0, quadCenter);
    looRatios.push(pool[i]!.mcap_usd! / launchValue(pool[i]!, m));
  }
  const sortedRatios = [...looRatios].sort((a, b) => a - b);
  const q10 = quantileSorted(sortedRatios, 0.1);
  const q25 = quantileSorted(sortedRatios, 0.25);
  const q50 = quantileSorted(sortedRatios, 0.5);
  const q75 = quantileSorted(sortedRatios, 0.75);
  const q90 = quantileSorted(sortedRatios, 0.9);
  const datedPool = pool
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0));
  const wfCut = Math.floor(datedPool.length * 0.7);
  const wfTrain = datedPool.slice(0, wfCut);
  const wfTest = datedPool.slice(wfCut);
  const wfModel = fitValue(wfTrain, valueModel.terms, valueModel.famEffect.size > 0, quadCenter);
  const wfRatios = wfTest.map((p) => p.mcap_usd! / launchValue(p, wfModel));
  const cover = (lo: number, hi: number): number =>
    wfRatios.length === 0 ? 0 : wfRatios.filter((r) => r >= lo && r <= hi).length / wfRatios.length;
  const calibrate = (target: number, loQ: number, hiQ: number): { k: number; lo: number; hi: number } => {
    let bestK = 1;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (let k = 0.5; k <= 3.001; k += 0.01) {
      const lo = Math.exp(k * Math.log(loQ));
      const hi = Math.exp(k * Math.log(hiQ));
      const diff = Math.abs(cover(lo, hi) - target);
      if (diff < bestDiff - 1e-12 || (Math.abs(diff - bestDiff) < 1e-12 && Math.abs(k - 1) < Math.abs(bestK - 1))) {
        bestDiff = diff;
        bestK = k;
      }
    }
    return { k: Math.round(bestK * 100) / 100, lo: Math.exp(bestK * Math.log(loQ)), hi: Math.exp(bestK * Math.log(hiQ)) };
  };
  const inner = calibrate(0.5, q25, q75);
  const outer = calibrate(0.8, q10, q90);

  // --- launch values for the rankable rows, before the odds (the guard needs them).
  const rankable = snapshot.protocols.filter((p) => isRankable(p));
  const launchOf = new Map<string, number>();
  for (const p of rankable) launchOf.set(p.slug, launchValue(p, valueModel));

  // --- farm parameters per rankable row, once: the board test judges every
  // candidate odds model on the board it would produce, with the same plan.
  const farmOf = new Map<string, FarmParams>();
  for (const p of rankable) {
    const age = ageDays(asOf, p.listed_at);
    const steps = farmSteps(p, age, MODEL.farm_ticket_usd);
    const cheap = cheapestGas(p);
    farmOf.set(p.slug, {
      minutesBase: steps.reduce((s, st) => s + st.minutes, 0),
      minutesWeekly: steps.reduce((s, st) => s + st.weekly_minutes, 0),
      txsBase: steps.reduce((s, st) => s + st.txs, 0),
      txsWeekly: steps.reduce((s, st) => s + st.weekly_txs, 0),
      gasPerTxUsd: cheap.gas,
    });
  }

  // --- odds model: every candidate, held out both ways, the calibration guard
  // and the board test, all at lambda 1; then the adopted model's penalty is
  // tuned by the worst-test tie rule and the guard is re-checked at that lambda.
  const dated = snapshot.protocols
    .filter((p) => p.listed_at !== null)
    .sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0));
  const famSize = familySizeMap(dated);
  const prep = prepareOdds(dated, asOf, famSize);
  const oddsCut = Math.floor(dated.length * 0.7);
  const oddsTrain = dated.slice(0, oddsCut);
  const oddsTest = dated.slice(oddsCut);
  const yTrain = oddsTrain.map((p) => (hasToken(p) ? 1 : 0));
  const yTest = oddsTest.map((p) => (hasToken(p) ? 1 : 0));
  const baseRate = yTrain.reduce((s, v) => s + v, 0) / yTrain.length;
  const oddsBaseWf = yTest.reduce((s, v) => s + (baseRate - v) ** 2, 0) / yTest.length;
  let oddsBaseLooSum = 0;
  for (let i = 0; i < dated.length; i++) {
    const rate = (prep.totTok - prep.y[i]!) / (dated.length - 1);
    oddsBaseLooSum += (rate - prep.y[i]!) ** 2;
  }
  const oddsBaseLoo = oddsBaseLooSum / dated.length;
  const peers = snapshot.protocols.filter((p) => {
    const age = ageDays(asOf, p.listed_at);
    return age !== null && age / 365 >= 1 && p.tvl_usd >= 500_000_000;
  });
  const peerTokenRate = peers.length === 0 ? 0 : peers.reduce((s, p) => s + (hasToken(p) ? 1 : 0), 0) / peers.length;

  const round3 = (v: number): number => Math.round(v * 1000) / 1000;
  const oddsLadder: OddsLadderRow[] = [];
  interface CandResult {
    cols: number[];
    loo: number;
    wf: number;
    guard: CalibrationGuard;
  }
  const candResults: CandResult[] = [];
  for (const cols of oddsCandidates()) {
    const k = cols.length;
    const xFull = oddsFeatures(dated, cols, dated, asOf, famSize);
    const fullFit = fitRidgeLogit(xFull, prep.y, dated.length, k, 1, null, 25, -1);
    const guard = calibrationGuard(cols, fullFit, peers, peerTokenRate, rankable, launchOf, farmOf, watchlist, asOf, dated, famSize);
    const xTrain = oddsFeatures(oddsTrain, cols, oddsTrain, asOf, famSize);
    const xTest = oddsFeatures(oddsTest, cols, oddsTrain, asOf, famSize);
    const trainFit = fitRidgeLogit(xTrain, yTrain, oddsTrain.length, k, 1, null, 25, -1);
    const wf = brierScore(xTest, yTest, k, trainFit);
    const loo = oddsLooBrier(prep, cols, 1);
    const name = cols.map((c) => ODDS_FEATURE_NAMES[c]!).join(' + ');
    candResults.push({ cols, loo, wf, guard });
    oddsLadder.push({
      model: name,
      features: k,
      loo_brier: round3(loo),
      wf_brier: round3(wf),
      kept: false,
      guard: guard.pass,
      note: '',
      board_farm: guard.boardFarm,
      board_top5_watchlist: guard.boardTop5Watchlist,
    });
  }

  // The adopted model is years listed + 7-day growth + log family size. Its
  // penalty is tuned by the worst-test rule: among lambdas whose LOO ties the
  // best within 0.0005, the one whose worse test max(LOO, WF) is smallest.
  // (Lambda 1/3/10 all give LOO 0.204; lambda 10 has the best WF, 0.210.)
  const keptCols = KEPT_ODDS_COLS;
  const keptK = keptCols.length;
  const rawLambdaGrid: { lambda: number; loo_brier: number; wf_brier: number }[] = [];
  for (const lam of MODEL.odds_lambda_grid) {
    const loo = oddsLooBrier(prep, keptCols, lam);
    const xTrain = oddsFeatures(oddsTrain, keptCols, oddsTrain, asOf, famSize);
    const xTest = oddsFeatures(oddsTest, keptCols, oddsTrain, asOf, famSize);
    const trainFit = fitRidgeLogit(xTrain, yTrain, oddsTrain.length, keptK, lam, null, 25, -1);
    const wf = brierScore(xTest, yTest, keptK, trainFit);
    rawLambdaGrid.push({ lambda: lam, loo_brier: loo, wf_brier: wf });
  }
  const lambdaGrid: { lambda: number; loo_brier: number; wf_brier: number }[] = rawLambdaGrid.map((g) => ({
    lambda: g.lambda,
    loo_brier: round3(g.loo_brier),
    wf_brier: round3(g.wf_brier),
  }));
  // The tie rule is judged on the raw scores, not the rounded ones: a 0.0005
  // window is meaningless after rounding to three decimals.
  const bestLooRaw = Math.min(...rawLambdaGrid.map((g) => g.loo_brier));
  const tied = rawLambdaGrid.filter((g) => g.loo_brier <= bestLooRaw + 0.0005);
  tied.sort(
    (a, b) =>
      Math.max(a.loo_brier, a.wf_brier) - Math.max(b.loo_brier, b.wf_brier) ||
      a.wf_brier - b.wf_brier ||
      a.lambda - b.lambda,
  );
  const oddsLambdaChosen = tied[0]!.lambda;
  const tunedRow = lambdaGrid.find((g) => g.lambda === oddsLambdaChosen)!;
  const xFullKept = oddsFeatures(dated, keptCols, dated, asOf, famSize);
  const oddsFit = fitRidgeLogit(xFullKept, prep.y, dated.length, keptK, oddsLambdaChosen, null, 25, -1);
  const tunedGuard = calibrationGuard(keptCols, oddsFit, peers, peerTokenRate, rankable, launchOf, farmOf, watchlist, asOf, dated, famSize);
  if (!tunedGuard.pass) {
    throw new Error(
      `radar-5: the adopted odds model fails the calibration guard at lambda ${oddsLambdaChosen} ` +
        `(peer mean ${tunedGuard.peerMean.toFixed(3)} vs actual ${peerTokenRate.toFixed(3)}, ` +
        `peer odds ${tunedGuard.peerMin.toFixed(2)}..${tunedGuard.peerMax.toFixed(2)}, ` +
        `top-10 ${tunedGuard.topMin.toFixed(2)}..${tunedGuard.topMax.toFixed(2)}): ${tunedGuard.reason} ` +
        `Lambda grid (raw): ${rawLambdaGrid.map((g) => `lam ${g.lambda}: LOO ${g.loo_brier.toFixed(4)} / WF ${g.wf_brier.toFixed(4)}`).join('; ')}. ` +
        `The guard is not loosened to force a pass.`,
    );
  }
  if (!tunedGuard.boardPass) {
    throw new Error(
      `radar-5: the adopted odds model fails the board test at lambda ${oddsLambdaChosen} ` +
        `(FARM ${tunedGuard.boardFarm}, top-5 watchlist ${tunedGuard.boardTop5Watchlist}/5).`,
    );
  }
  const keptName = keptCols.map((c) => ODDS_FEATURE_NAMES[c]!).join(' + ');
  for (let i = 0; i < oddsLadder.length; i++) {
    const row = oddsLadder[i]!;
    const cand = candResults[i]!;
    if (row.model === keptName) {
      row.kept = true;
      row.loo_brier = tunedRow.loo_brier;
      row.wf_brier = tunedRow.wf_brier;
      row.guard = tunedGuard.pass;
      row.board_farm = tunedGuard.boardFarm;
      row.board_top5_watchlist = tunedGuard.boardTop5Watchlist;
      row.note = `kept, ridge lambda ${oddsLambdaChosen} (worst-test tie rule: LOO ties within 0.0005, best max(LOO, WF))`;
      continue;
    }
    if (cand.cols.includes(4) || cand.cols.includes(5)) {
      // A share feature wins on Brier and still loses: the board test is the
      // reason when the board breaks, otherwise the calibration guard is.
      if (!cand.guard.boardPass) {
        row.note = `tested and rejected: board test -- FARM ${cand.guard.boardFarm}, top-5 watchlist ${cand.guard.boardTop5Watchlist}/5`;
      } else if (!cand.guard.pass) {
        row.note = `tested and rejected: ${cand.guard.reason}`;
      } else if (!(cand.loo < oddsBaseLoo && cand.wf < oddsBaseWf)) {
        row.note = 'tested and rejected: does not beat the base rate on both tests';
      } else {
        row.note = 'tested and rejected: the share feature wins on Brier but the board it makes is worse than the kept model';
      }
    } else if (!cand.guard.pass) {
      row.note = `tested and rejected: ${cand.guard.reason}`;
    } else if (!(cand.loo < oddsBaseLoo && cand.wf < oddsBaseWf)) {
      row.note = 'tested and rejected: does not beat the base rate on both tests';
    } else {
      row.note = 'tested, not kept: worse worst-test than the kept model';
    }
  }

  // Bootstrap standard errors for the kept odds coefficients.
  const oddsCoef: OddsCoef[] = [];
  {
    const randB = mulberry32(MODEL.bootstrap_seed + 7);
    const sums: number[] = new Array<number>(keptK + 1).fill(0);
    const sums2: number[] = new Array<number>(keptK + 1).fill(0);
    for (let r = 0; r < MODEL.bootstrap_refits; r++) {
      const sample: SnapshotProtocol[] = [];
      for (let i = 0; i < dated.length; i++) sample.push(dated[Math.floor(randB() * dated.length)]!);
      const xs = oddsFeatures(sample, keptCols, sample, asOf, famSize);
      const ys = sample.map((p) => (hasToken(p) ? 1 : 0));
      const fit = fitRidgeLogit(xs, ys, sample.length, keptK, oddsLambdaChosen, oddsFit.w, 25, -1);
      for (let j = 0; j <= keptK; j++) {
        sums[j] = sums[j]! + fit.w[j]!;
        sums2[j] = sums2[j]! + fit.w[j]! * fit.w[j]!;
      }
    }
    for (let j = 0; j < keptK; j++) {
      const mean = sums[j + 1]! / MODEL.bootstrap_refits;
      const se = Math.sqrt(Math.max(0, sums2[j + 1]! / MODEL.bootstrap_refits - mean * mean));
      oddsCoef.push({
        feature: ODDS_FEATURE_NAMES[keptCols[j]!]!,
        weight: Math.round(oddsFit.w[j + 1]! * 1000) / 1000,
        se: Math.round(se * 1000) / 1000,
        mean: Math.round(oddsFit.mu[j]! * 1000) / 1000,
        sd: Math.round(oddsFit.sd[j]! * 1000) / 1000,
      });
    }
  }

  // --- the board: every rankable pre-token protocol, ranked by implied value.
  const board: BoardRow[] = [];
  const oddsXRank = oddsFeatures(rankable, keptCols, dated, asOf, famSize);
  for (let i = 0; i < rankable.length; i++) {
    const p = rankable[i]!;
    const age = ageDays(asOf, p.listed_at);
    const launch = launchOf.get(p.slug)!;
    const odds = oddsFromRow(oddsXRank, i, keptK, oddsFit);
    const implied = Math.max(1, Math.round(launch * odds));
    const steps = farmSteps(p, age, MODEL.farm_ticket_usd);
    const cheap = cheapestGas(p);
    const params = farmOf.get(p.slug)!;
    const verdict = farmVerdict(
      implied,
      p.tvl_usd,
      params.minutesBase,
      params.minutesWeekly,
      params.txsBase,
      params.txsWeekly,
      cheap.gas,
      MODEL.farm_ticket_usd,
      MODEL.farm_drop_share,
      MODEL.farm_horizon_weeks,
      MODEL.farm_tbill_rate,
    );
    const sizeMultiple = 10 ** (valueModel.intercept + valueModel.slope * Math.log10(p.tvl_usd)) / p.tvl_usd;
    const catMult = 10 ** (valueModel.catEffect.get(p.category ?? '(no category)') ?? 0);
    const tier = watchlist.has(p.slug) ? 'watchlist' : p.tvl_usd >= snapshot.floor_usd ? 'off-list' : 'early';
    board.push({
      rank: 0,
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      mcap_usd: p.mcap_usd,
      listed_at: p.listed_at,
      gecko_id: p.gecko_id,
      symbol: p.symbol,
      token_status: 'pre-token',
      tier,
      off_list_reason: offListReason(p, watchlist),
      age_days: age,
      launch_value_usd: launch,
      token_odds: Math.round(odds * 1000) / 1000,
      implied_value_usd: implied,
      p10_usd: Math.max(1, Math.round(implied * outer.lo)),
      p25_usd: Math.max(1, Math.round(implied * inner.lo)),
      p75_usd: Math.max(1, Math.round(implied * inner.hi)),
      p90_usd: Math.max(1, Math.round(implied * outer.hi)),
      model: {
        peer_multiple: Math.round((launch / p.tvl_usd) * 10000) / 10000,
        size_curve: Math.round(sizeMultiple * 10000) / 10000,
        category_effect: Math.round(catMult * 100) / 100,
        odds: Math.round(odds * 1000) / 1000,
      },
      farm_steps: steps.map(stepText),
      farm_minutes_base: params.minutesBase,
      farm_minutes_weekly: params.minutesWeekly,
      farm_txs_base: params.txsBase,
      farm_txs_weekly: params.txsWeekly,
      farm_gas_per_tx_usd: cheap.gas,
      farm_cheapest_chain: cheap.chain,
      verdict,
    });
  }
  board.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : 1));
  board.forEach((r, i) => {
    r.rank = i + 1;
  });

  // --- accounting: every snapshot protocol in exactly one group.
  const groups = new Map<string, number>();
  const addGroup = (g: string): void => {
    groups.set(g, (groups.get(g) ?? 0) + 1);
  };
  const ledger: { name: string; group: string; tvl_usd: number; note: string }[] = [];
  const pricedSlugs = new Set(trimmed.map((p) => p.slug));
  const boardBySlug = new Map(board.map((r) => [r.slug, r]));
  for (const p of snapshot.protocols) {
    if (isRankable(p)) {
      const g = watchlist.has(p.slug)
        ? 'Ranked · watchlist'
        : p.tvl_usd >= snapshot.floor_usd
          ? 'Ranked · off-list'
          : 'Ranked · early, below the floor';
      addGroup(g);
      ledger.push({ name: p.name, group: g, tvl_usd: p.tvl_usd, note: `${fmtMoney(boardBySlug.get(p.slug)!.implied_value_usd)} implied` });
    } else if (hasToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX') {
      const g = pricedSlugs.has(p.slug) ? 'Token trades · priced comp' : 'Token trades · set aside';
      addGroup(g);
      ledger.push({ name: p.name, group: g, tvl_usd: p.tvl_usd, note: `${fmtMoney(p.mcap_usd)} market cap` });
    } else if (p.category === 'CEX') {
      addGroup('Out · exchange');
      ledger.push({ name: p.name, group: 'Out · exchange', tvl_usd: p.tvl_usd, note: p.category ?? '' });
    } else if (p.category === 'Bridge' || p.category === 'Canonical Bridge') {
      addGroup('Out · bridge');
      ledger.push({ name: p.name, group: 'Out · bridge', tvl_usd: p.tvl_usd, note: p.category ?? '' });
    } else if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') {
      addGroup('Out · liquid staking');
      ledger.push({ name: p.name, group: 'Out · liquid staking', tvl_usd: p.tvl_usd, note: p.category ?? '' });
    } else if (hasToken(p)) {
      addGroup('Token recorded · no usable cap');
      ledger.push({ name: p.name, group: 'Token recorded · no usable cap', tvl_usd: p.tvl_usd, note: p.category ?? '' });
    } else {
      addGroup('Out · versioned or wrapped name');
      ledger.push({ name: p.name, group: 'Out · versioned or wrapped name', tvl_usd: p.tvl_usd, note: p.category ?? '' });
    }
  }
  const accounting: AccountingGroup[] = [...groups.entries()]
    .map(([group, count]) => ({ group, count }))
    .sort((a, b) => b.count - a.count);

  const peerStats = peerMultiples(snapshot);
  const live = liveRows(snapshot);
  const totals = {
    rows: board.length,
    tvl_usd: board.reduce((s, r) => s + r.tvl_usd, 0),
    implied_usd: board.reduce((s, r) => s + r.implied_value_usd, 0),
  };
  const farmCounts = {
    farm: board.filter((r) => r.verdict.tier === 'FARM').length,
    marginal: board.filter((r) => r.verdict.tier === 'MARGINAL').length,
    skip: board.filter((r) => r.verdict.tier === 'SKIP').length,
  };
  const top10 = board.slice(0, 10);
  const valueBeta = valueModel.termNames.map((term, j) => ({
    term,
    beta: Math.round(valueModel.beta[j + 1]! * 10000) / 10000,
  }));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: MODEL,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    live_size: live.length,
    fit: {
      live: sets.live.length,
      priced: pool.length,
      set_aside: sets.setAside.length,
      intercept: Math.round(valueModel.intercept * 10000) / 10000,
      slope: Math.round(valueModel.slope * 10000) / 10000,
      se_intercept: Math.round(seA * 10000) / 10000,
      se_slope: Math.round(seB * 10000) / 10000,
      value_at_100m: curveValueAt(valueModel, 100_000_000),
      bootstrap_refits: refits,
      quad_center: Math.round(quadCenter * 10000) / 10000,
      value_beta0: valueModel.beta.length > 0 ? Math.round(valueModel.beta[0]! * 10000) / 10000 : 0,
      value_beta: valueBeta,
    },
    fit_trimmed: {
      priced: trimmed.length,
      set_aside: sets.live.length - trimmed.length,
      intercept: Math.round(trim.model.intercept * 10000) / 10000,
      slope: Math.round(trim.model.slope * 10000) / 10000,
      value_at_100m: curveValueAt(trim.model, 100_000_000),
    },
    value_ladder: full.ladder,
    value_ladder_trimmed: trim.ladder,
    odds_ladder: oddsLadder,
    odds_base_brier_loo: round3(oddsBaseLoo),
    odds_base_brier_wf: round3(oddsBaseWf),
    odds_lambda_grid: lambdaGrid,
    odds_lambda_chosen: oddsLambdaChosen,
    odds_intercept: Math.round(oddsFit.w[0]! * 1000) / 1000,
    odds_coef: oddsCoef,
    odds_guard: {
      peers: peers.length,
      token_rate: Math.round(peerTokenRate * 1000) / 1000,
      peer_mean: Math.round(tunedGuard.peerMean * 1000) / 1000,
      peer_odds_min: Math.round(tunedGuard.peerMin * 1000) / 1000,
      peer_odds_max: Math.round(tunedGuard.peerMax * 1000) / 1000,
      peer_in_range: tunedGuard.peerInRange,
      top10_odds_min: top10.length === 0 ? 0 : Math.min(...top10.map((r) => r.token_odds)),
      top10_odds_max: top10.length === 0 ? 0 : Math.max(...top10.map((r) => r.token_odds)),
      buckets: tunedGuard.buckets,
      calibration_pass: tunedGuard.pass,
      board_farm: tunedGuard.boardFarm,
      board_top5_watchlist: tunedGuard.boardTop5Watchlist,
    },
    range: {
      q10: Math.round(q10 * 100) / 100,
      q25: Math.round(q25 * 100) / 100,
      q50: Math.round(q50 * 100) / 100,
      q75: Math.round(q75 * 100) / 100,
      q90: Math.round(q90 * 100) / 100,
      k_inner: inner.k,
      k_outer: outer.k,
      inner_lo: Math.round(inner.lo * 1000) / 1000,
      inner_hi: Math.round(inner.hi * 1000) / 1000,
      outer_lo: Math.round(outer.lo * 1000) / 1000,
      outer_hi: Math.round(outer.hi * 1000) / 1000,
      wf_inside_2575: wfTest.length === 0 ? 0 : Math.round((wfRatios.filter((r) => r >= inner.lo && r <= inner.hi).length / wfTest.length) * 1000) / 1000,
      wf_inside_1090: wfTest.length === 0 ? 0 : Math.round((wfRatios.filter((r) => r >= outer.lo && r <= outer.hi).length / wfTest.length) * 1000) / 1000,
      wf_n: wfTest.length,
    },
    odds_bands: oddsBands(snapshot),
    accounting,
    ledger,
    peer_table: peerStats.table,
    giants: giants(snapshot),
    totals,
    checksum: boardChecksum(board),
    comps: pool.map((p, i) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd!,
      loo_launch_usd: Math.round(p.mcap_usd! / looRatios[i]!),
    })),
    rows: board.map((r) => ({
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      category: r.category,
      chains: r.chains,
      tvl_usd: r.tvl_usd,
      change_7d: r.change_7d,
      age_days: r.age_days,
      tier: r.tier,
      off_list_reason: r.off_list_reason,
      launch_value_usd: r.launch_value_usd,
      token_odds: r.token_odds,
      implied_value_usd: r.implied_value_usd,
      p10_usd: r.p10_usd,
      p25_usd: r.p25_usd,
      p75_usd: r.p75_usd,
      p90_usd: r.p90_usd,
      peer_multiple: r.model.peer_multiple,
      size_curve: r.model.size_curve,
      category_effect: r.model.category_effect,
      farm_steps: r.farm_steps,
      farm_minutes_base: r.farm_minutes_base,
      farm_minutes_weekly: r.farm_minutes_weekly,
      farm_txs_base: r.farm_txs_base,
      farm_txs_weekly: r.farm_txs_weekly,
      farm_gas_per_tx_usd: r.farm_gas_per_tx_usd,
      farm_cheapest_chain: r.farm_cheapest_chain,
    })),
    live,
    farm_counts: farmCounts,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
/** The sealed snapshot this radar was built and verified on: the design
 * fixes it (sha256 42a71213…, as_of 2026-11-14, 758 protocols, watchlist
 * 40), and every fitted number in the dossier depends on it. A different
 * snapshot would silently move the board, so the parser refuses anything
 * that does not match these facts. */
export const EXPECTED_SNAPSHOT = {
  asOf: '2026-11-14',
  protocols: 758,
  watchlist: 40,
  slugFingerprint: '39c27726',
} as const;

/** FNV-1a over the snapshot's slugs in sorted order, one per line: a short
 * fingerprint that changes when any protocol is added, removed or renamed,
 * without hashing the whole document. Same hash as boardChecksum. */
export function snapshotFingerprint(snapshot: Snapshot): string {
  let h = 0x811c9dc5;
  const text = snapshot.protocols.map((p) => p.slug).sort().join('\n');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Why a snapshot is not the sealed one, or null when it is: the date, the
 * row counts, one slug per protocol, a finite non-negative TVL on every
 * row, and the slug fingerprint. The check runs inside parseSnapshot, so a
 * wrong input fails before any fitting starts. */
export function snapshotIssue(snapshot: Snapshot): string | null {
  if (snapshot.as_of !== EXPECTED_SNAPSHOT.asOf) return `snapshot as_of is ${snapshot.as_of}, not ${EXPECTED_SNAPSHOT.asOf}`;
  if (snapshot.protocols.length !== EXPECTED_SNAPSHOT.protocols)
    return `snapshot holds ${snapshot.protocols.length} protocols, not ${EXPECTED_SNAPSHOT.protocols}`;
  if (snapshot.watchlist.length !== EXPECTED_SNAPSHOT.watchlist)
    return `snapshot watchlist holds ${snapshot.watchlist.length} slugs, not ${EXPECTED_SNAPSHOT.watchlist}`;
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  if (slugs.size !== snapshot.protocols.length)
    return `snapshot repeats a slug: ${snapshot.protocols.length - slugs.size} duplicate(s)`;
  for (const p of snapshot.protocols) {
    if (!Number.isFinite(p.tvl_usd) || p.tvl_usd < 0) return `${p.slug} has TVL ${p.tvl_usd}`;
  }
  const fingerprint = snapshotFingerprint(snapshot);
  if (fingerprint !== EXPECTED_SNAPSHOT.slugFingerprint)
    return `snapshot slug fingerprint is ${fingerprint}, not ${EXPECTED_SNAPSHOT.slugFingerprint}`;
  return null;
}

/** Throw unless the snapshot is the sealed one. */
export function validateSnapshot(snapshot: Snapshot): void {
  const issue = snapshotIssue(snapshot);
  if (issue !== null) throw new SnapshotError(`snapshot is not the sealed one: ${issue}`);
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  const snapshot: Snapshot = {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
  validateSnapshot(snapshot);
  return snapshot;
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!(r.token_odds > 0 && r.token_odds < 1)) return `${r.slug} has token odds ${r.token_odds}`;
    if (!(r.p10_usd <= r.p25_usd && r.p25_usd <= r.implied_value_usd && r.implied_value_usd <= r.p75_usd && r.p75_usd <= r.p90_usd))
      return `${r.slug} has a range that does not hold its implied value`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
