/*
 * BRAKES · position size, stop and take‑profit.
 * The size is calculated from the 20‑period ATR so that each trade risks the same
 * share of capital (2 % of equity).  The stop‑loss is 1.5 × ATR below the entry
 * and the take‑profit is 2 × ATR above the entry.  If the daily loss limit has
 * been reached the function returns a size of 0 so that no new trade is placed.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

/**
 * Calculate the 20‑period ATR from the most recent candles.
 * ATR is the average of the true‑range of each candle.
 */
function atr20(candles: Snapshot["candles"]): number {
  const len = candles.length;
  if (len < 20) return 0;
  let sum = 0;
  for (let i = len - 20; i < len; i++) {
    const c = candles[i];
    const tr = Math.max(c.h - c.l, Math.abs(c.h - candles[i - 1].c), Math.abs(c.l - candles[i - 1].c));
    sum += tr;
  }
  return sum / 20;
}

/**
 * Size and stops for a trade.
 * @param snap   the market snapshot
 * @param sig    the signal (bias and other info)
 * @param dailyLossRemaining  how many dollars of loss are still allowed for the day
 * @returns      size, stop and take values
 */
export function sizeAndStops(
  snap: Snapshot,
  sig: Signal,
  dailyLossRemaining: number = Infinity,
): { size: number; stop: number; take: number } {
  const last = snap.candles[snap.candles.length - 1].c;
  const dir = sig.bias === "long" ? 1 : -1;

  // if we have already hit the daily loss limit, do not trade
  if (dailyLossRemaining <= 0) {
    return { size: 0, stop: 0, take: 0 };
  }

  const atr = atr20(snap.candles);
  if (atr === 0) {
    return { size: 0, stop: 0, take: 0 };
  }

  // risk 2 % of equity per trade; assume equity is 100 tUSDC for simplicity
  const equity = 100;
  const riskShare = 0.02;
  const size = (equity * riskShare) / atr;

  const stop = last - 1.5 * atr * dir;
  const take = last + 2 * atr * dir;

  return { size, stop, take };
}
