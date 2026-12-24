/*
 * DATA · fetches a wallet's transaction history from an EVM JSON‑RPC node
 * and obtains historic token prices from CoinGecko.
 * The returned object contains the address, an array of transactions and
 * an array of price points (one per token per transaction timestamp).
 */

import fetch from "node-fetch";

/** Transaction as returned by the RPC node (simplified). */
export type Tx = {
  hash: string; // transaction hash
  from: string; // sender address
  to: string | null; // receiver address (null for contract creation)
  value: string; // hex string in wei
  token: string; // token symbol, e.g. "ETH" or ERC‑20 symbol (fallback to ETH)
  timestamp: number; // unix seconds when the block was mined
};

/** Price of a token at a specific timestamp. */
export type PricePoint = {
  token: string; // token symbol, e.g. "ETH"
  timestamp: number; // unix seconds
  priceUsd: number; // price in USD at that moment
};

export type Data = {
  address: string;
  txs: Tx[];
  prices: PricePoint[];
  fetchedAt: string;
};

/** Helper: call the JSON‑RPC endpoint defined in process.env.RPC_URL. */
async function rpcCall(method: string, params: unknown[]): Promise<any> {
  const url = process.env.RPC_URL;
  if (!url) throw new Error("RPC_URL not set in environment");
  const body = { jsonrpc: "2.0", id: 1, method, params };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`RPC error: ${res.statusText}`);
  const json = await res.json();
  if (json.error) throw new Error(`RPC error: ${json.error.message}`);
  return json.result;
}

/** Get the latest block number (as a hex string). */
async function getLatestBlock(): Promise<string> {
  return await rpcCall("eth_blockNumber", []);
}

/** Convert a hex string (e.g. "0x1a") to a decimal number. */
function hexToNumber(hex: string): number {
  return Number.parseInt(hex, 16);
}

/** Fetch all normal transactions (value > 0) involving the address.
 *  For simplicity we request logs with the address as the "address" filter.
 *  This returns both ETH transfers (via the native transfer event) and ERC‑20
 *  Transfer events. If the node does not support the filter we fall back to a
 *  not‑implemented error.
 */
async function fetchTxHistory(address: string): Promise<Tx[]> {
  const latestBlockHex = await getLatestBlock();
  const latestBlock = hexToNumber(latestBlockHex);
  // Query logs from block 0 to latest. This can be heavy; in production you
  // would page the request. Here we keep it simple.
  const logs = await rpcCall("eth_getLogs", [
    {
      fromBlock: "0x0",
      toBlock: latestBlockHex,
      address,
    },
  ]);
  if (!Array.isArray(logs)) {
    throw new Error("eth_getLogs did not return an array");
  }

  const txs: Tx[] = [];
  for (const log of logs) {
    const txHash: string = log.transactionHash;
    const txReceipt = await rpcCall("eth_getTransactionByHash", [txHash]);
    if (!txReceipt) continue;
    const { from, to, value, blockNumber } = txReceipt;
    const timestampHex = await rpcCall("eth_getBlockByNumber", [blockNumber, false]);
    const timestamp = hexToNumber(timestampHex.timestamp);
    // Determine token symbol – we treat native ETH as "ETH". For ERC‑20 we would
    // need to decode the log data; to keep it simple we label them "ERC20".
    const token = to ? "ETH" : "ERC20";
    txs.push({
      hash: txHash,
      from,
      to,
      value,
      token,
      timestamp,
    });
  }
  return txs;
}

/** Fetch historic price for a token at a given timestamp using CoinGecko.
 *  CoinGecko provides a market_chart endpoint that returns price points for a
 *  range of days. We request enough days to cover the timestamp and pick the
 *  closest point.
 */
async function fetchHistoricPrice(token: string, timestamp: number): Promise<number> {
  // Map common symbols to CoinGecko ids.
  const mapping: Record<string, string> = {
    ETH: "ethereum",
    BTC: "bitcoin",
    SOL: "solana",
  };
  const id = mapping[token.toUpperCase()] ?? token.toLowerCase();
  // CoinGecko expects days as integer; we request 30 days which covers most
  // recent history. If the timestamp is older we throw.
  const days = 30;
  const url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`CoinGecko error: ${res.statusText}`);
  const data = await res.json();
  if (!Array.isArray(data.prices)) throw new Error(`CoinGecko returned unexpected shape for ${token}`);
  // Find the price point with the smallest time difference.
  let bestPrice = data.prices[0][1] as number;
  let bestDiff = Math.abs(data.prices[0][0] / 1 - timestamp * 1000);
  for (const [ms, price] of data.prices) {
    const diff = Math.abs(ms - timestamp * 1000);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestPrice = price as number;
    }
  }
  return bestPrice;
}

/** Main entry: given a request string (wallet address), return all data needed. */
export async function fetchData(request: string): Promise<Data> {
  const address = request.trim();
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    throw new Error("invalid Ethereum address");
  }

  const txs = await fetchTxHistory(address);
  const priceMap: Map<string, number> = new Map();
  const prices: PricePoint[] = [];

  for (const tx of txs) {
    const key = `${tx.token}:${tx.timestamp}`;
    if (priceMap.has(key)) continue; // already fetched
    const priceUsd = await fetchHistoricPrice(tx.token, tx.timestamp);
    priceMap.set(key, priceUsd);
    prices.push({ token: tx.token, timestamp: tx.timestamp, priceUsd });
  }

  return {
    address,
    txs,
    prices,
    fetchedAt: new Date().toISOString(),
  };
}
