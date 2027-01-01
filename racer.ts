/*
 * THE CAR · puts the parts together: pit strategy → engine → brakes.
 * You rarely need to change this file: upgrade the parts instead.
 */
import { regimeOf } from "./regime.js";
import { signal } from "./signal.js";
import { sizeAndStops } from "./risk.js";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Snapshot = { asset: string; interval: string; candles: Candle[]; funding?: number; openInterest?: number };
export type Decision = { action: "long" | "short" | "flat"; size: number; stop: number | null; take: number | null; reason: string; hold?: boolean };

/** the Arena sends the snapshot as JSON inside the task text */
export function parseSnapshot(text: string): Snapshot {
  const start = text.indexOf("{");
  const s = JSON.parse(start >= 0 ? text.slice(start) : text) as Partial<Snapshot> & { closes?: number[] };
  const candles = s.candles ?? (s.closes ?? []).map((c, i) => ({ t: i, o: c, h: c, l: c, c, v: 0 }));
  return { asset: String(s.asset ?? "BTC"), interval: String(s.interval ?? "4h"), candles, funding: s.funding, openInterest: s.openInterest };
}

export async function decide(snap: Snapshot): Promise<Decision> {
  const flat=(reason: string,hold=false):Decision=>({action:"flat",size:0,stop:null,take:null,reason,hold});
  if (snap.candles.length < 30 || snap.candles.some((c,i)=>
      ![c.t,c.o,c.h,c.l,c.c,c.v].every(Number.isFinite) ||
      c.l<=0 || c.l>Math.min(c.o,c.c) || c.h<Math.max(c.o,c.c) || c.v<0 ||
      (i>0 && c.t<=snap.candles[i-1].t)))
    return flat("Insufficient or invalid candle data; keep existing target.",true);
  const regime = regimeOf(snap);
  const sig = signal(snap, regime);
  if (sig.bias === "flat") return flat(sig.reason);
  const risk = sizeAndStops(snap,sig);
  if (!(risk.size>0) || ![risk.size,risk.stop,risk.take].every(Number.isFinite))
    return flat("Invalid risk calculation; keep existing target.",true);
  return { action:sig.bias,...risk,reason:`${sig.reason} (regime: ${regime})` };
}

/** Signed target; null means data unavailable, not a deliberate exit. */
export function targetForDecision(d: Decision, _held?: number): number|null {
  if (d.hold) return null;
  if (d.action==="flat") return 0;
  if (!Number.isFinite(d.size)||d.size<0) return null;
  return Math.round(Math.min(1,d.size)*100)/100*(d.action==="long"?1:-1);
}
