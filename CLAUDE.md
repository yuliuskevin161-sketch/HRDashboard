<!-- TOOLS-GUIDANCE: pembagian tugas tools AI di monorepo ini -->

<!-- PLATFORM-POINTER:start -->
## Platform PC (aturan umum, tools, skill)

Aturan umum lintas proyek dan agen dimuat dari berkas GLOBAL agen di PC ini (`~/.claude/CLAUDE.md`, `~/.gemini/GEMINI.md`, `~/.codex/AGENTS.md`; Windows `%USERPROFILE%\...`), bukan dari folder sinkron. Deteksi: bila bagian "Aturan Umum Lintas Proyek dan Agen" tidak ada di konteks Anda, platform belum terpasang di PC ini; jalankan `python3 "<akar GoogleDrive/MEX ANTIGRAVITY>/_platform/install_platform.py"` (Windows: `python`), lalu mulai ulang sesi. Berkas ini hanya memuat konfigurasi spesifik proyek; aturan proyek yang lebih ketat menang.
<!-- PLATFORM-POINTER:end -->

## Panduan Penggunaan Tools AI (WAJIB dibaca sebelum bekerja)

Gunakan tools yang TEPAT untuk tiap langkah - pakai yang paling ringan yang cukup; jangan kerjakan manual apa yang bisa dikerjakan tool.

1. **Context7 (dokumentasi terkini)** - SEBELUM menulis kode yang memakai library/framework/API eksternal. Ambil docs versi-spesifik: MCP `resolve-library-id` -> `query-docs`, atau CLI `ctx7 library` -> `ctx7 docs`. Mencegah halusinasi API.

2. **GitNexus (peta codebase & blast radius)** - SEBELUM mengedit kode yang SUDAH ada: impact analysis (upstream) untuk tahu siapa yang memanggil & apa yang rusak. SETELAH edit: `detect-changes` sebelum commit. Jangan edit buta.

3. **Superpowers (disiplin proses)** - untuk SEMUA task pembangunan: spec -> plan -> TDD red/green -> subagent-driven development -> review (YAGNI & DRY).

4. **Anthropic Skills (keahlian task spesifik)** - untuk task khusus: dokumen `docx`/`pdf`/`pptx`/`xlsx`, `webapp-testing`, `frontend-design`, `mcp-builder`, dll. Sebut nama skill (mis. "Use the PDF skill to ...").

5. **LangGraph (orkestrasi workflow)** - untuk workflow multi-langkah/agent, rangkai sebagai graph.

6. **Graphify (anatomi kode/AST)** - untuk analisis struktur & data/control dependence mendalam.

Ketersediaan: Context7 = semua agent (CLI ctx7 + MCP aktif di Claude Code & Antigravity); Superpowers = Claude Code, Codex & Antigravity (symlink global ~/.gemini/config/skills/); Anthropic Skills = Claude Code.

Prinsip: **pintar** (fakta/docs, bukan tebak) -> **teliti** (TDD + impact analysis) -> **hemat** (load on-demand, plan-first, manfaatkan index).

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
- **Skrip, uji, & konfigurasi spesifik project**: `package.json`, `tools/verify-v2.cjs`, `tools/dump_sheet.py`, `sync-graphify.*`, `.gitignore`, dan artefak regenerable lokal (`graphify-input/`, `graphify-out/`).

**DILARANG** membuat salinan lokal `.agents/skills/`, `.claude/skills/`, `.agents/mcp_config.json`, `venv/`, atau setup ulang GitNexus/Graphify/LangGraph/Context7/Superpowers di dalam folder project ini. Selalu gunakan setup global & import dari `shared_core`.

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
# Workflow Project (terverifikasi 28 Agu 2026)

Repo ini punya remote GitHub: **https://github.com/imannurchaedi-max/HRDASHBOARD** (branch `main`). Klaim "SUDAH git" benar. **Koreksi 12 Nov 2026:** salinan lokal sempat kehilangan folder `.git` (kemungkinan karena sync) dan sudah disambungkan ulang ke commit `5fbd562`. Karena folder ini kini **kode kerja aktif** (DECISION-002): jalankan `git pull` sebelum mulai, commit tiap perubahan, dan JANGAN pernah commit `REF/` atau `tools/sheet_values.json` (PII — sudah di-`.gitignore`).

## Konsolidasi ACTIVE-v2/ → ACTIVE/ (7 Des 2026)

Per 7 Des 2026 seluruh kode kerja `ACTIVE-v2/` dipindahkan menimpa `ACTIVE/`, dan folder `ACTIVE-v2/` serta `ACTIVE/ShellWebApp.gs` dihapus agar hanya ada satu folder kerja aktif (`ACTIVE/`). Arsip monolit Sep 2026 tetap tersimpan di riwayat git (`HEAD`) dan `LIVE-NS-RECORD-HEAD-2026-11-23/backend/`.
Pemetaan arsitektur saat ini (`ACTIVE/` vs monolit lama Sep 2026):

