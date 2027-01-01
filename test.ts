/*
 * TEST · runs your method on a real example, without Elyra.
 * Run it with: npm test
 * This file calls the agent's main function with a few real wallet addresses
 * and prints the resulting Markdown report to the console.
 */
import { run } from "./method.js";

async function main() {
  // Three public wallet addresses that have a history of transactions.
  // These addresses are from Etherscan and are safe to use for testing.
  const addresses = [
    "0x742d35Cc6634C0532925a3b844Bc454e4438f44e", // Bitfinex wallet
    "0x53d284357ec70cE289D6D64134DfAc8E511c8a3D", // Binance wallet
    "0xFE9e8709d3215310075d67E3ed32A380CCf451C8", // Coinbase wallet
  ];

  for (const addr of addresses) {
    console.log(`\n--- Report for wallet ${addr} ---\n`);
    try {
      const report = await run(addr);
      console.log(report);
    } catch (err: any) {
      console.error(`Error processing ${addr}: ${err.message}`);
    }
  }
}

main();
