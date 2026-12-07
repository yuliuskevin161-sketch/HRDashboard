# Arsitektur HR DASHBOARD (NS RECORD)

Aplikasi web pelaporan karyawan **Non Staff (NS)** PT DAM berbasis Google Apps Script. Update terakhir: **7 Des 2026** (kode kerja: `ACTIVE/`, hasil konsolidasi dari `ACTIVE-v2/`).

> **NS = Non Staff** (karyawan level floor). Seluruh isi tab `MASTER KARYAWAN` adalah Non Staff; tidak ada filter level di aplikasi ini.

> **Status berkas.** Kode kerja aktif = `ACTIVE/` (per 7 Des 2026 seluruh isi `ACTIVE-v2/` dipindahkan ke `ACTIVE/` dan folder `ACTIVE-v2/` dihapus). Arsip monolit Sep 2026 tersimpan di riwayat git (`HEAD`) dan salinan kode yang berjalan di produksi `@30` (ditarik 23 Nov 2026) = `LIVE-NS-RECORD-HEAD-2026-11-23/` (arsip baca-saja; berbeda dari `ACTIVE/` saat ini). Model akses: `ACTIVE/DECISION-003.md`. Bagian 11 (changelog) adalah riwayat; sebagian entri lama menyebut `ACTIVE-v2/`, `ShellWebApp.gs`, dan login lama.

---

## 1. Ikhtisar

```
 Browser (profil Chrome domain pt-dam-id.com)
      |  buka URL /exec atau /dev  (access: DOMAIN)
      v
+--------------------------------------------------------------------------+
| Project Apps Script "NS RECORD"  (executeAs USER_DEPLOYING)              |
|  index.html (shell)            TrialFrontendHr.html (UI 4 modul)         |
|   boot_ -> getSessionUserInfo   window.TrialHrController.loadTab(view)   |
|   gagal -> form -> userLogin     -> google.script.run.getNs*Data(nik)    |
|        |                                  |                              |
|        v                                  v                              |
|  ns record.gs (jembatan)           ns domain.gs (logika HR)              |
|   doGet, includeHtml_              getNsHeadcountData/Contract/          |
|   resolveIdentity_                  Recruitment/Manning                  |
|   requireModuleAccess_ <------------ dipanggil tiap endpoint             |
|   getSessionUserInfo, userLogin    nsRefreshDashboardCache_ (trigger)    |
|   nsAssertAdmin_ + fungsi admin    nsInstallDailyDashboardRefresh        |
+-------------|------------------------------------|-----------------------+
              | baca (otoritas akun deploy)        | baca + tulis cache
              v                                    v
 Spreadsheet "DATA KARYAWAN"            Spreadsheet "HR DASHBOARD"
 14OTl9xY...jFby6FjY9o                  1qSTpi6O...OV3shU
 tab KARYAWAN (auth bersama)            MASTER KARYAWAN, MANNING DISTRIBUTION,
                                        _NS_DASHBOARD_CACHE, NS HEADCOUNT MONTHLY
```

ID spreadsheet adalah **fallback hardcode** di kode; dapat di-override lewat Script Property bernama `KARYAWAN_SPREADSHEET_ID` dan `NSRECORD_SPREADSHEET_ID`. Semua akses lewat `SpreadsheetApp.openById(...)`, tidak pernah `getActiveSpreadsheet()`.

**Berkas `ACTIVE/` (5 berkas di project Google; nama remote `ns record`, `ns domain`, `index`, `TrialFrontendHr`, `appsscript`):**

| Berkas | Baris | Isi |
|---|---|---|
| `ns record.gs` | 779 | Jembatan: cache baca KARYAWAN (chunk), resolusi identitas, gerbang `requireModuleAccess_`, login NIK/password, gerbang admin, diagnostik, `doGet`/`includeHtml_` |
| `ns domain.gs` | 1672 | Logika HR (modul IIFE, hasil porting portal DT SUMMARY + 4 patch keamanan P1-P4): normalisasi 35 kolom, 4 endpoint, cache, prepared payload, scheduler harian |
| `index.html` | 613 | Shell: sidebar 4 tab, tema, loader + watchdog 60 dtk, bootstrap sesi, form login cadangan, toast |
| `TrialFrontendHr.html` | 2134 | UI 4 modul (verbatim portal): `window.TrialHrController`, Chart.js, filter, drill-down, briefing salin |
| `appsscript.json` | 15 | Manifest: `USER_DEPLOYING`, `DOMAIN`, zona waktu Asia/Jakarta, 3 oauthScopes (spreadsheets, script.scriptapp, userinfo.email) |

Library CDN di `index.html`: Chart.js 4.5.1, chartjs-plugin-datalabels 2.2.0, bootstrap-icons 1.11.2.

**Project Google terkait (dari `clasp list`, 23 Nov 2026):**

| Project | Script ID | Peran |
|---|---|---|
| NS RECORD (backend + UI) | `1kBpAPeF5EJAi--ERnez3eTwTrCu0fykMtkiSSn_6gr_6rikaBAI1UUQ_` | Deployment `@31 "NS RECORD 2.0"` (dipakai pengguna; ID deployment lama, versi 30 = 1.77 tersimpan untuk rollback) dan `@HEAD` (kode `ACTIVE/` terbaru, URL `/dev`, berjalan sebagai pengguna pembuka) |
| HRShellWebApp | `1Gw1P9TuJ1cAzBFSCfZAkN4tiV_VN5l_6RjmIUNnoGgKWlZuyZYfDbqKD` | Redirector lama (`CONFIG!A2`); tidak dipakai `ACTIVE/` |

---

## 2. Workflow

### 2.1 Pembukaan halaman dan login (sesi)

1. Pengguna membuka URL web app dengan profil Chrome domain. Google menolak akun di luar domain sebelum kode jalan (gerbang data satu-satunya, DECISION-003).
2. `doGet()` merender `index.html` (template) dan memuat `TrialFrontendHr.html` lewat `includeHtml_`.
3. `boot_()` memanggil `getSessionUserInfo()`:
   - `resolveIdentity_('')` mengambil email sesi lalu `getKaryawanProfileByEmail_` (kolom Email sheet KARYAWAN).
   - Sukses: `currentUser` diisi, profil tampil di sidebar, `switchTab('hr_headcount')`.
   - Email tak terdaftar / tak terbaca / error / timeout 30 dtk: `renderLogin_()` menampilkan form NIK/password.
