# Máy chủ Apps Script · Phòng làm bài

Code máy chủ của web, gắn với Sheet "Lớp thầy Hiếu | Database web (Phòng thi)".

## Thứ tự file

Apps Script nạp các file theo thứ tự tên, nên tên file bắt đầu bằng số. Giữ nguyên số khi thêm file mới (file mới lấy số tiếp theo).

| File | Nội dung |
|---|---|
| 00-cau-hinh.gs | PHIEN_BAN, CONFIG, HEADERS |
| 01-api.gs | doGet, doPost, đăng nhập, nộp Writing / Speaking, bài tập |
| 02-cham-bai-tap.gs | Chấm bài tập Excel / Sheets |
| 03-kho-de.gs | Đồng bộ Kho đề, đọc file bài tập |
| 04-menu.gs | Menu "🔥 Phòng thi", Khởi tạo, Đồng bộ ngay |
| 05-ham-phu.gs | Hàm dùng chung (xác thực, đọc bảng, thư mục, link) |
| 06-giu-lua.gs | Củi, cấp lửa, chuỗi tuần, lửa trại |
| 07-cham-tien-trinh.gs | Trang chấm của thầy, tiến trình học viên |
| 08-van-ban.gs | Chỉnh chữ trên web (tab VanBan) |
| 09-diem-thi.gs | Điểm Mid term / Final test |
| 10-lop-hoc.gs | Trang Lớp học (thống kê cho thầy) |
| 11-nghe-doc-phan-tich.gs | Đọc đề Nghe / Đọc (phần thuần JS) |
| 12-nghe-doc-may-chu.gs | Đề Nghe / Đọc: đọc Docs, lưu đề, nộp, chấm, audio |
| 13-ky-nang-doc-file.gs | Bài kỹ năng Pillar 1–3: đọc file |
| 14-ky-nang-ex.gs | Bài kỹ năng: bài tập Ex |
| 15-ky-nang-cham.gs | Bài kỹ năng: chấm (dùng chung với web) |
| 16-ky-nang-may-chu.gs | Bài kỹ năng: máy chủ |
| 17-so-tu.gs | Sổ từ vựng |

## Cập nhật lên Apps Script (tạm thời, trước khi có tự động ở bước 0.5)

Trong Apps Script, mỗi file ở đây là một tệp `.gs` cùng tên (bỏ đuôi `.gs`), sắp theo đúng thứ tự trên. Sau khi dán: Triển khai → Quản lý triển khai → sửa bản đang chạy → Phiên bản mới → Triển khai. Địa chỉ máy chủ giữ nguyên.

## Kiểm tra trước khi phát hành

```bash
cat apps-script/[0-9]*.gs > /tmp/all.js && node --check /tmp/all.js
```
