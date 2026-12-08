<!-- PLATFORM-POINTER:start -->
## Platform PC (aturan umum, tools, skill)

Aturan umum lintas proyek dan agen dimuat dari berkas GLOBAL agen di PC ini (`~/.claude/CLAUDE.md`, `~/.gemini/GEMINI.md`, `~/.codex/AGENTS.md`; Windows `%USERPROFILE%\...`), bukan dari folder sinkron. Deteksi: bila bagian "Aturan Umum Lintas Proyek dan Agen" tidak ada di konteks Anda, platform belum terpasang di PC ini; jalankan `python3 "<akar GoogleDrive/MEX ANTIGRAVITY>/_platform/install_platform.py"` (Windows: `python`), lalu mulai ulang sesi. Berkas ini hanya memuat konfigurasi spesifik proyek; aturan proyek yang lebih ketat menang.
<!-- PLATFORM-POINTER:end -->

## Tools dan skill (global)

Context7, GitNexus, Graphify, Superpowers, Anthropic Skills, dan LangGraph berlaku universal dan diatur di aturan umum global (bagian "0. Tools dan skill" pada `~/.claude/CLAUDE.md`, `~/.gemini/GEMINI.md`, `~/.codex/AGENTS.md`). Jangan menyalin daftar tools ke berkas ini; tulis hanya aturan spesifik proyek.

<!-- monorepo-global-setup -->
## Setup Global vs Lokal — WAJIB

Semua setup AI tools, skill, plugin, MCP server, dan runtime inti berada di **level GLOBAL (PC / akar monorepo)** — **BUKAN** di dalam folder project ini. Yang disimpan/dikelola secara lokal di project ini **HANYA dependensi lokal dan skrip spesifik project**.

### Level GLOBAL (PC & akar monorepo — jangan duplikasi di folder ini)
- **Aturan lintas proyek**: berkas global agen (`~/.claude/CLAUDE.md`, `~/.gemini/GEMINI.md`, `~/.codex/AGENTS.md` via `_platform/install_platform.py`).
- **Shared core & Python**: `shared_core/core_setup.py` (`init_gitnexus()`, `init_graphify()`, `init_langgraph()`, `init_all()`), Python `venv` tunggal di `<root>/venv` (lokal per PC dari `<root>/requirements.txt`), dan registry GitNexus global di `<root>/.gitnexus-home`.
- **CLI & MCP server global**: `gitnexus`, `ctx7`, `context7-mcp`, `clasp`, `gh`, `mmdc`, `node`/`npm`/`pnpm`, `rclone`/`gd-sync`. Konfigurasi MCP disimpan di config global agen (`~/.gemini/antigravity/mcp_config.json`, `~/.claude.json`, `~/.codex/config.toml`), **bukan** `.agents/mcp_config.json` lokal.
- **Skills & plugins AI global**: 12 skill GitNexus (`~/.agents/skills/` & `~/.claude/skills/`), 15 skill Superpowers (plugin Claude Code `superpowers@claude-plugins-official`, Codex, dan symlink global Antigravity `~/.gemini/config/skills/`), serta Anthropic/synced skills di Claude Code (`~/.claude/skills/synced/`).

### Level LOKAL (khusus project `0. HR DASHBAORD`)
- **Hanya dependensi lokal** (di luar folder sinkron Google Drive: Linux `~/.local/share/hr-dashbaord-deps`, Windows `C:\npm-local\hr-dashbaord`, dikelola lewat `ensure-deps.cjs` — tidak di-commit).
- **Skrip, uji, & konfigurasi spesifik project**: `package.json`, `tools/verify-v2.cjs`, `tools/tests/`, `tools/sync-docs.cjs`, `tools/audit-headers.cjs`, `tools/audit-docs.cjs`, `tools/dump_sheet.py`, `sync-graphify.*`, `.gitignore`, dan artefak regenerable lokal (`graphify-input/`, `graphify-out/`).

**DILARANG** membuat salinan lokal `.agents/skills/`, `.claude/skills/`, `.agents/mcp_config.json`, `venv/`, atau setup ulang GitNexus/Graphify/LangGraph/Context7/Superpowers di dalam folder project ini. Pengecualian: salinan skill `gitnexus-*` di `.claude/skills/` ditulis otomatis oleh `gitnexus analyze`; jangan diedit dan bukan sumber kebenaran (yang berlaku skill global). Selalu gunakan setup global & import dari `shared_core`.

