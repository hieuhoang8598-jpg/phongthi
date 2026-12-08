#!/usr/bin/env python3
"""Đóng dấu phiên bản cho web mới, để trình duyệt tải bản mới ngay sau khi Merge
(GitHub Pages cho trình duyệt giữ file cũ tới 10 phút).

Chạy trước khi tạo Pull Request có sửa moi/:   python3 moi/dong-phien-ban.py
Mỗi file JS / CSS được gắn ?v=<8 ký tự đầu mã băm nội dung>, ghi vào import map trong index.html.
"""
import hashlib, json, pathlib, re

GOC = pathlib.Path(__file__).parent
ma = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()[:8]

js = sorted((GOC / 'js').rglob('*.js'))  # cả thư mục con (js/doc-de/…)
ten = lambda p: p.relative_to(GOC / 'js').as_posix()
ban_do = {f'./js/{ten(p)}': f'./js/{ten(p)}?v={ma(p)}' for p in js}
css = GOC / 'css' / 'app.css'

html = (GOC / 'index.html').read_text(encoding='utf-8')
khoi = '<script type="importmap">' + json.dumps({'imports': ban_do}, ensure_ascii=False) + '</script>'
html = re.sub(r'<script type="importmap">.*?</script>\n?', '', html, flags=re.S)
html = html.replace('<script type="module"', khoi + '\n<script type="module"', 1)
html = re.sub(r'href="css/app\.css(\?v=\w+)?"', f'href="css/app.css?v={ma(css)}"', html)
html = re.sub(r'src="\./js/app\.js[^"]*"', 'src="' + ban_do['./js/app.js'] + '"', html)
(GOC / 'index.html').write_text(html, encoding='utf-8')
print('Đã đóng dấu', len(ban_do), 'file JS +', 'app.css')
