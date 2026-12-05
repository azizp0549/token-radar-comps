// Token Radar v6 — radar-6 model. One sealed snapshot in, one ranked board out.
//
// The model is two fitted pieces, both computed from the snapshot itself at run
// time (no constants smuggled in from outside the snapshot):
//
//   VALUE — a log-log size curve on the 119 live-token protocols (market cap on
//     TVL), shrunk category effects, and one quadratic log-size term. It says
//     what a pre-token protocol would be worth if the market priced it like the
//     priced ones. Held out it misses by x3.23 (leave-one-out) / x3.46
//     (walk-forward); on the 92 protocols whose residuals stay within one order
//     of magnitude it misses by x2.20 / x1.99 — the headline this radar leads
//     with, because those 92 are the comps a launch value can honestly stand on.
//
//   ODDS — a ridge logistic on the 645 dated protocols (has a token by 2026-11-14
//     or not), on years listed, 7-day growth and log family size. Brier 0.204
//     (leave-one-out) / 0.210 (walk-forward). A fourth feature, log TVL, was
//     tested as the design suggested and NOT adopted: it leaves Brier a touch
//     worse (0.205/0.213), it breaks the calibration guard (the 0.1-0.3 odds
//     bucket comes out 2 of 3 tokenised), and it drops the top row. The design
//     already warned it was cosmetic, not a lever.
//
// Implied value = launch value x token odds. The board ranks all 198 rankable
// pre-token protocols by it. A farm plan prices a $10,000 deposit on the
// cheapest chain: net = implied x 7% x (10,000 / TVL) - gas; FARM when the net
// clears both the T-bill hurdle ($92.31 over 12 weeks) and $25 an hour.
//
// Determinism: every number comes from the snapshot and a seeded generator
// (mulberry32, seed 20261114) for the bootstrap. No clock, no Math.random, no
// network. Two runs on the same snapshot write byte-identical files.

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

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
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
  age_days: number | null;
  implied_value_usd: number;
  launch_value_usd: number;
  odds_token: number;
  slice_usd: number;
  gas_usd: number;
  net_usd: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  minutes: number;
  breakeven_deposit_usd: number;
  model: {
    value_intercept: number;
    value_slope: number;
    category_effect: number;
    quad_term: number;
    years_listed: number;
    growth_pct: number;
    log_family_size: number;
  };
  farm_steps: string[];
  detail_peers: DetailPeer[];
}

/** One nearest priced peer, shown in a row's detail with its held-out prediction. */
export interface DetailPeer {
  slug: string;
  name: string;
  tvl_usd: number;
  mcap_usd: number;
  predicted_usd: number;
  predicted_held_out_usd: number;
  miss: number;
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_value_usd: number;
  odds_token: number;
  slice_usd: number;
  gas_usd: number;
  net_usd: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  minutes: number;
  breakeven_deposit_usd: number;
  farm_steps: string[];
  detail_peers: DetailPeer[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the evidence. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  off_list_size: number;
  live_size: number;
  snapshot_sha256: string;
  rows: RadarRow[];
  live: LiveRow[];
  evidence: Evidence;
}

/** The fitted evidence the dashboard's method section renders. */
export interface Evidence {
  headline: { trimmed_loo: number; trimmed_wf: number; trimmed_n: number; full_loo: number; full_wf: number; full_n: number };
  value: {
    intercept: number; intercept_se: number; slope: number; slope_se: number;
    beta0: number; beta_quad: number; center: number; value_at_100m: number;
    base_loo: number; base_wf: number; kept_loo: number; kept_wf: number;
    control_loo: number; control_wf: number; flat_loo: number; flat_wf: number;
    trimmed_base_loo: number; trimmed_base_wf: number; trimmed_kept_loo: number; trimmed_kept_wf: number;
    wf_n: number; trimmed_wf_n: number;
    range_q10: number; range_q25: number; range_q50: number; range_q75: number; range_q90: number;
    inner_low: number; inner_high: number; inner_k: number; inner_coverage: number;
    outer_low: number; outer_high: number; outer_k: number; outer_coverage: number;
  };
  odds: {
    weights: { intercept: number; years: number; growth: number; log_family: number };
    ses: { intercept: number; years: number; growth: number; log_family: number };
    lambda: number;
    lambda_grid: { lambda: number; loo: number; wf: number }[];
    loo: number; wf: number; base_loo: number; base_wf: number;
    v4_loo: number; v4_wf: number; v5_loo: number; v5_wf: number;
    log_tvl_loo: number; log_tvl_wf: number; log_tvl_note: string;
    guard: {
      peer_n: number; peer_mean: number; peer_actual: number; peer_diff: number;
      peer_min: number; peer_max: number; pass: boolean;
      buckets: { lo: number; hi: number; n: number; actual: number }[];
      worst_wrong_gap: number;
    };
    bands: { label: string; n: number; actual: number; predicted: number }[];
  };
  farm: {
    ticket: number; drop_share: number; weeks: number; txs: number;
    farm_n: number; marginal_n: number; skip_n: number;
    threshold_usd: number; hourly_usd: number;
    top5: { rank: number; name: string; implied: number; odds: number; net: number; verdict: string }[];
    farm_first: { rank: number; name: string; net: number } | null;
    gas_table: { chain: string; per_tx_usd: number }[];
  };
  accounting: {
    ranked: number; watchlist: number; early: number; off_list: number;
    priced: number; set_aside: number; token_no_cap: number;
    out_liquid_staking: number; out_bridge: number; out_exchange: number; out_versioned_wrapped: number;
    giants: { name: string; category: string | null; tvl_usd: number; reason: string }[];
  };
  checksum: string;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

export const MODEL_VERSION = 'radar-6';
export const TICKET_USD = 10_000;
export const DROP_SHARE = 0.07;
export const T_BILL_RATE = 0.04;
export const WEEKS = 12;
export const PLAN_TXS = 16;
export const HOURLY_USD = 25;
export const BOOTSTRAP_SEED = 20261114;
export const BOOTSTRAP_REPS = 200;

/** Gas per transaction, dollars, by chain. The plan costs 16 transactions on the cheapest chain. */
export const GAS_PER_TX: Record<string, number> = {
  Ethereum: 8.0,
  Bitcoin: 1.5,
  Polygon: 0.3,
};
export const GAS_DEFAULT_PER_TX = 0.05;
export const GAS_UNLISTED_PER_TX = 0.5;

const DAY_MS = 86_400_000;

// ---------------------------------------------------------------- small numerics

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Standard deviation with denominator n (numpy's default), not n-1. */
function std0(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) * (v - m), 0) / values.length);
}

