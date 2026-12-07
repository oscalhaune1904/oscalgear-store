# -*- coding: utf-8 -*-
"""
Build OSCAL GEAR -> one self-contained HTML (WordPress Custom HTML block).

Sources : index.html, news/index.html, css/styles.css, js/store.js, js/app.js
Output  : oscalgear-wordpress-complete.html  (CSS scoped to #oscal-wp-app,
          images embedded as WebP data URIs, JS adapted for WordPress)

Requires Pillow:  pip install pillow
"""

import base64
import io
import json
import os
import re

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "oscalgear-wordpress-complete.html")

PLACEHOLDER_IMG = (
    "data:image/gif;base64,"
    "R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
)


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as fh:
        return fh.read()


# --------------------------------------------------------------------------
# CSS scoping
# --------------------------------------------------------------------------

def scope_selector(sel):
    s = sel.strip()
    if not s:
        return s
    if s.startswith("#oscal-wp-app"):
        return s
    if s.startswith(":root"):
        return "#oscal-wp-app" + s[len(":root"):]
    if s.startswith("html"):
        return "#oscal-wp-app" + s[len("html"):]
    if s.startswith("body"):
        return "#oscal-wp-app" + s[len("body"):]
    return "#oscal-wp-app " + s


def split_selector_list(text):
    parts, buf, depth, quote = [], [], 0, None
    i = 0
    while i < len(text):
        c = text[i]
        if quote:
            buf.append(c)
            if c == "\\" and i + 1 < len(text):
                buf.append(text[i + 1])
                i += 2
                continue
            if c == quote:
                quote = None
            i += 1
            continue
        if c in "\"'":
            quote = c
            buf.append(c)
        elif c in "([{":
            depth += 1
            buf.append(c)
        elif c in ")]}":
            depth -= 1
            buf.append(c)
        elif c == "," and depth == 0:
            parts.append("".join(buf))
            buf = []
        else:
            buf.append(c)
        i += 1
    if "".join(buf).strip():
        parts.append("".join(buf))
    return parts


def scope_prelude(prelude):
    parts = split_selector_list(prelude)
    scoped = [scope_selector(p) for p in parts if p.strip()]
    return ",\n".join(scoped)


def scope_css(css):
    """Prefix every selector with #oscal-wp-app without touching declarations."""
    out = []
    i, n = 0, len(css)
    stack = []          # 'rule' | 'at' | 'fontface' | 'keyframes' | 'kf-rule'
    mode = "prelude"    # 'prelude' | 'decl'
    prelude = []

    while i < n:
        c = css[i]

        if css.startswith("/*", i):
            j = css.find("*/", i + 2)
            j = n if j == -1 else j + 2
            # Comments never belong to a selector; emit them as-is.
            out.append(css[i:j])
            i = j
            continue

        if c in "\"'":
            q = c
            j = i + 1
            while j < n:
                if css[j] == "\\":
                    j += 2
                    continue
                if css[j] == q:
                    j += 1
                    break
                j += 1
            chunk = css[i:j]
            (prelude if mode == "prelude" else out).append(chunk)
            i = j
            continue

        if mode == "prelude":
            if c == "{":
                p = "".join(prelude)
                prelude = []
                ps = p.strip()
                if ps.startswith("@"):
                    low = ps.lower()
                    if low.startswith("@keyframes") or low.startswith("@-webkit-keyframes"):
                        out.append(p + "{")
                        stack.append("keyframes")
                    elif low.startswith(("@media", "@supports", "@layer", "@container")):
                        out.append(p + "{")
                        stack.append("at")
                    else:
                        out.append(p + "{")
                        stack.append("fontface")
                        mode = "decl"
                elif stack and stack[-1] == "keyframes":
                    out.append(p + "{")
                    stack.append("kf-rule")
                    mode = "decl"
                else:
                    out.append(scope_prelude(p) + "{")
                    stack.append("rule")
                    mode = "decl"
                i += 1
            elif c == "}":
                # Closing an outer block (media/keyframes) right after a nested rule.
                out.append("".join(prelude).rstrip())
                out.append("}")
                prelude = []
                if stack:
                    stack.pop()
                i += 1
            elif c == ";":
                out.append("".join(prelude) + ";")
                prelude = []
                i += 1
            else:
                prelude.append(c)
                i += 1
        else:
            if c == "}":
                out.append("}")
                if stack:
                    stack.pop()
                mode = "prelude"
                i += 1
            elif c == "{":
                # CSS nesting is not used in this stylesheet; keep it intact.
                out.append("{")
                i += 1
            else:
                out.append(c)
                i += 1

    return "".join(out)


