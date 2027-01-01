/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles, funding and open interest come from Hyperliquid's public API (no key needed).
 */
import type { Candle, Snapshot } from "./racer.js";

/** fetch recent candles for an asset */
export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime },
    }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/** fetch latest funding rate and open interest for an asset */
async function fetchFundingAndOi(asset: string): Promise<{ funding: number; openInterest: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`meta data answered ${r.status}`);
  const data = (await r.json()) as [
    { universe: { name: string }[] },
    { funding: number; openInterest: number }[]
  ];
  const universe = data[0].universe;
  const ctxs = data[1];
  const idx = universe.findIndex(u => u.name === asset);
  if (idx === -1) throw new Error(`asset ${asset} not found in meta response`);
  const { funding, openInterest } = ctxs[idx];
  return { funding, openInterest };
}

/** build a full snapshot including candles, funding and open interest */
export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const recentCandles = await candles(asset, interval, 20);
  const candlesSlice = recentCandles.slice(-60);
  const { funding, openInterest } = await fetchFundingAndOi(asset);
  return { asset, interval, candles: candlesSlice, funding, openInterest };
}
