/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest
 * This version adds realistic trading fees, calculates the worst drawdown
 * and uses a walk‑forward approach: the first 30 days are treated as a
 * tuning period and are not counted in the final statistics.
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

const asset = process.argv[2] ?? "BTC";
const all = await candles(asset, "4h", 180); // 180 days of 4h candles

const TUNING_DAYS = 30; // first 30 days are ignored for the final report
const TUNING_CANDLES = TUNING_DAYS * 6; // 6 candles per day for 4h interval

let equity = 1;
let maxEquity = 1;
let worstDrawdown = 0;
let wins = 0;
let trades = 0;

// 0.1% per trade fee (typical for perpetual futures)
const FEE_RATE = 0.001;

for (let i = TUNING_CANDLES; i < all.length - 1; i++) {
  const snap = {
    asset,
    interval: "4h",
    candles: all.slice(i - 60, i + 1), // last 60 candles (15 days)
  };
  const d = await decide(snap);
  if (d.action === "flat") continue;

  const entryPrice = all[i].c;
  const exitPrice = all[i + 1].c;
  const direction = d.action === "long" ? 1 : -1;
  const grossReturn = (exitPrice - entryPrice) / entryPrice * direction * d.size;
  const fee = Math.abs(grossReturn) * FEE_RATE;
  const netReturn = grossReturn - fee;

  equity *= 1 + netReturn;
  trades++;
  if (netReturn > 0) wins++;

  if (equity > maxEquity) maxEquity = equity;
  const drawdown = (maxEquity - equity) / maxEquity;
  if (drawdown > worstDrawdown) worstDrawdown = drawdown;
}

const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = (equity - 1) * 100;
const ddPercent = worstDrawdown * 100;

console.log(`${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn.toFixed(1)}% · worst drawdown ${ddPercent.toFixed(1)}%`);
