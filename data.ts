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
  return rows.filter(x=>interval!=="4h" || x.t+14_400_000<=endTime)
    .map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }))
    .sort((a,b)=>a.t-b.t);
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
  return { funding:Number(funding), openInterest:Number(openInterest) };
}

/** build a full snapshot including candles, funding and open interest */
export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const recentCandles = await candles(asset, interval, 20);
  const candlesSlice = recentCandles.slice(-60);
  if(candlesSlice.length<30 || candlesSlice.some((c,i)=>
    ![c.t,c.o,c.h,c.l,c.c,c.v].every(Number.isFinite) || c.l<=0 ||
    c.l>Math.min(c.o,c.c) || c.h<Math.max(c.o,c.c) || c.v<0 ||
    (interval==="4h" && i>0 && c.t-candlesSlice[i-1].t!==14_400_000)))
    throw new Error("Invalid or incomplete market history; keep existing target.");
  if(interval==="4h" && Date.now()-candlesSlice.at(-1)!.t>=2*14_400_000+60_000)
    throw new Error("Stale 4h candle history; keep existing target.");
  const { funding, openInterest } = await fetchFundingAndOi(asset);
  return { asset, interval, candles: candlesSlice, funding, openInterest };
}