4. Form: `submitLogin_` memanggil `userLogin(nik, password)`: cek pembatas (5 gagal per 15 menit per NIK, cache `nsloginfail_<nik>`), cocokkan NIK dan Password di sheet KARYAWAN (password kosong ditolak), sukses mengembalikan `nik,nama,departemen,jabatan` saja.
5. **Tidak ada filter modul.** Keempat tab terbuka untuk siapa pun yang sampai ke tahap ini. NIK/password hanya identitas tampilan, bukan batas keamanan.

### 2.2 Memuat satu tab

`switchTab(key)` -> `TrialHrController.loadTab(view)` -> `beginLoad_` (loader + watchdog) -> `google.script.run.getNs<X>Data(nik[, periodeIso])` -> `requireModuleAccess_` (hanya cek ada sesi Google atau pemanggil terjadwal; `nik` dari client diabaikan) -> baca payload siap (`_NS_DASHBOARD_CACHE`) -> bila tak ada: cache skrip (`CacheService`, TTL 600 dtk) -> bila tak ada: hitung dari `MASTER KARYAWAN` (`nsBuildRecords_`) -> JSON `{status, message, data}` -> `renderView` -> `renderHeadcount/Contract/Recruitment/Manning`.

### 2.3 Refresh harian (scheduler ~01:00)

`nsInstallDailyDashboardRefresh()` (admin, dijalankan sekali dari GAS Editor) memasang trigger harian untuk `nsRefreshDashboardCache_`. Trigger berjalan tanpa pengguna: ambil `LockService`, bersihkan cache, panggil `getNsHeadcountData/Contract/Recruitment` dan `getNsManningData` untuk tiap periode YTD dengan NIK = Script Property `NS_DASHBOARD_REFRESH_NIK` (jalur scheduler di `requireModuleAccess_`), tulis hasilnya ke `_NS_DASHBOARD_CACHE` (potongan 45000 karakter) dan ringkasan bulanan ke `NS HEADCOUNT MONTHLY`.

---

## 2A. Pemetaan fungsi (dibangkitkan dari kode 23 Nov 2026)

Pemanggil = fungsi lain di dua berkas `.gs`; `-` = hanya dipanggil dari luar (browser/trigger/editor). Nomor baris mengacu `ACTIVE/`.

### `ns record.gs`

| Fungsi | Baris | Peran, baca/tulis | Dipanggil oleh |
|---|---|---|---|
| `nsAuthCacheKeyPrefix_`, `nsAuthCacheMetaKey_`, `nsAuthCacheGet_LastGen_`, `nsAuthCacheSet_LastGen_` | 103-235 | Penyusun kunci cache KARYAWAN (namespace per spreadsheet, generasi) | fungsi cache lain |
| `nsSplitByBytes_` | 116 | Memecah teks per batas byte (aman Unicode) | `nsAuthCachePut_` |
| `nsAuthCacheGet_` / `nsAuthCachePut_` | 151 / 182 | Baca/tulis cache KARYAWAN terpotong (maks 90000 byte x 25), verifikasi generasi dan panjang | `getKaryawanData_` |
| `nsAuthInvalidateCache_` | 236 | Hapus cache KARYAWAN | `nsClearAuthCache` |
| `nsAuthGetProperty_` | 251 | Baca Script Property dengan fallback | pembaca ID dan admin |
| `getKaryawanSpreadsheetId_`, `getHrSpreadsheetId_` | 259, 263 | ID spreadsheet (Property lalu fallback) | `getKaryawanData_`, diagnostik |
| `getKaryawanData_` | 273 | Baca tab KARYAWAN (cache 120 dtk lalu sheet); melempar bila gagal baca | profil, `userLogin`, `hasModuleAccess_` |
| `getKaryawanColIndexMap_` | 296 | Peta header -> indeks (nik, nama, departemen, jabatan, level, otorisasi, password, email) | profil, `userLogin` |
| `getModuleAccessMapFromRow_`, `hasModuleAccess_` | 328, 415 | Izin 4 modul dari kolom KARYAWAN. **Tidak dipakai gerbang data lagi**; hanya `getSessionUserInfo` dan `nsSelfCheck` (informasi) | -, diagnostik |
| `getSignatureFromRow_`, `nsBuildProfileFromRow_` | 348, 360 | Susun profil dari baris | profil |
| `getKaryawanProfileByEmail_` / `...ByNik_` | 377 / 397 | Cari profil; `null` bila tak ada, melempar bila sheet tak terbaca | `resolveIdentity_`, `nsInstallDailyDashboardRefresh_` |
| `nsAdminNikList_`, `nsAdminEmailList_`, `nsIsAdminProfile_` | 437-465 | Allowlist admin dari Property `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS` (fail closed) | gerbang admin |
| `resolveIdentity_` | 466 | Email sesi -> profil KARYAWAN; tanpa email: hanya NIK = `NS_DASHBOARD_REFRESH_NIK` (scheduler) | `requireModuleAccess_` (jalur scheduler), admin, `getSessionUserInfo` |
| **`requireModuleAccess_`** | 535 | **Gerbang endpoint data**: lolos bila ada email sesi Google; tanpa email hanya jalur scheduler; parameter `nik` dan modul diabaikan | 4 endpoint `getNs*` |
| `nsCheckLoginThrottle_`, `nsRecordLoginFailure_`, `nsClearLoginThrottle_` | 578-605 | Pembatas login (cache `nsloginfail_<nik>`, 5x/900 dtk) | `userLogin` |
| **`userLogin`** | 606 | Login NIK+password terhadap KARYAWAN (RPC publik) | browser (`submitLogin_`) |
| `nsAssertAdmin_`, `nsIsAdmin_` | 643, 655 | Gerbang admin (melempar bila bukan admin) | fungsi admin |
| **`getSessionUserInfo`** | 667 | Deteksi otomatis profil Chrome; kirim `nik,nama,departemen,jabatan,email,isAdmin,modules[]` (RPC publik) | browser (`boot_`) |
| `nsSelfCheck`, `nsClearAuthCache` | 711, 755 | Diagnostik dan bersihkan cache; admin saja | editor GAS |
| `doGet`, `includeHtml_` | 768, 777 | Sajikan `index.html`; sisipkan partial | Google / template |

### `ns domain.gs` (modul IIFE; wrapper global di baris 1609-1672)

