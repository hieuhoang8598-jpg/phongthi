#!/usr/bin/env python3
"""Trích nguyên văn bộ đọc đề từ Apps Script sang web (moi/js/doc-de/phan-tich.js), để "Tải đề lên" trên web
đọc file giống hệt cách Đồng bộ Kho đề. Chạy lại mỗi khi sửa cách đọc đề trong apps-script/:
    python3 moi/tao-doc-de.py
"""
import pathlib, re
GOC = pathlib.Path(__file__).resolve().parents[1]
AS = GOC / 'apps-script'
chu = '\n'.join((AS / f).read_text(encoding='utf-8') for f in
               ['05-ham-phu.gs', '11-nghe-doc-phan-tich.gs', '12-nghe-doc-may-chu.gs', '13-ky-nang-doc-file.gs', '19-ws-doc-file.gs'])
CAN = [
    # 05: tiện ích
    'function norm_',
    # 11: toàn bộ bộ phân tích đề Nghe / Đọc
    'const NL', 'function nlText_', 'function nlRuns_', 'function nlNoi_', 'function nlTrim_', 'function nlNoiDong_',
    'function nlNoiCauHoi_', 'function nlDapAn_', 'const NL_LAMA', 'function nlChuan_', 'function nlKieu_', 'function nlDangTuHD_',
    'function nlChenO_', 'function nlTextPos_', 'function nlCauHoi_', 'function nlSach0_', 'function nlLamSach_', 'function phanTichDeNL_',
    'function nlGiay_', 'function nlSach_',
    # 12: tóm tắt + gắn kỹ năng
    'const NL_BAN_DOC', 'function tomTatNL_', 'function ganKyNang_', 'function kyNangMau_',
    # 13: nhận ra file bài kỹ năng (web mới chưa nhận loại này)
    'function laFileKN_',
    # 19: Writing / Speaking
    'const WS_CFG', 'const WS_RE_DE', 'function laFileWS_', 'function wsHoa_', 'function wsPhan_', 'function phanTichWS_',
    'function wsCauHoi_', 'function tomTatWS_', 'function laWS_',
]
ra = ['// TỰ SINH bởi moi/tao-doc-de.py từ apps-script/05, 11, 12, 13, 19 — đừng sửa tay, sửa ở Apps Script rồi chạy lại.', '/* eslint-disable */', '']
dong = chu.split('\n')
def lay(dau):
    # từ dòng khai báo tới trước khai báo / chú thích cấp ngoài cùng kế tiếp (dòng bắt đầu ở cột 0, không phải "}")
    for i, d in enumerate(dong):
        if re.match(re.escape(dau) + r'\b', d):
            ra_ = [d]
            for d2 in dong[i + 1:]:
                if d2 and not d2[0].isspace() and not d2.startswith('}') and not d2.startswith(')') and not d2.startswith(']'): break
                ra_.append(d2)
            while ra_ and (not ra_[-1].strip() or ra_[-1].lstrip().startswith(('//', '/*', '*'))): ra_.pop()
            return '\n'.join(ra_)
    raise SystemExit('Không tìm thấy: ' + dau)
for dau in CAN:
    ra.append(lay(dau)); ra.append('')
ra.append('export { norm_, nlText_, phanTichDeNL_, tomTatNL_, ganKyNang_, kyNangMau_, laFileKN_, laFileWS_, phanTichWS_, tomTatWS_, laWS_, NL };')
(GOC / 'moi' / 'js' / 'doc-de' / 'phan-tich.js').write_text('\n'.join(ra) + '\n', encoding='utf-8')
print('Đã trích', len(CAN), 'phần')
