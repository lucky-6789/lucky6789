/*
 * TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
 * The function records a new decision and, if a previous decision for the same asset is still
 * pending (no exitPrice), it updates that entry with the exit price and a simple PnL.
 * This keeps a line‑by‑line JSON log (journal.jsonl) that can be inspected later.
 */
import { appendFile, readFile, writeFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

/**
 * Record a decision and, if possible, close the previous pending decision for the same asset.
 * @param snap  market snapshot used for the decision
 * @param d     decision produced by the racer
 */
export async function record(snap: Snapshot, d: Decision) {
  const price = snap.candles[snap.candles.length - 1]?.c ?? null;
  const now = new Date().toISOString();
  const logPath = "journal.jsonl";

  // Load existing log (if any) and try to close a pending entry for this asset.
  let lines: string[] = [];
  try {
    const content = await readFile(logPath, "utf8");
    lines = content.trim().split(/\n/);
  } catch (_) {
    // file may not exist yet – that's fine.
  }

  // Find the last entry for this asset without exitPrice.
  let updated = false;
  for (let i = lines.length - 1; i >= 0; i--) {
    const entry = JSON.parse(lines[i]);
    if (entry.asset === snap.asset && entry.exitPrice === undefined) {
      // Close this entry.
      const exitPrice = price;
      const direction = entry.action === "long" ? 1 : entry.action === "short" ? -1 : 0;
      const pnl = direction * (exitPrice - entry.entryPrice) * entry.size;
      entry.exitPrice = exitPrice;
      entry.pnl = pnl;
      entry.closedAt = now;
      lines[i] = JSON.stringify(entry);
      updated = true;
      break;
    }
  }

  // Write back the possibly updated log.
  if (updated) {
    await writeFile(logPath, lines.join("\n") + "\n", "utf8");
  }

  // Append the new decision as a pending entry.
  const newEntry = {
    at: now,
    asset: snap.asset,
    entryPrice: price,
    action: d.action,
    size: d.size,
    stop: d.stop,
    take: d.take,
    reason: d.reason,
    // outcome fields will be filled on the next call
  };
  await appendFile(logPath, JSON.stringify(newEntry) + "\n");
}
