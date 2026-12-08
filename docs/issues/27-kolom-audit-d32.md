# 27: Lengkapi kolom audit D-32 di 29 tabel

**Pemilik:** core
**Apa yang dibangun:** Setiap tabel punya jejak pembuat dan pengubah, sesuai keputusan D-32.
**Blocked by:** Tidak ada.
**Status:** ready-for-agent

- [ ] Setiap tabel punya `created_by`, `created_at`, `updated_by`, `updated_at`; pengecualian append-only dicatat resmi.
- [ ] `updated_at` dipelihara trigger, bukan ditulis manual di setiap RPC.
- [ ] Pemeriksaan skema gagal bila ada tabel tanpa kolom audit.
- [ ] Bukti: query information_schema menunjukkan cakupan penuh.
