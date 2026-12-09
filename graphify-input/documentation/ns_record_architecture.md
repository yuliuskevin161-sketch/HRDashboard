# HR DASHBOARD (NS RECORD 2.0) - Arsitektur

Baseline: **7 Des 2026**. Satu sumber kebenaran untuk arsitektur, data, akses, deploy, dan pekerjaan tersisa. Dokumen ini sengaja tanpa nomor baris (cepat basi); cari fungsi dengan `grep -n "function nama" ACTIVE/*.gs`. Peta runtime ringkas: `runtime_dependency_mapping.md`. Keputusan akses: `ACTIVE/DECISION-003.md`.

## 1. Ikhtisar

Web app Google Apps Script untuk pelaporan karyawan **Non Staff (NS)** PT DAM. Empat tampilan: **Headcount, Contract, Recruitment, Manning**. Rencana ke depan: dipecah jadi tiga modul (**HR Department KPI, HR Operation, Employee Administration**; lihat bagian 9).

```
Browser (profil Chrome domain)
  -> /exec (executeAs USER_DEPLOYING, access DOMAIN)
  -> ns record.gs: doGet -> index.html (+ TrialFrontendHr.html)
  -> index.html: getSessionUserInfo (email sesi -> sheet KARYAWAN)
       gagal / tidak terdaftar -> form NIK + password -> userLogin
  -> google.script.run.getNs{Headcount|Contract|Recruitment|Manning}Data
  -> requireModuleAccess_ (hanya: ada sesi Google domain, atau jalur scheduler)
  -> ns domain.gs: payload siap (_NS_DASHBOARD_CACHE) -> cache skrip -> hitung dari MASTER KARYAWAN
```

### Berkas kode (`ACTIVE/`, satu-satunya folder kerja)

| Berkas | Isi |
|---|---|
| `ns record.gs` | Jembatan: `doGet`, `includeHtml_`, identitas sesi, `getSessionUserInfo`, `userLogin` + pembatas, gerbang endpoint dan admin, pembacaan sheet KARYAWAN + cache, `nsSelfCheck`, `nsClearAuthCache` |
| `ns domain.gs` | Logika HR (IIFE `TrialHrDomain`): parsing/normalisasi, `nsBuildRecords_`, 4 endpoint `getNs*Data`, cache, prepared dashboard, scheduler, fungsi admin. Memuat 4 patch keamanan P1-P4 (jangan hilang; `grep -c "PATCH P[0-9]" "ns domain.gs"` = 3) |
| `index.html` | Shell: sidebar, tema, loader + watchdog 60 dtk, `boot_`, login, `switchTab` |
| `TrialFrontendHr.html` | UI 4 tampilan (`TrialHrController`, grafik Chart.js) |
| `appsscript.json` | Manifest: V8, Asia/Jakarta, `executeAs: USER_DEPLOYING`, `access: DOMAIN`, scope `spreadsheets`, `script.scriptapp`, `userinfo.email` |

Ketergantungan: `ns domain.gs` memanggil `requireModuleAccess_`, `nsAssertAdmin_`, `getKaryawanProfileByEmail_`, `getHrSpreadsheetId_` dari `ns record.gs`; `TrialFrontendHr.html` memakai global `index.html` (`currentUser`, `loaderHtml_`, `beginLoad_`, `endLoad_`, `guardLoadHandler_`). Selalu dipush sebagai satu paket.

## 2. Akses dan identitas

