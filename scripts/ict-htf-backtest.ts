import { readFileSync, writeFileSync } from "node:fs";
import { buildEquityCurve, buyAndHoldCurve, computeStats, simulateTrades } from "../src/backtest/engine.js";
import { computePeriodBias, monthKeyFn, weekKeyFn } from "../src/backtest/htfIct.js";
import { buildMonthlyBiasWeeklyObSignals, buildWeeklyBiasDailyOteSignals } from "../src/backtest/htfStrategies.js";
import { resampleToMonthly, resampleToWeekly } from "../src/backtest/resample.js";
import type { Bar, Trade } from "../src/backtest/types.js";

function loadBars(path: string): Bar[] {
  return (JSON.parse(readFileSync(path, "utf-8")) as Bar[]).sort((a, b) => a.t - b.t);
}

function avgHoldingDays(dailyBars: Bar[], trades: Trade[]): number {
  if (trades.length === 0) return NaN;
  const totalDays = trades.reduce((sum, t) => {
    const entryT = dailyBars[t.barIndex]!.t;
    const exitT = dailyBars[t.exitBarIndex]!.t;
    return sum + (exitT - entryT) / 86400;
  }, 0);
  return totalDays / trades.length;
}

function report(label: string, dailyBars: Bar[], trades: Trade[]) {
  const equityCurve = buildEquityCurve(dailyBars, trades);
  const stats = computeStats(trades, equityCurve);
  const avgDays = avgHoldingDays(dailyBars, trades);
  console.log("-".repeat(100));
  console.log(label);
  console.log("-".repeat(100));
  console.log(
    `Trades: ${stats.totalTrades}  Win rate: ${(stats.winRate * 100).toFixed(1)}%  Avg R: ${stats.avgR.toFixed(2)}  Total R: ${stats.totalR.toFixed(1)}  Max DD: ${stats.maxDrawdownPct.toFixed(1)}%  Final equity (100 start): ${stats.finalEquity.toFixed(1)}  Avg holding: ${avgDays.toFixed(0)} calendar days`,
  );
  const longs = trades.filter((t) => t.direction === "long");
  const shorts = trades.filter((t) => t.direction === "short");
  const longWins = longs.filter((t) => t.rMultiple > 0).length;
  const shortWins = shorts.filter((t) => t.rMultiple > 0).length;
  console.log(
    `  By direction -- long: n=${longs.length} winRate=${longs.length ? ((longWins / longs.length) * 100).toFixed(1) : "NA"}%  short: n=${shorts.length} winRate=${shorts.length ? ((shortWins / shorts.length) * 100).toFixed(1) : "NA"}%`,
  );
  return {
    stats,
    avgHoldingDays: avgDays,
    byDirection: {
      long: { n: longs.length, winRate: longs.length ? longWins / longs.length : null, totalR: longs.reduce((s, t) => s + t.rMultiple, 0) },
      short: { n: shorts.length, winRate: shorts.length ? shortWins / shorts.length : null, totalR: shorts.reduce((s, t) => s + t.rMultiple, 0) },
    },
  };
}