| Kelompok | Fungsi (baris) | Peran |
|---|---|---|
| Normalisasi | `nsTrim_` 166, `nsNormalizeTag_` 170, `nsTitleCase_` 175, `nsLookupMap_` 183, `nsNormalizeJabatan_` 191, `nsClassifyBagian_` 195, `nsNormalizeGender_` 206, `nsNormalizeJoinVia_` 213, `nsNormalizeReferensi_` 219, `nsNormalizeSimple_` 223 | Merapikan ejaan sumber (peta `NS_JABATAN_MAP`, `NS_BAGIAN_MAP`, `NS_REFERENSI_MAP`) |
| Tanggal | `nsParseDate_` 229, `nsStartOfDay_` 283, `nsDiffDays_` 289, `nsToIsoDate_` 295, `nsCalcAge_` 299, `nsCalcTenure_` 307, `nsContractBucket_` 316 | Parsing dan hitung usia, masa kerja, bucket kontrak (30/60/90 hari) |
| Baca sumber | `nsGetSpreadsheet_` 328, `nsGetSheet_` 335, `nsBuildColumnIndex_` 348, `nsCell_` 407, **`nsBuildRecords_` 418** | Baca `MASTER KARYAWAN` per judul kolom (alias), bentuk rekaman; dipakai 5 pemanggil |
| Agregasi | `nsCountBy_` 529, `nsCountBySegment_` 540, `nsAgeBucket_` 565 | Hitung per dimensi dan segmen (aktif/nonAktif/all) |
| Cache | `nsCacheKey_` 578, `nsCacheGet_` 582, `nsCachePut_` 591, `nsCacheRemove_` 600 | Cache skrip TTL 600 dtk |
| Payload siap | `nsGetDashboardCacheSheet_` 606, `nsReadPreparedPayload_` 615, `nsResetPreparedCache_` 638, `nsWritePreparedPayloads_` 645 | Baca/tulis `_NS_DASHBOARD_CACHE` |
| **Endpoint** | **`getNsHeadcountData` 659, `getNsContractData` 779, `getNsRecruitmentData` 935, `getNsManningData` 1207** | Masing-masing memanggil `requireModuleAccess_` lebih dulu |
| Manning | `nsFindColumn_` 1038, `nsBuildManningColumnIndex_` 1051, `nsParsePeriode_` 1059, `nsBuildYtdPeriodeList_` 1082, `nsGetYtdPeriode_` 1100, `nsGetManningSheet_` 1106, `nsBuildManningRecords_` 1119, `nsBuildCostCenterBagianMap_` 1159, `nsBuildAktualManningPadaPeriode_` 1178 | Rencana (tab `MANNING DISTRIBUTION`) vs aktual (headcount aktif per periode) |
| Bulanan | `nsGetOrCreateHeadcountMonthlySheet_` 1461, `nsWriteHeadcountMonthly_` 1473 | Tulis `NS HEADCOUNT MONTHLY` |
| Scheduler | `nsInstallDailyDashboardRefresh_` 1506, `nsRefreshDashboardCache_` 1533 | Pasang trigger harian; isi ulang semua cache |
| Global (RPC/editor) | `getNs*Data` 1609-1625, `nsRecordSelfTest` 1626 (P1, admin), `nsInstallDailyDashboardRefresh` 1635 (P2, admin), `nsRefreshDashboardCache_` 1639, `nsInspectSpreadsheetLive` 1645 (P3+P4, admin) | Pintu masuk publik |

**Frontend:** `index.html` (`boot_`, `renderLogin_`, `submitLogin_`, `renderGate_`, `renderUser_`, `switchTab`, `bindNavigation_`, `beginLoad_`/`endLoad_`/`guardLoadHandler_`, `loaderHtml_`, `showToast_`); `TrialFrontendHr.html` (`TrialHrController`: `loadTab` 921, `refreshCurrentView`, `renderView`, `renderHeadcount` 1183, `renderContract` 1289, `renderRecruitment` 1679, `renderManning` 1758, grafik `makeBarChart/DonutChart/LineChart`, filter `set*`/`clear*`, `copyActionBriefing`, `copyManningBriefing`).

---

## 2B. Input / output dan dependensi

### Kontrak RPC (browser -> `google.script.run`)

| RPC | Input | Output (JSON string) | Gerbang | Sumber data |
|---|---|---|---|---|
| `getSessionUserInfo()` | - | `status`, `data{nik,nama,departemen,jabatan,email,isAdmin,modules[]}` | sesi Google -> email terdaftar di KARYAWAN | KARYAWAN |
| `userLogin(nik, password)` | NIK, password | `data{nik,nama,departemen,jabatan}`; password/tanda tangan/email TIDAK dikirim | pembatas 5x/15 mnt | KARYAWAN |
| `getNsHeadcountData(nik)` | nik (diabaikan) | `kpi{totalAktif,totalNonAktif,total,rataUsia,rataMasaKerjaBulan}`, `aktifData/nonAktifData/allData{perDepartement,perBagian,perSection,perJabatan,perGroup,perGender,perRing,perUsia,perPendidikan,perMasaKerja,drilldown}`, `warnings{duplicateNiks,missingColumns}` | sesi Google | MASTER KARYAWAN |
| `getNsContractData(nik)` | nik (diabaikan) | `kpi{...urgent14Hari,eval30Hari,plan60Hari,kritis30Hari,warning60Hari,watchlist90Hari,lewatJatuhTempo}`, tiga segmen `{perUrutan,perBucket,perTahunKontrak,perSection,perJabatan,tenureBreakdown,watchlist,tanpaTanggalKontrak}`, `warnings` | sesi Google | MASTER KARYAWAN |
| `getNsRecruitmentData(nik)` | nik (diabaikan) | `kpi{total,totalAktif,totalNonAktif,jumlahSumber,jumlahReferensi}`, tiga segmen `{total,perJoinVia,perReferensi,referensiMapByJoinVia,perReasonKeluar,perRing,perKecamatan,trenMasuk}`, `warnings` | sesi Google | MASTER KARYAWAN |
| `getNsManningData(nik, periodeIso)` | nik (diabaikan), periode `YYYY-MM-01` | `periodeList`, `selectedPeriode`, `actualAsOf`, `kpi{totalPlan,totalActual,gap,fulfillmentPercent,readinessScore,topShortages,topSurpluses,...}`, `perCostCenter`, `perDepartemen`, `perTypeCostCenter`, `trend`, `trendByType`, `warnings{...,costCenterTanpaRencana,tanpaTanggalMasuk,nonAktifTanpaTanggalKeluar}` | sesi Google | MASTER KARYAWAN + MANNING DISTRIBUTION |

Format seragam: `{status:'success'|'forbidden'|'error', message, data}`. Fungsi admin (`nsSelfCheck`, `nsClearAuthCache`, `nsRecordSelfTest`, `nsInstallDailyDashboardRefresh`, `nsInspectSpreadsheetLive`) hanya dari GAS Editor dan menolak non-admin.

### Dependensi runtime

