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

## Konteks project (diperbarui 7 Des 2026)

### Konsolidasi `ACTIVE-v2/` -> `ACTIVE/` (7 Des 2026)

Per 7 Des 2026 seluruh kode kerja `ACTIVE-v2/` dipindahkan menimpa `ACTIVE/`, dan folder `ACTIVE-v2/` serta `ACTIVE/ShellWebApp.gs` dihapus. Arsip monolit Sep 2026 tetap tersimpan di riwayat git dan `LIVE-NS-RECORD-HEAD-2026-11-23/backend/`.

| Lama (monolit Sep 2026) | Aktif (`ACTIVE/`, eks-`ACTIVE-v2/`) |
|---|---|
| `ns record.gs` (1.897 baris: `doGet`, login NIK/password + SSO, sesi, throttle, 4 endpoint, cache, scheduler) | dipecah: `ns domain.gs` (logika HR) + `ns record.gs` (auth SSO, cache izin, gerbang admin, `doGet`) + `appsscript.json` |
| `index.html` (2.443 baris: shell + login + UI 4 modul) | `index.html` (shell: nav, tema, loader, bootstrap) + `TrialFrontendHr.html` (UI HR 2.134 baris) |
| `ShellWebApp.gs` (redirector `CONFIG!A2`) | dibuang - `doGet` langsung |
| Login NIK/password + throttle 5x/15 mnt | SSO profil Chrome + cadangan NIK/password (`userLogin`) |
| `tools/harness.js`, `tools/check_html.js` | usang (untuk arsip monolit Sep 2026) |
| - | `tools/verify-v2.cjs` (58 cek) menguji `ACTIVE/` |

Aturan: semua perubahan kode HR dilakukan di **`ACTIVE/`**; jangan menyalin file utuh dari arsip monolit Sep 2026 (auth lamanya bertentangan dengan DECISION-003); fitur lama diporting manual lalu tambah cek di `tools/verify-v2.cjs`.

- **DECISION-002 (12 Nov 2026) & Konsolidasi (7 Des 2026): `ACTIVE/` (eks-`ACTIVE-v2/`) adalah KODE KERJA AKTIF.** Development modul HR lanjut **di sini**; **DT SUMMARY diparkir** - jangan mengembangkan modul HR di sana.
- **`ACTIVE/`** = modul HR hasil **extract balik** dari portal (paritas rilis 8 Nov 2026, terverifikasi: frontend md5 identik, 68 fungsi backend sama). Sejak DECISION-002 **boleh dikembangkan langsung** - tidak ada lagi salinan ulang dari portal. `ns domain.gs` memuat **4 patch keamanan permanen** (didaftar di header file; cek `grep -c "PATCH P[0-9]" "ns domain.gs"` -> 3) yang tidak boleh hilang.
- **Auth `ACTIVE/` (DECISION-003, 23 Nov 2026)**: `executeAs: USER_DEPLOYING` + `DOMAIN`. Login utama = deteksi profil Chrome (`getSessionUserInfo`, email sesi -> kolom Email KARYAWAN), cadangan = form NIK/password (`userLogin`). Tanpa filter modul; gerbang data = profil Google domain saja. Detail: `ACTIVE/DECISION-003.md`, `documentation/ns_record_architecture.md` bagian 2, 7.
- **Fungsi admin `ACTIVE/` fail-closed**: butuh Script Property `NS_ADMIN_NIKS`/`NS_ADMIN_EMAILS`. Scheduler harian hanya menerima NIK di `NS_DASHBOARD_REFRESH_NIK`.
- **Uji sebelum deploy**: `node tools/verify-v2.cjs` untuk `ACTIVE/` (wajib hijau; ini pengujian utama untuk arsitektur aktif). `tools/harness.js` + `tools/check_html.js` hanya untuk arsip monolit Sep 2026.
- `sync-graphify.ps1` juga masih mengarah ke skrip/test lama sehingga indeks GitNexus/Graphify tidak up-to-date untuk modul `ns domain.gs`.
- Repo **punya remote GitHub**: `https://github.com/imannurchaedi-max/HRDASHBOARD` (branch `main`). Salinan lokal sempat kehilangan `.git` (sync) dan sudah disambungkan ulang 12 Nov 2026 ke commit `5fbd562`. `git pull` sebelum mulai, commit tiap perubahan; `REF/` dan `tools/sheet_values.json` di-ignore karena PII.
- Detail deploy + risiko: `ACTIVE/README-DEPLOY.md`.

# GEMINI.md

<!-- SHARED AI TOOLS: monorepo root -->
## Shared AI Tools (Context7, Superpowers & Anthropic Skills — Global PC / Root)
- **Context7** - docs real-time (CLI `ctx7` v0.10.0 untuk semua agent; MCP `context7-mcp` aktif di Claude Code & Antigravity `~/.gemini/antigravity/mcp_config.json`). Guide: `CONTEXT7_GUIDE.md` (root).
- **Superpowers** - plugin skill agent (spec -> plan -> TDD -> subagent -> review). Aktif di level global untuk Claude Code (`superpowers@claude-plugins-official`), Codex, dan Antigravity (symlink di `~/.gemini/config/skills/`).
- **Anthropic Skills** - skill resmi Anthropic (`docx`/`pdf`/`pptx`/`xlsx`, `google-workspace`, `chrome-browser`, dll.) di Claude Code (`~/.claude/skills/synced/`).
- Monorepo context: `<root>/AGENTS.md` + `<root>/AI_INSTRUCTIONS.md`.