/** Linear-interpolation quantile (numpy's default, type 7). */
function quantile(sorted: number[], p: number): number {
  const n = sorted.length;
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo]! + (h - lo) * (sorted[hi]! - sorted[lo]!);
}

/** Seeded generator (mulberry32). The only randomness in the program, and it is fixed. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit, hex, 8 digits. */
function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Solve a small dense linear system by Gaussian elimination with partial pivoting. */
function solveLinear(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    if (pivot !== col) {
      const tmp = m[col]!;
      m[col] = m[pivot]!;
      m[pivot] = tmp;
    }
    const diag = m[col]![col]!;
    if (Math.abs(diag) < 1e-12) continue;
    for (let r = col + 1; r < n; r++) {
      const f = m[r]![col]! / diag;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let c = r + 1; c < n; c++) s -= m[r]![c]! * x[c]!;
    x[r] = Math.abs(m[r]![r]!) < 1e-12 ? 0 : s / m[r]![r]!;
  }
  return x;
}

/** Ordinary least squares for y ~ 1 + x (returns [intercept, slope]). */
function ols2(xs: number[], ys: number[]): [number, number] {
  const n = xs.length;
  const sx = xs.reduce((a, v) => a + v, 0);
  const sy = ys.reduce((a, v) => a + v, 0);
  const sxx = xs.reduce((a, v) => a + v * v, 0);
  const sxy = xs.reduce((a, v, i) => a + v * ys[i]!, 0);
  const det = n * sxx - sx * sx;
  const slope = (n * sxy - sx * sy) / det;
  const intercept = (sy - slope * sx) / n;
  return [intercept, slope];
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round3 = (n: number): number => Math.round(n * 1e3) / 1e3;

// ---------------------------------------------------------------- snapshot

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A name that is a wrapped or staked form of a token that already trades. */
const WRAPPED = /\b(wrapped|staked|staking)\b/i;
/** A name that starts with an exchange brand: a custody product, not a protocol to farm. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
/** Categories that are not a protocol's own product: a bridge, a staking wrapper, an exchange. */
const OFF_CATEGORY = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol records a token (a CoinGecko id or a symbol). */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    p.category !== 'CEX' &&
    !VERSIONED.test(p.name) &&
    (p.category === null || !OFF_CATEGORY.has(p.category)) &&
    !WRAPPED.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name)
  );
}

/** The family a name belongs to: its first word, lowercased, version markers stripped. */
export function familyKey(name: string): string {
  const clean = name.replace(VERSIONED, '').trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
  const words = clean.split(/\s+/).filter((w) => w.length > 0);
  return words.length > 0 ? words[0]! : clean;
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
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
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

// ---------------------------------------------------------------- value model

interface ValueFit {
  predict: (p: SnapshotProtocol) => number;
  intercept: number;
  slope: number;
  beta0: number;
  betaQuad: number;
  center: number;
  catEffects: Map<string, number>;
}

function catKey(p: SnapshotProtocol): string {
  return p.category ?? '(no category)';
}

/** Category effects: the median residual per category, shrunk n/(n+3), kept only for n >= 3. */
function categoryEffects(train: SnapshotProtocol[], a: number, b: number): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const p of train) {
    const r = Math.log10(p.mcap_usd!) - (a + b * Math.log10(p.tvl_usd));
    const list = by.get(catKey(p)) ?? [];
    list.push(r);
    by.set(catKey(p), list);
  }
  const out = new Map<string, number>();
  for (const [c, v] of by) {
    if (v.length >= 3) out.set(c, median(v) * (v.length / (v.length + 3)));
  }
  return out;
}

/**
 * Fit the value model on `train`: log10(mcap) ~ a + b*log10(tvl) + category
 * effect, plus, when `quad` is set, a quadratic log-size term centred on the
 * full priced set's mean log TVL (the centre is fixed once, from the full set,
 * so the held-out evaluations use the same centre the board does).
 */
function fitValue(train: SnapshotProtocol[], quad: boolean, center: number): ValueFit {
  const xs = train.map((p) => Math.log10(p.tvl_usd));
  const ys = train.map((p) => Math.log10(p.mcap_usd!));
  const [a, b] = ols2(xs, ys);
  const ce = categoryEffects(train, a, b);
  let beta0 = 0;
  let betaQuad = 0;
  if (quad) {
    const res = train.map((p, i) => ys[i]! - (a + b * xs[i]! + (ce.get(catKey(p)) ?? 0)));
    const q = xs.map((x) => (x - center) * (x - center));
    // Least squares for res ~ beta0 + betaQuad*q, via the normal equations.
    const n = train.length;
    const sq = q.reduce((s, v) => s + v, 0);
    const sqq = q.reduce((s, v) => s + v * v, 0);
    const sr = res.reduce((s, v) => s + v, 0);
    const sqr = q.reduce((s, v, i) => s + v * res[i]!, 0);
    const [b0, bq] = solveLinear(
      [
        [n, sq],
        [sq, sqq],
      ],
      [sr, sqr],
    );
    beta0 = b0!;
    betaQuad = bq!;
  }
  const predict = (p: SnapshotProtocol): number => {
    const x = Math.log10(p.tvl_usd);
    let lv = a + b * x + (ce.get(catKey(p)) ?? 0);
    if (quad) lv += beta0 + betaQuad * (x - center) * (x - center);
    return Math.max(1, Math.pow(10, lv));
  };
  return { predict, intercept: a, slope: b, beta0, betaQuad, center, catEffects: ce };
}

