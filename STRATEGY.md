# STRATEGY.md — Trend Rider Ledger

Bot trading untuk BTC Ledger (make.fun): modal awal 1 BTC (paper), memperdagangkan
ETH, SOL, dan RAY terhadap BTC pada candle 15 menit yang dikutip dalam BTC
(harga integer pBTC). Fee 0,3% per trade, tiap trade minimal 20% dari total
holdings, fill di open candle berikutnya. Skor = BTC akhir × (1 − worst
drawdown), jadi strateginya menjaga BTC sekaligus menahan drawdown sedalam
mungkin: ikut tren naik, keluar cepat saat tren berbalik turun.

## Sinyal beli

Per aset, bot memelihara dua EMA fixed-point (BigInt, tanpa float):

- EMA cepat periode 6 (alpha 2/7), EMA lambat periode 24 (alpha 2/25).
- Filter return 1 jam: close sekarang ≥ close 4 bar lalu.

Beli **33% dari total holdings** saat EMA cepat di atas EMA lambat DAN return
1 jam ≥ 0, dan hanya saat bot belum memegang aset itu. Beli satu kali per
aset per tren: tidak ada pyramiding, tidak ada pembelian ulang selama posisi
masih dipegang.

## Sinyal jual (stop)

Selama memegang posisi, bot melacak harga fill (open candle saat order terisi)
dan peak close sejak entry. Jual **100%** saat salah satu terpicu:

- **Trailing stop 5%**: close ≤ 95% dari peak close sejak entry.
- **Hard stop 8%**: close ≤ 92% dari harga fill entry.

Tidak ada exit saat EMA berbalik, tidak ada cooldown setelah jual, tidak ada
batas beli di akhir window: setelah stop terpicu dan posisi tertutup, bot boleh
beli lagi begitu sinyal beli terpenuhi.

## Ledger internal (meniru engine)

Bot memelihara ledger sendiri yang meniru aturan engine persis, supaya sizing
total holdings (E) akurat dan tidak ada order yang ditolak:

- E = saldo BTC + semua posisi dinilai pada close terakhir masing-masing.
- Order buy dicatat sebagai pending; baru terisi di open candle berikutnya
  untuk aset itu (qty = floor(floor(spend × 9970/10000) × 10^12 / open)).
  Saldo BTC baru berkurang saat fill, bukan saat order diputuskan.
- Order sell 100% menjual seluruh posisi (atau sebanyak yang dihitung engine
  bila kurang); hasilnya masuk saldo saat fill di open candle berikutnya.
- Bila candle berikutnya untuk aset itu tidak tepat 15 menit setelahnya
  (ada gap), pending order dianggap ditolak engine dan dibatalkan.
- Buy hanya diputuskan bila spend = floor(E × 33/100) tidak melebihi saldo
  dikurangi spend buy pending lain, supaya tidak ada buy yang ditolak karena
  saldo kurang.

## Determinisme

Tanpa randomness sama sekali, tanpa jam, tanpa network, tanpa membaca file
apa pun di luar stdin: keputusan adalah fungsi murni dari baris candle yang
sudah dibaca. Dua run pada candle yang sama memberi jawaban yang identik di
tiap baris.

## Kenapa parameter ini

Skor menghukum drawdown sama kerasnya dengan menghargai BTC akhir, jadi
ukuran posisi 33% (bukan all-in) dan stop 5%/8% dipilih untuk menahan
drawdown: di practice window (candle 1–4 Des 2026) bot ini mencetak
score 1,0566 BTC (final 1,0823 BTC, worst drawdown 2,37%, 3 trade,
0 rejected) — jauh di atas baseline momentum kit (0,621 BTC). Parameter
dipilih di tengah plateau yang datar (EMA 6/24), bukan di puncak, supaya
tahan terhadap window final yang berbeda. Stop 5%/8% adalah asuransi untuk
window final yang turun; di practice window keduanya tidak pernah terpicu.
Angka terverifikasi dari run ini (grade-local, grader asli kit):
score 1,0564 BTC (final 1,0829 BTC, worst drawdown 2,45%, 3 trade,
0 rejected, fee 0,0062 BTC).
