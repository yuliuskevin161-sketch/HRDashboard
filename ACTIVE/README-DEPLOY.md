# ACTIVE - HR DASHBOARD (NS RECORD 2.0): deploy dan operasi

Baseline 7 Des 2026. Arsitektur dan data: `../documentation/ns_record_architecture.md`. Model akses: `DECISION-003.md`.

## Isi folder

| File | Isi |
|---|---|
| `ns record.gs` | auth/identitas, gerbang endpoint dan admin, `doGet` |
| `ns domain.gs` | logika HR, 4 endpoint, cache, scheduler (patch keamanan P1-P4 permanen) |
| `index.html`, `TrialFrontendHr.html` | shell dan UI |
| `appsscript.json` | manifest: `executeAs: USER_DEPLOYING`, `access: DOMAIN` |

## Deploy via clasp

Status: produksi = versi 31 "NS RECORD 2.0" (scriptId `1kBpAPeF5EJAi--ERnez3eTwTrCu0fykMtkiSSn_6gr_6rikaBAI1UUQ_`).

1. Siapkan workspace di luar folder sinkron dengan `.clasp.json` (`scriptId`, `rootDir: "."`). Salin `ns record.gs` -> `ns record.js`, `ns domain.gs` -> `ns domain.js`, ditambah `index.html`, `TrialFrontendHr.html`, `appsscript.json`.
2. `node tools/verify-v2.cjs` harus hijau.
3. `clasp push -f --user default` (mengubah `@HEAD`/`/dev` saja); uji di `/dev`.
4. `clasp create-version "<deskripsi>"`, lihat nomornya di `clasp list-versions`.
5. `clasp update-deployment <deploymentId> --versionNumber N --user default`; uji `/exec` di browser.

Peringatan: bila `update-deployment` dijalankan akun lain, `/exec` bisa 403 "You need access" sampai akun itu membuka editor, menjalankan satu fungsi, dan menyetujui scope. Deploy sebagai pembuat script. Rollback: `update-deployment ... --versionNumber 30` (1.77; kode di `../LIVE-NS-RECORD-HEAD-2026-11-23/backend/`).

## Script Properties

| Property | Isi |
|---|---|
| `NSRECORD_SPREADSHEET_ID` | ID sheet HR sumber live (catat ID aslinya di dokumen arsitektur) |
| `KARYAWAN_SPREADSHEET_ID` | opsional, override sheet auth |
| `NS_ADMIN_NIKS` / `NS_ADMIN_EMAILS` | admin (dipisah koma). **Kosong = semua fungsi admin ditolak** (disengaja; saat ini kosong) |
| `NS_DASHBOARD_REFRESH_NIK` | NIK akun scheduler; wajib terdaftar di KARYAWAN |

## Setelah deploy

- Buka `/exec` dari profil Chrome domain: harus login otomatis (email ada di kolom Email KARYAWAN) dan KPI Headcount muncul.
- Fungsi admin dijalankan dari editor oleh akun di allowlist: `nsSelfCheck`, `nsClearAuthCache` (setelah ubah hak/sheet), `nsRecordSelfTest`, `nsInspectSpreadsheetLive`, `nsInstallDailyDashboardRefresh` (pasang trigger harian ~01:00; `clasp push` tidak memperbarui trigger).
- Cache izin 120 detik: perubahan sheet KARYAWAN efektif setelah itu atau setelah `nsClearAuthCache`.
