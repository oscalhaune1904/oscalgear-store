# OSCAL GEAR SEO, Analytics & Related Posts Toolkit (WordPress Plugin)

Plugin nhỏ tự phát triển dành cho website WordPress của **OSCAL GEAR**, giúp nhóm chủ động quản lý **Google Search Console**, **Google Analytics 4**, **Schema Article JSON-LD**, **thời gian đọc bài viết** và **bài viết liên quan** mà không cần cài thêm nhiều plugin nặng máy.

## 1. Cách cài đặt vào WordPress
1. Nén thư mục `oscalgear-seo-toolkit` thành file `oscalgear-seo-toolkit.zip`.
2. Trong trang quản trị WordPress, vào **Plugins -> Add New -> Upload Plugin**, chọn file `.zip` vừa nén và nhấn **Install Now -> Activate**.
3. Vào **Cài đặt (Settings) -> OSCAL SEO & Analytics**:
   - **Google Analytics 4 ID:** đã điền sẵn `G-BK349MGZC8` (có thể đổi nếu dùng tài khoản GA4 khác).
   - **Google Search Console Code:** đã điền sẵn mã xác minh thẻ meta của `www.phamnguyenduchau.id.vn` (có thể đổi khi đổi tên miền).
   - Bật/tắt tự động hiển thị thời gian đọc & bài viết liên quan.

## 2. Giải thích chi tiết từng phần mã nguồn (`oscalgear-seo-toolkit.php`)

1. **Bảo mật & Khai báo hằng số (`ABSPATH`, `OSCAL_TOOLKIT_VERSION`)**:
   - Kiểm tra `defined( 'ABSPATH' )` để ngăn người dùng truy cập trực tiếp file `.php` qua trình duyệt.
2. **Class `Oscal_Gear_SEO_Toolkit` & WordPress Hooks (`__construct`)**:
   - `admin_menu` & `admin_init`: Tạo trang cài đặt trong **Cài đặt -> OSCAL SEO & Analytics** và đăng ký lưu cấu hình bằng Settings API (`register_setting`) kèm hàm `sanitize_options()` lọc sạch dữ liệu chống XSS.
   - `wp_enqueue_scripts`: Chỉ nạp file CSS `oscal-toolkit.css` ở trang bài viết/chuyên mục blog để không làm nặng trang chủ.
   - `wp_head`: Tự động chèn thẻ `<meta name="google-site-verification">`, đoạn script `gtag.js` của Google Analytics 4 và dữ liệu cấu trúc **Schema.org `Article` (JSON-LD)** cho từng bài viết đơn (`is_singular('post')`).
   - `the_content` & `add_shortcode`:
     - `calculate_reading_time()`: Đếm số từ trong bài (loại bỏ thẻ HTML bằng `wp_strip_all_tags`) và chia cho tốc độ đọc trung bình 200 từ/phút.
     - `get_related_posts_html()`: Dùng `WP_Query` tìm tối đa 3 bài viết cùng chuyên mục (`category__in`), loại trừ bài hiện tại (`post__not_in`) và gọi `wp_reset_postdata()` sau khi lặp xong.
     - Hỗ trợ shortcode `[oscal_related_posts limit="3"]` để chèn linh hoạt ở bất kỳ vị trí nào trong bài viết.
