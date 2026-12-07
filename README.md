# OSCAL GEAR — Boutique Gaming Gear Store & SEO/GEO Blog

Website thương mại điện tử và chuyên trang đánh giá thiết bị Gaming Gear **OSCAL GEAR** (26 sản phẩm chính hãng + 26 bài viết đánh giá chuyên sâu chuẩn SEO/GEO).

## 1. Tính năng chính đã hoàn thiện
- **Giao diện Responsive & Dark/Light Mode:** Hiển thị tối ưu trên máy tính và điện thoại (thanh `.mobile-menu-bar` đồng bộ toàn site), sử dụng bảng màu Đen Obsidian – Hồng Pastel / Xanh Trắng.
- **Bán hàng đầy đủ (chế độ thử nghiệm):**
  - 26 sản phẩm thuộc 5 nhóm: Chuột Gaming (4), Bàn phím cơ HE/Gasket (4), Tai nghe & Micro (4), Màn hình OLED (4), Phụ kiện & Ghế (10).
  - Bộ lọc theo danh mục, khoảng giá, màu sắc, sắp xếp và tìm kiếm nhanh.
  - Giỏ hàng (`localStorage`), mã giảm giá (`OSCAL10` giảm 10%, `ESPORTS200` giảm 200.000₫) và **2 phương thức thanh toán**: **COD** (thanh toán khi nhận hàng) & **VietQR 24/7**.
- **Tin tức / Blog (26 bài viết hoàn chỉnh chuẩn SEO):**
  - Mỗi sản phẩm có 1 bài đánh giá chuyên sâu 6 phần kèm bảng đo kiểm, Schema JSON-LD (`TechArticle`, `BreadcrumbList`, `FAQPage`), canonical URL và nguồn ảnh minh bạch.
  - Hỗ trợ lọc chuyên mục, **tìm kiếm bài viết theo thời gian thực** (hỗ trợ tiếng Việt không dấu) và **Bài viết liên quan** ở từng bài.
- **Liên hệ & Mạng xã hội:** Form liên hệ tư vấn (`#contact-form`) trên trang chủ kèm nút kết nối nhanh **Zalo** & **Facebook** (khu vực "Kết nối nhanh"), hiển thị trên mọi thiết bị.
- **Plugin WordPress tự phát triển (`wp-plugin/oscalgear-seo-toolkit/`):**
  - Cài đặt qua WP Admin -> *Cài đặt -> OSCAL SEO & Analytics*.
  - Tự động chèn Google Search Console, Google Analytics 4 (`gtag.js`), Schema `Article` JSON-LD, tính thời gian đọc và hiển thị Bài viết liên quan (`[oscal_related_posts]`). Xem chi tiết giải thích từng phần tại [wp-plugin/oscalgear-seo-toolkit/README.md](wp-plugin/oscalgear-seo-toolkit/README.md).

## 2. Cấu trúc SEO, Index Google & Phân tích
- **`sitemap.xml`:** Khai báo đầy đủ trang chủ, 26 trang sản phẩm, trang chuyên mục `/news/` và 26 bài viết để Googlebot thu thập dữ liệu nhanh và không bỏ sót URL.
- **`robots.txt`:** Cho phép bot tìm kiếm (Googlebot, GPTBot, PerplexityBot...) thu thập toàn bộ `/products/`, `/news/`, `/llms.txt` và chặn các tham số lọc/sắp xếp trùng lặp (`?*sort=`, `?*filter=`), đồng thời trỏ tới `https://www.phamnguyenduchau.id.vn/sitemap.xml`.
- **Google Search Console & Google Analytics 4:** Đã kết nối mã thật `G-BK349MGZC8` (gtag.js) và mã xác minh GSC trong toàn bộ 54 file HTML; plugin WordPress cũng điền sẵn 2 mã này khi kích hoạt. Việc còn lại là gửi `sitemap.xml` trong GSC và chờ Google index.
- **Tối ưu tốc độ (PageSpeed):** Toàn bộ ảnh sản phẩm đã chuyển sang WebP (~900px, tổng dung lượng ảnh giảm từ ~7,2MB xuống ~1,2MB), hero preload cho LCP, ảnh dưới màn hình `loading="lazy"`; `vercel.json` bật cache 7 ngày cho `/images/`, `/assets/` và security headers (`HSTS`, `nosniff`, `X-Frame-Options`, `Referrer-Policy`).

## 3. Liệt kê Theme, Plugin, Font & Ảnh kèm Giấy phép (Không dùng bản nulled)
| Thành phần | Tên / Nguồn | Giấy phép | Ghi chú |
| :--- | :--- | :--- | :--- |
| Giao diện Frontend | OSCAL GEAR Custom Theme (HTML5/CSS3/JS) | MIT License | Nhóm tự xây dựng, không dùng theme bẻ khóa |
| WordPress Plugin | `oscalgear-seo-toolkit` v1.0.0 | GPL-2.0+ | Nhóm tự phát triển (có sự hỗ trợ của AI) |
| Phông chữ | Be Vietnam Pro, Plus Jakarta Sans, JetBrains Mono (Google Fonts) | SIL Open Font License 1.1 | Nguồn chính thức từ Google Fonts |
| Hình ảnh sản phẩm | `assets/images/*` & `images/*` | Tư liệu sản phẩm & Render chính hãng / OSCAL Studio | Đã ghi chú nguồn ảnh rõ ràng ở cuối cả 26 bài viết |

> **Ghi chú bản quyền ảnh:** Ảnh minh họa được tổng hợp từ tư liệu/render của hãng và các trang bán lẻ tham khảo (GearVN, Sông Phương, OSCAL Lab) cho mục đích demo đồ án; mỗi bài viết đều có dòng "Nguồn ảnh" ở cuối. Khi chạy production chính thức, nên thay bằng ảnh tự chụp hoặc ảnh đã xin phép.

## 4. Checklist Bảo mật, Sao lưu & Vận hành Production
- **Security headers (bản tĩnh/Vercel):** `vercel.json` bật `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` và cache 7 ngày cho ảnh.
- **Tên miền & HTTPS:** Triển khai trên tên miền riêng có chứng chỉ SSL/TLS (HTTPS) và chuyển hướng `http://` -> `https://`.
- **Không lộ thông tin nhạy cảm:** File `.gitignore` đã loại trừ `wp-config.php`, `.env`, file sao lưu `.sql`/`.zip` và log hệ thống khỏi Git.
- **Bảo mật WordPress (khi chạy bản WP):** Dùng mật khẩu mạnh (>= 14 ký tự), cài plugin giới hạn đăng nhập sai (Limit Login Attempts) hoặc reCAPTCHA ở trang `/wp-login.php`, luôn cập nhật WordPress core & plugin bản mới nhất.
- **Sao lưu & Khôi phục:** Thiết lập sao lưu tự động định kỳ hàng tuần (database + `wp-content`) qua UpdraftPlus hoặc snapshot của hosting và kiểm tra khôi phục thử trước khi bàn giao.
