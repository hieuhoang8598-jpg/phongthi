#!/usr/bin/env python3
"""Trích nguyên văn code chấm Nghe / Đọc từ Apps Script sang máy chủ Supabase (Edge Function),
để hai nơi luôn chấm giống hệt nhau. Chạy lại mỗi khi sửa cách chấm trong apps-script/:
    python3 supabase/functions/tao-cham-nl.py
"""
import pathlib, re
GOC = pathlib.Path(__file__).resolve().parents[2]
NGUON = [GOC / 'apps-script' / '11-nghe-doc-phan-tich.gs', GOC / 'apps-script' / '12-nghe-doc-may-chu.gs']
CAN = ['const NL_LAMA', 'function nlText_', 'function nlChuan_', 'function nlKieu_', 'function nlChamO_', 'function nlCham_',
       'const NL_BAND', 'function nlBand_', 'function nlTimBangChung_', 'function phamViNL_', 'function tenPhamVi_', 'function ketQuaNL_']
chu = '\n'.join(p.read_text(encoding='utf-8') for p in NGUON)
ra = ['// TỰ SINH bởi tao-cham-nl.py từ apps-script/11, 12 — đừng sửa tay, sửa ở Apps Script rồi chạy lại.', '']
for dau in CAN:
    m = re.search(r'^' + re.escape(dau) + r'\b[^\n]*;$', chu, re.M) if dau.startswith('const') else None  # const 1 dòng
    m = m or re.search(r'^' + re.escape(dau) + r'\b.*?^\}' + (';' if dau.startswith('const') else ''), chu, re.S | re.M)
    if not m: raise SystemExit('Không tìm thấy: ' + dau)
    ra.append(m.group(0)); ra.append('')
ra.append('export { nlCham_, nlBand_, phamViNL_, tenPhamVi_, ketQuaNL_, nlKieu_ };')
(GOC / 'supabase' / 'functions' / '_shared' / 'cham-nl.js').write_text('\n'.join(ra) + '\n', encoding='utf-8')
print('Đã trích', len(CAN), 'phần')