- **Login utama**: deteksi otomatis profil Chrome. `getSessionUserInfo` -> `resolveIdentity_` -> `Session.getActiveUser().getEmail()` -> cocokkan kolom `Email` sheet KARYAWAN. Hanya email `@pt-dam-id.com` yang terdeteksi (saat ini sekitar 36 baris terisi).
- **Cadangan**: form NIK + password (`userLogin`, cocok string dengan kolom `Password`, pembatas 5 gagal / 15 menit per NIK; password/tanda tangan tidak dikirim ke client).
- **Gerbang data = profil Google domain saja** (DECISION-003). Tidak ada filter modul. NIK dari client diabaikan server. Akun domain mana pun bisa memanggil endpoint langsung; NIK/password hanya identitas tampilan. Menyempitkan akses kelak: ubah `requireModuleAccess_` saja.
- **Admin fail-closed**: `nsAssertAdmin_` menolak semua kecuali akun di Script Property `NS_ADMIN_NIKS` / `NS_ADMIN_EMAILS`. **Saat ini keduanya kosong, jadi semua fungsi admin ditolak.**
- **Scheduler**: berjalan tanpa pengguna; hanya menerima NIK di `NS_DASHBOARD_REFRESH_NIK` (harus terdaftar di KARYAWAN).
- Password plaintext di kolom `Password` sheet KARYAWAN (sheet dipakai bersama aplikasi lain; mengubah ke hash merusak login mereka, perlu keputusan lintas aplikasi).

### Aturan header dinamis (wajib)

Kolom sheet **dicari lewat nama header, bukan posisi**. `ns domain.gs`: `nsBuildColumnIndex_` (alias, cocok persis lalu kompak lalu parsial). `ns record.gs`: `getKaryawanColIndexMap_` (semua default -1) + `nsRequireKaryawanCols_` yang **gagal tertutup** dengan pesan jelas bila header wajib (`NIK`, `Email`, `Password`, `Nama`) tidak ada. Pengecualian sah: tab buatan aplikasi (`_NS_DASHBOARD_CACHE`, `NS HEADCOUNT MONTHLY`) memakai rentang tetap. Skrip Python/tes pun menghitung lebar dari header.

## 3. Sumber data

| Spreadsheet | Tab | Dipakai untuk |
|---|---|---|
| **DATA KARYAWAN** `14OTl9xYINyRIqnJ2AEaCJFD_D9tNRRueNgFby6FjY9o` (dipakai bersama aplikasi lain; **jangan diubah**) | `KARYAWAN` (1012 baris, 36 kolom; `Email` terisi hanya 80 baris) | Identitas dan login. Kolom inti: `NIK`, `Nama`, `Departemen`, `Jabatan`, `Password`, `Email`; kolom modul `NS Headcount/Contract/Recruitment/Manning` hanya informasi; ada kolom `HR DEPT KPI`, `HR OPS`, `HR ADM` (belum dipakai) |
| **Sheet HR** = Script Property `NSRECORD_SPREADSHEET_ID` (**ID sebenarnya belum tercatat**; baca di Apps Script > Project Settings > Script properties) | `MASTER KARYAWAN` (live: 471 aktif / 359 non-aktif / 830 total), `MANNING DISTRIBUTION`, tab bantu `_NS_DASHBOARD_CACHE` dan `NS HEADCOUNT MONTHLY` (dibuat otomatis, jangan diedit) | Semua panel |

ID fallback di kode (`1qSTpi6OwUOBoORIALBCdwWehH-R0L8az4vwuaOV3shU`) adalah spreadsheet wadah script dan **bukan** sumber live (MASTER KARYAWAN-nya hanya 423 baris). Jangan memakainya untuk menyimpulkan angka aplikasi.

### MASTER KARYAWAN (header baris 1, dicari per nama)

Kolom yang dibaca: `No`, `NIK` (tidak unik, duplikat dilaporkan di `warnings`), `No KTP`, `Nama`, `Tempat`, `Tanggal Lahir` (sumber usia; kolom `Usia`/`Tahun`/`Bulan`/`Hari` statis **tidak dibaca**), `Jenis Kelamin`, `Departemen`, `Section`, `Jabatan` (departemen di-reclass dari section + jabatan), `Mesin`, `Cost Center` (join key Manning), `Group`, `Tanggal Masuk`, `Urutan Kontrak`, `Tanggal Awal Kontrak`, `Tanggal Akhir Kontrak`, alamat (`Alamat Lengkap`, `Desa`, `RT`, `RW`, `Kelurahan`, `Kecamatan`, `Kota/Kabupaten`, `Provinsi`), `Ring`, `Join Via`, `Referensi Join`, `Jalur Join`, `Status` (`AKTIF`/`NON AKTIF`), `Tanggal Efektif Non Aktif`, `Alasan Keluar`, `Pendidikan`. Daftar alias lengkap ada di `nsBuildRecords_` (`ns domain.gs`). Tanggal bertipe string dibaca konvensi Indonesia (hari-bulan-tahun), bukan format US.