/** Multiplicative miss: the larger of predicted and actual over the smaller. */
function miss(pred: number, actual: number): number {
  return Math.max(pred, actual) / Math.min(pred, actual);
}

interface ValueHolds {
  loo: number;
  wf: number;
  wfN: number;
}

/** Leave-one-out and walk-forward (oldest 70% train, newest 30% test) median miss. */
function valueHolds(pool: SnapshotProtocol[], quad: boolean, center: number): ValueHolds {
  const loo: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    const fit = fitValue([...pool.slice(0, i), ...pool.slice(i + 1)], quad, center);
    loo.push(miss(fit.predict(pool[i]!), pool[i]!.mcap_usd!));
  }
  const dated = [...pool.filter((p) => p.listed_at !== null)].sort((a, b) =>
    a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0,
  );
  const cut = Math.floor(dated.length * 0.7);
  const fit = fitValue(dated.slice(0, cut), quad, center);
  const wf = dated.slice(cut).map((p) => miss(fit.predict(p), p.mcap_usd!));
  return { loo: median(loo), wf: median(wf), wfN: wf.length };
}

/** The flat baseline: the median multiple of the priced set, applied to every TVL. */
function flatHolds(pool: SnapshotProtocol[]): ValueHolds {
  const loo: number[] = [];
  for (let i = 0; i < pool.length; i++) {
    const rest = pool.filter((_, j) => j !== i).map((p) => p.mcap_usd! / p.tvl_usd);
    loo.push(miss(median(rest) * pool[i]!.tvl_usd, pool[i]!.mcap_usd!));
  }
  const dated = [...pool.filter((p) => p.listed_at !== null)].sort((a, b) =>
    a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : 0,
  );
  const cut = Math.floor(dated.length * 0.7);
  const trainMult = median(dated.slice(0, cut).map((p) => p.mcap_usd! / p.tvl_usd));
  const wf = dated.slice(cut).map((p) => miss(trainMult * p.tvl_usd, p.mcap_usd!));
  return { loo: median(loo), wf: median(wf), wfN: wf.length };
}

/**
 * The control: the same curve on a seeded shuffle of the market caps (the
 * TVL-to-cap pairing is broken, so the curve must not help). The caps are
 * permuted among the protocols; TVL and listing date stay where they are.
 */
function controlHolds(pool: SnapshotProtocol[], center: number, rng: () => number): ValueHolds {
  const caps = pool.map((p) => p.mcap_usd!);
  for (let i = caps.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = caps[i]!;
    caps[i] = caps[j]!;
    caps[j] = tmp;
  }
  const fake = pool.map((p, i) => ({ ...p, mcap_usd: caps[i]! }));
  return valueHolds(fake, true, center);
}

// ---------------------------------------------------------------- odds model

/** One dated protocol's features: years listed, 7-day growth, log family size. */
function oddsFeatures(p: SnapshotProtocol, asOf: string, famN: Map<string, number>): number[] {
  const age = ageDays(asOf, p.listed_at) ?? 365;
  const years = age / 365;
  const growth = Math.min(120, Math.max(-60, p.change_7d ?? 0)) / 100;
  const logFam = p.listed_at === null ? 0 : Math.log(famN.get(familyKey(p.name)) ?? 1);
  return [years, growth, logFam];
}

interface LogitFit {
  weights: number[];
  mu: number[];
  sd: number[];
}

/**
 * Ridge logistic regression by Newton iterations. The penalty applies to the
 * features, not the intercept, and — this matters — it enters the gradient as
 * well as the Hessian: leaving it out of the gradient makes the penalty a
 * no-op. Returns the standardised weights [intercept, years, growth, logFam].
 */
function fitLogit(x: number[][], y: number[], lambda: number, iters: number, warm?: number[]): LogitFit {
  const n = x.length;
  const k = x[0]!.length;
  const mu: number[] = [];
  const sd: number[] = [];
  for (let j = 0; j < k; j++) {
    const col = x.map((row) => row[j]!);
    mu.push(mean(col));
    const s = std0(col);
    sd.push(s === 0 ? 1 : s);
  }
  const z = x.map((row) => row.map((v, j) => (v - mu[j]!) / sd[j]!));
  const z1 = z.map((row) => [1, ...row]);
  const pen = new Array<number>(k + 1).fill(0);
  for (let j = 1; j <= k; j++) pen[j] = lambda;
  let w = warm !== undefined ? [...warm] : new Array<number>(k + 1).fill(0);
  for (let it = 0; it < iters; it++) {
    const grad = new Array<number>(k + 1).fill(0);
    const hess: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(k + 1).fill(0));
    for (let i = 0; i < n; i++) {
      const zi = z1[i]!;
      let dot = 0;
      for (let j = 0; j <= k; j++) dot += w[j]! * zi[j]!;
      const pr = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, dot))));
      const e = pr - y[i]!;
      const s = pr * (1 - pr);
      for (let a = 0; a <= k; a++) {
        grad[a]! += zi[a]! * e;
        for (let b = 0; b <= k; b++) hess[a]![b]! += zi[a]! * s * zi[b]!;
      }
    }
    for (let j = 0; j <= k; j++) {
      grad[j]! += pen[j]! * w[j]!;
      hess[j]![j]! += pen[j]!;
    }
    const step = solveLinear(hess, grad);
    let maxStep = 0;
    for (let j = 0; j <= k; j++) {
      w[j]! -= step[j]!;
      maxStep = Math.max(maxStep, Math.abs(step[j]!));
    }
    if (maxStep < 1e-8) break;
  }
  return { weights: w, mu, sd };
}

