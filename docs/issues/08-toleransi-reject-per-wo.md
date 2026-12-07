# 08: Toleransi reject dan biaya per unit dihitung per-WO

**Pemilik:** Produksi (`PR-006`) · **Prasyarat:** nomor migrasi dari tech lead (koordinasi dengan 07)
**Gejala:** toleransi reject dan biaya per unit memakai satu attempt, padahal D-51(e) menetapkan persen dari jumlah diproses per perintah produksi. Jurnal kerugian abnormal pada SPK multi-attempt salah nilai.

**Apa yang dibangun:** Kerugian produksi abnormal pada SPK berapa pun attempt-nya sama dengan perhitungan manual per perintah produksi.

**Blocked by:** — (bisa mulai sekarang)

**Status:** ready-for-agent

- [ ] Toleransi reject dihitung dari total unit diproses per WO.
- [ ] Biaya per unit memakai biaya WO dibagi unit diproses WO.
- [ ] Reject sampai dengan toleransi diserap ke unit baik; di atas toleransi dijurnal Dr 703 / Cr WIP.
- [ ] Jurnal kerugian abnormal pada SPK dua attempt sama dengan hitungan manual per-WO.
- [ ] Bukti di PR: SPK dua attempt, hasil jurnal dibandingkan dengan perhitungan manual.