### MANNING DISTRIBUTION

Header `Type` (STAFF/IDL/DL), `Periode` (`MM.YYYY` atau angka `M(M)YYYY`, dinormalisasi `nsParsePeriode_`), `Comp`, `Comp Code`, `Cost Center` (join key ke `Cost Center` MASTER KARYAWAN), `Head count` (rencana), `Nama Cost Center`. Plan = baris sheet untuk periode terpilih; Aktual = karyawan dengan Tanggal Masuk <= tanggal acuan dan Tanggal Efektif Non Aktif kosong atau sesudahnya (hari ini untuk bulan berjalan, akhir bulan untuk bulan lampau). Plan yang tidak ada = nol, tidak ditebak dari populasi aktual.

### Normalisasi (saat baca saja; sheet tidak pernah ditulis ulang)

| Kolom | Fungsi | Aturan |
|---|---|---|
| `Pendidikan` | `nsNormalizePendidikan_` | huruf besar; `SMK ...` -> `SMK`; `Madrasah Aliyah`/`MA` -> `SMA` (asumsi, ubah bila HR tidak setuju) |
| `Mesin` | `nsNormalizeMesin_` | `BHP 4` -> `BHP4`; varian `TSP (AHP)` disatukan; `TIDAK ADA` -> tidak diketahui; huruf besar |
| `Alasan Keluar` | `nsNormalizeAlasan_` | rapikan spasi + huruf besar; hanya sinonim di `NS_ALASAN_MAP` digabung (`MENDAPAT` -> `MENDAPATKAN PEKERJAAN BARU`) |
| Desa/Kelurahan/Kecamatan/Kota/Provinsi | `nsCleanPlace_`, `nsUnifyPlaceVariants_` | buang `: . , ;` di tepi; ejaan yang hanya beda spasi disatukan ke bentuk terbanyak |

Pengelompokan makna (mis. 23 alasan keluar jadi kategori) sengaja tidak dilakukan: keputusan bisnis.

## 4. Endpoint (kontrak RPC)

Format seragam `{status:'success'|'forbidden'|'error', message, data}`.

| RPC | Input | Isi `data` ringkas |
|---|---|---|
| `getSessionUserInfo()` | - | `nik, nama, departemen, jabatan, email, isAdmin` |
| `userLogin(nik, password)` | NIK, password | `nik, nama, departemen, jabatan` |
| `getNsHeadcountData(nik)` | nik (diabaikan) | KPI + sebaran per departemen/section/jabatan/group/gender/ring/usia/pendidikan/masa kerja, tiga segmen (aktif, non-aktif, semua), `warnings` |
| `getNsContractData(nik)` | idem | KPI jatuh tempo, bucket kontrak, tenure, watchlist, `warnings` |
| `getNsRecruitmentData(nik)` | idem | sumber/referensi, alasan keluar, ring, kecamatan, tren masuk, `warnings` |
| `getNsManningData(nik, periodeIso)` | + periode `YYYY-MM-01` | rencana vs aktual per cost center/departemen/type, tren YTD, `warnings` |

Fungsi admin (`nsSelfCheck`, `nsClearAuthCache`, `nsRecordSelfTest`, `nsInstallDailyDashboardRefresh`, `nsInspectSpreadsheetLive`) hanya dari editor Apps Script dan menolak non-admin.