function runInstrument(symbol: string, dataPath: string) {
  const daily = loadBars(dataPath);
  const weekly = resampleToWeekly(daily);
  const monthly = resampleToMonthly(daily);

  console.log("=".repeat(100));
  console.log(`INSTRUMENT: ${symbol}`);
  console.log("=".repeat(100));
  console.log(`${symbol}: ${daily.length} daily bars, ${weekly.length} weekly bars, ${monthly.length} monthly bars`);
  console.log(`Range: ${new Date(daily[0]!.t * 1000).toISOString().slice(0, 10)} to ${new Date(daily[daily.length - 1]!.t * 1000).toISOString().slice(0, 10)}\n`);

  const monthlyBiasPerWeeklyBar = computePeriodBias(weekly, monthKeyFn, 4);
  const weeklyBiasPerDailyBar = computePeriodBias(daily, weekKeyFn, 5);

  const biasCoverageMonthly = monthlyBiasPerWeeklyBar.filter((b) => b !== null).length;
  const biasCoverageWeekly = weeklyBiasPerDailyBar.filter((b) => b !== null).length;
  console.log(`Monthly bias set on ${biasCoverageMonthly}/${weekly.length} weekly bars (${((biasCoverageMonthly / weekly.length) * 100).toFixed(0)}%)`);
  console.log(`Weekly bias set on ${biasCoverageWeekly}/${daily.length} daily bars (${((biasCoverageWeekly / daily.length) * 100).toFixed(0)}%)\n`);

  const sigA = buildMonthlyBiasWeeklyObSignals(daily, weekly, monthlyBiasPerWeeklyBar, { weeklyPivotConfirm: 3, fallbackTargetR: 3 });
  const tradesA = simulateTrades(daily, sigA);
  const resultA = report(`${symbol} STRATEGY A: Monthly bias + Weekly Order Block entry (daily resolution)`, daily, tradesA);

  console.log(`${symbol} fixed-R variants (isolating entry edge from open-ended-target outlier risk):\n`);
  const fixedRResults = [1.5, 2, 3].map((fixedR) => {
    const sigFixed = buildMonthlyBiasWeeklyObSignals(daily, weekly, monthlyBiasPerWeeklyBar, {
      weeklyPivotConfirm: 3,
      fallbackTargetR: fixedR,
      disablePivotTarget: true,
    });
    const tradesFixed = simulateTrades(daily, sigFixed);
    const r = report(`${symbol} STRATEGY A (fixed ${fixedR}R target only)`, daily, tradesFixed);
    return { fixedR, trades: tradesFixed.length, winRate: r.stats.winRate, avgR: r.stats.avgR, totalR: r.stats.totalR, byDirection: r.byDirection };
  });
  console.log();

  const sigA2 = buildMonthlyBiasWeeklyObSignals(daily, weekly, monthlyBiasPerWeeklyBar, {
    weeklyPivotConfirm: 3,
    fallbackTargetR: 3,
    requireBprConfluence: true,
  });
  const tradesA2 = simulateTrades(daily, sigA2);
  const resultA2 = report(`${symbol} STRATEGY A2: Order Block + BPR confluence (Unicorn-style)`, daily, tradesA2);

  const sigB = buildWeeklyBiasDailyOteSignals(daily, weeklyBiasPerDailyBar, { dailyPivotConfirm: 3, targetR: 3 });
  const tradesB = simulateTrades(daily, sigB);
  const resultB = report(`${symbol} STRATEGY B: Weekly bias + Daily OTE entry (daily resolution)`, daily, tradesB);

  const bhCurve = buyAndHoldCurve(daily);
  const bhFinal = bhCurve[bhCurve.length - 1]!.equity;
  console.log(`${symbol} BENCHMARK: Buy-and-hold -- final equity (100 start): ${bhFinal.toFixed(1)}\n`);

  return {
    dataRange: { from: new Date(daily[0]!.t * 1000).toISOString().slice(0, 10), to: new Date(daily[daily.length - 1]!.t * 1000).toISOString().slice(0, 10) },
    bars: { daily: daily.length, weekly: weekly.length, monthly: monthly.length },
    strategyA: { ...resultA, trades: tradesA.length },
    strategyA_fixedRVariants: fixedRResults,
    strategyA2_bprConfluence: { ...resultA2, trades: tradesA2.length },
    strategyB: { ...resultB, trades: tradesB.length },
    buyAndHoldFinalEquity: bhFinal,
  };
}

const spyResults = runInstrument("SPY", "data/spy-1d.json");
const qqqResults = runInstrument("QQQ", "data/qqq-1d.json");

// Preserve any code-review notes already on file from prior cycles.
let priorNotes: unknown[] = [];
try {
  const prior = JSON.parse(readFileSync("data/ict-htf-backtest-results.json", "utf-8"));
  priorNotes = prior.codeReviewNotes ?? [];
} catch {
  priorNotes = [];
}

writeFileSync(
  "data/ict-htf-backtest-results.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      instruments: ["SPY", "QQQ"],
      caveat:
        "Two instruments now tested (SPY added first; QQQ added once the user upgraded their TradingView subscription, resolving the prior week-long data quota/connector-availability gap). Both are broad US equity index ETFs with a strong secular uptrend, so they don't yet stress-test the long-side-inflation confound the way a flat/range-bound instrument (EFA, EWJ) or a two-sided one (GLD, IWM) would -- those remain the next priority. Strategy B's trade counts remain small on both instruments, too small to draw firm conclusions. Strategy A/A2's open-ended 'nearest pivot' target concentrates most total R in a handful of outlier trades on SPY -- see fixedRVariants for the cleaner, non-outlier-dependent read on entry quality, and compare SPY vs QQQ's fixed-R win rates and long/short splits directly before concluding anything.",
      codeReviewNotes: priorNotes,
      SPY: spyResults,
      QQQ: qqqResults,
    },
    null,
    2,
  ),
);
console.log("Full results written to data/ict-htf-backtest-results.json");
