/*
 * PIT STRATEGY · what kind of market is this?
 * This file classifies a market snapshot as "trending", "ranging" or "volatile".
 * The classification is based on two simple indicators:
 *   • 20‑period ATR – the average true‑range of the last 20 candles.
 *   • 14‑period RSI – the relative strength index of the last 14 candles.
 * A market is considered *volatile* when the ATR is larger than 2 % of the
 * current price **and** the RSI is rising above 60.  If the RSI is above 70
 * (or below 30) the market is considered *trending*.  All other cases are
 * treated as *ranging*.
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/**
 * Calculate the simple ATR over the last `period` candles.
 * The true‑range of a candle is the maximum of:
 *   • current high – current low
 *   • current high – previous close
 *   • previous close – current low
 */
function atr(candles: Snapshot["candles"], period = 20): number {
  if (candles.length < period) return 0;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    const tr = Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(p.c - c.l));
    trs.push(tr);
  }
  const recent = trs.slice(-period);
  const sum = recent.reduce((a, b) => a + b, 0);
  return sum / recent.length;
}

/**
 * Calculate the 14‑period RSI.  Returns a value between 0 and 100.
 */
function rsi(candles: Snapshot["candles"], period = 14): number {
  if (candles.length < period + 1) return 50; // neutral when insufficient data
  const gains: number[] = [];
  const losses: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const change = candles[i].c - candles[i - 1].c;
    if (change > 0) gains.push(change);
    else losses.push(-change);
  }
  const recentGains = gains.slice(-period);
  const recentLosses = losses.slice(-period);
  const avgGain = recentGains.reduce((a, b) => a + b, 0) / period;
  const avgLoss = recentLosses.reduce((a, b) => a + b, 0) / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function regimeOf(snap: Snapshot): Regime {
  const candles = snap.candles;
  if (candles.length < 20) return "unknown";

  const lastClose = candles[candles.length - 1].c;
  const atrVal = atr(candles, 20);
  const rsiVal = rsi(candles, 14);

  // Volatile: ATR > 2 % of price AND RSI rising above 60
  if (atrVal > 0.02 * lastClose && rsiVal > 60) return "volatile";

  // Trending: RSI high or low
  if (rsiVal > 70 || rsiVal < 30) return "trending";

  return "ranging";
}
