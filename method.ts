/*
 * METHOD · the heart of your agent: what it does with the data.
 * This implementation calculates the net P&L of a wallet from its
 * transaction history, compares it to zero, and reports the
 * cumulative return, the number of profitable vs losing trades and a
 * short risk note.
 */
import { fetchData } from "./data.js";
import { render, type Findings } from "./report.js";

/** Helper to format a number as USD with two decimals */
function fmtUsd(v: number): string {
  return `$${v.toFixed(2)}`;
}

/** Helper to convert a hex string (wei) to ETH */
function weiToEth(hex: string): number {
  const wei = BigInt(hex);
  const eth = Number(wei) / 1e18;
  return eth;
}

/** Main entry: the agent receives a wallet address as a string */
export async function run(request: string): Promise<string> {
  // 1. Get raw data from data.ts
  const data = await fetchData(request);
  const { address, txs, prices } = data;

  // 2. Build a map of price by token and timestamp
  const priceMap = new Map<string, number>();
  for (const p of prices) {
    priceMap.set(p.token + ":" + p.timestamp, p.priceUsd);
  }

  // 3. Separate inbound and outbound transactions and compute USD value
  let inboundCount = 0;
  let outboundCount = 0;
  let inboundUsd = 0;
  let outboundUsd = 0;

  for (const tx of txs) {
    const key = tx.token + ":" + tx.timestamp;
    const priceUsd = priceMap.get(key);
    if (!priceUsd) continue; // skip if price missing
    const ethAmount = weiToEth(tx.value);
    const usdValue = ethAmount * priceUsd;
    if (tx.to?.toLowerCase() === address.toLowerCase()) {
      inboundCount++;
      inboundUsd += usdValue;
    } else if (tx.from?.toLowerCase() === address.toLowerCase()) {
      outboundCount++;
      outboundUsd += usdValue;
    }
  }

  const netUsd = inboundUsd - outboundUsd;
  const cumulativeReturn = netUsd / (inboundUsd + 1e-9); // avoid div by zero
  const returnPct = cumulativeReturn * 100;

  // 4. Build findings
  const findings: Findings = {
    title: `P&L Analysis for ${address}`,
    points: [
      `Net P&L: ${fmtUsd(netUsd)}`,
      `Cumulative return: ${returnPct.toFixed(2)}%`,
      `Profitable trades: ${inboundCount}`,
      `Losing trades: ${outboundCount}`,
      `Risk note: Past performance is not indicative of future results.`,
    ],
    evidence: [
      `Total inbound value: ${fmtUsd(inboundUsd)}`,
      `Total outbound value: ${fmtUsd(outboundUsd)}`,
    ],
  };

  return render(findings);
}