**Cache**: payload siap `_NS_DASHBOARD_CACHE` (disiapkan harian) -> cache skrip 600 dtk (HR), 120 dtk (KARYAWAN), `nsloginfail_<nik>` 900 dtk. Manning tidak memakai cache skrip. **Scheduler**: `nsInstallDailyDashboardRefresh` (sekali, oleh admin, dari editor) memasang trigger harian `nsRefreshDashboardCache_` sekitar 01:00; `clasp push` tidak memperbarui trigger. **Akun deploy** wajib punya akses baca ke kedua spreadsheet dan tulis ke dua tab bantu. **Eksternal**: CDN Chart.js, datalabels, bootstrap-icons.

## 5. Pengujian

- Gerbang wajib: `node tools/verify-v2.cjs` (**83 cek**, mock GAS, tanpa jaringan): sesi/email, tanpa filter modul, login/throttle/tanpa kebocoran password, gerbang admin, scheduler, cache, 4 endpoint, normalisasi (4b), header dinamis dengan kolom diacak/hilang (4c).
- Fixture `tools/sheet_values.json` (PII, di-ignore git) dibuat oleh `python3 tools/dump_sheet.py` dari `REF/EMPLOYEE DATA.xlsx` (lebar dihitung dari header, 37 kolom). REF adalah snapshot lebih lama daripada data live (459/324/783 vs 471/359/830), jadi angka tes dihitung dari fixture, bukan konstanta.
- `tools/fetch_sheet.py`: baca-saja tab Google Sheet lewat token clasp (`--summary` tanpa nilai sel; `--out` hanya di luar repo). Tiap PC butuh `clasp login` sendiri. Alias `hr` = ID fallback, bukan sumber live.
- Belum diuji otomatis: render browser, tab Contract/Recruitment/Manning di browser sungguhan.

## 6. Deployment

- Project Apps Script **NS RECORD**, scriptId `1kBpAPeF5EJAi--ERnez3eTwTrCu0fykMtkiSSn_6gr_6rikaBAI1UUQ_`. URL produksi (versioned, ID deployment tetap): `https://script.google.com/a/macros/pt-dam-id.com/s/AKfycbxOYfm5duhwVk70pK6B-rlYlcLwkzQgE1QHyUQ6YKGAIghiFgNgArczqUonbJiEdieU0A/exec`.
- **Status 7 Des 2026**: produksi = **versi 31 "NS RECORD 2.0"** (kode `ACTIVE/`). `@HEAD` (`/dev`, hanya editor, jalan sebagai pengunjung) berisi kode yang sama. Teruji di browser: login otomatis profil Chrome dan dashboard Headcount termuat.
- **Cara deploy** (`clasp` 3.x, workspace terpisah di luar folder sinkron berisi `.clasp.json` dengan `rootDir: "."`; salin `ns record.gs` -> `ns record.js`, `ns domain.gs` -> `ns domain.js`, plus `index.html`, `TrialFrontendHr.html`, `appsscript.json`; jangan taruh `.clasp.json` di repo): `clasp push -f` (hanya `@HEAD`) -> uji di `/dev` -> `clasp create-version` -> `clasp update-deployment <deploymentId> --versionNumber N --user default`. Deployment tidak berubah sampai versi baru ditunjuk eksplisit; cek nomor versi dari `clasp list-versions`, jangan menebak.
- **Pelajaran**: `update-deployment` oleh akun lain (Miftahul) membuat `/exec` memberi 403 "You need access" untuk semua pengguna sampai akun itu membuka editor, menjalankan satu fungsi, dan menyetujui scope. Deploy sebagai pembuat script (Iman), atau pastikan akun deploy sudah mengotorisasi scope.
- **Rollback**: `clasp update-deployment <deploymentId> --versionNumber 30 --user default` (v30 = "NS RECORD 1.77", monolit lama). Salinan kode v30: `LIVE-NS-RECORD-HEAD-2026-11-23/backend/`.

## 7. Standar kode

