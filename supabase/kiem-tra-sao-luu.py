#!/usr/bin/env python3
"""Mọi bảng tạo trong supabase/migrations phải có trong _shared/bang-sao-luu.js, để sao lưu không sót bảng mới."""
import pathlib, re, sys
goc = pathlib.Path(__file__).parent
tao = set(re.findall(r'create table (?:if not exists )?public\.(\w+)', '\n'.join(p.read_text(encoding='utf-8') for p in goc.glob('migrations/*.sql'))))
co = set(re.findall(r"(\w+): '", (goc / 'functions/_shared/bang-sao-luu.js').read_text(encoding='utf-8')))
if tao - co:
    sys.exit('::error::Sao lưu thiếu bảng: ' + ', '.join(sorted(tao - co)) + '. Thêm vào supabase/functions/_shared/bang-sao-luu.js')
print('Sao lưu đủ', len(tao), 'bảng')
