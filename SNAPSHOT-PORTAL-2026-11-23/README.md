# Snapshot modul HR dari portal DT SUMMARY (23 Nov 2026)

Salinan apa adanya dari `0. DT SUMMARY` (commit a12c3a7). ACTIVE/ TIDAK disentuh.

| Berkas di sini | Asal |
|---|---|
| `active trial/trial_hr_domain.gs` | `0. DT SUMMARY/active trial/trial_hr_domain.gs` |
| `active trial/TrialFrontendHr.html` | `0. DT SUMMARY/active trial/TrialFrontendHr.html` |
| `tests/hr-contract-visibility.test.cjs` | `0. DT SUMMARY/tooling/tests/` |

Tidak ikut (milik portal, bukan modul HR): `WebApp.gs`, `trial_auth_domain.gs` (`HR_ACCESS_MODULES`),
`dt qdash.gs` (`PORTAL_ACCESS_MODULES`), `TrialFrontendCore.html` (nav tab HR), `index.html` (kontainer `tabHr*`).
Pembanding ke versi kerja: `diff "../ACTIVE/ns domain.gs" "active trial/trial_hr_domain.gs"`.
Jangan menaruh data karyawan/PII di folder ini.
