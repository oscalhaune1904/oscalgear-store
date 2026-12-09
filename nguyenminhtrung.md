<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="description" content="OSCAL GEAR - Chuyên cung cấp phụ kiện công nghệ chính hãng">
    <title>OSCAL GEAR Store | Trang Chủ</title>
    <!-- Links to your existing css folder -->
    <link rel="stylesheet" href="css/style.css">
    <style>
        /* Basic fallback styling in case style.css is empty */
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; background: #f4f4f9; color: #333; }
        header { background: #1a1a2e; color: #fff; padding: 1rem 2rem; display: flex; justify-content: space-between; align-items: center; }
        nav a { color: #fff; text-decoration: none; margin-left: 20px; font-weight: bold; }
        .container { max-width: 1200px; margin: 2rem auto; padding: 0 1rem; }
        .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1.5rem; }
        .card { background: #fff; border-radius: 8px; padding: 1rem; box-shadow: 0 2px 5px rgba(0,0,0,0.1); text-align: center; }
        .card img { max-width: 100%; height: 180px; object-fit: cover; border-radius: 4px; }
        .price { color: #e63946; font-weight: bold; font-size: 1.1rem; margin: 0.5rem 0; }
        .btn { background: #0077b6; color: #fff; border: none; padding: 0.6rem 1.2rem; border-radius: 4px; cursor: pointer; }
        .btn:hover { background: #023e8a; }
    </style>
</head>
<body>

    <header>
        <div class="logo"><strong>OSCAL GEAR</strong></div>
        <nav>
            <a href="index.html">Trang chủ</a>
            <a href="products/">Sản phẩm</a>
            <a href="news/">Tin tức SEO</a>
            <a href="#cart" id="cart-btn">Giỏ hàng (<span id="cart-count">0</span>)</a>
        </nav>
    </header>

    <main class="container">
        <section id="featured-products">
            <h2>Sản Phẩm Nổi Bật</h2>
            <!-- JavaScript will render your products here -->
            <div id="product-list" class="grid"></div>
        </section>

        <section id="latest-news" style="margin-top: 3rem;">
            <h2>Bài Viết & Tin Tức Công Nghệ</h2>
            <!-- JavaScript will render your SEO articles here -->
            <div id="news-list" class="grid"></div>
        </section>
    </main>

    <!-- Links to your existing js folder -->
    <script src="js/app.js"></script>
</body>
</html>
