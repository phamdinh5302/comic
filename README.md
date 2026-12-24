# Kệ Truyện

[Trang đọc](https://phamdinh5302.github.io/comic/) chạy trên GitHub Pages từ thư mục docs của nhánh main.

## Quản trị trên Mac

1. Nhấp đúp QuanTri.command. Lần đầu cần Python 3.13 và mạng để cài thư viện. Giữ Terminal mở trong lúc dùng [quản trị](http://127.0.0.1:8765/admin).
2. Chọn **Thêm truyện** để tạo bộ mới với tên, tác giả, thể loại, giới thiệu, bìa và ảnh ngang. Có thể lưu trước khi có chương. Dùng **Sửa truyện** để chỉnh thông tin.
3. Chọn **Thêm chương** trên đúng bộ. Nhập lần lượt theo thứ tự đọc. Chọn một nguồn gồm ảnh trên máy, thư mục ảnh trên máy, link tệp PDF Drive hoặc link thư mục Drive. Cho phép bất kỳ ai có link xem và tải ảnh. Mỗi thư mục Drive tạo một chương, chỉ lấy ảnh JPG, PNG, WebP cấp ngoài cùng theo thứ tự tên (1, 2, 10). Giới hạn 70 MB áp dụng cho ảnh từ máy. Kiểm tra số ảnh sau khi lưu vì Drive có thể giới hạn danh sách. Với thư mục Drive, chỉ lưu liên kết thư mục và mã ảnh. Trình duyệt tải trang trực tiếp từ Google. Dán lại link khi sửa chương để cập nhật danh sách. Các tệp trùng tên chỉ lấy một. PDF dùng trình xem Drive.
4. Khi sửa chương, bỏ trống nguồn để giữ nội dung hoặc nhập nguồn mới để thay toàn bộ. Xóa truyện sẽ xóa cả danh sách chương. Ảnh không còn dùng được chuyển vào .trash trên máy. Thao tác không xóa tệp trên Drive.
5. **Lưu trên máy** rồi **Xem thử**. **Xuất bản** đẩy tất cả thay đổi lên GitHub công khai qua SSH. Dữ liệu đã đăng vẫn có trong lịch sử Git sau khi xóa. Chỉ đăng nội dung được phép chia sẻ. Có thể đóng Terminal sau khi xuất bản.

## Đồng bộ danh mục từ web

GitHub Actions chạy Daily comic catalog lúc 05:00 UTC (12 giờ trưa Việt Nam), có thể trễ khi GitHub bận. Chạy ngay từ Actions → Daily comic catalog → Run workflow. Lệnh cục bộ là `python3 crawl.py` với requests và beautifulsoup4.

- `docs/books.json` chứa truyện thủ công. `docs/feed.json` chứa mục lục tự động, `docs/catalog/<id>.json` chứa các chương và URL ảnh theo thứ tự trang nguồn. `pending.json` là hàng đợi chưa xử lý.
- Mỗi nguồn quét trang danh sách đã cấu hình, nối các chương mới theo thứ tự tăng dần, kiểm tra luân phiên ba truyện cũ và xử lý hàng đợi. Mặc định tối đa 24 trang chi tiết và 120 chương mỗi nguồn mỗi lần. Đổi giới hạn bằng DETAIL_BUDGET và CHAPTER_BUDGET. Không đảm bảo lấy cả kho lịch sử hoặc các chương bị nguồn ẩn.
- Tên trùng sau khi bỏ dấu, khoảng trắng và ký hiệu được ưu tiên theo truyện thủ công rồi nguồn đã nhập trước. Truyện đổi tên hoặc dùng tên dịch khác cần kiểm tra riêng.
- Không tải tệp ảnh về kho. Máy chủ nguồn có thể chặn nhúng ảnh, đổi đường dẫn hoặc giới hạn yêu cầu. Khi đó dùng liên kết đọc tại nguồn. Không vượt chặn hoặc đăng nhập tự động.
- Lượt xem nguồn là số công khai ở lần đồng bộ gần nhất. Lượt đọc và nút thích cá nhân dùng localStorage, không cộng gộp giữa các thiết bị.