| Komponen | Bergantung pada | Catatan |
|---|---|---|
| Semua endpoint | `requireModuleAccess_` (`ns record.gs`) | `ns domain.gs` TIDAK mandiri: tanpa `ns record.gs` endpoint gagal |
| Fungsi admin dan `nsInstallDailyDashboardRefresh_` | `nsAssertAdmin_`, `getKaryawanProfileByEmail_`, `getHrSpreadsheetId_` | dari `ns record.gs` |
| Script Properties | `NS_ADMIN_NIKS` / `NS_ADMIN_EMAILS` (admin; kosong = semua fungsi admin menolak), `NS_DASHBOARD_REFRESH_NIK` (jalur scheduler; NIK harus terdaftar di KARYAWAN), `NSRECORD_SPREADSHEET_ID`, `KARYAWAN_SPREADSHEET_ID` (opsional) | |
| Cache | `NS_KARYAWAN_V2:<ssId>:...` (KARYAWAN, 120 dtk), `nsloginfail_<nik>` (900 dtk), kunci `nsCacheKey_` (HR, 600 dtk) | |
| Tab ditulis | `_NS_DASHBOARD_CACHE`, `NS HEADCOUNT MONTHLY` (dibuat otomatis) | satu-satunya penulisan ke spreadsheet HR |
| Akun deploy | wajib punya akses baca (dan tulis untuk dua tab di atas) ke spreadsheet HR dan KARYAWAN | `USER_DEPLOYING` |
| Eksternal | CDN Chart.js, datalabels, bootstrap-icons | tanpa CDN grafik tidak tampil |

---
## 3. Struktur Data — tab `MASTER KARYAWAN`

Header **baris 1**, data mulai **baris 2**.

**35 kolom (A:AI)** dengan sistem **Dynamic Column Tagging**.

| Col | Header Terbaru | Alias / Legacy Header | Dipakai |
|---|---|---|---|
| A | `No` | `No.` | — |
| B | `NIK` | `Nik`, `No NIK` | identitas (**tidak unik**, lihat §4) |
| C | `No KTP` | `KTP`, `No. KTP` | dibaca (`noKtp`) |
| D | `Nama` | `Nama Karyawan` | identitas, watchlist |
| E | `TEMPAT` | `Tempat`, `Tempat Lahir` | tempat lahir |
| F | `TANGGAL LAHIR` | `Tanggal Lahir`, `Tanggal` | tanggal lahir → **sumber usia** |
| G | `USIA` | `Usia` | **TIDAK dibaca** — string statis, dihitung ulang dari F |
| H | `JENIS KELAMIN` | `Jenis Kelamin`, `Gender`, `JK` | donut gender (normalisasi `L`/`P`) |
| I | `DEPARTEMEN` | `Departement`, `Departemen`, `Dept` | headcount (**di-reclass**, lihat §4) |
| J | `SECTION` | `Section`, `Bagian` | headcount section + penentu reclass |
| K | `JABATAN` | `Jabatan`, `Job Title` | penentu reclass departemen |
| L | `MESIN` | `Mesin` | dibaca (`mesin`) |
| — | `COST CENTER` | `Cost Center`, `CC` | **dipakai sejak 6 Agu 2026** — join key ke sheet `MANNING DISTRIBUTION` (`costCenter`, panel Manning). Posisi kolom aktual bergeser-geser antar revisi sheet; ditemukan lewat Dynamic Column Tagging, bukan huruf kolom tetap. |
| M | `GROUP` | `Group`, `Grup` | sebaran group shift |
| N | `TANGGAL MASUK` | `Tanggal Masuk`, `Tgl Masuk` | **sumber masa kerja** + tren rekrutmen |
| O/P/Q | `TAHUN`/`BULAN`/`HARI` | — | **TIDAK dibaca** — statis, basi |
| R | `URUTAN KONTRAK` | `Keterangan Kontrak`, `Urutan Kontrak` | siklus kontrak (`Kontrak ke-1`..`ke-10`) |
| S | `TANGGAL AKHIR KONTRAK`| `Tgl Akhir Kontrak`, `Tanggal Akhir Kontrak` | **watchlist + bucket jatuh tempo** |
| — | `TANGGAL AWAL KONTRAK` | — | dibaca sejak 28 Agu 2026 (tglAwalKontrak) — watchlist memakai kolom ini, fallback tanggalMasuk kalau kosong (fix B3). |
| T | `ALAMAT LENGKAP` | `Alamat Lengkap`, `Alamat` | dibaca (`alamatLengkap`) |
| U | `DESA` | `Desa` | dibaca (`desa`) |
| V | `RT` | `Rt` | dibaca (`rt`) |
| W | `RW` | `Rw` | dibaca (`rw`) |
| X | `KELURAHAN` | `Kelurahan`, `Kp` | dibaca (`kelurahan`) |
| Y | `KECAMATAN` | `Kecamatan` | panel Rekrutmen |
| Z | `KOTA/KABUPATEN` | `Kota/Kabupaten`, `Kota / Kabupaten` | dibaca (`kota`) |
| AA | `PROVINSI` | `Provinsi` | dibaca (`provinsi`) |
| AB | `RING` | `Ring` | domisili (Ring 1–4) |
| AC | `JOIN VIA` | `Join Via` | **retensi per sumber** (TKD/KMJ/LINK) |
| AD | `REFERENSI JOIN` | `Referensi`, `Referensi Join` | panel Rekrutmen |
| AE | `JALUR JOIN` | `Jalur Join` | dibaca (`jalurJoin`) |
| AF | `STATUS` | `Status` | `AKTIF` / `NON AKTIF` — pemisah utama |
| AG | `TANGGAL EFEKTIF NON AKTIF`| `Tanggal Efektif Non Aktif`, `Tanggal Efektifk Non Aktif` | masa kerja saat keluar |
| AH | `ALASAN KELUAR` | `Reason Keluar`, `Alasan Keluar` | dibaca, panel Turnover |
| AI | `PENDIDIKAN` | `Pendidikan` | panel Headcount (`perPendidikan`) |

---

### 3.1 Struktur Data — sheet `KARYAWAN` (auth, spreadsheet DATA KARYAWAN terpisah)

Header baris 1, data mulai baris 2. Kolom inti yang dibaca kode (posisi huruf bisa beda, tetap dicari by index tetap A-G untuk kolom inti — lihat `getKaryawanData_`/`nsUserResponse_`):

| Kolom | Isi | Dipakai |
|---|---|---|
| A | NIK | identitas, login |
| B | Nama | ditampilkan di sidebar user |
| C | Departemen | ditampilkan di sidebar user (`uRl`) |
| D | Jabatan | — |
| E | Otorisasi | `otorisasi` di response, tidak dipakai untuk gating modul |
| F | Password | `userLogin` (plain text, dicocokkan string) |
| G | Email | dicocokkan ke `Session.getActiveUser().getEmail()` untuk SSO & prioritas identitas |

