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

- `docs/books.json` chứa truyện thủ công. `docs/direct/feed.json` chứa mục lục tự động, `docs/direct/catalog/<id>.json` chứa các chương và URL ảnh theo thứ tự trang nguồn. `direct/pending.json` là hàng đợi chưa xử lý.
- GitHub Actions chạy nhập kho theo phân trang NetTruyenUS và Bảo Tàng Truyện. Mỗi đợt có khoảng 20 phút cho từng nguồn và tự gọi đợt kế tiếp. Đợt đầu khi đẩy thay đổi crawler có 55 giây mỗi nguồn để kiểm tra triển khai. Khi chạy thủ công, dùng BACKFILL=1 để tiếp tục nhập kho.
- Theo dõi tiến độ trong direct/discovery.json. Cờ complete theo nguồn chỉ đánh dấu đã duyệt xong danh sách. Khi cả hai hàng đợi chính trống và danh sách đã quét xong, status.done chuyển thành true, kết thúc chuỗi và chuyển sang lịch 12 giờ Việt Nam. Nếu chuỗi bị gián đoạn, lần chạy theo lịch sẽ tiếp tục. Nguồn giới hạn truy cập được nghỉ 30 phút. Truyện lỗi dữ liệu ba lần được ghi ở deferred để thử lại sau, vì vậy trạng thái hoàn thành không bảo đảm mọi chương đều truy cập được.
- Sau đợt nhập kho, mỗi ngày hệ thống đọc trang cập nhật, kiểm tra luân phiên ba truyện cũ và thử lại tối đa ba mục bị hoãn mỗi nguồn. Mặc định tối đa 24 trang chi tiết và 120 chương mỗi nguồn mỗi ngày. Điều chỉnh bằng DETAIL_BUDGET và CHAPTER_BUDGET.
- Trường sequence lưu phần đầu URL, chỉ số bắt đầu, phần đuôi và số ảnh nếu dãy khớp chính xác toàn bộ URL gốc. Các dãy khác giữ nguyên pages. So khớp diễn ra trước khi lưu. Bộ đếm lấy số liệu công khai gần nhất cộng hoạt động nội bộ. Theo dõi và thích là hai chỉ số riêng.
- Tên trùng sau khi bỏ dấu, khoảng trắng và ký hiệu được ưu tiên theo truyện thủ công rồi nguồn đã nhập trước. Truyện đổi tên hoặc dùng tên dịch khác cần kiểm tra riêng.
- Không tải tệp ảnh về kho. Máy chủ nguồn có thể chặn nhúng ảnh, đổi đường dẫn hoặc giới hạn yêu cầu. Không vượt chặn hoặc đăng nhập tự động.
- Danh mục tự động chỉ dùng NetTruyenUS và Bảo Tàng Truyện. Khi chưa kết nối Supabase, bộ đếm và lượt thích chỉ có hiệu lực trên trình duyệt hiện tại.

## Bật tài khoản Supabase

1. Tạo dự án Supabase, chạy `supabase/setup.sql` trong SQL Editor. Trên Authentication → URL Configuration đặt Site URL và Redirect URL là `https://phamdinh5302.github.io/comic/`.
2. Tạo OAuth client kiểu Web trong Google Cloud với redirect URI do Supabase cung cấp tại Authentication → Providers → Google. Nhập Client ID và Client Secret trong Supabase, bật Google. Không đưa secret vào Git.
3. Điền URL dự án và publishable key vào `docs/cloud-config.json`, giữ nguyên tên trường. Không sử dụng service_role. Khi cấu hình trống, trang hoạt động độc lập và chỉ lưu tương tác cục bộ.
4. Sau khi người quản trị đăng nhập, kiểm tra UID đúng tài khoản trong Authentication → Users. Dùng SQL Editor chạy `insert into public.comic_admins(user_id) values ('UID-ĐÃ-XÁC-MINH') on conflict do nothing;` rồi tải lại trang. Thu hồi quyền bằng cách xóa bản ghi UID tương ứng.
5. Quản trị trực tuyến dùng Tài khoản → Quản trị truyện. Dữ liệu chỉnh sửa nằm trong comic_edits, được ghép với danh mục JSON. Có thể dán danh sách URL ảnh hoặc liên kết tệp Drive từng dòng. Nhập thư mục Drive vẫn dùng công cụ trên Mac.

Lượt xem là số lần mở trang đọc, không phải số người đọc duy nhất. Lượt thích và đánh giá giới hạn mỗi tài khoản một bản ghi mỗi truyện. Giao diện đọc 50 bình luận gần nhất.
