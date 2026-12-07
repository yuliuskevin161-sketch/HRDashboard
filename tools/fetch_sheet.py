#!/usr/bin/env python3
"""Baca-saja: unduh/ringkas tab Google Sheet memakai token clasp yang sudah ada.

Pola sama dengan 0. DT SUMMARY/tooling/verification/fetch_master_tabs.py: tukar refresh token di
~/.clasprc.json (profil `default`) jadi access token di MEMORI, lalu ekspor CSV per tab
(.../gviz/tq?tqx=out:csv&sheet=NAMA). Sheets API tidak perlu aktif. Token tidak pernah dicetak
atau ditulis ke berkas. Akun clasp harus punya akses ke sheet; tiap PC perlu `clasp login` sendiri
(~/.clasprc.json tidak tersinkron).

Pemakaian:
  python3 tools/fetch_sheet.py karyawan KARYAWAN --summary
  python3 tools/fetch_sheet.py hr "MASTER KARYAWAN" --summary
  python3 tools/fetch_sheet.py hr "MASTER KARYAWAN" --out <folder DI LUAR repo>

--summary : cetak header, jumlah baris, dan jumlah sel terisi per kolom. TIDAK mencetak nilai sel
            (aman untuk sheet berisi password / data karyawan).
--out     : simpan CSV. DITOLAK bila folder keluaran berada di dalam repo ini (cegah PII ter-commit).
Alias ID: karyawan = sheet autentikasi (DATA KARYAWAN), hr = ID FALLBACK sheet HR di kode. Aplikasi live membaca
Script Property NSRECORD_SPREADSHEET_ID yang BISA BERBEDA (7 Des 2026: data fallback 72 aktif vs app 471 aktif);
untuk data yang sama dengan aplikasi, berikan ID dari Script Property sebagai argumen sheet.
"""
import argparse, csv, io, json, os, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ALIASES = {
    'karyawan': '14OTl9xYINyRIqnJ2AEaCJFD_D9tNRRueNgFby6FjY9o',
    'hr': '1qSTpi6OwUOBoORIALBCdwWehH-R0L8az4vwuaOV3shU',
}
REPO = Path(__file__).resolve().parent.parent


def access_token(user='default'):
    rc = Path(os.environ.get('CLASPRC') or Path.home() / '.clasprc.json')
    tokens = json.loads(rc.read_text(encoding='utf8')).get('tokens', {})
    t = tokens.get(user)
    if not t or not all(t.get(k) for k in ('client_id', 'client_secret', 'refresh_token')):
        sys.exit("profil clasp '%s' tidak ditemukan/tidak lengkap di %s (jalankan clasp login)" % (user, rc))
    data = urllib.parse.urlencode({
        'client_id': t['client_id'], 'client_secret': t['client_secret'],
        'refresh_token': t['refresh_token'], 'grant_type': 'refresh_token'}).encode()
    try:
        r = json.load(urllib.request.urlopen(urllib.request.Request('https://oauth2.googleapis.com/token', data), timeout=60))
    except urllib.error.HTTPError as e:
        sys.exit('penyegaran token gagal (HTTP %s)' % e.code)
    return r['access_token']


def fetch_rows(sheet_id, tab, token):
    url = 'https://docs.google.com/spreadsheets/d/%s/gviz/tq?tqx=out:csv&sheet=%s' % (sheet_id, urllib.parse.quote(tab))
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + token})
    try:
        body = urllib.request.urlopen(req, timeout=120).read().decode('utf8')
    except urllib.error.HTTPError as e:
        sys.exit('gagal baca (HTTP %s): akun clasp tidak punya akses, atau tab "%s" tidak ada' % (e.code, tab))
    return list(csv.reader(io.StringIO(body)))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('sheet', help='alias (karyawan|hr) atau ID spreadsheet')
    ap.add_argument('tab', help='nama tab')
    ap.add_argument('--summary', action='store_true', help='header + hitungan saja, tanpa nilai sel')
    ap.add_argument('--out', help='folder keluaran (di luar repo)')
    ap.add_argument('--user', default='default', help='profil clasp (default: default)')
    a = ap.parse_args()
    if not a.summary and not a.out:
        ap.error('pilih --summary atau --out <folder>')

    out = None
    if a.out:
        out = Path(a.out).expanduser().resolve()
        if out == REPO or REPO in out.parents:
            sys.exit('DITOLAK: folder keluaran ada di dalam repo (%s). Pakai folder di luar repo/scratchpad.' % REPO)

    sid = ALIASES.get(a.sheet, a.sheet)
    token = access_token(a.user)
    rows = fetch_rows(sid, a.tab, token)
    if not rows:
        sys.exit('tab kosong')
    # Google TIDAK error untuk nama tab yang tidak ada: diam-diam mengembalikan tab pertama.
    # Bandingkan dengan tab palsu; bila identik, hasil ini kemungkinan tab pertama, bukan "%s".
    if rows == fetch_rows(sid, '__tab_tidak_ada__', token):
        print('PERINGATAN: hasil identik dengan tab default Google (tab pertama). Bila "%s" bukan tab pertama,'
              ' namanya salah dan data ini BUKAN tab yang diminta.' % a.tab, file=sys.stderr)
    header = [h.strip() for h in rows[0]]
    data = [r for r in rows[1:] if any(c.strip() for c in r)]

    if a.summary:
        print('tab "%s": %d baris data, %d kolom' % (a.tab, len(data), len([h for h in header if h])))
        for i, h in enumerate(header):
            if h:
                filled = sum(1 for r in data if i < len(r) and r[i].strip())
                print('  %2d  %-34s terisi %d/%d' % (i + 1, h.replace('\n', ' ')[:34], filled, len(data)))

    if out:
        out.mkdir(parents=True, exist_ok=True)
        f = out / (a.tab.replace('/', '_').replace(' ', '_') + '.csv')
        with open(f, 'w', encoding='utf8', newline='') as fh:
            csv.writer(fh).writerows(rows)
        print('disimpan: %s (%d baris) - DATA SENSITIF, jangan masukkan ke repo' % (f, len(rows)))


if __name__ == '__main__':
    main()