Kolom **modul akses** dicari **by nama header** (bukan huruf tetap) via `NS_ACCESS_MODULES` (`getModuleAccessMapFromRow_`), nilai `1` = akses, selain itu = tidak:
- `NS Headcount`, `NS Contract`, `NS Recruitment`, **`NS Manning`** (ditambahkan 6-7 Agu 2026 bersamaan modul Manning; wajib diisi manual oleh admin untuk NIK yang berhak, tidak ada default akses).

Sheet ini juga punya banyak kolom **di luar cakupan NS Record** (dipakai app lain yang berbagi spreadsheet yang sama — Output Summary, Performance Monitoring, OEE Dashboard, Downtime Dashboard, Reject Rate, Material Balance, TPP, MOM, Berat, Absorb, Rewet, Tanda Tangan, TASKLIST, dll) — NS Record hanya baca 7 kolom inti + kolom modul di atas, tidak menyentuh kolom lain.

---

### 3.2 Struktur Data — sheet `MANNING DISTRIBUTION` (spreadsheet HR DASHBOARD)

Header baris 1, data mulai baris 2, dicari by nama header (`NS_MANNING_COLUMN_ALIASES`):

| Header | Field internal | Catatan |
|---|---|---|
| `Type` | `type` | `STAFF` / `IDL` / `DL` |
| `Periode` | `periode` (parsed) | Format campur `MM.YYYY` atau `M(M)YYYY` — lihat `nsParsePeriode_` di §2 |
| `Comp` | `comp` | dibaca, tidak dipakai di payload response |
| `Comp Code` | `compCode` | dibaca, tidak dipakai di payload response |
| `Cost Center` | `costCenter` | **join key** ke `COST CENTER` di MASTER KARYAWAN |
| `Head count` | `headCount` | angka rencana (plan) |
| `Nama Cost Center` | `namaCostCenter` | label tampilan (lebih rinci dari Departemen, lihat §2 `nsBuildCostCenterBagianMap_`) |

**Catatan penting:** tab `TRAINING` yang ada di spreadsheet yang sama **kosong/rusak** — cuma berisi 1 sel `#REF!` (formula error dari referensi yang sudah terhapus), tidak ada header maupun data. Tidak dibaca oleh kode manapun; kalau suatu saat mau dipakai, sheet sumbernya harus diperbaiki dulu oleh yang punya akses edit.

---

## 4. Normalisasi & Masalah Data Sumber

Sheet diisi manual HR bertahun-tahun. Normalisasi dilakukan **saat baca saja** — sheet tidak pernah ditulis ulang.

**Normalisasi kategori (7 Des 2026, audit kecocokan data REF).** Hanya merapikan ejaan/kapitalisasi/tanda baca; pengelompokan makna sengaja tidak dilakukan.

| Kolom | Fungsi | Aturan |
|---|---|---|
| `PENDIDIKAN` | `nsNormalizePendidikan_` | huruf besar; semua jurusan `SMK ...` -> `SMK`; `Madrasah Aliyah`/`MA` -> `SMA` (asumsi setara, ubah bila HR tidak setuju) |
| `MESIN` | `nsNormalizeMesin_` | `BHP 4` -> `BHP4`; varian `TSP (AHP)` disatukan; `TIDAK ADA` -> tidak diketahui (tidak ada mesin); huruf besar |
| `ALASAN KELUAR` | `nsNormalizeAlasan_` | spasi rapi + huruf besar; hanya sinonim di `NS_ALASAN_MAP` yang digabung (`MENDAPAT` -> `MENDAPATKAN PEKERJAAN BARU`) |
| `DESA`, `KELURAHAN`, `KECAMATAN`, `KOTA`, `PROVINSI` | `nsCleanPlace_` + `nsUnifyPlaceVariants_` | buang `: . , ;` di tepi; ejaan yang hanya beda spasi/tanda baca disatukan ke bentuk terbanyak (mis. `Babakan Cikao` -> `Babakancikao`) |

Belum dinormalisasi (butuh keputusan bisnis): pengelompokan 23 alasan keluar ke kategori; salah ketik yang bukan beda spasi (mis. `BABAKANCIKAAO`); kolom `COST CENTER` yang berisi nama provinsi.

---

---

## 5. Konsekuensi Berdiri Sendiri

Aplikasi tidak bergantung pada fungsi `WebApp.gs`/`dt qdash.gs` portal DT SUMMARY. Lapisan yang di portal disediakan `WebApp.gs`, `dt qdash.gs`, `trial_auth_domain.gs`, dan `TrialFrontendCore.html` ditulis ulang di `ns record.gs` dan `index.html` (nama dan kontrak `requireModuleAccess_` dipertahankan agar `ns domain.gs` tetap verbatim dari portal ditambah patch P1-P4). Sumber kebenaran modul HR: `ACTIVE/` (DECISION-002 + konsolidasi 7 Des 2026); portal diparkir.

Peta runtime lebih rinci: `documentation/runtime_dependency_mapping.md`.

---

## 6. Deployment

> Deployment memakai `clasp` dari workspace TERPISAH di scratchpad sesi (file `.clasp.json` dengan `scriptId` di atas dan `rootDir: "."`; salin `ns record.gs` -> `ns record.js`, `ns domain.gs` -> `ns domain.js`, `index.html`, `TrialFrontendHr.html`, `appsscript.json`). Jangan taruh `.clasp.json` di folder sinkron. Login `clasp` global per akun (`~/.clasprc.json`). `clasp push` mengubah `@HEAD` saja; deployment `@30` tidak berubah sampai `clasp version` + `clasp deploy -i <deploymentId> -V <n>`.

- Terakhir: 7 Des 2026 dipush ke `@HEAD` lalu dibuat versi 31 "NS RECORD 2.0" dan deployment produksi diarahkan ke versi itu (login deteksi profil Chrome + form cadangan, header KARYAWAN dicari dinamis, normalisasi kategori). Teruji di browser 7 Des 2026: login otomatis profil Chrome berhasil, dashboard Headcount termuat (471 aktif / 359 non-aktif).
- **Pelajaran deploy:** `clasp update-deployment` oleh akun lain (Miftahul) membuat `/exec` memberi 403 "You need access" untuk semua pengguna sampai akun itu memberi izin: buka editor, jalankan satu fungsi (mis. `nsInspectSpreadsheetLive`; ditolak gerbang admin, tidak masalah) dan setujui izinnya. Lebih aman: deploy dari editor atas nama pembuat script (Iman).
- Sumber data HR sebenarnya = Script Property `NSRECORD_SPREADSHEET_ID` (berbeda dari ID fallback di kode: fallback 72 aktif vs app 471 aktif). Catat ID aslinya di sini setelah dikonfirmasi.
- Rollback cepat: `clasp update-deployment <deploymentId> --versionNumber 30 --user default` (kembali ke 1.77). Rollback kode: push isi `LIVE-NS-RECORD-HEAD-2026-11-23/backend/` kembali.
- Manifest: `executeAs: USER_DEPLOYING`, `access: DOMAIN`.

