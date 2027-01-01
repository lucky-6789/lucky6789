/* Position target in multiples of equity, not coin quantity.
 * 0.20x base at 1.2% ATR / price and neutral conviction.
 * Stop/take are advisory; the current Arena target API sends neither.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

export const BASE_TARGET = 0.20;
export const MAX_TARGET = 1.00;

function atr20(candles: Snapshot["candles"]): number {
  if (candles.length < 21) return 0;
  let sum = 0;
  for (let i = candles.length - 20; i < candles.length; i++) {
    const c = candles[i], p = candles[i-1];
    sum += Math.max(c.h-c.l, Math.abs(c.h-p.c), Math.abs(c.l-p.c));
  }
  return sum/20;
}

export function sizeAndStops(snap: Snapshot, sig: Signal, dailyLossRemaining = Infinity):
  { size: number; stop: number; take: number } {
  const empty = {size:0,stop:0,take:0};
  if (sig.bias === "flat" || dailyLossRemaining <= 0 ||
      !Number.isFinite(sig.strength) || snap.candles.length < 21) return empty;
  const last = snap.candles.at(-1)!.c;
  const atr = atr20(snap.candles);
  if (!(last>0) || !(atr>0) || !Number.isFinite(atr)) return empty;
  const atrPct = atr / last;
  const strength = Math.max(0, Math.min(1,sig.strength));
  const conviction = 0.75 + 0.5*strength;
  const raw = BASE_TARGET * conviction * (0.012/atrPct);
  const size = Math.max(0, Math.min(MAX_TARGET, raw));
  const dir = sig.bias === "long" ? 1 : -1;
  return {size,stop:last-1.5*atr*dir,take:last+2*atr*dir};
}