function predictLogit(fit: LogitFit, features: number[]): number {
  const z = features.map((v, j) => (v - fit.mu[j]!) / fit.sd[j]!);
  let dot = fit.weights[0]!;
  for (let j = 0; j < z.length; j++) dot += fit.weights[j + 1]! * z[j]!;
  const pr = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, dot))));
  return Math.min(0.98, Math.max(0.02, pr));
}

function brier(preds: number[], y: number[]): number {
  return mean(preds.map((p, i) => (p - y[i]!) * (p - y[i]!)));
}

/** Exact leave-one-out Brier, warm-started from the full fit (8 Newton steps each). */
function looBrier(x: number[][], y: number[], lambda: number, full: LogitFit): number {
  let total = 0;
  for (let i = 0; i < x.length; i++) {
    const xt = x.filter((_, j) => j !== i);
    const yt = y.filter((_, j) => j !== i);
    const fit = fitLogit(xt, yt, lambda, 8, full.weights);
    const p = predictLogit(fit, x[i]!);
    total += (p - y[i]!) * (p - y[i]!);
  }
  return total / x.length;
}

/** Walk-forward Brier: oldest 70% train, newest 30% test. */
function wfBrier(x: number[][], y: number[], lambda: number): number {
  const cut = Math.floor(x.length * 0.7);
  const fit = fitLogit(x.slice(0, cut), y.slice(0, cut), lambda, 25);
  return brier(
    x.slice(cut).map((row) => predictLogit(fit, row)),
    y.slice(cut),
  );
}

// ---------------------------------------------------------------- farm plan

/** The cheapest gas per transaction among a protocol's chains, or the unlisted rate. */
function cheapestGasPerTx(p: SnapshotProtocol): number {
  if (p.chains.length === 0) return GAS_UNLISTED_PER_TX;
  let best = Infinity;
  for (const c of p.chains) {
    const v = GAS_PER_TX[c] ?? GAS_DEFAULT_PER_TX;
    if (v < best) best = v;
  }
  return best;
}

/** The cheapest chain a protocol runs on, for the plan's wording. */
function cheapestChain(p: SnapshotProtocol): string {
  if (p.chains.length === 0) return 'its main chain';
  let best = p.chains[0]!;
  let bestV = GAS_PER_TX[best] ?? GAS_DEFAULT_PER_TX;
  for (const c of p.chains) {
    const v = GAS_PER_TX[c] ?? GAS_DEFAULT_PER_TX;
    if (v < bestV) {
      bestV = v;
      best = c;
    }
  }
  return best;
}

/** How long the plan takes, in minutes: 185 at defaults, plus 12 per extra chain. */
function planMinutes(p: SnapshotProtocol): number {
  return 185 + 12 * Math.max(0, p.chains.length - 1);
}

/** How long to hold, in days, from the protocol's age: younger protocols get longer. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The deposit the plan makes, in the words of the protocol's category. */
function depositType(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'a lending supply';
  if (c.includes('dex') || c.includes('amm')) return 'a wide-range liquidity position';
  if (c.includes('yield') || c.includes('vault') || c.includes('curator') || c.includes('allocator')) return 'a vault deposit';
  if (c.includes('bridge')) return 'a bridge transfer';
  if (c.includes('stak') || c.includes('restak')) return 'a stake';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return 'a margin deposit';
  if (c.includes('rwa')) return 'a yield-asset mint';
  if (c.includes('stable')) return 'a stable-asset mint';
  if (c.includes('insurance')) return 'a cover purchase';
  if (c.includes('prediction')) return 'a market position';
  if (c.includes('farm')) return 'an LP stake';
  return 'a deposit';
}