### 6.1 Menyalakan prepared dashboard (sekali saja)

Dari GAS Editor, sebagai admin (akun di `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS`): jalankan `nsInstallDailyDashboardRefresh`. Pastikan `NS_DASHBOARD_REFRESH_NIK` terisi NIK yang ada di KARYAWAN. Cek halaman Triggers: handler `nsRefreshDashboardCache_`, harian ~01:00 (+/- 15 menit). `clasp push` TIDAK memperbarui trigger; jalankan ulang installer bila jadwal berubah.

---

## 7. Gating Akses (DECISION-003, 23 Nov 2026)

- **Satu-satunya gerbang data = profil Google domain** (deploy "Anyone within domain"). `requireModuleAccess_` hanya memastikan ada email sesi, atau pemanggil terjadwal.
- **Tidak ada filter modul.** Kolom `NS Headcount/Contract/Recruitment/Manning` di KARYAWAN tidak lagi dipakai gerbang (masih dikirim `getSessionUserInfo` sebagai informasi, tidak dipakai UI).
- **NIK/password bukan batas keamanan.** Akun domain mana pun dapat memanggil endpoint `getNs*` langsung dari konsol browser dan membaca seluruh data HR (kontrak, data pribadi), termasuk yang tidak terdaftar di KARYAWAN. NIK dari client diabaikan server.
- **Admin:** fungsi berefek samping/diagnostik menolak kecuali akun ada di allowlist (`nsAssertAdmin_`, fail closed).
- Mempersempit akses kelak: ubah `requireModuleAccess_` saja (mis. wajib email terdaftar di KARYAWAN atau kolom modul bernilai 1).
- Password masih plaintext di kolom `Password` sheet KARYAWAN (dipakai bersama aplikasi lain; lihat bagian 10).

---

## 8. Testing

- Gerbang wajib: `node tools/verify-v2.cjs` (58 cek: sesi dan deteksi email, tanpa filter modul, login/throttle/tanpa kebocoran password, 4 endpoint, gerbang admin, jalur scheduler, gagal-baca vs tidak-terdaftar, integritas cache). Berjalan di mock GAS tanpa jaringan.
- `tools/harness.js` dan `tools/check_html.js` adalah suite lama untuk arsip monolit Sep 2026 (3 file) — tidak sesuai dengan `ACTIVE/` saat ini.
- Belum diuji: render browser sungguhan, deployment live, perilaku `getActiveUser()` di domain (uji `@HEAD` oleh pengguna).
- Fixture `tools/sheet_values.json` (PII, di-ignore git) dari `python tools/dump_sheet.py`.

---

## 9. Standar Kode

- **Executable code WAJIB 100% ASCII**.
- Wajib `SpreadsheetApp.openById(...)`.

---

## 10. Belum Dikerjakan

- **Isi `NS_ADMIN_EMAILS`/`NS_ADMIN_NIKS`** (fungsi admin ditolak untuk semua akun) dan uji tab Kontrak, Rekrutmen, Manning di browser.
- **Panel Turnover & Reason Keluar** — kolom `Reason Keluar` dibaca tapi belum ada panel khusus.
- **Drill-down profil per orang** — modal detail karyawan.
- **Tren per Cost Center per bulan di Manning** — `trend`/`trendByType` masih agregat.
- **Password plaintext di sheet KARYAWAN** — sheet dipakai bersama aplikasi lain; mengubah ke hash merusak login mereka. Perlu keputusan lintas aplikasi.
- **Regresi dibanding arsip monolit Sep 2026:** peringatan kualitas data (`warnings`) tidak ditampilkan UI; pencarian merender ulang tiap ketikan; tidak ada deep link tab awal; analisis komposisi DL/IDL/STAFF dan drilldown Contract lama tidak ada.
- **Indeks GitNexus/Graphify** masih berbasis arsip lama (belum diindeks ulang terhadap struktur 5 file `ACTIVE/`).

---

## 11. Changelog

### 7 Des 2026 - Konsolidasi ACTIVE-v2/ -> ACTIVE/
- Memindahkan seluruh isi `ACTIVE-v2/` menimpa `ACTIVE/`, menghapus `ACTIVE/ShellWebApp.gs` dan folder `ACTIVE-v2/` agar hanya ada satu folder kerja aktif (`ACTIVE/`).
- Verifikasi lokal terhadap remote `@HEAD`: seluruh 5 berkas kode di `ACTIVE/` identik byte-for-byte dengan `@HEAD`; `tools/verify-v2.cjs` diperbarui mengarah ke `ACTIVE/` (58/58 pass).
- Catatan arsip: kode monolit Sep 2026 tetap tersimpan di riwayat git (`HEAD`) dan `LIVE-NS-RECORD-HEAD-2026-11-23/backend/`.

### 23 Nov 2026 - Model akses DECISION-003, login deteksi profil Chrome, push ke @HEAD
- Ditemukan Script ID backend `1kBpAPeF5EJAi--...` (tidak tercatat di repo); salinan live diarsipkan di `LIVE-NS-RECORD-HEAD-2026-11-23/`. Kode live (NS RECORD 1.77, monolit 1897 baris) berbeda dari `ACTIVE-v2/`.
- `ns record.gs`: `requireModuleAccess_` tanpa filter modul (gerbang = sesi Google domain); tambah `userLogin` + pembatas login. `index.html`: `boot_` memakai `getSessionUserInfo` (deteksi profil Chrome), form NIK/password sebagai cadangan; gating sidebar per modul dihapus. `appsscript.json`: `USER_DEPLOYING`. `TrialFrontendHr.html`: fungsi mati `pillClass` dibuang (paritas portal F-34b).
- `tools/verify-v2.cjs`: 47 -> 58 cek. Dokumen: `ACTIVE-v2/DECISION-003.md`, dokumen ini diperbarui.
- Pelajaran: salinan kerja `ACTIVE/` ditemukan tertimpa isi `ACTIVE-v2/` (belum ter-commit); versi aslinya ada di git HEAD (`ns record.gs` identik dengan live). Jangan menyimpulkan isi "arsip" dari salinan kerja tanpa membandingkan dengan git/live.