| Lama (monolit Sep 2026, di git/`LIVE-NS-RECORD-HEAD-2026-11-23/`) | Aktif (`ACTIVE/`, eks-`ACTIVE-v2/`) | Status |
|---|---|---|
| `ns record.gs` 1.897 baris: `doGet`, login NIK/password + SSO, sesi, throttle, 4 endpoint HR, cache, scheduler | dipecah: `ns domain.gs` (logika HR, dari portal) + `ns record.gs` (auth SSO, cache izin, gerbang admin, `doGet`) + `appsscript.json` (manifest) | dipindah & dipecah |
| `index.html` 2.443 baris (shell + login + UI 4 modul) | `index.html` (shell: nav, tema, loader, bootstrap) + `TrialFrontendHr.html` (UI HR 2.134 baris dari portal) | dipindah & dipecah |
| `ShellWebApp.gs` (redirector via `CONFIG!A2`) | — `doGet` langsung di `ns record.gs` | dibuang |
| Login NIK/password: `userLogin`, `keepSessionAlive`, `revalidateUser`, throttle 5×/15 mnt | SSO profil Chrome (`getSessionUserInfo`) sebagai login utama + `userLogin` (NIK/password, throttle 5×/15 mnt) sebagai cadangan; `keepSessionAlive`/`revalidateUser` dihapus | diganti (DECISION-003, 23 Nov 2026) |
| `getKaryawanProfileByNik_`, `getKaryawanProfileByEmail_`, `hasModuleAccess_`, `getModuleAccessMapFromRow_` | diporting ke `ns record.gs` (`...ByNik_` hanya untuk jalur scheduler) | dipindah |
| `nsForbidden_`, `nsUserResponse_` | kontrak JSON endpoint domain | dihapus |
| `tools/harness.js`, `tools/check_html.js` | untuk arsip monolit Sep 2026 (sudah tidak sesuai struktur 5 file `ACTIVE/`) | usang |
| — | `tools/verify-v2.cjs` (58 cek), `DECISION-001/002/003.md`, `README-DEPLOY.md` | baru |

Aturan:

- **Semua perubahan kode HR dilakukan di `ACTIVE/`**.
- Arsip monolit Sep 2026 hanya dirujuk dari riwayat git / `LIVE-NS-RECORD-HEAD-2026-11-23/backend/` (jangan disalin utuh ke `ACTIVE/`, karena auth lamanya bertentangan dengan DECISION-003).
- Butuh fitur dari versi lama? **Port manual** bagian yang perlu saja, lalu **tambah cek baru** di `tools/verify-v2.cjs`.

## Sebelum mengedit simbol apa pun
- `python -c "from shared_core.core_setup import run_gitnexus; run_gitnexus('impact', '<namaSimbol>', '-d', 'upstream', '-r', '0. HR DASHBAORD', repo_root='.')"` — wajib; laporkan blast radius ke user. Contoh: `nsBuildRecords_` = HIGH (5 caller: 4 endpoint + selfTest).
- Gunakan GitNexus GLOBAL via `shared_core.run_gitnexus` (list args, aman untuk nama repo ber-spasi). Jangan pakai `.gitnexus/run.cjs` lokal.

## Setelah mengubah `ACTIVE/` (kode kerja aktif) atau `documentation/`
- `node tools/verify-v2.cjs` (atau `npm test`) — **WAJIB hijau**. Ini pengujian utama yang meng-cover `ACTIVE/` (58 cek: deteksi email sesi, tanpa filter modul, login/throttle/tanpa kebocoran password, gerbang admin, jalur scheduler, gagal-baca vs tidak-terdaftar, integritas cache, 4 endpoint, `doGet`).
- `tools/harness.js` dan `tools/check_html.js` disiapkan untuk arsip monolit Sep 2026 (3 file) — bukan tolok ukur kode `ACTIVE/` saat ini.
- `sync-graphify.ps1` juga masih berbasis skrip lama (`ACTIVE/*.gs` + `harness.js`/`check_html.js`) sehingga indeks GitNexus/Graphify bisa tertinggal; verifikasi kode langsung saat analisis.
- Refresh fixture dari xlsx: `python tools/dump_sheet.py` (path relatif ke repo, 35 kolom A:AI).

## Sebelum commit
- `python -c "from shared_core.core_setup import run_gitnexus; run_gitnexus('detect-changes', '-r', '0. HR DASHBAORD', repo_root='.')"` — verifikasi hanya simbol yang diharapkan yang berubah. Compare ke baseline: `--scope compare -b main`.
- `git status` — pastikan tidak ada file PII (`REF/`, `tools/sheet_values.json`) ter-stage; keduanya di-gitignore permanen.

