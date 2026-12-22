#!/usr/bin/env python3
"""Chạy trong Action, trước khi đẩy hàm: tính khóa sao lưu từ KHOA_DAY (giống khoaSaoLuu() ở cloudflare/src/index.js),
rồi ghi dấu vân tay của nó vào _shared/khoa-sao-luu.js. Không in khóa, không commit file này."""
import hashlib, hmac, os, pathlib, sys
k = os.environ.get('KHOA_DAY', '').strip()
if len(k) < 20: sys.exit('::error::Thiếu R2_KHOA_DAY trong GitHub Secrets')
khoa = hmac.new(k.encode(), b'sao-luu', hashlib.sha256).hexdigest()
f = pathlib.Path(__file__).parent / 'functions/_shared/khoa-sao-luu.js'
s = f.read_text(encoding='utf-8')
assert s.count("DAU_KHOA = '';") == 1
f.write_text(s.replace("DAU_KHOA = '';", "DAU_KHOA = '" + hashlib.sha256(khoa.encode()).hexdigest() + "';"), encoding='utf-8')
print('Đã điền dấu vân tay khóa sao lưu')
