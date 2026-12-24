/*
 * ENGINE · the signal: what makes your racer move.
 * Implements the strategy described by the member:
 *   • High‑volatility regime: 20‑period ATR > 2 % of price.
 *   • Momentum regime: 14‑period RSI rising above 60.
 *   • Low‑volatility regime: 20‑period ATR < 1 % of price.
 *   • Momentum regime: 14‑period RSI falling below 40.
 * When the bullish conditions are true the signal is a long bias, when the bearish
 * conditions are true the signal is a short bias, otherwise flat.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

/**
 * Produce a trading signal based on the current snapshot and the computed regime.
 * Returns a strong long or short signal when the appropriate conditions are met,
 * otherwise a flat signal with an explanation.
 */
export function signal(snap: Snapshot, regime: Regime): Signal {
  const lastClose = snap.candles[snap.candles.length - 1].c;

  // Bullish conditions
  const volBull = regime.atr !== undefined && regime.atr > 0.02 * lastClose;
  const rsiBull =
    regime.rsi !== undefined &&
    regime.rsi > 60 &&
    (regime.prevRsi === undefined || regime.rsi > regime.prevRsi);

  // Bearish conditions (newly added)
  const volBear = regime.atr !== undefined && regime.atr < 0.01 * lastClose;
  const rsiBear =
    regime.rsi !== undefined &&
    regime.rsi < 40 &&
    (regime.prevRsi === undefined || regime.rsi < regime.prevRsi);

  if (volBull && rsiBull) {
    return {
      bias: "long",
      strength: 1,
      reason: `High volatility (ATR ${regime.atr.toFixed(2)} > 2% of price) and RSI rising above 60 (${regime.rsi.toFixed(1)}).`,
    };
  }

  if (volBear && rsiBear) {
    return {
      bias: "short",
      strength: 1,
      reason: `Low volatility (ATR ${regime.atr.toFixed(2)} < 1% of price) and RSI falling below 40 (${regime.rsi.toFixed(1)}).`,
    };
  }

  // No clear edge – stay flat and explain which condition failed.
  const reasons: string[] = [];
  if (!volBull && !volBear) reasons.push(`ATR ${regime.atr?.toFixed(2) ?? "n/a"} not in bullish (>2%) or bearish (<1%) range for price ${lastClose.toFixed(2)}`);
  if (!rsiBull && !rsiBear) reasons.push(`RSI ${regime.rsi?.toFixed(1) ?? "n/a"} not in bullish (>60) or bearish (<40) zone`);
  return {
    bias: "flat",
    strength: 0,
    reason: `No clear edge: ${reasons.join("; ")}.`,
  };
}
