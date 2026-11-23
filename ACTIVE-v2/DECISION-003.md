# DECISION-003 - Model akses HR DASHBOARD: login NIK/password, gerbang = profil Chrome

**Tanggal:** 23 November 2026
**Status:** Diterima (keputusan pemilik project). Menutup opsi A/C/D di DECISION-002.

## Keputusan
1. Deploy **Execute as Me** (`USER_DEPLOYING`) + **Anyone within domain**. Spreadsheet dibaca akun deploy; pengguna tidak perlu akses sheet.
2. Login utama = **deteksi otomatis profil Chrome** (email sesi Google -> kolom Email sheet KARYAWAN, seperti DT SUMMARY, `getSessionUserInfo`). Cadangan bila email tak terdaftar: form **NIK + password** sheet KARYAWAN (`userLogin()`, pembatas 5 gagal / 15 menit per NIK).
3. **Tidak ada filter modul.** `requireModuleAccess_()` hanya memastikan ada sesi Google domain (atau pemanggil terjadwal `NS_DASHBOARD_REFRESH_NIK`). NIK dari client diabaikan.
4. Gerbang data = **profil Google/Chrome domain saja**.

## Konsekuensi yang diterima
- NIK/password = identitas tampilan, bukan batas keamanan: akun domain mana pun bisa memanggil endpoint langsung dari konsol browser dan membaca seluruh data HR (kontrak, data pribadi), termasuk yang tidak terdaftar di KARYAWAN.
- Password tetap plaintext di sheet KARYAWAN (sama dengan DT SUMMARY).
- Mempersempit di kemudian hari: ubah `requireModuleAccess_()` saja (mis. wajib email terdaftar di KARYAWAN).
- Gerbang admin P1-P4 tidak berubah (allowlist `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS`).

## Penerapan
- Project NS RECORD (scriptId di memori/`LIVE-NS-RECORD-HEAD-2026-11-23/README.md`), push ke **@HEAD** 23 Nov 2026 12:10. Deployment `@30 "NS RECORD 1.77"` yang dipakai pengguna TIDAK diubah; versi baru belum dibuat.
- Salinan live sebelum push: `../LIVE-NS-RECORD-HEAD-2026-11-23/` (untuk rollback: push isi `backend/` kembali).
- Tes: `node tools/verify-v2.cjs` = 58 lulus. Belum diuji di browser/deployment.