### 28 Agu 2026 (sore) — Perbaikan hasil audit integritas (B1, C1, A1, B3, B5, C5, B2, D5)
- **B1 (kritis)**: `nsParseDate_` — string tanggal angka ber-pemisah kini di-parse manual dengan konvensi Indonesia (hari-bulan-tahun) SEBELUM fallback `new Date()`. Sebelumnya `05/06/2020` terbaca 6 Mei (format US) — tanggal lahir/masuk/akhir kontrak bertipe string dengan hari <= 12 bergeser diam-diam. Rollover senyap (mis. 31 Feb) kini ditolak via verifikasi komponen. Dilindungi 6 test baru di harness.
- **A1 (keamanan)**: endpoint data FAIL-CLOSED — fallback `client-nik` (bisa dipalsukan dari console browser) ditolak di `requireModuleAccess_`; identitas wajib dari email sesi Google. Deploy salah kini = menolak semua request, bukan membocorkan data.
- **C1 (performa)**: sheet KARYAWAN tidak lagi dibaca 2x per request — memo per-invocation + CacheService 5 menit. Konsekuensi: perubahan akses/password efektif maksimal 5 menit.
- **B3**: `tglAwalKontrak` di watchlist kini dibaca dari kolom `TANGGAL AWAL KONTRAK` yang asli (fallback `tanggalMasuk` kalau kosong).
- **B5**: kartu KPI Contract mengikuti segment switcher (dihitung dari `perBucket` payload segmen, bukan `d.kpi` yang selalu AKTIF).
- **C5**: warning NIK duplikat kini tampil di semua panel, bukan hanya Headcount.
- **B2 (digantikan 4 Sep 2026)**: Aktual Manning sekarang direkonstruksi pada akhir periode terpilih memakai Tanggal Masuk dan Tanggal Efektif Non Aktif; bukan lagi snapshot hari ini. Cache server untuk Manning juga dihapus agar dropdown periode dan Pareto selalu membaca perubahan sheet terbaru.
- **D5**: dead payload `perKeteranganKontrak` + fungsi `sortKontrak` + whitelist `cSiklus` di check_html dibuang.
- **A2 (tidak dikerjakan, dicatat di §10)**: password plaintext sheet KARYAWAN perlu keputusan lintas-aplikasi (sheet dipakai bersama DAM PORTAL & EWO).

### 4 Sep 2026 — Prepared dashboard, periode YTD, dan validasi Recruitment
- **Periode Manning:** dropdown otomatis Jan sampai bulan berjalan terhadap `NOW()`. Default selalu bulan berjalan; data aktual bulan berjalan dihitung sampai hari ini dan periode lampau sampai akhir bulan.
- **Prepared dashboard:** trigger installable sekitar 01.00 Asia/Jakarta menyiapkan payload Headcount, Contract, Recruitment, dan setiap periode Manning YTD. `_NS_DASHBOARD_CACHE` dipakai aplikasi agar tidak menghitung raw MASTER KARYAWAN saat user membuka panel; `NS HEADCOUNT MONTHLY` adalah audit trail yang terlihat.
- **UI Manning:** struktur peringatan diperbaiki (penutup DOM lengkap), tabel ditata grid responsif, dan label Cost Center kecil tidak lagi bertumpuk di Pareto.
- **Recruitment:** Retensi sumber, tren perekrutan, dan alasan keluar kini selalu memakai seluruh riwayat; filter AKTIF/NON AKTIF tidak lagi menghasilkan retensi 100% palsu atau chart alasan keluar kosong.

### 4 Sep 2026 - Pemetaan arsitektur dan semantic/neural graph diperbarui
- **Peta runtime:** ditambahkan runtime_dependency_mapping.md untuk memisahkan
  shell redirect, autentikasi, source sheet, cache siap-baca, endpoint analitik,
  dan renderer UI. Ini adalah rujukan untuk melacak perubahan tanpa menebak
  tab sumber.
- **SVG:** semantic_neural_dependency_map.svg kini menunjukkan jalur
  CONFIG!A2 -> Shell -> backend -> index.html, empat endpoint, jalur bot
  harian, dan kontrak Cost Center Manning.
- **Semantic/neural:** Graphify dibangun ulang (391 node / 5.800 edge).
  GitNexus diindeks ulang dengan PDG dan 281 embedding; semantic exact-scan
  aktif. Vector search belum diklaim aktif karena ekstensi platform tidak ada.

### 28 Agu 2026 — Git repo + GitNexus live + perbaikan tooling & harness
- **Git repo diinisialisasi** (branch `main`, baseline commit) — `detect-changes` GitNexus sekarang berfungsi. `.gitignore` mengecualikan `REF/` & `tools/sheet_values.json` (PII, audit A3), `.gitnexus/`, `graphify-out/cache/`, `node_modules/`.
- **GitNexus analyze dijalankan**: `.gitnexus/run.cjs` + skill project `.claude/skills/gitnexus/` terbuat; index 293 simbol / 564 edges / 25 flows. Perintah dengan `-r` wajib via `npx gitnexus` (bukan `run.cjs`) karena nama repo ber-spasi terpecah oleh wrapper shell — dicatat di `AGENTS.md` bagian "Workflow Project".
- **`tools/dump_sheet.py` diperbaiki**: path absolut basi (folder lama `0. EMPLOYEE NS RECORD`) → relatif ke repo; ekspor 32 → 35 kolom (A:AI) sehingga `TANGGAL EFEKTIF NON AKTIF`, `ALASAN KELUAR`, `PENDIDIKAN` ikut masuk fixture. `openpyxl` ditambahkan ke `requirements.txt` (file sekalian dikonversi UTF-16 → UTF-8).
- **Drift harness (eks-§10) teratasi**: fixture di-regenerasi dari xlsx aktual (758 record / 459 aktif / 299 non-aktif). Investigasi membuktikan 12 assertion gagal murni drift data — sheet sumber berubah (+13 record, 2 NIK duplikat sudah diperbaiki HR di sumber, banyak kontrak diperpanjang → bucket `aman >90` naik 147→276) — BUKAN regresi kode (semua cek struktural/gating/login/manning tetap PASS, agregat konsisten internal). Ekspektasi di-update dengan komentar anti-ubah-tanpa-bukti-output. Harness & check_html hijau.
- **`package.json` name** diperbarui: `0.-employee-ns-record` → `hr-dashboard`.

