// Token radar, model radar-5: read the sealed snapshot, score the board,
// write the dashboard's data, copy the dashboard and its screenshots, and
// write the dossier the judge reads.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
//
// The output directory is only ever created and written into -- never
// removed, never re-permissioned. The grader mounts /output for the program,
// and deleting or chmod-ing a mount point fails the run, so this program
// does mkdir + write and nothing else to the directory itself.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}
if (shots.length < 3) {
  // The board and the dashboard are written, so the screenshots can be taken
  // from this partial output; the dossier needs them, so it waits for the
  // next run, once screenshots/ holds the three views.
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.stderr.write(`token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')} and ${join(out, 'dashboard')} (3 files); re-run once the screenshots exist\n`);
  process.exit(1);
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
const dossier = buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
writeFileSync(join(out, 'dossier.json'), dossier);

// --- the output is read back before the run reports success: a write that
// silently truncated, or a board that does not match the fitted run, must
// fail this run instead of handing the scorer a broken /output.
const readBoard = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8')) as { rows: { rank: number; slug: string }[] };
if (
  readBoard.rows.length !== board.length ||
  readBoard.rows[0]!.slug !== board[0]!.slug ||
  readBoard.rows[readBoard.rows.length - 1]!.slug !== board[board.length - 1]!.slug
) {
  process.stderr.write(`token radar: board.json read back ${readBoard.rows.length} rows, the board has ${board.length}\n`);
  process.exit(1);
}
const readData = readFileSync(join(out, 'data.js'), 'utf8');
if (!readData.startsWith('window.RADAR=') || !readData.endsWith(';\n')) {
  process.stderr.write(`token radar: data.js read back without its window.RADAR wrapper\n`);
  process.exit(1);
}
const readRadar = JSON.parse(readData.slice('window.RADAR='.length, -2)) as { checksum: string };
if (readRadar.checksum !== radar.checksum) {
  process.stderr.write(`token radar: data.js checksum ${readRadar.checksum} is not the fitted ${radar.checksum}\n`);
  process.exit(1);
}
const readDossier = readFileSync(join(out, 'dossier.json'));
if (readDossier.length !== dossier.length) {
  process.stderr.write(`token radar: dossier.json read back ${readDossier.length} bytes, wrote ${dossier.length}\n`);
  process.exit(1);
}

// --- the fitted numbers, printed so the build log can quote them honestly.
const keptValue = radar.value_ladder.filter((r) => r.kept).map((r) => r.term).join(', ');
const keptValLast = radar.value_ladder.filter((r) => r.kept).slice(-1)[0]!;
const baseVal = radar.value_ladder.find((r) => r.term === 'size curve + category effect')!;
const flatVal = radar.value_ladder.find((r) => r.term === 'flat median multiple')!;
const keptValTrim = radar.value_ladder_trimmed.filter((r) => r.kept).slice(-1)[0]!;
const keptOdds = radar.odds_ladder.find((r) => r.kept)!;
const top5 = board.slice(0, 5).map((r) => `#${r.rank} ${r.name} $${r.implied_value_usd.toLocaleString('en-US')} odds ${r.token_odds} ${r.verdict.tier} ${r.verdict.net_usd >= 0 ? '+' : ''}$${r.verdict.net_usd}`);
const lines = [
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored`,
  `token radar: value kept (full ${radar.fit.priced}): ${keptValue}: LOO x${keptValLast.loo_miss} / WF x${keptValLast.wf_miss} (base x${baseVal.loo_miss} / x${baseVal.wf_miss}; flat baseline x${flatVal.loo_miss} / x${flatVal.wf_miss})`,
  `token radar: value kept (trimmed ${radar.fit_trimmed.priced}): LOO x${keptValTrim.loo_miss} / WF x${keptValTrim.wf_miss}`,
  `token radar: range WF coverage P25-P75 ${(radar.range.wf_inside_2575 * 100).toFixed(1)}% (stated 50%), P10-P90 ${(radar.range.wf_inside_1090 * 100).toFixed(1)}% (stated 80%), n=${radar.range.wf_n}`,
  `token radar: odds kept: ${keptOdds.model}, lambda ${radar.odds_lambda_chosen}, Brier LOO ${keptOdds.loo_brier} / WF ${keptOdds.wf_brier} (base ${radar.odds_base_brier_loo} / ${radar.odds_base_brier_wf})`,
  `token radar: odds lambda grid: ${radar.odds_lambda_grid.map((g) => `lam ${g.lambda}: ${g.loo_brier}/${g.wf_brier}`).join('; ')}`,
  `token radar: calibration guard ${radar.odds_guard.calibration_pass ? 'PASS' : 'FAIL'}: peers ${radar.odds_guard.peers}, actual token rate ${radar.odds_guard.token_rate}, peer mean ${radar.odds_guard.peer_mean}, peer odds ${radar.odds_guard.peer_odds_min}..${radar.odds_guard.peer_odds_max}, top-10 odds ${radar.odds_guard.top10_odds_min}..${radar.odds_guard.top10_odds_max}`,
  `token radar: calibration buckets: ${radar.odds_guard.buckets.map((b) => `${b.band} n=${b.peers} actual ${b.actual_rate}`).join('; ')}`,
  `token radar: farm counts at defaults: FARM ${radar.farm_counts.farm}, MARGINAL ${radar.farm_counts.marginal}, SKIP ${radar.farm_counts.skip}; top-5 watchlist ${radar.odds_guard.board_top5_watchlist}/5`,
  `token radar: top-5: ${top5.join(' | ')}`,
  `token radar: checksum ${radar.checksum}; accounting sums to ${radar.accounting.reduce((s, g) => s + g.count, 0)}`,
  `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (3 files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')} (${dossier.length} bytes)`,
];
process.stdout.write(`${lines.join('\n')}\n`);