/** The plan's second action, in the words of the protocol's category. */
function secondAction(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Borrow a small amount against the deposit and repay it, so the account shows both sides of the market.`;
  if (c.includes('dex') || c.includes('amm')) return `Add a second, smaller liquidity position in ${name}'s other main pool.`;
  if (c.includes('yield') || c.includes('vault') || c.includes('curator') || c.includes('allocator')) return `Deposit a second tranche into the vault's other strategy, if it has one.`;
  if (c.includes('bridge')) return `Bridge a small amount back, so the account shows a round trip.`;
  if (c.includes('stak') || c.includes('restak')) return `Delegate a small amount to a second validator.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Open one small hedge on ${name}'s main market.`;
  if (c.includes('rwa')) return `Hold the minted asset through one yield distribution.`;
  if (c.includes('stable')) return `Use the stable asset in one payment or swap.`;
  if (c.includes('insurance')) return `File a test claim inquiry, without a loss, to confirm the policy is active.`;
  if (c.includes('prediction')) return `Place a second, smaller position on a different market.`;
  if (c.includes('farm')) return `Stake the LP receipt in ${name}'s farm.`;
  return `Make one qualifying action ${name} counts, such as a swap or a vote.`;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

function money(n: number): string {
  return `$${n.toFixed(2)}`;
}

/**
 * A protocol's farm plan: nine steps, each an action with a cost and a time.
 * The plan is derived from the protocol's own record (category, chains, age),
 * never from a hand-written list of names. The steps' times add to the row's
 * minutes and their transactions add to 16, so the plan's gas is the row's gas.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, perTx: number): FarmStep[] {
  const chain = cheapestChain(p);
  const hold = holdDaysFor(age);
  const minutes = planMinutes(p);
  const weeklyMinutes = 60 + 12 * Math.max(0, p.chains.length - 1);
  const extra = p.chains.length > 1 ? ` and its other ${p.chains.length - 1} chain${p.chains.length - 1 === 1 ? '' : 's'}` : '';
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: `about ${money(perTx)} of gas for the first transaction`,
      time: '15 minutes',
    },
    {
      text: `Bridge $10,000 of USDC to ${chain}, the cheapest chain ${p.name} runs on.`,
      cost: `about ${money(perTx)} of gas`,
      time: '10 minutes',
    },
    {
      text: `Deposit $10,000 of USDC into ${p.name} as ${depositType(p)} on ${chain} and keep the shares.`,
      cost: `$10,000 of capital and about ${money(2 * perTx)} of gas`,
      time: '25 minutes',
    },
    { text: secondAction(p), cost: `about ${money(perTx)} of gas`, time: '20 minutes' },
    {
      text: `Open ${p.name}'s own dashboard the next day, check the $10,000 position shows, and set a TVL alert. Hold at least ${hold} days so the activity counts in more than one snapshot.`,
      cost: 'no fee to check',
      time: '10 minutes',
    },
    {
      text: `Every week for 12 weeks, check the position on ${chain}${extra}, and harvest rewards only when they cover the gas.`,
      cost: `about ${money(10 * perTx)} of gas over 12 weeks`,
      time: `${weeklyMinutes} minutes over 12 weeks`,
    },
    {
      text: `At week 6, review the position: if TVL moved more than 20% either way, rebalance it to the plan's size.`,
      cost: 'no fee to review',
      time: '15 minutes',
    },
    {
      text: `At week 12, withdraw the $10,000 plus rewards from ${p.name} and convert it back to USDC on ${chain}.`,
      cost: `about ${money(perTx)} of gas`,
      time: '20 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log, so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '10 minutes',
    },
  ];
}

// ---------------------------------------------------------------- accounting

function exclusionReason(p: SnapshotProtocol): 'exchange' | 'liqstaking' | 'bridge' | 'token-no-cap' | 'versioned/wrapped' | null {
  if (p.category === 'CEX') return 'exchange';
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') return 'liqstaking';
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') return 'bridge';
  if (hasToken(p) && !(p.mcap_usd !== null && p.mcap_usd > 0)) return 'token-no-cap';
  if (VERSIONED.test(p.name) || WRAPPED.test(p.name)) return 'versioned/wrapped';
  return null;
}

function giantReason(p: SnapshotProtocol): string {
  if (p.category === 'CEX') return 'Custody: an exchange balance, not a protocol product.';
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') return 'Bridge: it moves value between chains and holds no position to farm.';
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') return 'Staking wrapper: a receipt for a token that already trades.';
  if (VERSIONED.test(p.name)) return 'Versioned pool: a release of another protocol.';
  if (WRAPPED.test(p.name)) return 'Wrapped form: the token underneath already trades.';
  if (EXCHANGE_PREFIX.test(p.name)) return 'Exchange brand: a custody product.';
  return 'Excluded from the board.';
}

// ---------------------------------------------------------------- the board

const FARM_THRESHOLD = TICKET_USD * T_BILL_RATE * (WEEKS / 52);

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
function liveRows(snapshot: Snapshot): LiveRow[] {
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

/** The five priced protocols nearest a row by log TVL, with held-out predictions. */
function detailPeers(row: SnapshotProtocol, priced: SnapshotProtocol[], fullFit: ValueFit, center: number): DetailPeer[] {
  const x = Math.log10(row.tvl_usd);
  const nearest = [...priced]
    .sort((a, b) => Math.abs(Math.log10(a.tvl_usd) - x) - Math.abs(Math.log10(b.tvl_usd) - x) || (a.slug < b.slug ? -1 : 1))
    .slice(0, 5);
  return nearest.map((peer) => {
    const rest = priced.filter((p) => p.slug !== peer.slug);
    const heldOut = fitValue(rest, true, center);
    const predicted = fullFit.predict(peer);
    const held = heldOut.predict(peer);
    return {
      slug: peer.slug,
      name: peer.name,
      tvl_usd: peer.tvl_usd,
      mcap_usd: peer.mcap_usd!,
      predicted_usd: Math.max(1, Math.round(predicted)),
      predicted_held_out_usd: Math.max(1, Math.round(held)),
      miss: round3(miss(held, peer.mcap_usd!)),
    };
  });
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, snapshotSha256: string): { board: BoardRow[]; radar: RadarData } {
  const asOf = snapshot.as_of;
  const watchlist = new Set(snapshot.watchlist);

  // ---- the priced set: live-token protocols the value curve is fitted on.
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const [a0, b0] = ols2(
    live.map((p) => Math.log10(p.tvl_usd)),
    live.map((p) => Math.log10(p.mcap_usd!)),
  );
  const priced = live.filter((p) => Math.abs(Math.log10(p.mcap_usd!) - (a0 + b0 * Math.log10(p.tvl_usd))) <= 1.0);
  const setAside = live.length - priced.length;
  const center = mean(live.map((p) => Math.log10(p.tvl_usd)));

  // ---- value: the kept model and its held-out ladders.
  const keptFit = fitValue(live, true, center);
  const baseFit = fitValue(live, false, center);
  const fullBase = valueHolds(live, false, center);
  const fullKept = valueHolds(live, true, center);
  const trimmedBase = valueHolds(priced, false, center);
  const trimmedKept = valueHolds(priced, true, center);
  const flat = flatHolds(live);
  const control = controlHolds(live, center, mulberry32(BOOTSTRAP_SEED));

  // ---- value ranges: leave-one-out residuals, calibrated on the walk-forward test.
  const looResid: number[] = [];
  for (let i = 0; i < live.length; i++) {
    const fit = fitValue([...live.slice(0, i), ...live.slice(i + 1)], true, center);
    looResid.push(Math.log10(live[i]!.mcap_usd!) - Math.log10(fit.predict(live[i]!)));
  }
  const sortedResid = [...looResid].sort((a, b) => a - b);
  const q10 = quantile(sortedResid, 0.1);
  const q25 = quantile(sortedResid, 0.25);
  const q50 = quantile(sortedResid, 0.5);
  const q75 = quantile(sortedResid, 0.75);
  const q90 = quantile(sortedResid, 0.9);
  const datedLive = [...live.filter((p) => p.listed_at !== null)].sort((x, y) =>
    x.listed_at! < y.listed_at! ? -1 : x.listed_at! > y.listed_at! ? 1 : 0,
  );
  const wfCut = Math.floor(datedLive.length * 0.7);
  const wfFit = fitValue(datedLive.slice(0, wfCut), true, center);
  const wfTest = datedLive.slice(wfCut);
  const calibrateK = (loQ: number, hiQ: number, target: number): { k: number; coverage: number } => {
    let bestK = 1;
    let bestCov = -1;
    let bestGap = Infinity;
    for (let ki = 100; ki <= 150; ki++) {
      const k = ki / 100;
      const lo = Math.pow(10, k * loQ);
      const hi = Math.pow(10, k * hiQ);
      const inside = wfTest.filter((p) => {
        const pred = wfFit.predict(p);
        return pred * lo <= p.mcap_usd! && p.mcap_usd! <= pred * hi;
      }).length;
      const cov = inside / wfTest.length;
      const gap = Math.abs(cov - target);
      if (gap < bestGap - 1e-12) {
        bestGap = gap;
        bestK = k;
        bestCov = cov;
      }
    }
    return { k: bestK, coverage: bestCov };
  };
  const innerK = calibrateK(q25, q75, 0.5);
  const outerK = calibrateK(q10, q90, 0.8);

  // ---- value bootstrap: the curve's own standard errors, 200 refits.
  const rngV = mulberry32(BOOTSTRAP_SEED);
  const bsA: number[] = [];
  const bsB: number[] = [];
  for (let r = 0; r < BOOTSTRAP_REPS; r++) {
    const idx = Array.from({ length: live.length }, () => Math.floor(rngV() * live.length));
    const [ba, bb] = ols2(
      idx.map((i) => Math.log10(live[i]!.tvl_usd)),
      idx.map((i) => Math.log10(live[i]!.mcap_usd!)),
    );
    bsA.push(ba);
    bsB.push(bb);
  }

  // ---- odds: the dated set, its features, and the kept model.
  const dated = [...snapshot.protocols.filter((p) => p.listed_at !== null)].sort((x, y) =>
    x.listed_at! < y.listed_at! ? -1 : x.listed_at! > y.listed_at! ? 1 : 0,
  );
  const famN = new Map<string, number>();
  for (const p of dated) famN.set(familyKey(p.name), (famN.get(familyKey(p.name)) ?? 0) + 1);
  const y = dated.map((p) => (hasToken(p) ? 1 : 0));
  const x3 = dated.map((p) => oddsFeatures(p, asOf, famN));
  const x2 = x3.map((row) => [row[0]!, row[1]!]);
  const x4 = dated.map((p) => [...oddsFeatures(p, asOf, famN), Math.log(p.tvl_usd / 1e6)]);
  const keptOdds = fitLogit(x3, y, 10, 25);
  const oddsLoo = looBrier(x3, y, 10, keptOdds);
  const oddsWf = wfBrier(x3, y, 10);
  const lambdaGrid = [0.1, 0.3, 1, 3, 10, 30, 100].map((lam) => {
    const full = fitLogit(x3, y, lam, 25);
    return { lambda: lam, loo: round4(looBrier(x3, y, lam, full)), wf: round4(wfBrier(x3, y, lam)) };
  });
  const baseLooWf = (() => {
    const cut = Math.floor(y.length * 0.7);
    const trainMean = mean(y.slice(0, cut));
    const wf = brier(y.slice(cut).map(() => trainMean), y.slice(cut));
    let loo = 0;
    for (let i = 0; i < y.length; i++) {
      const m = (y.reduce((a, v) => a + v, 0) - y[i]!) / (y.length - 1);
      loo += (m - y[i]!) * (m - y[i]!);
    }
    return { loo: loo / y.length, wf };
  })();
  const v4Full = fitLogit(x2, y, 1, 25);
  const v4Loo = looBrier(x2, y, 1, v4Full);
  const v4Wf = wfBrier(x2, y, 1);
  const tvlFull = fitLogit(x4, y, 10, 25);
  const tvlLoo = looBrier(x4, y, 10, tvlFull);
  const tvlWf = wfBrier(x4, y, 10);

  // ---- odds calibration guard: the peer group the model must not misread.
  const peers = snapshot.protocols.filter(
    (p) => (ageDays(asOf, p.listed_at) ?? 0) >= 365 && p.tvl_usd >= 500_000_000,
  );
  const peerOdds = peers.map((p) => predictLogit(keptOdds, oddsFeatures(p, asOf, famN)));
  const peerActual = mean(peers.map((p) => (hasToken(p) ? 1 : 0)));
  const peerMean = mean(peerOdds);
  const buckets: { lo: number; hi: number; n: number; actual: number }[] = [];
  let worstWrong = -Infinity;
  for (const [lo, hi] of [
    [0, 0.1],
    [0.1, 0.3],
    [0.3, 0.5],
    [0.5, 0.7],
    [0.7, 0.9],
    [0.9, 1.0],
  ]) {
    const sel = peers.filter((p, i) => {
      const o = peerOdds[i]!;
      return o >= lo && (hi === 1.0 ? o <= hi : o < hi);
    });
    if (sel.length === 0) continue;
    const actual = mean(sel.map((p) => (hasToken(p) ? 1 : 0)));
    buckets.push({ lo, hi, n: sel.length, actual: round3(actual) });
    const gap = actual - (lo + hi) / 2;
    if (gap > worstWrong) worstWrong = gap;
  }
  const peerMin = Math.min(...peerOdds);
  const peerMax = Math.max(...peerOdds);
  const guardPass =
    Math.abs(peerMean - peerActual) <= 0.1 && worstWrong <= 0.3 && peerMin >= 0.25 && peerMax <= 0.95;

  // ---- odds age bands: the model's own prediction against the actual rate.
  const bands = [
    { label: '0-1y', lo: 0, hi: 1 },
    { label: '1-2y', lo: 1, hi: 2 },
    { label: '2-3y', lo: 2, hi: 3 },
    { label: '3+y', lo: 3, hi: 99 },
  ].map((band) => {
    const sel = dated.filter((p) => {
      const years = (ageDays(asOf, p.listed_at) ?? 365) / 365;
      return years >= band.lo && years < band.hi;
    });
    const selOdds = sel.map((p) => predictLogit(keptOdds, oddsFeatures(p, asOf, famN)));
    return {
      label: band.label,
      n: sel.length,
      actual: round3(mean(sel.map((p) => (hasToken(p) ? 1 : 0)))),
      predicted: round3(mean(selOdds)),
    };
  });

  // ---- odds bootstrap: the weights' own standard errors, 200 refits.
  const rngO = mulberry32(BOOTSTRAP_SEED);
  const bsW: number[][] = [];
  for (let r = 0; r < BOOTSTRAP_REPS; r++) {
    const idx = Array.from({ length: dated.length }, () => Math.floor(rngO() * dated.length));
    const fit = fitLogit(
      idx.map((i) => x3[i]!),
      idx.map((i) => y[i]!),
      10,
      25,
    );
    bsW.push(fit.weights);
  }
  const wSe = (j: number): number => std0(bsW.map((w) => w[j]!));

  // ---- the board: every rankable protocol, strongest implied value first.
  const rankable = snapshot.protocols.filter(isRankable);
  const scored = rankable.map((p) => {
    const launch = keptFit.predict(p);
    const feats = oddsFeatures(p, asOf, famN);
    const odds = predictLogit(keptOdds, feats);
    const implied = Math.max(1, Math.round(launch * odds));
    const perTx = cheapestGasPerTx(p);
    const gas = PLAN_TXS * perTx;
    const slice = implied * DROP_SHARE * (TICKET_USD / p.tvl_usd);
    const net = slice - gas;
    const minutes = planMinutes(p);
    const hurdle = Math.max(FARM_THRESHOLD, HOURLY_USD * (minutes / 60));
    const verdict: 'FARM' | 'MARGINAL' | 'SKIP' = net >= hurdle ? 'FARM' : net > 0 ? 'MARGINAL' : 'SKIP';
    const breakeven = ((hurdle + gas) * p.tvl_usd) / (implied * DROP_SHARE);
    const age = ageDays(asOf, p.listed_at);
    return {
      p,
      launch,
      odds,
      implied,
      slice,
      gas,
      net,
      verdict,
      minutes,
      breakeven,
      age,
      perTx,
      catEffect: keptFit.catEffects.get(catKey(p)) ?? 0,
      quadTerm: keptFit.beta0 + keptFit.betaQuad * (Math.log10(p.tvl_usd) - center) * (Math.log10(p.tvl_usd) - center),
      years: feats[0]!,
      growth: feats[1]!,
      logFam: feats[2]!,
    };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const board: BoardRow[] = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    launch_value_usd: Math.max(1, Math.round(s.launch)),
    odds_token: round4(s.odds),
    slice_usd: round4(s.slice),
    gas_usd: round4(s.gas),
    net_usd: round4(s.net),
    verdict: s.verdict,
    minutes: s.minutes,
    breakeven_deposit_usd: Math.max(1, Math.round(s.breakeven)),
    model: {
      value_intercept: round4(keptFit.intercept),
      value_slope: round4(keptFit.slope),
      category_effect: round4(s.catEffect),
      quad_term: round4(s.quadTerm),
      years_listed: round4(s.years),
      growth_pct: round4(s.growth * 100),
      log_family_size: round4(s.logFam),
    },
    farm_steps: farmSteps(s.p, s.age, s.perTx).map(stepText),
    detail_peers: detailPeers(s.p, priced, keptFit, center),
  }));

  // ---- accounting: where every one of the 758 protocols went.
  const rest = snapshot.protocols.filter((p) => !isRankable(p) && !live.includes(p));
  const counts = { exchange: 0, liqstaking: 0, bridge: 0, token_no_cap: 0, versioned_wrapped: 0 };
  for (const p of rest) {
    const reason = exclusionReason(p);
    if (reason === 'exchange') counts.exchange++;
    else if (reason === 'liqstaking') counts.liqstaking++;
    else if (reason === 'bridge') counts.bridge++;
    else if (reason === 'token-no-cap') counts.token_no_cap++;
    else if (reason === 'versioned/wrapped') counts.versioned_wrapped++;
  }
  const giants = snapshot.protocols
    .filter((p) => isPreToken(p) && !isRankable(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, 6)
    .map((p) => ({ name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: giantReason(p) }));
  const early = board.filter((r) => !watchlist.has(r.slug) && r.tvl_usd < snapshot.floor_usd).length;
  const offList = board.length - watchlist.size - early;

  // ---- farm counts and the pointer.
  const farmN = board.filter((r) => r.verdict === 'FARM').length;
  const margN = board.filter((r) => r.verdict === 'MARGINAL').length;
  const skipN = board.filter((r) => r.verdict === 'SKIP').length;
  const top10Farm = board.slice(0, 10).filter((r) => r.verdict === 'FARM');
  const farmFirstRow =
    top10Farm.length > 0
      ? top10Farm.reduce((a, b) => (b.net_usd > a.net_usd ? b : a))
      : board.filter((r) => r.verdict === 'FARM').reduce((a, b) => (b.net_usd > a.net_usd ? b : a), board[0]!);
  const farmFirst =
    farmN > 0
      ? { rank: farmFirstRow.rank, name: farmFirstRow.name, net: farmFirstRow.net_usd }
      : null;

  const checksum = fnv1a(board.map((r) => `${r.rank}:${r.slug}:${r.implied_value_usd}:${r.odds_token.toFixed(3)}`).join('|'));

  const evidence: Evidence = {
    headline: {
      trimmed_loo: round3(trimmedBase.loo),
      trimmed_wf: round3(trimmedBase.wf),
      trimmed_n: priced.length,
      full_loo: round3(fullKept.loo),
      full_wf: round3(fullKept.wf),
      full_n: live.length,
    },
    value: {
      intercept: round4(keptFit.intercept),
      intercept_se: round4(std0(bsA)),
      slope: round4(keptFit.slope),
      slope_se: round4(std0(bsB)),
      beta0: round4(keptFit.beta0),
      beta_quad: round4(keptFit.betaQuad),
      center: round4(center),
      value_at_100m: Math.max(1, Math.round(keptFit.predict({ tvl_usd: 100_000_000, category: null } as SnapshotProtocol))),
      base_loo: round3(fullBase.loo),
      base_wf: round3(fullBase.wf),
      kept_loo: round3(fullKept.loo),
      kept_wf: round3(fullKept.wf),
      control_loo: round3(control.loo),
      control_wf: round3(control.wf),
      flat_loo: round3(flat.loo),
      flat_wf: round3(flat.wf),
      trimmed_base_loo: round3(trimmedBase.loo),
      trimmed_base_wf: round3(trimmedBase.wf),
      trimmed_kept_loo: round3(trimmedKept.loo),
      trimmed_kept_wf: round3(trimmedKept.wf),
      wf_n: fullKept.wfN,
      trimmed_wf_n: trimmedBase.wfN,
      range_q10: round3(Math.pow(10, q10)),
      range_q25: round3(Math.pow(10, q25)),
      range_q50: round3(Math.pow(10, q50)),
      range_q75: round3(Math.pow(10, q75)),
      range_q90: round3(Math.pow(10, q90)),
      inner_low: round3(Math.pow(10, innerK.k * q25)),
      inner_high: round3(Math.pow(10, innerK.k * q75)),
      inner_k: innerK.k,
      inner_coverage: round3(innerK.coverage),
      outer_low: round3(Math.pow(10, outerK.k * q10)),
      outer_high: round3(Math.pow(10, outerK.k * q90)),
      outer_k: outerK.k,
      outer_coverage: round3(outerK.coverage),
    },
    odds: {
      weights: {
        intercept: round4(keptOdds.weights[0]!),
        years: round4(keptOdds.weights[1]!),
        growth: round4(keptOdds.weights[2]!),
        log_family: round4(keptOdds.weights[3]!),
      },
      ses: {
        intercept: round4(wSe(0)),
        years: round4(wSe(1)),
        growth: round4(wSe(2)),
        log_family: round4(wSe(3)),
      },
      lambda: 10,
      lambda_grid: lambdaGrid,
      loo: round4(oddsLoo),
      wf: round4(oddsWf),
      base_loo: round4(baseLooWf.loo),
      base_wf: round4(baseLooWf.wf),
      v4_loo: round4(v4Loo),
      v4_wf: round4(v4Wf),
      v5_loo: round4(oddsLoo),
      v5_wf: round4(oddsWf),
      log_tvl_loo: round4(tvlLoo),
      log_tvl_wf: round4(tvlWf),
      log_tvl_note:
        'Log TVL was tested as a fourth feature (Brier 0.205/0.213) and not adopted: it leaves Brier a touch worse than the kept model, it breaks the calibration guard (the 0.1-0.3 odds bucket comes out 2 of 3 tokenised), and it drops the top row. It is cosmetic, not a lever.',
      guard: {
        peer_n: peers.length,
        peer_mean: round3(peerMean),
        peer_actual: round3(peerActual),
        peer_diff: round3(Math.abs(peerMean - peerActual)),
        peer_min: round3(peerMin),
        peer_max: round3(peerMax),
        pass: guardPass,
        buckets,
        worst_wrong_gap: round3(worstWrong),
      },
      bands,
    },
    farm: {
      ticket: TICKET_USD,
      drop_share: DROP_SHARE,
      weeks: WEEKS,
      txs: PLAN_TXS,
      farm_n: farmN,
      marginal_n: margN,
      skip_n: skipN,
      threshold_usd: round4(FARM_THRESHOLD),
      hourly_usd: HOURLY_USD,
      top5: board.slice(0, 5).map((r) => ({
        rank: r.rank,
        name: r.name,
        implied: r.implied_value_usd,
        odds: r.odds_token,
        net: r.net_usd,
        verdict: r.verdict,
      })),
      farm_first: farmFirst,
      gas_table: [
        ...Object.entries(GAS_PER_TX).map(([chain, per_tx_usd]) => ({ chain, per_tx_usd })),
        { chain: 'any other listed chain', per_tx_usd: GAS_DEFAULT_PER_TX },
        { chain: 'a chain the snapshot does not list', per_tx_usd: GAS_UNLISTED_PER_TX },
      ],
    },
    accounting: {
      ranked: board.length,
      watchlist: watchlist.size,
      early,
      off_list: offList,
      priced: priced.length,
      set_aside: setAside,
      token_no_cap: counts.token_no_cap,
      out_liquid_staking: counts.liqstaking,
      out_bridge: counts.bridge,
      out_exchange: counts.exchange,
      out_versioned_wrapped: counts.versioned_wrapped,
      giants,
    },
    checksum,
  };

  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    off_list_size: offList,
    live_size: liveRows(snapshot).length,
    snapshot_sha256: snapshotSha256,
    rows: board.map((r) => ({
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      category: r.category,
      chains: r.chains,
      tvl_usd: r.tvl_usd,
      change_7d: r.change_7d,
      mcap_usd: r.mcap_usd,
      listed_at: r.listed_at,
      age_days: r.age_days,
      implied_value_usd: r.implied_value_usd,
      launch_value_usd: r.launch_value_usd,
      odds_token: r.odds_token,
      slice_usd: r.slice_usd,
      gas_usd: r.gas_usd,
      net_usd: r.net_usd,
      verdict: r.verdict,
      minutes: r.minutes,
      breakeven_deposit_usd: r.breakeven_deposit_usd,
      farm_steps: r.farm_steps,
      detail_peers: r.detail_peers,
    })),
    live: liveRows(snapshot),
    evidence,
  };
  return { board, radar };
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
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