## Catatan
- Blok di antara marker `gitnexus:start/end` di file ini ditulis ulang otomatis oleh `analyze` — jangan edit di dalamnya; tambahan project taruh di luar marker.
- `graphify-out/cache/` dan `node_modules/` lokal project tidak di-commit (regenerable). `.gitnexus/` & GitNexus CLI kini GLOBAL di root workspace.
- **DECISION-002 (12 Nov 2026) & Konsolidasi (7 Des 2026): `ACTIVE/` (eks-`ACTIVE-v2/`) adalah KODE KERJA AKTIF.** Development modul HR dilanjutkan **di sini**; **DT SUMMARY diparkir** — jangan mengembangkan modul HR di sana. Folder `ACTIVE-v2/` sudah digabung ke `ACTIVE/` dan dihapus pada 7 Des 2026; arsip monolit Sep 2026 tersimpan di riwayat git & `LIVE-NS-RECORD-HEAD-2026-11-23/`. **Per 7 Des 2026 kode ini sudah dipush ke `@HEAD` dan di-deploy ke `@31 "NS RECORD 2.0"`** project NS RECORD (scriptId `1kBpAPeF5EJAi--ERnez3eTwTrCu0fykMtkiSSn_6gr_6rikaBAI1UUQ_`; deployment ID yang dipakai pengguna tetap sama, versi lamanya `30 "NS RECORD 1.77"` tersimpan untuk rollback; salinan live pra-push ada di `LIVE-NS-RECORD-HEAD-2026-11-23/`); diuji di browser 7 Des 2026: login otomatis profil Chrome berhasil dan dashboard Headcount termuat; sumber data HR dibaca dari Script Property `NSRECORD_SPREADSHEET_ID` (bukan ID fallback di kode); fungsi admin masih ditolak untuk semua akun sampai `NS_ADMIN_EMAILS`/`NS_ADMIN_NIKS` diisi. Bila kelak portal dihidupkan lagi, prosedur porting balik ada di `ACTIVE/PORTING-BALIK.md`.
- **Jangan menaruh data produksi/PII di repo ini.** `REF/` dan `tools/sheet_values.json` tetap di-ignore.
- **`ACTIVE/` = modul HR hasil extract balik dari portal** (paritas rilis 8 Nov 2026, diverifikasi: frontend md5 identik, 68 fungsi backend sama). Sejak DECISION-002 file ini **boleh dikembangkan langsung** — tidak ada lagi salinan ulang dari portal. `TrialFrontendHr.html` masih salinan verbatim (hanya fungsi mati `pillClass` dihapus); kalau kamu mengubahnya, catat di README bahwa paritas portal sudah dilepas. `ns domain.gs` memuat **4 patch keamanan permanen** (didaftar di header file; cek `grep -c "PATCH P[0-9]" "ns domain.gs"` → 3) yang **tidak boleh hilang**.
- **Auth `ACTIVE/` (DECISION-003, 23 Nov 2026)**: manifest `executeAs: USER_DEPLOYING` + `access: DOMAIN`. Login utama = deteksi otomatis profil Chrome (`getSessionUserInfo`: email sesi -> kolom Email sheet KARYAWAN, seperti DT SUMMARY); cadangan = form NIK/password (`userLogin`). **Tanpa filter modul**; satu-satunya gerbang data = profil Google domain, jadi NIK/password hanya identitas tampilan dan akun domain mana pun bisa memanggil endpoint langsung (diterima pemilik). Spreadsheet dibaca akun deploy, pengguna tidak perlu akses sheet. Dokumen: `ACTIVE/DECISION-003.md`, `documentation/ns_record_architecture.md` bagian 2, 2A, 2B, 7.
- **Fungsi admin `ACTIVE/` fail-closed**: butuh Script Property `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS`. Scheduler harian berjalan tanpa user aktif dan hanya menerima NIK di `NS_DASHBOARD_REFRESH_NIK`.
<!-- project-workflow:end -->



<!-- SHARED AI TOOLS: monorepo root -->
## Shared AI Tools (Context7, Superpowers & Anthropic Skills — Global PC / Root)
- **Context7** - docs real-time (CLI `ctx7` v0.10.0 untuk semua agent; MCP `context7-mcp` aktif di Claude Code & Antigravity `~/.gemini/antigravity/mcp_config.json`). Guide: `CONTEXT7_GUIDE.md` (root).
- **Superpowers** - plugin skill agent (spec -> plan -> TDD -> subagent -> review). Aktif di level global untuk Claude Code (`superpowers@claude-plugins-official`), Codex, dan Antigravity (symlink di `~/.gemini/config/skills/`).
- **Anthropic Skills** - skill resmi Anthropic (`docx`/`pdf`/`pptx`/`xlsx`, `google-workspace`, `chrome-browser`, dll.) di Claude Code (`~/.claude/skills/synced/`).
- Monorepo context: `<root>/AGENTS.md` + `<root>/AI_INSTRUCTIONS.md`.