<!-- /monorepo-global-setup -->

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **HRDASHBOARD**.

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? Bootstrap with `npx`, `bunx`, or `pnpm dlx` — e.g. `bunx gitnexus@latest analyze` (npm 11 npx crash; #1939).

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers, processes, and risk. Never substitute grep for graph analysis. For unified PDG impact, add `mode: "pdg"` with optional `line: <N>` — it returns statement-level `affectedStatements` over CDG + REACHING_DEF and inter-procedural symbols in `interproceduralByDepth`/`byDepth`; no-layer/degraded PDG results are UNKNOWN-risk notes (`--pdg` layer). CLI equivalent: `node .gitnexus/run.cjs impact "symbolName" --direction upstream --mode pdg --line <N> --repo .`.
- **MUST analyze graph changes before committing.** Use `detect_changes({scope: "all"})` (MCP) or `node .gitnexus/run.cjs detect-changes --scope all --repo .` (CLI fallback). `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review: `detect_changes({scope: "compare", base_ref: "main"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).
- For control/data dependence, `pdg_query({mode: "controls", target: "fileOrSymbol"})` answers "under what condition does X run?" (CDG, incl. guard clauses) and `pdg_query({mode: "flows", target, variable})` traces "where does variable Y flow?" (REACHING_DEF). `--pdg` layer.

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/HRDASHBOARD/context` | Codebase overview, check index freshness |
| `gitnexus://repo/HRDASHBOARD/clusters` | All functional areas |
| `gitnexus://repo/HRDASHBOARD/processes` | All execution flows |
| `gitnexus://repo/HRDASHBOARD/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->

<!-- project-workflow:start -->
# Workflow Project (baseline 7 Des 2026)

HR DASHBOARD (NS RECORD 2.0): web app Apps Script untuk pelaporan karyawan Non Staff PT DAM. Rujukan utama: `documentation/ns_record_architecture.md` (satu sumber kebenaran), `documentation/runtime_dependency_mapping.md`, `ACTIVE/DECISION-003.md`, `ACTIVE/README-DEPLOY.md`.

- **Aturan folder kode (WAJIB, agar modul tidak tercampur)**: kode HR dibagi per modul, satu sub-folder di `ACTIVE/` = satu project Apps Script: `ACTIVE/DEPT KPI/` (Departemen KPI), `ACTIVE/OPR/` (Operation), `ACTIVE/EMA/` (Employee Administration). Kode sebuah modul hanya boleh ada di sub-foldernya, dan jangan menyalin kode antar-modul. Isi akar `ACTIVE/` (`ns record.gs`, `ns domain.gs`, `index.html`, `TrialFrontendHr.html`, `appsscript.json`) = kode produksi NS RECORD 2.0 lama; tidak dipindah atau dihapus sebelum ada keputusan. `ns domain.gs` memuat 4 patch keamanan permanen (`grep -c "PATCH P[0-9]" "ns domain.gs"` -> 3) yang tidak boleh hilang.
- **Repo**: remote `origin` = `https://github.com/yuliuskevin161-sketch/HRDashboard` (branch `main`; dimigrasikan 8 Des 2026). Remote `lama` = `https://github.com/imannurchaedi-max/HRDASHBOARD` (cadangan, tidak dipakai lagi). `.git` tidak tersinkron antar PC: PC lain mengganti remote sendiri. `git pull` sebelum mulai; commit per perubahan selesai; `git add <berkas>` satu per satu. JANGAN commit `REF/` atau `tools/sheet_values.json` (PII, di-gitignore). Jangan taruh data produksi/PII di repo.
- **Akun kerja agen (WAJIB, khusus project HR DASHBOARD)**: satu-satunya akun untuk `clasp`, Sheets/Drive API, dan kredensial lain adalah akun domain PT DAM milik Yulius, profil clasp **`kevin`** (`clasp -u kevin ...`; `python3 tools/fetch_sheet.py <id|alias> <tab> --summary --user kevin`). Email lengkap ada di memori agen, sengaja tidak ditulis di repo publik. DILARANG memakai profil/token akun lain (`default`, `manex`, dst.) dan DILARANG menjalankan skrip yang menyegarkan atau mengiterasi semua profil di `~/.clasprc.json`. Token tidak dicetak/ditulis ke berkas; `--out` hanya ke folder di luar repo; sheet berisi PII dibaca dengan `--summary`. Tulis ke sheet, push, dan deploy tetap butuh persetujuan eksplisit. Aturan ini hanya untuk project ini; project lain memakai akun dan aturannya sendiri.
- **Produksi**: project NS RECORD (scriptId `1kBpAPeF5EJAi--ERnez3eTwTrCu0fykMtkiSSn_6gr_6rikaBAI1UUQ_`), deployment tetap di versi 31 "NS RECORD 2.0"; rollback ke versi 30. Prosedur deploy via `clasp` dan pelajarannya: arsitektur bagian 6.
- **Akses**: `executeAs: USER_DEPLOYING` + `DOMAIN`. Login utama = profil Chrome (`getSessionUserInfo`, email sesi -> kolom Email sheet KARYAWAN); cadangan = form NIK/password (`userLogin`). Tanpa filter modul; gerbang data = profil Google domain. Fungsi admin fail-closed: butuh Script Property `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS` (saat ini kosong). Scheduler hanya menerima NIK di `NS_DASHBOARD_REFRESH_NIK`.
- **Trigger scheduler (WAJIB dicek)**: refresh harian ~01:00 adalah trigger time-based (pemasang `nsInstallDailyDashboardRefresh`, handler `nsRefreshDashboardCache_`). Trigger adalah objek runtime: `clasp push` dan deploy TIDAK mengubahnya (insiden DT SUMMARY 10 Sep 2026: jadwal direvisi di kode tiga kali, pemasang tidak dijalankan, trigger lama jalan diam-diam berhari-hari). Setelah mengubah jadwal atau handler: (a) jalankan `nsInstallDailyDashboardRefresh` sekali dari editor oleh akun di allowlist admin (`NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS`; fail-closed bila kosong), (b) buka halaman Triggers dan cocokkan jam dan handler dengan kode. Deploy sukses bukan bukti jadwal baru aktif. Rincian fungsi admin: `ACTIVE/README-DEPLOY.md`.
- **Aturan header dinamis (WAJIB)**: kolom sheet dicari lewat nama header, bukan posisi/hitungan kolom; header wajib hilang = gagal tertutup dengan pesan jelas.
- **Sumber data**: sheet KARYAWAN di DATA KARYAWAN (auth; jangan diubah, dipakai aplikasi lain); sheet HR dari Script Property `NSRECORD_SPREADSHEET_ID` (bukan ID fallback di kode).
- **Rencana**: pecah jadi tiga modul (HR Department KPI, HR Operation, Employee Administration); daftar pekerjaan terbuka: arsitektur bagian 8-9.

## Sebelum mengedit simbol apa pun
- `PYTHONPATH="<akar monorepo>" python3 -c "from shared_core.core_setup import run_gitnexus; run_gitnexus('impact', '<namaSimbol>', '-d', 'upstream', '-r', '0. HR DASHBAORD', repo_root='.')"` (atau MCP `impact`); laporkan blast radius. Contoh: `nsBuildRecords_` = HIGH (5 pemanggil).
- Indeks membaca salinan `graphify-input/active/*.js`: sinkronkan dulu dengan `npm run sync:docs` (menyalin ACTIVE/ dan documentation/ ke `graphify-input/`, dan menyamakan `AGENTS.md`/`gemini.md` dengan `CLAUDE.md`; tes `doc-sync` menjaganya), lalu `run_gitnexus('analyze','--index-only',repo_root='.',check=False)`. `sync-graphify.ps1` usang.
- GitNexus: utamakan MCP global (`impact`, `detect_changes`). Cadangan CLI setara: `shared_core.run_gitnexus` (contoh di atas) atau `node .gitnexus/run.cjs <perintah>` (dipakai blok GitNexus otomatis di bawah). Jangan membuat instalasi GitNexus baru di folder ini.

## Setelah mengubah `ACTIVE/` atau `documentation/`
- `npm test`: **WAJIB hijau** = `node tools/verify-v2.cjs` (83 cek) + tes tooling `node --test tools/tests/*.test.cjs` (31 tes: berkas agen identik, salinan `graphify-input/` identik, fungsi yang dipanggil HTML via `google.script.run` ada di `.gs` dan tidak privat, alias header wajib lengkap dan field yang dibaca kode terdaftar, dokumen aktif tidak merujuk path, skrip npm, atau fungsi yang hilang). `npm run audit:headers` memeriksa aturan header dinamis (statis + header fixture lokal bila ada); `npm run audit:docs` memeriksa rujukan dokumen aktif (CLAUDE.md, documentation/*.md, README-DEPLOY). Bila merah karena paritas: `npm run sync:docs` (juga dijalankan sesudah `gitnexus analyze`, yang menulis ulang blok di berkas agen). Edit `CLAUDE.md` saja; `AGENTS.md` dan `gemini.md` adalah salinannya.
- Fixture dari xlsx: `python3 tools/dump_sheet.py` (lebar dihitung dari header). Baca sheet live baca-saja: `python3 tools/fetch_sheet.py` (`--summary`; `--out` hanya di luar repo).
- Dokumentasi: perbarui `documentation/ns_record_architecture.md` bila arsitektur/kontrak berubah; salin ke `graphify-input/documentation/`.

## Sebelum commit
- GitNexus `detect_changes` (berkas harus staged agar terlihat); `git status`; pastikan tidak ada PII ter-stage.

## Catatan
- Blok di antara marker `gitnexus:start/end` ditulis ulang otomatis oleh `analyze`: jangan edit di dalamnya.
- `graphify-out/cache/`, `node_modules/` tidak di-commit. Dependensi lokal di luar folder sinkron (`ensure-deps.cjs`).
- Arsip (hanya rujukan, bukan kode kerja): `LIVE-NS-RECORD-HEAD-2026-11-23/` (salinan live v30), `SNAPSHOT-PORTAL-2026-11-23/`.
<!-- project-workflow:end -->