- Kode eksekusi `.gs` 100% ASCII. Spreadsheet dibuka dengan `SpreadsheetApp.openById(...)`.
- Perubahan simbol: GitNexus `impact` sebelum edit, `detect_changes` sebelum commit. Indeks membaca salinan `graphify-input/active/*.js` (sinkronkan dengan `npm run sync:docs`; tes `tools/tests/doc-sync.test.cjs` menjaga paritasnya), lalu `analyze --index-only`; `detect_changes` hanya melihat berkas yang tracked/staged. `sync-graphify.ps1` usang (tidak ada versi `.sh`).
- Jangan commit `REF/` dan `tools/sheet_values.json` (PII, di-ignore).

## 8. Masalah data terbuka

- Kolom `Cost Center` di MASTER KARYAWAN berisi nama provinsi pada 432 baris; join Manning bergantung pada kolom ini.
- Manning: rencana berhenti di periode 07.2026, jadi periode berjalan berencana 0.
- Data kontrak basi (Tanggal Masuk terakhir 6 Sep 2026 pada fixture REF).
- 9 karyawan `AKTIF` punya alasan keluar; 30 email berdomain palsu `myemail.dam`; `Email` KARYAWAN terisi 80/1012 (hanya ~36 yang bisa SSO).
- Pengelompokan alasan keluar (23 nilai) dan salah ketik non-spasi (`BABAKANCIKAAO`) belum ditangani.

## 9. Rencana dan belum dikerjakan

1. **Pecah tiga modul**: HR Department KPI, HR Operation, Employee Administration (kolom `HR DEPT KPI`/`HR OPS`/`HR ADM` sudah ada di KARYAWAN, belum dipakai). Pemetaan sementara sumber `REF/` (belum dikonfirmasi pemilik): KPI/Scorecard -> HR Department KPI; MPP 2027, FPTK, form SP, Manning Distribution -> HR Operation; MASTER KARYAWAN/EMPLOYEE DATA -> Employee Administration. Berkas KPI/Training milik sisi staf PT DAM (NIP 128xxx) tidak bisa di-join ke master NS (NIK 328xxx).
   - **Daftar metrik per modul (hasil bacaan diagram desain oleh pemilik, 9 Des 2026; belum dikonfirmasi pemilik, tanda tanya ditandai):**
     - **Dept KPI**: HC (Headcount): MPP (Std vs Actual) dari HRD; Presensi (tertulis "Presencecy"): dari OPR, bulanan; OT (Overtime): panah mengarah ke OPR juga; MP/mioPcs (manpower per juta pcs): dari Output (impor). Penyebut = Actual output, level plant, area produksi, dan per mesin.
     - **HR Operation**: Demographic, Contract Watch List, Attrition rate: dari HRD; Training: dari Training (OPR); Recruitment: dilingkari silang di diagram (kemungkinan tidak dipakai atau ditunda; perlu konfirmasi).
     - **Employee Administration**: HC Request (Staff / Non-staff), Disciplinary.
     - **Compensation (bagian keempat di diagram, bertentangan dengan "tiga modul"; perlu keputusan: modul sendiri atau bagian EMA)**: proses gaji OS (outsourcing), rekap gaji, summary gaji.
     - Aliran data antarmodul (mis. Presensi/OT/Training dari OPR ke Dept KPI) lewat sheet, bukan menyalin kode antar-modul (aturan folder kode di CLAUDE.md).
2. Isi `NS_ADMIN_EMAILS`/`NS_ADMIN_NIKS`; catat `NSRECORD_SPREADSHEET_ID` asli di dokumen ini.
3. Rencana Manning periode berjalan; sumber `Cost Center` yang benar.
4. Panel Turnover/alasan keluar khusus, drill-down profil per orang, tren Manning per cost center.
5. Tampilkan `warnings` kualitas data di UI; pencarian merender ulang tiap ketikan; belum ada deep link tab awal.
6. Password plaintext (keputusan lintas aplikasi).
