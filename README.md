# Trend Rider Ledger — BTC Ledger bot

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/hanafixampret/makefun-btc-ledger/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/hanafixampret/makefun-btc-ledger/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

Trading bot for [BTC Ledger: Trade 14 Assets, Keep the Most BTC](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) on make.fun. It starts with 1 BTC of paper money and trades ETH, SOL, and RAY against BTC on 15-minute candles.

**Strategy — "Trend Rider Ledger":** EMA 6/24 trend-following with stops. Buy 33% of total holdings when the fast EMA is above the slow EMA and the 1-hour return is non-negative. Exit 100% on a 5% trailing stop from the peak close since entry or an 8% hard stop below the fill price. All money in exact BigInt (pBTC), fully deterministic, no randomness. See [STRATEGY.md](STRATEGY.md) for the full decision rules.

**Practice window score (grade-local):** 1.0566 BTC (final 1.0823 BTC, worst drawdown 2.37%, 3 trades, 0 rejected) — well above the kit momentum baseline of 0.621 BTC.

**Run:** `node main.ts` (Node 22) — reads JSON candle lines on stdin, answers one buy/sell/hold decision per line on stdout.
