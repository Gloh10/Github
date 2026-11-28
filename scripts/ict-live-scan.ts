import { readFileSync, writeFileSync } from "node:fs";
import { computePeriodBias, monthKeyFn, findOrderBlocks } from "../src/backtest/htfIct.js";
import { findFvgs } from "../src/backtest/fvg.js";
import { resampleToWeekly } from "../src/backtest/resample.js";
import type { Bar, Direction } from "../src/backtest/types.js";

// Backtested win rates by direction (fixed-R variants, SPY+QQQ, from
// data/ict-htf-backtest-results.json) -- used as the confidence basis for
// ranking live setups. These are ETF-level results, NOT independently
// validated per individual stock -- flagged explicitly in the output.
const BACKTESTED_WIN_RATE: Record<Direction, { low: number; high: number }> = {
  long: { low: 71, high: 94 },
  short: { low: 43, high: 67 },
};

interface LiveSetup {
  ticker: string;
  direction: Direction;
  status: "active-in-zone" | "approaching";
  obLow: number;
  obHigh: number;
  currentPrice: number;
  distancePct: number; // negative = price is below the zone, positive = above
  stopPrice: number;
  riskPct: number;
  monthlyBias: Direction;
  weeksSinceObFormed: number;
}

function loadBars(path: string): Bar[] {
  return (JSON.parse(readFileSync(path, "utf-8")) as Bar[]).sort((a, b) => a.t - b.t);
}

const TICKERS = ["vst", "ceg", "pltr", "msft", "aapl", "cls", "leu", "mp", "mrvl", "meta"];
const results: LiveSetup[] = [];
const noSetup: string[] = [];

for (const ticker of TICKERS) {
  const daily = loadBars(`data/live-scan/${ticker}-1d.json`);
  const weekly = resampleToWeekly(daily);
  const monthlyBiasPerWeeklyBar = computePeriodBias(weekly, monthKeyFn, 4);
  const weeklyFvgs = findFvgs(weekly);
  const weeklyObs = findOrderBlocks(weekly, weeklyFvgs);

  const currentBias = monthlyBiasPerWeeklyBar[monthlyBiasPerWeeklyBar.length - 1];
  const currentPrice = daily[daily.length - 1]!.c;

  if (currentBias === null) {
    noSetup.push(`${ticker.toUpperCase()}: no active monthly bias right now`);
    continue;
  }

  // Candidate OBs matching the current bias, not yet invalidated (price hasn't closed through the far side).
  const candidates = weeklyObs
    .map((ob) => ({ ob, direction: (ob.direction === "bullish" ? "long" : "short") as Direction }))
    .filter(({ direction }) => direction === currentBias)
    .filter(({ ob }) => {
      // not invalidated: no later weekly close beyond the OB's stop side
      const invalidated = weekly.some((wb, i) => {
        if (i <= ob.barIndex) return false;
        return ob.direction === "bullish" ? wb.c < ob.low : wb.c > ob.high;
      });
      return !invalidated;
    });

  if (candidates.length === 0) {
    noSetup.push(`${ticker.toUpperCase()}: monthly bias is ${currentBias}, but no live (un-invalidated) weekly order block found`);
    continue;
  }

  // Nearest OB to current price (by distance), among matching candidates.
  let best: { ob: (typeof candidates)[number]["ob"]; direction: Direction; dist: number } | null = null;
  for (const { ob, direction } of candidates) {
    const mid = (ob.high + ob.low) / 2;
    const dist = Math.abs(currentPrice - mid) / mid;
    if (!best || dist < best.dist) best = { ob, direction, dist };
  }
  const { ob, direction } = best!;

  const inZone = currentPrice <= ob.high && currentPrice >= ob.low;
  const distancePct = ((currentPrice - (ob.high + ob.low) / 2) / ((ob.high + ob.low) / 2)) * 100;
  const stopPrice = direction === "long" ? ob.low : ob.high;
  const riskPct = Math.abs((currentPrice - stopPrice) / currentPrice) * 100;
  const weeksSinceObFormed = weekly.length - 1 - ob.barIndex;

  results.push({
    ticker: ticker.toUpperCase(),
    direction,
    status: inZone ? "active-in-zone" : "approaching",
    obLow: ob.low,
    obHigh: ob.high,
    currentPrice,
    distancePct,
    stopPrice,
    riskPct,
    monthlyBias: currentBias,
    weeksSinceObFormed,
  });
}

// Rank: active-in-zone before approaching; within each, long before short (higher backtested win rate);
// within each direction, lower risk % first (tighter, more favorable setups).
results.sort((a, b) => {
  if (a.status !== b.status) return a.status === "active-in-zone" ? -1 : 1;
  if (a.direction !== b.direction) return a.direction === "long" ? -1 : 1;
  return a.riskPct - b.riskPct;
});

console.log("=".repeat(100));
console.log("LIVE ICT SETUP SCAN -- current monthly bias + weekly order block, as of today");
console.log("=".repeat(100));
console.log("Confidence is the BACKTESTED win rate for that DIRECTION on SPY/QQQ (fixed-R, not outlier-driven) --");
console.log("NOT an independently validated per-stock win rate. Long setups: 71-94%. Short setups: 43-67% (weak).\n");

for (const r of results) {
  const wr = BACKTESTED_WIN_RATE[r.direction];
  console.log(
    `${r.ticker.padEnd(6)} ${r.direction.toUpperCase().padEnd(5)} [${r.status}]  price=$${r.currentPrice.toFixed(2)}  zone=$${r.obLow.toFixed(2)}-$${r.obHigh.toFixed(2)} (${r.distancePct >= 0 ? "+" : ""}${r.distancePct.toFixed(1)}% from mid)  stop=$${r.stopPrice.toFixed(2)} (${r.riskPct.toFixed(1)}% risk)  backtested WR: ${wr.low}-${wr.high}%  OB formed ${r.weeksSinceObFormed}wk ago`,
  );
}

if (noSetup.length > 0) {
  console.log("\nNo live setup found this cycle:");
  for (const line of noSetup) console.log(`  ${line}`);
}

writeFileSync(
  "data/ict-live-scan-results.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      caveat:
        "Confidence tiers are the BACKTESTED win rate for that direction on SPY/QQQ only (see data/ict-htf-backtest-results.json) -- not independently validated per individual stock. GEV excluded this cycle (OHLC data issue, close-only data saved by mistake -- re-fetch properly next cycle).",
      setups: results,
      noSetup,
    },
    null,
    2,
  ),
);
console.log("\nFull results written to data/ict-live-scan-results.json");
