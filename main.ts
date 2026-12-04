// Trend Rider Ledger — bot trading BTC Ledger (make.fun).
// Membaca candle ETH/SOL/RAY dalam pBTC dari stdin, menjawab buy/sell/hold.
// Semua uang BigInt (pBTC = 10^-12 BTC). Tanpa float untuk harga, tanpa
// randomness, tanpa jam, tanpa network: keputusan murni fungsi baris yang dibaca.

import * as readline from "node:readline";

const SCALE = 1000000000000n; // 1 BTC = 10^12 pBTC
const STEP_MS = 900000; // 15 menit
const FEE_NUM = 9970n; // fee 0,3%: pengali 9970/10000
const FEE_DEN = 10000n;

const FAST_DIV = 7n; // EMA 6: alpha = 2/(6+1) = 2/7
const SLOW_DIV = 25n; // EMA 24: alpha = 2/(24+1) = 2/25
const RETURN_BARS = 4; // filter return 1 jam = 4 bar 15 menit
const BUY_PCT = 33; // beli 33% dari total holdings
const TRAIL_NUM = 95n; // trailing stop: jual saat close <= 95% peak
const TRAIL_DEN = 100n;
const HARD_NUM = 92n; // hard stop: jual saat close <= 92% harga fill
const HARD_DEN = 100n;

interface CandleIn {
  asset: string;
  t: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

interface PendingOrder {
  kind: "buy" | "sell";
  spend: bigint; // buy: pBTC yang dibelanjakan; sell: 0
  qty: bigint; // sell: unit (1e-12) yang dijual; buy: 0
  t: number; // t baris saat order diputuskan
}

interface AssetState {
  closes: bigint[];
  emaFast: bigint;
  emaSlow: bigint;
  qty: bigint; // posisi, dalam 1e-12 unit
  latestClose: bigint;
  entry: bigint; // harga fill (open candle fill), pBTC
  peak: bigint; // close tertinggi sejak entry, pBTC
  pending: PendingOrder | null;
}

const state = new Map<string, AssetState>();
let balance: bigint = SCALE; // 1 BTC paper

function assetState(a: string): AssetState {
  let s = state.get(a);
  if (s === undefined) {
    s = {
      closes: [],
      emaFast: 0n,
      emaSlow: 0n,
      qty: 0n,
      latestClose: 0n,
      entry: 0n,
      peak: 0n,
      pending: null,
    };
    state.set(a, s);
  }
  return s;
}

function valueOf(qty: bigint, price: bigint): bigint {
  return (qty * price) / SCALE;
}

function totalHoldings(): bigint {
  let e = balance;
  for (const s of state.values()) {
    if (s.qty > 0n && s.latestClose > 0n) e += valueOf(s.qty, s.latestClose);
  }
  return e;
}

function pendingBuySpend(): bigint {
  let reserved = 0n;
  for (const s of state.values()) {
    if (s.pending !== null && s.pending.kind === "buy") reserved += s.pending.spend;
  }
  return reserved;
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", (raw: string) => {
  let line: CandleIn;
  try {
    line = JSON.parse(raw) as CandleIn;
  } catch {
    process.stdout.write('{"action":"hold"}\n');
    return;
  }
  const s = assetState(line.asset);
  const open = BigInt(line.open);
  const close = BigInt(line.close);

  // 1. Isi pending order aset ini di open candle ini, atau tolak bila ada gap.
  if (s.pending !== null) {
    const p = s.pending;
    s.pending = null;
    if (line.t === p.t + STEP_MS) {
      if (p.kind === "buy") {
        const qty = (((p.spend * FEE_NUM) / FEE_DEN) * SCALE) / open;
        if (qty > 0n) {
          balance -= p.spend;
          s.qty += qty;
          s.entry = open;
          s.peak = close;
        }
        // qty 0 = order ditolak engine (zero_qty), tidak ada yang berubah.
      } else {
        const proceeds = (valueOf(p.qty, open) * FEE_NUM) / FEE_DEN;
        balance += proceeds;
        s.qty -= p.qty;
        if (s.qty === 0n) {
          s.entry = 0n;
          s.peak = 0n;
        }
      }
    }
    // t tidak tepat +15 menit = order ditolak engine (no_candle), tidak berubah.
  }

  // 2. Perbarui histori + EMA fixed-point (tanpa float).
  s.latestClose = close;
  s.closes.push(close);
  if (s.closes.length === 1) {
    s.emaFast = close;
    s.emaSlow = close;
  } else {
    s.emaFast = s.emaFast + ((close - s.emaFast) * 2n) / FAST_DIV;
    s.emaSlow = s.emaSlow + ((close - s.emaSlow) * 2n) / SLOW_DIV;
  }
  if (s.qty > 0n && close > s.peak) s.peak = close;

  // 3. Keputusan untuk baris ini.
  let answer = '{"action":"hold"}';
  if (s.qty > 0n) {
    // Pegang posisi: keluar hanya lewat stop, bukan lewat pembalikan EMA.
    const trailLine = (s.peak * TRAIL_NUM) / TRAIL_DEN;
    const hardLine = (s.entry * HARD_NUM) / HARD_DEN;
    if (close <= trailLine || close <= hardLine) {
      const e = totalHoldings();
      const amount = (e * SCALE) / close;
      const sellQty = amount >= s.qty ? s.qty : amount;
      if (sellQty > 0n) {
        s.pending = { kind: "sell", spend: 0n, qty: sellQty, t: line.t };
        answer = '{"action":"sell","pct":100}';
      }
    }
  } else if (s.pending === null) {
    // Belum pegang: beli saat tren naik terkonfirmasi EMA + return 1 jam.
    const n = s.closes.length;
    if (
      n >= RETURN_BARS + 1 &&
      s.emaFast > s.emaSlow &&
      close >= s.closes[n - 1 - RETURN_BARS]
    ) {
      const e = totalHoldings();
      const spend = (e * BigInt(BUY_PCT)) / 100n;
      if (spend > 0n && spend <= balance - pendingBuySpend()) {
        s.pending = { kind: "buy", spend, qty: 0n, t: line.t };
        answer = '{"action":"buy","pct":33}';
      }
    }
  }
  process.stdout.write(answer + "\n");
});

rl.on("close", () => {
  process.exit(0);
});