# --------------------------------------------------------------------------
# Images
# --------------------------------------------------------------------------

def data_uri(path, max_side=720, quality=70):
    with Image.open(path) as im:
        im.load()
        has_alpha = im.mode in ("RGBA", "LA") or (
            im.mode == "P" and "transparency" in im.info
        )
        im = im.convert("RGBA" if has_alpha else "RGB")
        if max(im.size) > max_side:
            im.thumbnail((max_side, max_side), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=quality, method=4)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


# --------------------------------------------------------------------------
# Markup helpers
# --------------------------------------------------------------------------

def rewrite_links(markup):
    def product(m):
        slug = m.group(1)
        pid = slug[len("oscal-"):] if slug.startswith("oscal-") else slug
        return 'href="#catalog" data-wp-product="%s"' % pid

    markup = re.sub(r'href="products/oscal-([a-z0-9-]+)\.html"', product, markup)
    markup = re.sub(
        r'href="news/index\.html"',
        'href="#news-preview" data-open-news-overlay',
        markup,
    )
    markup = markup.replace('href="index.html"', 'href="#oscal-wp-app"')
    markup = re.sub(
        r'href="(/)?(sitemap\.xml|llms(-full)?\.txt)"',
        'href="#oscal-wp-app"',
        markup,
    )
    return markup


def extract_news_listing(news_html):
    start = news_html.index('<div class="news-toolbar">')
    end = news_html.index("</main>", start)
    chunk = news_html[start:end].rstrip()
    assert chunk.endswith("</div>"), "unexpected news listing boundary"
    chunk = chunk[: -len("</div>")].rstrip()  # drop the .container closing div
    chunk = (
        chunk.replace("../images/", "images/")
        .replace("../products/", "products/")
        .replace("../news/", "news/")
    )
    return chunk


# --------------------------------------------------------------------------
# Build
# --------------------------------------------------------------------------

