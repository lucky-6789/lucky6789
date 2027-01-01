# RESULTS — lucky6789
Date: 2027-01-01 UTC. Revision: closed 4h data and relative ATR target sizing.

## Scope
Retain EMA8/EMA21, RSI14 and momentum entries. Old risk formula divided a fixed USD amount by absolute price-unit ATR; the Arena interprets the result as a signed equity exposure multiple, which is not a coin quantity. The update uses ATR/price, base 0.20x at 1.2% relative ATR and neutral conviction, and a capped signal strength factor. Maximum target 1.00x; no mandatory minimum. Valid flat closes exposure; invalid or missing data holds. Targets round to 0.01x and unchanged targets are not resent. Regime RSI now uses the latest 14 consecutive changes instead of separate lists of positive/negative changes. This does not change the EMA/RSI entry direction rules. Practice and live driver now use only closed 4h bars. No additional trading endpoints. Existing RACER_KEY, signature formats, 15-minute wait and 61-second order spacing retained. No SDK, Agent, journal, workflow or package changes.

## Actual historical replay
Hyperliquid public candleSnapshot 4h OHLCV, downloaded 2027-01-01; BTC/ETH/SOL, November and December 2026. Same data for baseline and candidate. Up to 60 closed history bars; independently flat-start monthly windows, next-open execution and marking to next open (last interval to close). Baseline applies the original signal, raw sizing and Arena clamp/rounding. Not a replay of the original unclosed live candles. Fee assumption 0.05% one-way turnover, final flatten fee included; no historical funding, slippage, intrabar stop/take, actual Arena fill or liquidation modeling. Stop/take fields are advisory. Counts are target changes, not filled round-trip trades. Returns and drawdown are approximate, not independent out-of-sample evidence.

| Month UTC | Asset | Changes old/new | Return % old/new | Max DD % old/new |
|---|---|---:|---:|---:|
| 2026-11 | BTC | 0 / 66 | 0.0000 / 0.8148 | 0.0000 / 1.0874 |
| 2026-11 | ETH | 55 / 56 | 0.3133 / 1.1257 | 0.4970 / 1.1097 |
| 2026-11 | SOL | 61 / 72 | -3.8270 / 0.1883 | 10.2789 / 1.2199 |
| 2026-12 | BTC | 0 / 58 | 0.0000 / 1.6270 | 0.0000 / 0.7953 |
| 2026-12 | ETH | 63 / 73 | -0.0720 / -0.1025 | 0.6066 / 1.1475 |
| 2026-12 | SOL | 67 / 80 | -6.3738 / -1.0951 | 21.0038 / 2.7133 |

Total target changes: 246 -> 405. Returns improved in 5/6 replays; drawdown improved in 2/6 (SOL both months), increased in 4/6. Maximum sampled drawdown 21.0038% -> 2.7133%. Baseline BTC targets rounded to zero in both months; the revised sizing permits BTC exposure. December ETH and SOL remain negative. These are simulated historical results, no promise of profitability or ranking.

## Local practice — public data only
| Market | Observed UTC | Last closed bar open UTC | Bars | Decision | Target |
|---|---|---|---:|---|---:|
| BTC | 2027-01-01T10:13:05.329Z | 2027-01-01T04:00:00.000Z | 60 | flat | 0.00 |
| ETH | 2027-01-01T10:12:48.458Z | 2027-01-01T04:00:00.000Z | 60 | flat | 0.00 |
| SOL | 2027-01-01T10:12:48.212Z | 2027-01-01T04:00:00.000Z | 60 | long | 0.13 |

BTC initial request returned HTTP 503; retry outcome recorded above. These are local practice checks, not Arena Garage laps. No keys used and no orders sent.

## Verification
- Five deterministic unit tests passed: relative ATR scale invariance, no minimum and cap, stop/take direction, invalid data hold, signed target mapping and signal direction.
- TypeScript compile of Racer, Agent entry, SDK dependencies, journal, practice, backtest and strategy tests passed.
- Pre-existing unrelated method.ts imports fetchData, which is absent from data.ts. Full glob compilation fails on that file. method.ts/test.ts/report.ts are not imported by the existing agent.ts or arena.ts entry point and were left untouched; their wallet-report workflow is not verified.
- Workflow absent from the uploaded ZIP; deployed GitHub configuration, current positions, live orders and Garage credit unverified. Driver retains in-memory held state, which resets on restart.

Reproduce: npm install; npx tsx --test strategy.test.ts; npm run practice -- BTC (also ETH, SOL). For historical archive: npm run backtest -- BTC path/to/BTC.json 2026-11-01 2026-12-01 (repeat assets and December). Use BACKTEST_BASELINE_MODULE to specify the original racer.ts plus its original dependencies. Rolling replay: npm run backtest -- BTC 90 30.

Historical archive SHA-256:
- BTC.json: `df6560960853ddc29e52de09287b00e2abfe9a343d6976c5f1a5a8f51b8ac6de`
- ETH.json: `6138e8dcc38792ec76f532032e1aa5b89f4346372019255845124c15aecd2efc`
- SOL.json: `aa4a1cf2c2ea865a0d652b24704c3fea9abd454a8a8b7f338ca0ade16e11b1bd`