### 7 Agu 2026 — Modul Manning Distribution live & terverifikasi + klarifikasi arsitektur spreadsheet
- **Modul Manning Distribution resmi berfungsi di produksi.** Root cause link sidebar tidak muncul (dibahas panjang 6-7 Agu): kolom permission `NS Manning` belum ada di sheet `KARYAWAN`. Setelah kolom ditambahkan (header `NS Manning`, nilai `1` untuk NIK berhak), modul langsung tampil tanpa perlu deploy ulang apa pun (murni perubahan data, bukan kode).
- **Klarifikasi identitas 2 spreadsheet yang dipakai app ini** (sempat jadi sumber kebingungan saat debug):
  - **`HR DASHBOARD`** (ID `1qSTpi6OwUOBoORIALBCdwWehH-R0L8az4vwuaOV3shU`, `NSRECORD_SPREADSHEET_ID`) — berisi `MASTER KARYAWAN`, `MANNING DISTRIBUTION`, `CONFIG`, `TRAINING` (kosong/rusak), `Design Dashboard`, `MOM`, `STSP Karyawan`, `LIB`. Judul file ini sebelumnya berbeda, diganti jadi "HR DASHBOARD" murni untuk branding/fokus — **tidak mengubah ID maupun isi sheet apa pun**, karena GAS buka spreadsheet by ID bukan by judul.
  - **`DATA KARYAWAN`** (ID `14OTl9xYINyRIqnJ2AEaCJFD_D9tNRRueNgFby6FjY9o`, `KARYAWAN_SPREADSHEET_ID`) — file **terpisah**, berisi sheet `KARYAWAN` (auth) yang dipakai bersama app lain (DAM PORTAL, EWO, dll). Sheet ini **hanya dipakai untuk identitas + gate otorisasi** (lihat §3.1) — tidak pernah jadi sumber data yang ditampilkan di panel manapun; seluruh isi panel 100% dari spreadsheet HR DASHBOARD.
- **Dokumentasi struktur `CONFIG` sheet diperjelas** (§1.1): `A2` = Link App (dibaca kode), `A5` = Link Shell (referensi manual saja).
- **Jebakan deployment GAS didokumentasikan** (§1.1, §6): deployment/version baru = snapshot beku kode saat itu; lupa deploy ulang setelah edit = URL live tetap sajikan kode lama. Ini penyebab utama sesi debug panjang sebelum akhirnya ketahuan akar masalah sebenarnya ada di data (kolom permission), bukan di kode maupun proses deploy.

### 6 Agu 2026 — Modul Manning Distribution (rencana vs aktual)
- **Endpoint baru** `getNsManningData(nik, periodeIso)`: bandingkan headcount rencana (sheet `MANNING DISTRIBUTION`) dengan aktual (`MASTER KARYAWAN`) per Cost Center dan per Departemen, dengan dropdown pilih periode + tren rencana bulanan.
- **Kolom baru dibaca dari MASTER KARYAWAN**: `COST CENTER` (sebelumnya ada di sheet tapi tidak pernah dibaca kode) - jadi join key ke sheet `MANNING DISTRIBUTION`. Departemen per Cost Center diturunkan otomatis dari mayoritas `bagian` karyawan aktual di Cost Center itu (sheet Manning sendiri tidak punya kolom Departemen).
- **Permission baru**: kolom `NS Manning` di sheet KARYAWAN (pola sama seperti 3 modul lain - admin isi `1` untuk NIK yang boleh akses). **Kolom ini harus ditambahkan manual ke sheet KARYAWAN produksi** sebelum modul ini bisa dipakai siapa pun.
- **Prasyarat sheet**: tab `MANNING DISTRIBUTION` harus ada di spreadsheet NS Record yang sama (`NSRECORD_SPREADSHEET_ID`), dengan kolom `Type, Periode, Comp, Comp Code, Cost Center, Head count, Nama Cost Center`. Format `Periode` boleh campur `MM.YYYY` (string) atau `M(M)YYYY` (angka) - dinormalisasi otomatis oleh `nsParsePeriode_`.
- **Bug fix infrastruktur test**: `tools/harness.js` dan `tools/check_html.js` memakai path absolut hardcode ke folder lama `0. EMPLOYEE NS RECORD` (sebelum rename ke `0. HR DASHBOARD` 28 Jul 2026) - keduanya gagal total (`ENOENT`) sejak rename dan baru ketahuan saat modul ini dikerjakan. Diganti ke path relatif.
- **Temuan terpisah (belum diperbaiki)**: setelah harness bisa jalan lagi, ketahuan 5 assertion regresi headcount/contract sudah drift dari `tools/sheet_values.json` saat ini (`total` 749 vs ekspektasi lama 745, `aman >90 hari` 151 vs 147, dll - beda konsisten ~4 baris). Kemungkinan `sheet_values.json` di-refresh setelah angka ekspektasi ditulis. Perlu investigasi terpisah, bukan bagian dari perubahan Manning ini.

### 28 Jul 2026 — Branding HR DASHBOARD & Multi-Level Interactive Analytics
- **Branding Renaming**: Mengubah seluruh identitas aplikasi dari `NS RECORD` menjadi **`HR DASHBOARD`** (`index.html`, `<title>`, logo sidebar, dan `ShellWebApp.gs` `.setTitle('HR DASHBOARD')`).
- **Fixed Navigation Sidebar**: Menetapkan `position: fixed` pada sidebar agar tidak tergulung saat scroll tabel.
- **Soft Pastel Amber Percentage Pill**: Memperbarui datalabel persentase grafik dengan pill frosted pastel amber (`rgba(254, 243, 199, 0.95)` / `#92400e`) untuk keterbacaan yang lembut dan elegan.
- **1-to-1 Dual Y-Axis Pareto Scaling**: Menyesuaikan kalkulasi `leftMax` dan `rightMax` agar titik persentase berada sejajar di atas batang diagram tanpa menabrak label.
- **Multi-Level Drill-Down & Mother-Daughter Filters**:
  - Klik diagram Masa Kerja (`cTahunKontrak`) memunculkan breakdown `Distribusi Departemen / Section` & `Distribusi Jabatan / Posisi` dan menyaring tabel Watchlist.
  - Klik diagram Section (`cTahunSection`) menyaring diagram Jabatan dan tabel Watchlist khusus untuk section tersebut.
  - Klik diagram Jabatan (`cTahunJabatan`) menyaring tabel Watchlist khusus untuk jabatan yang dipilih.
  - Menambahkan chip indikator filter komposit dengan aksi reset per-level & reset total.
- **Interactive Column Header Table Sorting**: Seluruh 11 header kolom pada tabel Watchlist mendukung sorting **Small to Big / Big to Small** dengan indikator panah `▲`/`▼`.
- **Backend Payload**: Menambahkan `buildContractTenureBreakdown_` dan payload `tenureBreakdown` pada `ns record.gs`.

### 16 Jul 2026 — Rilis awal
- Web App mandiri NS RECORD dengan 3 modul (Headcount, Contract, Recruitment).