def build():
    index_html = read("index.html")
    news_html = read("news/index.html")
    css = read("css/styles.css")
    store_js = read("js/store.js")
    app_js = read("js/app.js")

    # --- markup ------------------------------------------------------------
    body_start = index_html.index("<body>") + len("<body>")
    body_end = index_html.index('<script src="js/store.js"')
    body = index_html[body_start:body_end].strip("\n")

    news_chunk = extract_news_listing(news_html)

    overlay = """
  <!-- ===== Danh sách 26 bài viết (bản 1 file) ===== -->
  <div id="news-overlay" class="news-overlay" role="dialog" aria-modal="true" aria-label="Tất cả 26 bài viết tin tức" hidden>
    <div class="news-overlay-panel">
      <div class="news-overlay-head">
        <h2 class="section-title" style="font-size:clamp(1.15rem,2.6vw,1.6rem);margin:0;">Tin tức &amp; Đánh giá (26 bài viết)</h2>
        <button id="close-news-overlay" type="button" class="header-btn" aria-label="Đóng danh sách bài viết" style="font-size:1.5rem;line-height:1;padding:6px 14px;">&times;</button>
      </div>
%s
    </div>
  </div>
""" % news_chunk

    markup = rewrite_links(body)

    # --- images --------------------------------------------------------------
    images_dir = os.path.join(ROOT, "images")
    uris = {}
    for fn in sorted(os.listdir(images_dir), key=len, reverse=True):
        token = "images/" + fn
        if token in markup or token in overlay or token in store_js:
            uris[fn] = data_uri(os.path.join(images_dir, fn))

    img_map_js = "(function(){window.__OSCAL_IMG=%s;})();" % json.dumps(
        uris, ensure_ascii=False
    )

    # Overlay images hydrate on open from the shared JS map (keeps the file small).
    for fn in uris:
        overlay = overlay.replace(
            'src="images/' + fn + '"',
            'src="%s" data-wp-src="%s"' % (PLACEHOLDER_IMG, fn),
        )

    markup = markup + "\n" + overlay
    for fn, uri in uris.items():
        markup = markup.replace("images/" + fn, uri)

    # Shared image map avoids duplicating data URIs inside PRODUCTS.
    for fn in uris:
        store_js = store_js.replace(
            "image: 'images/" + fn + "'",
            "image: window.__OSCAL_IMG['%s']" % fn.replace("\\", "\\\\").replace("'", "\\'"),
        )
    patches = [
        (
            "document.documentElement.dataset.theme = 'dark';",
            "(document.getElementById('oscal-wp-app') || document.documentElement).dataset.theme = 'dark';",
            1,
        ),
        (
            "const root = document.documentElement;",
            "const root = document.getElementById('oscal-wp-app') || document.documentElement;",
            1,
        ),
        (
            "document.body.insertAdjacentHTML('beforeend',",
            "(document.getElementById('oscal-wp-app') || document.body).insertAdjacentHTML('beforeend',",
            4,
        ),
    ]
    for old, new, count in patches:
        found = app_js.count(old)
        assert found == count, "patch expected %d occurrences, found %d: %s" % (
            count, found, old,
        )
        app_js = app_js.replace(old, new)

    # --- css -----------------------------------------------------------------
    import_match = re.search(r"@import\s+url\([^)]*\)[^;]*;", css)
    assert import_match, "@import of Google Fonts not found"
    font_import = import_match.group(0)
    css_body = css.replace(font_import, "", 1)
    scoped = scope_css(css_body)

    wp_css = """
/* ===== Single-file layout (WordPress block) ===== */
#oscal-wp-app {
  width: 100vw;
  max-width: 100vw;
  margin-left: calc(50% - 50vw);
  margin-right: calc(50% - 50vw);
  position: relative;
  overflow-x: clip;
  background-color: var(--bg-page);
}
#oscal-wp-app .news-overlay {
  position: fixed;
  inset: 0;
  z-index: 950;
  background: var(--bg-page);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: clamp(14px, 3vw, 28px);
}
#oscal-wp-app .news-overlay-panel {
  max-width: 1320px;
  margin: 0 auto;
}
#oscal-wp-app .news-overlay-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  position: sticky;
  top: 0;
  background: var(--bg-page);
  padding: 8px 0 12px;
  z-index: 2;
}
"""

    # --- adaptation script ---------------------------------------------------
    adaptation = r"""
/* ===== Single-file (WordPress) adaptations ===== */
(function () {
  const WRAPPER = document.getElementById('oscal-wp-app');
  if (!WRAPPER) return;
  const STORE = window.OscalStore || {};
  const PRODUCTS = STORE.PRODUCTS || {};
  const formatVND = STORE.formatVND || function (n) { return n + '₫'; };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setBackdrop(open) {
    const backdrop = document.getElementById('drawer-backdrop');
    if (backdrop) backdrop.classList.toggle('open', Boolean(open));
  }

  function ensureModal() {
    let modal = document.getElementById('wp-product-modal');
    if (modal) return modal;
    WRAPPER.insertAdjacentHTML(
      'beforeend',
      '<div id="wp-product-modal" class="checkout-modal" role="dialog" aria-modal="true" aria-hidden="true">' +
        '<div class="checkout-dialog">' +
          '<div class="checkout-header">' +
            '<h2 id="wp-pdp-title">Chi tiết sản phẩm</h2>' +
            '<button id="close-wp-pdp-btn" type="button" aria-label="Đóng" style="font-size:1.5rem;line-height:1;">&times;</button>' +
          '</div>' +
          '<div id="wp-pdp-body"></div>' +
        '</div>' +
      '</div>'
    );
    modal = document.getElementById('wp-product-modal');
    document.getElementById('close-wp-pdp-btn').addEventListener('click', closeModal);
    return modal;
  }

  function closeModal() {
    const modal = document.getElementById('wp-product-modal');
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    setBackdrop(false);
  }

  function showModal(titleText, bodyHtml) {
    const modal = ensureModal();
    document.getElementById('wp-pdp-title').textContent = titleText;
    document.getElementById('wp-pdp-body').innerHTML = bodyHtml;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    setBackdrop(true);
  }

  function openProductModal(productId) {
    const p = PRODUCTS[productId];
    if (!p) return;
    showModal(p.name,
      '<div style="display:grid;gap:16px;">' +
        '<img src="' + p.image + '" alt="' + esc(p.name) + '" style="width:100%;max-height:260px;object-fit:contain;background:var(--thumb-bg);border-radius:var(--radius-sm);padding:10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<span style="font-family:var(--font-mono);font-size:0.8rem;color:var(--text-muted);">' + esc(p.sku) + ' • Màu: ' + esc(p.defaultColor) + '</span>' +
          '<strong style="font-size:1.25rem;color:var(--pink);">' + formatVND(p.price) + '</strong>' +
        '</div>' +
        '<p style="font-size:0.9rem;color:var(--text-body);">Sản phẩm chính hãng OSCAL GEAR. Bảo hành điện tử theo Serial 24–36 tháng, 1 đổi 1 trong 30 ngày đầu, giao hỏa tốc 2h nội thành HN/HCM.</p>' +
        '<button type="button" class="btn btn-primary" data-add-cart="' + esc(p.id) + '" style="width:100%;">Thêm vào giỏ hàng</button>' +
      '</div>'
    );
  }

  function openNewsModal(card) {
    const titleText = (card.querySelector('.news-title') || {}).textContent ? card.querySelector('.news-title').textContent.trim() : 'Bài viết đánh giá';
    const catText = (card.querySelector('.news-cat') || {}).textContent ? card.querySelector('.news-cat').textContent.trim() : 'Tin tức';
    const dateText = (card.querySelector('time') || {}).textContent ? card.querySelector('time').textContent.trim() : '';
    const sourceText = (card.querySelector('.news-source-tag') || {}).textContent ? card.querySelector('.news-source-tag').textContent.trim() : '';
    const excerptText = (card.querySelector('.news-excerpt') || {}).textContent ? card.querySelector('.news-excerpt').textContent.trim() : '';
    const img = card.querySelector('.news-thumb img');
    const imgSrc = img ? img.getAttribute('src') : '';
    showModal(titleText,
      '<div style="display:grid;gap:14px;">' +
        (imgSrc ? '<img src="' + imgSrc + '" alt="' + esc(titleText) + '" style="width:100%;max-height:240px;object-fit:contain;background:var(--thumb-bg);border-radius:var(--radius-sm);padding:8px;">' : '') +
        '<div style="display:flex;justify-content:space-between;font-size:0.82rem;color:var(--text-muted);"><strong>' + esc(catText) + '</strong><span>' + esc(dateText) + '</span></div>' +
        (sourceText ? '<div style="font-size:0.85rem;font-weight:600;color:var(--pink);">' + esc(sourceText) + '</div>' : '') +
        '<p style="font-size:0.92rem;color:var(--text-body);line-height:1.6;">' + esc(excerptText || 'Bài đánh giá thực tế tại OSCAL Lab: kiểm nghiệm độ trễ, chất lượng hoàn thiện và trải nghiệm sử dụng thực tế trong thi đấu Esports.') + '</p>' +
        '<button type="button" class="btn btn-primary" id="wp-news-close-btn" style="width:100%;">Đóng bài viết</button>' +
      '</div>'
    );
    const closeBtn = document.getElementById('wp-news-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  function openNewsOverlay() {
    const overlay = document.getElementById('news-overlay');
    if (!overlay) return;
    Array.prototype.forEach.call(overlay.querySelectorAll('img[data-wp-src]'), function (img) {
      const key = img.getAttribute('data-wp-src');
      if (key && window.__OSCAL_IMG && window.__OSCAL_IMG[key]) img.src = window.__OSCAL_IMG[key];
    });
    overlay.hidden = false;
    overlay.scrollTop = 0;
  }

  function closeNewsOverlay() {
    const overlay = document.getElementById('news-overlay');
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
  }

  const reduceMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  function smoothTo(id) {
    const target = document.getElementById(id);
    if (!target) return false;
    target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    return true;
  }

  document.addEventListener('click', function (e) {
    const openAll = e.target.closest('[data-open-news-overlay]');
    if (openAll) {
      e.preventDefault();
      openNewsOverlay();
      return;
    }
    const productEl = e.target.closest('[data-wp-product]');
    if (productEl) {
      e.preventDefault();
      openProductModal(productEl.dataset.wpProduct);
      return;
    }
    const cardLink = e.target.closest('.news-card a');
    if (cardLink) {
      const card = cardLink.closest('.news-card');
      if (card) {
        e.preventDefault();
        openNewsModal(card);
        return;
      }
    }
    const productHref = e.target.closest('a[href*="products/"]');
    if (productHref) {
      const href = productHref.getAttribute('href') || '';
      const match = Object.keys(PRODUCTS).map(function (k) { return PRODUCTS[k]; }).find(function (p) {
        return href.indexOf(p.url) !== -1 || href.indexOf('/' + p.id) !== -1;
      });
      if (match) {
        e.preventDefault();
        openProductModal(match.id);
        return;
      }
    }
    const newsHref = e.target.closest('a[href*="news/"]');
    if (newsHref) {
      const href = newsHref.getAttribute('href');
      const card = Array.prototype.slice.call(document.querySelectorAll('.news-card')).find(function (c) {
        return c.querySelector('a[href="' + href + '"]');
      });
      e.preventDefault();
      if (card) openNewsModal(card);
      else openNewsOverlay();
      return;
    }
    const homeLink = e.target.closest('a[href*="index.html"]');
    if (homeLink) {
      e.preventDefault();
      const hash = (homeLink.getAttribute('href').split('#')[1] || '');
      if (!hash || !smoothTo(hash)) window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }
    const anchor = e.target.closest('a[href^="#"]');
    if (anchor) {
      const id = anchor.getAttribute('href').slice(1);
      if (id && smoothTo(id)) e.preventDefault();
    }
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeNewsOverlay();
    closeModal();
  });

  const closeOverlayBtn = document.getElementById('close-news-overlay');
  if (closeOverlayBtn) closeOverlayBtn.addEventListener('click', closeNewsOverlay);
  const backdrop = document.getElementById('drawer-backdrop');
  if (backdrop) backdrop.addEventListener('click', closeModal);
})();
"""

    # --- assemble ------------------------------------------------------------
    output = []
    output.append("<!-- OSCAL GEAR — WordPress Custom HTML Block (single file, generated) -->\n")
    output.append("<style>\n")
    output.append(font_import + "\n")
    output.append(scoped.strip() + "\n")
    output.append(wp_css.strip() + "\n")
    output.append("</style>\n\n")
    output.append('<div id="oscal-wp-app" data-theme="dark">\n')
    output.append(markup.strip() + "\n")
    output.append("</div>\n\n")
    output.append("<script>\n")
    output.append(img_map_js + "\n")
    output.append(store_js.strip() + "\n")
    output.append(app_js.strip() + "\n")
    output.append(adaptation.strip() + "\n")
    output.append("</script>\n")

    html = "".join(output)
    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(html)

    size_mb = os.path.getsize(OUT_PATH) / (1024 * 1024)
    print("OK -> %s (%.2f MB, %d images embedded)" % (OUT_PATH, size_mb, len(uris)))


if __name__ == "__main__":
    build()
