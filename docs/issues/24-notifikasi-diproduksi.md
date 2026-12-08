# 24: Notifikasi benar-benar diproduksi oleh kejadian dokumen

**Pemilik:** core (`C-012`)
**Gejala:** pipeline notifikasi lengkap, tetapi tidak ada pemanggil maupun trigger yang menghasilkannya. Sistem tidak pernah mengirim satu notifikasi pun.

**Apa yang dibangun:** Kejadian yang menuntut tindakan menghasilkan notifikasi untuk penerima yang berhak, in-app dan email, dengan hasil email yang tidak pasti tidak dikirim ulang otomatis.

**Blocked by:** 10 (alur approval stabil, sehingga kejadiannya jelas)

**Status:** ready-for-agent

- [ ] Kejadian menunggu persetujuan, penolakan, jatuh tempo, dan transfer gagal menghasilkan baris notifikasi untuk penerima yang berhak.
- [ ] Notifikasi in-app terlihat oleh penerimanya saja.
- [ ] Email mencatat status kirim; hasil yang tidak pasti ditandai perlu pemeriksaan dan tidak dikirim ulang otomatis.
- [ ] Penerima tidak menerima notifikasi untuk dokumen yang bukan haknya.
- [ ] Bukti di PR: satu dokumen melewati approval menghasilkan notifikasi ke approver yang benar.
