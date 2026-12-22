#!/usr/bin/env python3
"""Khôi phục từ bản sao lưu: đổi file .jsonl.gz thành các file SQL để chạy trong Supabase → SQL Editor (theo số thứ tự).

  python3 supabase/khoi-phuc.py <bản sao lưu.jsonl.gz> <thư mục ra> [--bang bai_nop,danh_gia]

Chỉ THÊM LẠI những dòng đang thiếu (on conflict do nothing): không ghi đè, không xóa dữ liệu đang có.
Các file SQL chứa dữ liệu học viên: không đưa lên GitHub, dùng xong thì xóa.
"""
import gzip, json, pathlib, sys
COT_TU_TINH = {'danh_gia': {'overall'}, 'dang_ky': {'phai_dong'}}   # cột máy chủ tự tính, không chèn được
SO_TU_TANG = {'ky_nang_bo_tro', 'luyen_cau', 'luyen_muc', 'leads', 'lead_nhat_ky', 'cham_soc', 'chi_phi'}  # id tự tăng
TOI_DA = 700_000  # ký tự mỗi file, để SQL Editor nhận được

def main():
    a = sys.argv[1:]
    chi = None
    if '--bang' in a:
        i = a.index('--bang'); chi = set(a[i + 1].split(',')); del a[i:i + 2]
    if len(a) != 2: sys.exit(__doc__)
    ra = pathlib.Path(a[1]); ra.mkdir(parents=True, exist_ok=True)
    so = 0
    with gzip.open(a[0], 'rt', encoding='utf-8') as f:
        for dong in f:
            x = json.loads(dong); bang, ds = x['bang'], x['dong']
            if (chi and bang not in chi) or not ds: continue
            cot = [c for c in ds[0] if c not in COT_TU_TINH.get(bang, ())]
            lo, dai = [], 0
            def ghi():
                nonlocal so, lo, dai
                if not lo: return
                so += 1; ten = ', '.join('"%s"' % c for c in cot); du = '[' + ','.join(lo) + ']'
                nhan = 'kp'
                while '$' + nhan + '$' in du: nhan += 'x'
                sql = ("begin;\nset local session_replication_role = replica; -- giữ nguyên dữ liệu, không chạy trigger\n"
                       "insert into public.%s (%s) %sselect %s from jsonb_populate_recordset(null::public.%s, $%s$%s$%s$::jsonb) on conflict do nothing;\n"
                       % (bang, ten, 'overriding system value ' if bang in SO_TU_TANG else '', ten, bang, nhan, du, nhan))
                if bang in SO_TU_TANG:
                    sql += "select setval(pg_get_serial_sequence('public.%s', 'id'), (select max(id) from public.%s));\n" % (bang, bang)
                (ra / ('%03d-%s.sql' % (so, bang))).write_text(sql + 'commit;\n', encoding='utf-8')
                lo, dai = [], 0
            for d in ds:
                s = json.dumps(d, ensure_ascii=False)
                if lo and dai + len(s) > TOI_DA: ghi()
                lo.append(s); dai += len(s)
            ghi()
            print(bang, len(ds), 'dòng')
    print('Đã ghi', so, 'file SQL vào', ra)

main()
