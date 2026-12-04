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

## Cập nhật lên Apps Script (tự động)

File `.github/workflows/day-apps-script.yml` làm việc này:

- Thầy **Merge** một Pull Request có sửa `apps-script/` → code tự lên **bản thật**, bản triển khai đang chạy được cập nhật, địa chỉ máy chủ giữ nguyên. Xem kết quả ở tab **Actions** trên GitHub (dấu ✓ xanh là xong).
- Muốn thử một nhánh trên **bản thử**: tab Actions → "Đẩy Apps Script" → Run workflow → chọn nhánh, chọn `ban-thu` → Run. Bản thật chỉ nhận code từ `main`.
- Lần đẩy đầu tiên thay file `Mã.gs` cũ bằng 18 file ở đây. Cài đặt dự án (`appsscript.json`: múi giờ, Drive API, quyền web) được lấy từ Apps Script và giữ nguyên.

### Cài đặt một lần (thầy làm, Claude hướng dẫn)

1. Bật Apps Script API: mở https://script.google.com/home/usersettings → bật **Google Apps Script API**.
2. Lấy khóa đăng nhập clasp trên máy tính của thầy (cần Node.js): mở Terminal, chạy `npx @google/clasp@2.4.2 login`, chọn tài khoản Google chủ Sheet, bấm Cho phép. Lệnh tạo file `.clasprc.json` trong thư mục người dùng (ví dụ `C:\Users\<tên>\.clasprc.json` hoặc `~/.clasprc.json`). Mở file đó, chép toàn bộ nội dung.
3. Lấy Script ID: trong Apps Script → Cài đặt dự án (bánh răng) → **Mã tập lệnh**.
4. Lấy Deployment ID: Triển khai → Quản lý triển khai → chọn bản đang chạy → **Mã triển khai** (bắt đầu bằng `AKfycb…`, trùng phần giữa địa chỉ máy chủ).
5. Trên GitHub: repo → Settings → Secrets and variables → Actions → New repository secret, tạo:

| Tên | Nội dung |
|---|---|
| `CLASPRC_JSON` | toàn bộ nội dung file `.clasprc.json` |
| `SCRIPT_ID_THAT` | Script ID bản thật |
| `DEPLOYMENT_ID_THAT` | Deployment ID bản thật |
| `SCRIPT_ID_THU` | Script ID bản thử (sau bước 0.4) |
| `DEPLOYMENT_ID_THU` | Deployment ID bản thử (sau bước 0.4) |

`CLASPRC_JSON` cho phép sửa Apps Script trong tài khoản của thầy: chỉ dán vào GitHub Secrets, không gửi vào chat hay để trong repo. GitHub không cho Pull Request từ người ngoài đọc khóa này.

### Cách tay (khi Actions hỏng)

Trong Apps Script, mỗi file ở đây là một tệp `.gs` cùng tên, sắp theo đúng thứ tự trên. Sau khi dán: Triển khai → Quản lý triển khai → sửa bản đang chạy → Phiên bản mới → Triển khai. Địa chỉ máy chủ giữ nguyên.

## Kiểm tra trước khi phát hành

```bash
cat apps-script/[0-9]*.gs > /tmp/all.js && node --check /tmp/all.js
```
