# 20: Status bahan siap hanya tercapai bila bahan benar-benar tersedia

**Pemilik:** Produksi (`PR-003`) + core pengadaan · **Prasyarat:** keputusan definisi "bahan siap" (semua PR diterima? QC lulus? stok cukup di gudang?)
**Gejala:** transisi ke bahan siap hanya baris registri status, tanpa trigger dan tanpa pemeriksaan stok atau penerimaan. SPK bisa dinyatakan siap bahan di atas gudang kosong.

**Apa yang dibangun:** SPK hanya bisa masuk produksi bila kebutuhan bahannya nyata-nyata tersedia atau sudah diterima dan lulus QC.

**Blocked by:** — (mulai setelah definisi bahan siap diputuskan)

**Status:** blocked — perlu definisi "bahan siap"

- [ ] Status bahan siap hanya bisa dicapai bila seluruh kebutuhan bahan terpenuhi menurut definisi yang diputuskan.
- [ ] SPK tidak bisa masuk berjalan bila kebutuhan belum terpenuhi.
- [ ] Bila ketersediaan berubah setelah pemeriksaan, transisi berikutnya menolak dan meminta pemeriksaan ulang.
- [ ] Status dan alasannya tercatat di riwayat dokumen.
- [ ] Bukti di PR: SPK dengan PR belum diterima tetap berada di bahan kurang.
