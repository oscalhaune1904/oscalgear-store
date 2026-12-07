(function () {
  const { PRODUCTS, FAQS = [], formatVND } = window.OscalStore;

  const CART_STORAGE_KEY = 'oscal_gear_cart_v2';
  const ORDERS_STORAGE_KEY = 'oscal_gear_orders_v1';
  const CONSULT_STORAGE_KEY = 'oscal_gear_consult_requests_v1';
  const CONSULT_RESPONSE_MS = 60 * 1000;
  const FEEDBACK_STORAGE_KEY = 'oscal_gear_feedback_v1';
  const THEME_STORAGE_KEY = 'oscal_gear_theme_v4';

  // Always start in Dark (Black - Pink Pastel); light only after the user toggles it
  try {
    localStorage.removeItem('oscal_gear_theme_v2');
    localStorage.removeItem('oscal_gear_theme_v3');
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    document.documentElement.dataset.theme = 'dark';
  } catch {
    // Ignore storage access errors
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  const COUPONS = {
    OSCAL10: { type: 'percent', value: 10, label: 'Giảm 10%' },
    ESPORTS200: { type: 'fixed', value: 200000, label: 'Giảm 200.000₫' },
  };

  class OscalStoreApp {
    constructor() {
      this.cart = this.loadCart();
      this.activeCategory = 'all';
      this.activePriceRange = 'all';
      this.activeColorFilter = 'all';
      this.activeNewsCategory = 'all';
      this.newsSearchQuery = '';
      this.searchQuery = '';
      this.sortMode = 'featured';
      this.appliedCoupon = null;
      this.selectedPayment = 'cod';
      this.pendingOrderCode = null;
      this.isChatThinking = false;
      this.chatThinkTimer = null;

      const path = window.location.pathname;
      this.isSubPage = path.includes('/products/') || path.includes('/news/') || /\/news$/i.test(path);
      this.assetPrefix = this.isSubPage ? '../' : '';

      this.mountThemeToggle();
      this.mountCheckoutModal();
      this.mountLookupModal();
      this.mountConsultHistoryModal();
      this.mountChatWidget();
      this.cacheDom();
      this.updateConsultCount();
      this.applyTheme(this.loadTheme(), false);
      this.bindEvents();
      this.applyInitialUrlQuery();
      this.renderCart();
      this.filterAndSortProducts();
    }

    loadTheme() {
      try {
        return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
      } catch {
        return 'dark';
      }
    }

    applyTheme(theme, notify = true) {
      const next = theme === 'dark' ? 'dark' : 'light';
      const root = document.documentElement;
      if (notify) {
        root.classList.add('theme-transitioning');
        clearTimeout(this.themeTransitionTimer);
        this.themeTransitionTimer = setTimeout(() => {
          root.classList.remove('theme-transitioning');
        }, 520);
      }
      if (next === 'dark') {
        root.dataset.theme = 'dark';
      } else {
        delete root.dataset.theme;
      }
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota errors
      }
      const btn = document.getElementById('theme-toggle-btn');
      if (btn) {
        const isDark = next === 'dark';
        btn.setAttribute('aria-pressed', String(isDark));
        const label = btn.querySelector('.theme-toggle-label');
        if (label) {
          label.textContent = isDark ? 'Sáng (Xanh)' : 'Tối (Hồng)';
        }
      }
      document.querySelectorAll('[data-light-text][data-dark-text]').forEach((el) => {
        el.textContent = next === 'dark' ? el.dataset.darkText : el.dataset.lightText;
      });
      if (notify) {
        this.showToast(
          next === 'dark'
            ? 'Đã chuyển chế độ Tối (Hồng Đen)'
            : 'Đã chuyển chế độ Sáng (Xanh Trắng)'
        );
      }
    }

    mountThemeToggle() {
      if (document.getElementById('theme-toggle-btn')) return;
      const headerActions = document.querySelector('.header-actions');
      if (!headerActions) return;
      headerActions.insertAdjacentHTML(
        'afterbegin',
        '<button id="theme-toggle-btn" class="header-btn theme-toggle-btn" type="button" aria-label="Chuyển chế độ Sáng (Xanh Trắng) / Tối (Hồng Đen)" aria-pressed="true" title="Chuyển Sáng (Xanh Trắng) / Tối (Hồng Đen)"><span class="theme-dot" aria-hidden="true"></span><span class="theme-toggle-label">Sáng (Xanh)</span></button>'
      );
    }

    mountCheckoutModal() {
      if (document.getElementById('checkout-modal')) return;
      const modalHtml = `
        <div id="checkout-modal" class="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title" aria-hidden="true">
          <div class="checkout-dialog">
            <div class="checkout-header">
              <h2 id="checkout-title">Thanh toán &amp; Giao hàng hỏa tốc</h2>
              <button id="close-checkout-btn" type="button" aria-label="Đóng thanh toán" style="font-size:1.5rem;line-height:1;">&times;</button>
            </div>
            <div id="checkout-body"></div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    mountLookupModal() {
      if (!document.getElementById('open-lookup-btn')) {
        const headerActions = document.querySelector('.header-actions');
        if (headerActions) {
          headerActions.insertAdjacentHTML(
            'afterbegin',
            '<button id="open-lookup-btn" class="header-btn" type="button" aria-label="Tra cứu đơn hàng"><span>Tra cứu đơn</span></button>'
          );
        }
      }
      if (document.getElementById('lookup-modal')) return;
      const lookupHtml = `
        <div id="lookup-modal" class="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="lookup-title" aria-hidden="true">
          <div class="checkout-dialog">
            <div class="checkout-header">
              <h2 id="lookup-title">Tra cứu đơn hàng OSCAL GEAR</h2>
              <button id="close-lookup-btn" type="button" aria-label="Đóng tra cứu" style="font-size:1.5rem;line-height:1;">&times;</button>
            </div>
            <form id="lookup-form" class="coupon-row" novalidate>
              <label for="lookup-query" class="sr-only">Mã đơn hàng hoặc số điện thoại</label>
              <input id="lookup-query" type="text" placeholder="Nhập mã đơn (VD: OS-123456) hoặc SĐT...">
              <button type="submit" class="btn btn-primary">Tra cứu</button>
            </form>
            <div id="lookup-result" class="order-lookup-result"></div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', lookupHtml);
    }

    mountConsultHistoryModal() {
      if (document.getElementById('consult-history-modal')) return;
      const modalHtml = `
        <div id="consult-history-modal" class="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="consult-history-title" aria-hidden="true">
          <div class="checkout-dialog">
            <div class="checkout-header">
              <h2 id="consult-history-title">Lịch sử yêu cầu tư vấn</h2>
              <button id="close-consult-history-btn" type="button" aria-label="Đóng lịch sử tư vấn" style="font-size:1.5rem;line-height:1;">&times;</button>
            </div>
            <p style="color:var(--text-muted);font-size:0.86rem;">Các yêu cầu bạn đã gửi từ trình duyệt này. Sau khoảng 1 phút, yêu cầu chuyển sang “Đã xử lý thành công” và OSCAL GEAR gửi phản hồi đến bạn.</p>
            <div id="consult-history-list" class="consult-history-list"></div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    cacheDom() {
      this.productGrid = document.getElementById('product-grid');
      this.emptyState = document.getElementById('empty-state');
      this.visibleCountEl = document.getElementById('visible-count');
      this.filterButtons = document.querySelectorAll('#category-filters .filter-pill');
      this.priceButtons = document.querySelectorAll('#price-filters .filter-pill');
      this.colorButtons = document.querySelectorAll('#color-filters .filter-pill');
      this.newsGrid = document.getElementById('news-grid');
      this.newsFilterButtons = document.querySelectorAll('#news-filters .filter-pill');
      this.newsSearchInput = document.getElementById('news-search-input');
      this.newsSearchClear = document.getElementById('news-search-clear');
      this.newsSearchDropdown = document.getElementById('news-search-dropdown');
      this.newsSearchResults = document.getElementById('news-search-results');
      this.newsSearchCount = document.getElementById('news-search-count');
      this.newsResultsCount = document.getElementById('news-results-count');
      this.newsEmptyState = document.getElementById('news-empty-state');
      this.newsResetBtn = document.getElementById('news-reset-btn');
      this.sortSelect = document.getElementById('sort-select');
      this.searchBox = document.getElementById('search-box');
      this.searchInput = document.getElementById('search-input');
      this.searchDropdown = document.getElementById('search-dropdown');
      this.searchResults = document.getElementById('search-results');
      this.searchDropdownCount = document.getElementById('search-dropdown-count');
      this.searchViewCatalogLink = document.getElementById('search-view-catalog-link');
      this.quickSearchBtns = document.querySelectorAll('[data-quick-search]');
      this.resetFiltersBtn = document.getElementById('reset-filters-btn');

      this.cartCount = document.getElementById('cart-count');
      this.cartDrawer = document.getElementById('cart-drawer');
      this.drawerBackdrop = document.getElementById('drawer-backdrop');
      this.cartItemsEl = document.getElementById('cart-items');
      this.cartTotalEl = document.getElementById('cart-total');
      this.openCartBtn = document.getElementById('open-cart-btn');
      this.closeCartBtn = document.getElementById('close-cart-btn');
      this.checkoutBtn = document.getElementById('checkout-btn');

      this.checkoutModal = document.getElementById('checkout-modal');
      this.checkoutBody = document.getElementById('checkout-body');
      this.closeCheckoutBtn = document.getElementById('close-checkout-btn');

      this.lookupModal = document.getElementById('lookup-modal');
      this.openLookupBtn = document.getElementById('open-lookup-btn');
      this.closeLookupBtn = document.getElementById('close-lookup-btn');
      this.lookupForm = document.getElementById('lookup-form');
      this.lookupQuery = document.getElementById('lookup-query');
      this.lookupResult = document.getElementById('lookup-result');

      this.consultHistoryModal = document.getElementById('consult-history-modal');
      this.openConsultHistoryBtn = document.getElementById('open-consult-history-btn');
      this.closeConsultHistoryBtn = document.getElementById('close-consult-history-btn');
      this.consultHistoryList = document.getElementById('consult-history-list');
      this.consultHistoryCount = document.getElementById('consult-history-count');

      this.toastEl = document.getElementById('toast');
      this.themeToggleBtn = document.getElementById('theme-toggle-btn');
    }

    bindEvents() {
      document.addEventListener('click', (e) => {
        const jumpCat = e.target.closest('[data-category-jump]');
        if (jumpCat) {
          this.setActiveCategory(jumpCat.dataset.categoryJump);
          return;
        }

        const swatchBtn = e.target.closest('[data-color-name]');
        if (swatchBtn) {
          this.selectSwatch(swatchBtn);
          return;
        }

        const addBtn = e.target.closest('[data-add-cart]');
        if (addBtn) {
          const card = addBtn.closest('[data-selected-color]');
          const chosenColor = card ? card.dataset.selectedColor : null;
          this.addToCart(addBtn.dataset.addCart, chosenColor);
          return;
        }

        const qtyBtn = e.target.closest('[data-qty-action]');
        if (qtyBtn) {
          const { key, qtyAction } = qtyBtn.dataset;
          this.updateQuantity(key, qtyAction === 'inc' ? 1 : -1);
          return;
        }

        const copyBtn = e.target.closest('[data-copy]');
        if (copyBtn) {
          const val = copyBtn.dataset.copy;
          navigator.clipboard?.writeText(val).catch(() => {});
          this.showToast(`Đã sao chép: ${val}`);
          return;
        }

        const quickSearchBtn = e.target.closest('[data-quick-search]');
        if (quickSearchBtn) {
          const term = quickSearchBtn.dataset.quickSearch || '';
          const fromDropdown = Boolean(quickSearchBtn.closest('#search-dropdown'));
          this.applyQuickSearch(term, fromDropdown);
          return;
        }

        const newsQuickBtn = e.target.closest('[data-news-quick]');
        if (newsQuickBtn) {
          const term = newsQuickBtn.dataset.newsQuick || '';
          this.newsSearchQuery = term.trim().toLowerCase();
          if (this.newsSearchInput) this.newsSearchInput.value = term;
          if (this.newsSearchClear) this.newsSearchClear.hidden = !term;
          this.syncNewsQuickButtons(term);
          this.filterNews();
          this.renderNewsSearchDropdown();
          this.toggleNewsSearchDropdown(true);
          return;
        }

        if (this.searchBox && !this.searchBox.contains(e.target)) {
          this.toggleSearchDropdown(false);
        }
        if (this.newsSearchInput && !this.newsSearchInput.closest('.news-search-wrap')?.contains(e.target)) {
          this.toggleNewsSearchDropdown(false);
        }
      });

      this.filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setActiveCategory(btn.dataset.category);
        });
      });

      this.priceButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activePriceRange = btn.dataset.priceRange;
          this.priceButtons.forEach((b) => {
            const isActive = b === btn;
            b.classList.toggle('active', isActive);
            b.setAttribute('aria-pressed', String(isActive));
          });
          this.filterAndSortProducts();
        });
      });

      this.colorButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeColorFilter = btn.dataset.colorFilter;
          this.colorButtons.forEach((b) => {
            const isActive = b === btn;
            b.classList.toggle('active', isActive);
            b.setAttribute('aria-pressed', String(isActive));
          });
          this.filterAndSortProducts();
        });
      });

      this.resetFiltersBtn?.addEventListener('click', () => {
        this.activeCategory = 'all';
        this.activePriceRange = 'all';
        this.activeColorFilter = 'all';
        this.searchQuery = '';
        if (this.searchInput) this.searchInput.value = '';
        this.syncFilterGroup(this.filterButtons, 'category', 'all');
        this.syncFilterGroup(this.priceButtons, 'priceRange', 'all');
        this.syncFilterGroup(this.colorButtons, 'colorFilter', 'all');
        this.syncQuickSearchButtons('');
        this.renderSearchDropdown();
        this.filterAndSortProducts();
      });

      this.newsFilterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeNewsCategory = btn.dataset.newsCategory;
          this.newsFilterButtons.forEach((b) => {
            const isActive = b === btn;
            b.classList.toggle('active', isActive);
            b.setAttribute('aria-pressed', String(isActive));
          });
          this.filterNews();
        });
      });

      this.newsSearchInput?.addEventListener('focus', () => {
        this.renderNewsSearchDropdown();
        this.toggleNewsSearchDropdown(true);
      });

      this.newsSearchInput?.addEventListener('click', () => {
        this.renderNewsSearchDropdown();
        this.toggleNewsSearchDropdown(true);
      });

      this.newsSearchInput?.addEventListener('input', (e) => {
        this.newsSearchQuery = e.target.value.trim().toLowerCase();
        if (this.newsSearchClear) {
          this.newsSearchClear.hidden = !this.newsSearchQuery;
        }
        this.syncNewsQuickButtons(this.newsSearchQuery);
        this.filterNews();
        this.renderNewsSearchDropdown();
        this.toggleNewsSearchDropdown(true);
      });

      this.newsSearchInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.toggleNewsSearchDropdown(false);
        }
      });

      this.newsSearchClear?.addEventListener('click', () => {
        this.newsSearchQuery = '';
        if (this.newsSearchInput) {
          this.newsSearchInput.value = '';
          this.newsSearchInput.focus();
        }
        if (this.newsSearchClear) this.newsSearchClear.hidden = true;
        this.syncNewsQuickButtons('');
        this.filterNews();
        this.renderNewsSearchDropdown();
        this.toggleNewsSearchDropdown(true);
      });

      this.newsResetBtn?.addEventListener('click', () => {
        this.activeNewsCategory = 'all';
        this.newsSearchQuery = '';
        if (this.newsSearchInput) this.newsSearchInput.value = '';
        if (this.newsSearchClear) this.newsSearchClear.hidden = true;
        this.syncFilterGroup(this.newsFilterButtons, 'newsCategory', 'all');
        this.syncNewsQuickButtons('');
        this.filterNews();
        this.renderNewsSearchDropdown();
        this.toggleNewsSearchDropdown(false);
      });

      const compToggleBtn = document.getElementById('comparison-toggle-btn');
      compToggleBtn?.addEventListener('click', () => {
        const expanded = compToggleBtn.getAttribute('aria-expanded') === 'true';
        const nextExpanded = !expanded;
        document.querySelectorAll('#comparison .comparison-extra').forEach((row) => {
          row.hidden = !nextExpanded;
        });
        compToggleBtn.setAttribute('aria-expanded', String(nextExpanded));
        const label = document.getElementById('comparison-toggle-label');
        if (label) {
          label.textContent = nextExpanded ? 'Thu gọn (hiện 5 sản phẩm tiêu biểu)' : 'Xem thêm 21 sản phẩm còn lại';
        }
      });

      const contactForm = document.getElementById('contact-form');
      contactForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = contactForm.querySelector('#contact-name')?.value.trim() || '';
        const phone = contactForm.querySelector('#contact-phone')?.value.trim() || '';
        const message = contactForm.querySelector('#contact-message')?.value.trim() || '';
        const topicSelect = contactForm.querySelector('#contact-topic');
        const topicLabel = topicSelect?.selectedOptions?.[0]?.textContent.trim() || 'Tư vấn chung';
        const statusEl = document.getElementById('contact-status');
        if (!name || !phone || !message) {
          if (statusEl) {
            statusEl.textContent = 'Vui lòng điền đầy đủ họ tên, số điện thoại/email và nội dung.';
            statusEl.style.color = '#dc2626';
          }
          return;
        }
        const consult = {
          code: `TV-${Math.floor(100000 + Math.random() * 900000)}`,
          name,
          contact: phone,
          topic: topicLabel,
          message,
          createdAt: Date.now(),
          createdAtText: new Date().toLocaleString('vi-VN'),
        };
        this.saveConsult(consult);
        this.renderConsultHistory();
        if (statusEl) {
          statusEl.textContent = `Cảm ơn ${name}! OSCAL GEAR đã tiếp nhận yêu cầu #${consult.code} và sẽ phản hồi qua ${phone} trong 1 phút.`;
          statusEl.style.color = '#059669';
        }
        this.showToast(`Đã gửi yêu cầu tư vấn #${consult.code}!`);
        contactForm.reset();
      });

      this.sortSelect?.addEventListener('change', (e) => {
        this.sortMode = e.target.value;
        this.filterAndSortProducts();
      });

      this.searchInput?.addEventListener('focus', () => {
        this.renderSearchDropdown();
        this.toggleSearchDropdown(true);
      });

      this.searchInput?.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.syncQuickSearchButtons(this.searchQuery);
        this.renderSearchDropdown();
        this.toggleSearchDropdown(true);
        this.filterAndSortProducts();
      });

      this.searchInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.toggleSearchDropdown(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.toggleSearchDropdown(false);
          document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
        }
      });

      this.searchViewCatalogLink?.addEventListener('click', () => {
        this.toggleSearchDropdown(false);
      });

      this.openCartBtn?.addEventListener('click', () => this.toggleCart(true));
      this.themeToggleBtn?.addEventListener('click', () => {
        const next = this.loadTheme() === 'dark' ? 'light' : 'dark';
        this.applyTheme(next, true);
      });
      this.closeCartBtn?.addEventListener('click', () => this.toggleCart(false));
      this.drawerBackdrop?.addEventListener('click', () => {
        this.toggleCart(false);
        this.toggleCheckoutModal(false);
        this.toggleLookupModal(false);
        this.toggleConsultHistoryModal(false);
      });

      this.closeCheckoutBtn?.addEventListener('click', () => this.toggleCheckoutModal(false));
      this.openLookupBtn?.addEventListener('click', () => {
        this.toggleLookupModal(true);
        this.renderLookupResults('');
      });
      this.closeLookupBtn?.addEventListener('click', () => this.toggleLookupModal(false));
      this.lookupForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        this.renderLookupResults(this.lookupQuery?.value || '');
      });
      this.openConsultHistoryBtn?.addEventListener('click', () => {
        this.toggleConsultHistoryModal(true);
        this.renderConsultHistory();
      });
      this.closeConsultHistoryBtn?.addEventListener('click', () => this.toggleConsultHistoryModal(false));

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (this.consultHistoryModal?.classList.contains('open')) {
            this.toggleConsultHistoryModal(false);
          } else if (this.lookupModal?.classList.contains('open')) {
            this.toggleLookupModal(false);
          } else if (this.checkoutModal?.classList.contains('open')) {
            this.toggleCheckoutModal(false);
          } else if (this.cartDrawer?.classList.contains('open')) {
            this.toggleCart(false);
          }
        }
      });

      this.checkoutBtn?.addEventListener('click', () => this.openCheckout());
    }

    syncFilterGroup(buttons, dataKey, value) {
      buttons.forEach((b) => {
        const isActive = b.dataset[dataKey] === value;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });
    }

    setActiveCategory(category) {
      this.activeCategory = category || 'all';
      this.syncFilterGroup(this.filterButtons, 'category', this.activeCategory);
      this.filterAndSortProducts();
    }

    selectSwatch(swatchBtn) {
      const container = swatchBtn.closest('[data-selected-color]');
      const picker = swatchBtn.closest('.color-picker');
      const colorName = swatchBtn.dataset.colorName;
      const colorImage = swatchBtn.dataset.colorImage;
      if (container) {
        container.dataset.selectedColor = colorName;
        if (colorImage) {
          const targetImg =
            container.querySelector('.product-thumb img') ||
            container.querySelector('.pdp-gallery img');
          if (targetImg) {
            targetImg.src = colorImage;
            const baseAlt = targetImg.dataset.baseAlt || targetImg.alt.split(' - ')[0];
            targetImg.dataset.baseAlt = baseAlt;
            targetImg.alt = `${baseAlt} - ${colorName}`;
          }
        }
      }
      if (picker) {
        picker.querySelectorAll('.swatch-btn').forEach((btn) => {
          const isActive = btn === swatchBtn;
          btn.classList.toggle('active', isActive);
          btn.setAttribute('aria-pressed', String(isActive));
        });
        const label = picker.querySelector('.selected-color-label');
        if (label) label.textContent = colorName;
      }
    }

    applyInitialUrlQuery() {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q');
      const cat = params.get('category');
      if (cat) {
        this.activeCategory = cat;
        this.syncFilterGroup(this.filterButtons, 'category', cat);
      }
      if (q && this.searchInput) {
        this.searchInput.value = q;
        this.searchQuery = q.trim().toLowerCase();
      }
    }

    toggleSearchDropdown(open) {
      if (!this.searchDropdown || !this.searchInput) return;
      this.searchDropdown.hidden = !open;
      this.searchInput.setAttribute('aria-expanded', String(open));
    }

    syncQuickSearchButtons(term) {
      const normalized = (term || '').trim().toLowerCase();
      document.querySelectorAll('[data-quick-search]').forEach((btn) => {
        const btnTerm = (btn.dataset.quickSearch || '').trim().toLowerCase();
        const isActive = normalized ? btnTerm === normalized : btnTerm === '';
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      });
    }

    applyQuickSearch(term, keepDropdownOpen) {
      const cleaned = (term || '').trim();
      this.searchQuery = cleaned.toLowerCase();
      if (this.searchInput) {
        this.searchInput.value = cleaned;
      }

      // Reset filters so all matching items (e.g. mice + mousepad for "chuột") are shown
      this.activeCategory = 'all';
      this.activePriceRange = 'all';
      this.activeColorFilter = 'all';
      this.syncFilterGroup(this.filterButtons, 'category', 'all');
      this.syncFilterGroup(this.priceButtons, 'priceRange', 'all');
      this.syncFilterGroup(this.colorButtons, 'colorFilter', 'all');
      this.syncQuickSearchButtons(this.searchQuery);

      this.filterAndSortProducts();
      this.renderSearchDropdown();
      this.toggleSearchDropdown(Boolean(keepDropdownOpen));
    }

    matchesProductQuery(product, query) {
      if (!query) return true;
      const haystack = `${product.name} ${product.sku} ${product.keywords || ''}`.toLowerCase();
      return haystack.includes(query);
    }

    renderSearchDropdown() {
      if (!this.searchResults || !this.searchDropdownCount) return;
      const query = this.searchQuery;
      const allProducts = Object.values(PRODUCTS);
      const matched = query
        ? allProducts.filter((p) => this.matchesProductQuery(p, query))
        : allProducts.slice(0, 5);

      if (matched.length === 0) {
        this.searchResults.innerHTML =
          '<p style="font-size:0.8rem;color:var(--text-muted);padding:4px 2px;">Không tìm thấy sản phẩm khớp từ khóa. Hãy thử chọn Chuột, Bàn phím, OLED hoặc IEM.</p>';
        this.searchDropdownCount.textContent = '0 kết quả';
        return;
      }

      this.searchResults.innerHTML = matched
        .map(
          (p) => `
          <a href="${this.assetPrefix}${p.url}" class="search-result-item">
            <img src="${this.assetPrefix}${p.image}" alt="${p.name}" loading="lazy">
            <div>
              <div class="search-result-name">${p.name}</div>
              <div class="search-result-meta">${p.sku} • ${p.defaultColor}</div>
            </div>
            <div class="search-result-price">${formatVND(p.price)}</div>
          </a>
        `
        )
        .join('');

      this.searchDropdownCount.textContent = query
        ? `Tìm thấy ${matched.length} sản phẩm`
        : 'Gợi ý nổi bật (26 sản phẩm)';
    }

    matchesPrice(price) {
      if (this.activePriceRange === 'under-2m') return price < 2000000;
      if (this.activePriceRange === '2m-5m') return price >= 2000000 && price <= 5000000;
      if (this.activePriceRange === 'over-5m') return price > 5000000;
      return true;
    }

    filterAndSortProducts() {
      if (!this.productGrid) return;
      const cards = Array.from(this.productGrid.querySelectorAll('.product-card'));
      let visibleCount = 0;

      cards.forEach((card) => {
        const cat = card.dataset.category;
        const price = Number(card.dataset.price || 0);
        const name = (card.dataset.name || '').toLowerCase();
        const keywords = (PRODUCTS[card.dataset.id]?.keywords || '').toLowerCase();
        const colors = (card.dataset.colors || '').toLowerCase();

        const matchesCat = this.activeCategory === 'all' || cat === this.activeCategory;
        const matchesPrice = this.matchesPrice(price);
        const matchesColor =
          this.activeColorFilter === 'all' || colors.includes(this.activeColorFilter.toLowerCase());
        const matchesQuery =
          !this.searchQuery || name.includes(this.searchQuery) || keywords.includes(this.searchQuery);

        const visible = matchesCat && matchesPrice && matchesColor && matchesQuery;
        card.hidden = !visible;
        if (visible) visibleCount++;
      });

      if (this.sortMode !== 'featured') {
        cards.sort((a, b) => {
          const priceA = Number(a.dataset.price);
          const priceB = Number(b.dataset.price);
          return this.sortMode === 'price-asc' ? priceA - priceB : priceB - priceA;
        });
        cards.forEach((card) => this.productGrid.appendChild(card));
      }

      if (this.visibleCountEl) {
        this.visibleCountEl.textContent = String(visibleCount);
      }
      if (this.emptyState) {
        this.emptyState.hidden = visibleCount > 0;
      }
    }

    normalizeText(str) {
      return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
    }

    newsCardSearchText(card) {
      const altTexts = [...card.querySelectorAll('img')].map((img) => img.alt).join(' ');
      const hrefs = [...card.querySelectorAll('a')].map((a) => a.getAttribute('href')).join(' ');
      return this.normalizeText(
        `${card.textContent} ${card.dataset.newsKeywords || ''} ${altTexts} ${hrefs}`
      );
    }

    matchesNewsQuery(card, queryTokens) {
      if (!queryTokens.length) return true;
      const text = this.newsCardSearchText(card);
      return queryTokens.every((token) => text.includes(token));
    }

    filterNews() {
      if (!this.newsGrid) return;
      const cards = this.newsGrid.querySelectorAll('.news-card');
      const queryTokens = this.normalizeText(this.newsSearchQuery)
        .split(/\s+/)
        .filter(Boolean);
      let visibleCount = 0;

      cards.forEach((card) => {
        const cat = card.dataset.newsCategory;
        const matchCategory = this.activeNewsCategory === 'all' || cat === this.activeNewsCategory;
        const show = matchCategory && this.matchesNewsQuery(card, queryTokens);
        card.hidden = !show;
        if (show) visibleCount += 1;
      });

      if (this.newsResultsCount) {
        this.newsResultsCount.textContent = String(visibleCount);
      }
      if (this.newsEmptyState) {
        this.newsEmptyState.hidden = visibleCount > 0;
      }
    }

    toggleNewsSearchDropdown(open) {
      if (!this.newsSearchDropdown) return;
      this.newsSearchDropdown.hidden = !open;
      this.newsSearchInput?.setAttribute('aria-expanded', String(open));
    }

    syncNewsQuickButtons(term) {
      const normalized = this.normalizeText(term);
      document.querySelectorAll('[data-news-quick]').forEach((btn) => {
        const isActive = normalized === this.normalizeText(btn.dataset.newsQuick);
        btn.classList.toggle('active', isActive);
      });
    }

    renderNewsSearchDropdown() {
      if (!this.newsSearchResults || !this.newsSearchCount || !this.newsGrid) return;
      const queryTokens = this.normalizeText(this.newsSearchQuery)
        .split(/\s+/)
        .filter(Boolean);
      const cards = [...this.newsGrid.querySelectorAll('.news-card')];
      const matched = cards.filter((card) => this.matchesNewsQuery(card, queryTokens));
      const display = matched.slice(0, queryTokens.length ? 8 : 5);

      if (display.length === 0) {
        this.newsSearchResults.innerHTML =
          '<p style="font-size:0.8rem;color:var(--text-muted);padding:4px 2px;">Không tìm thấy bài viết khớp từ khóa. Hãy thử Chuột, Bàn phím, OLED hoặc Tai nghe.</p>';
        this.newsSearchCount.textContent = '0 bài viết';
        return;
      }

      this.newsSearchResults.innerHTML = display
        .map((card) => {
          const titleLink = card.querySelector('.news-title a') || card.querySelector('.news-thumb');
          const img = card.querySelector('.news-thumb img');
          const cat = card.querySelector('.news-cat')?.textContent.trim() || '';
          const date = card.querySelector('time')?.textContent.trim() || '';
          return `
          <a href="${titleLink?.getAttribute('href') || '#'}" class="search-result-item">
            <img src="${img?.getAttribute('src') || ''}" alt="${escapeHtml(img?.alt || '')}" loading="lazy">
            <div>
              <div class="search-result-name">${escapeHtml(titleLink?.textContent.trim() || '')}</div>
              <div class="search-result-meta">${escapeHtml(cat)} • ${escapeHtml(date)}</div>
            </div>
            <span class="search-result-price">Đọc &rarr;</span>
          </a>`;
        })
        .join('');

      this.newsSearchCount.textContent = queryTokens.length
        ? `Tìm thấy ${matched.length} bài viết`
        : 'Gợi ý nổi bật (26 bài viết)';
    }

    loadCart() {
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    saveCart() {
      try {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.cart));
      } catch {
        // Ignore storage quota errors
      }
    }

    addToCart(productId, chosenColor) {
      const product = PRODUCTS[productId];
      if (!product) return;

      const color = chosenColor || product.defaultColor || 'Mặc định';
      const variantKey = `${productId}::${color}`;
      const existing = this.cart.find((item) => item.key === variantKey);
      if (existing) {
        existing.qty += 1;
      } else {
        this.cart.push({ key: variantKey, id: productId, color, qty: 1 });
      }

      this.saveCart();
      this.renderCart();
      this.showToast(`Đã thêm "${product.name} (${color})" vào giỏ hàng`);
    }

    updateQuantity(variantKey, delta) {
      const idx = this.cart.findIndex((item) => item.key === variantKey);
      if (idx === -1) return;

      this.cart[idx].qty += delta;
      if (this.cart[idx].qty <= 0) {
        this.cart.splice(idx, 1);
      }

      this.saveCart();
      this.renderCart();
    }

    getCartTotals() {
      const subtotal = this.cart.reduce((sum, item) => {
        const product = PRODUCTS[item.id];
        return sum + (product ? product.price * item.qty : 0);
      }, 0);

      const shipping = subtotal >= 1000000 || subtotal === 0 ? 0 : 30000;
      let discount = 0;

      if (this.appliedCoupon && COUPONS[this.appliedCoupon]) {
        const c = COUPONS[this.appliedCoupon];
        discount = c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.min(c.value, subtotal);
      }

      const total = Math.max(0, subtotal - discount + shipping);
      return { subtotal, shipping, discount, total };
    }

    renderCart() {
      const totalQty = this.cart.reduce((sum, item) => sum + item.qty, 0);
      if (this.cartCount) {
        this.cartCount.textContent = String(totalQty);
      }

      if (!this.cartItemsEl || !this.cartTotalEl) return;

      if (this.cart.length === 0) {
        this.cartItemsEl.innerHTML = '<p style="color:var(--text-muted);font-size:0.9rem;">Giỏ hàng đang trống. Hãy chọn thiết bị và phiên bản màu phù hợp với bạn!</p>';
        this.cartTotalEl.textContent = '0₫';
        return;
      }

      const { subtotal } = this.getCartTotals();
      this.cartItemsEl.innerHTML = this.cart
        .map((item) => {
          const product = PRODUCTS[item.id];
          if (!product) return '';

          const itemImg = (product.colorImages && product.colorImages[item.color]) || product.image;
          const safeColor = escapeHtml(item.color);
          const safeKey = escapeHtml(item.key);
          return `
            <div class="cart-item">
              <img src="${this.assetPrefix}${itemImg}" alt="${escapeHtml(product.name)} (${safeColor})">
              <div>
                <div style="font-weight:700;font-size:0.88rem;">${escapeHtml(product.name)}</div>
                <div style="font-size:0.78rem;color:var(--pink);font-weight:600;">Màu: ${safeColor}</div>
                <div style="color:var(--text-main);font-size:0.84rem;font-weight:700;">${formatVND(product.price)}</div>
                <div class="qty-controls">
                  <button type="button" class="qty-btn" data-key="${safeKey}" data-qty-action="dec" aria-label="Giảm số lượng">−</button>
                  <span style="min-width:20px;text-align:center;font-size:0.85rem;">${item.qty}</span>
                  <button type="button" class="qty-btn" data-key="${safeKey}" data-qty-action="inc" aria-label="Tăng số lượng">+</button>
                </div>
              </div>
              <div style="font-weight:700;font-size:0.88rem;color:var(--pink);">${formatVND(product.price * item.qty)}</div>
            </div>
          `;
        })
        .join('');

      this.cartTotalEl.textContent = formatVND(subtotal);
    }

    toggleCart(open) {
      this.cartDrawer?.classList.toggle('open', open);
      this.drawerBackdrop?.classList.toggle('open', open);
      this.cartDrawer?.setAttribute('aria-hidden', String(!open));
      this.drawerBackdrop?.setAttribute('aria-hidden', String(!open));
    }

    toggleCheckoutModal(open) {
      this.checkoutModal?.classList.toggle('open', open);
      this.drawerBackdrop?.classList.toggle('open', open);
      this.checkoutModal?.setAttribute('aria-hidden', String(!open));
      this.drawerBackdrop?.setAttribute('aria-hidden', String(!open));
    }

    openCheckout() {
      if (this.cart.length === 0) {
        this.showToast('Giỏ hàng đang trống!');
        return;
      }
      this.toggleCart(false);
      this.pendingOrderCode = `OS-${Math.floor(100000 + Math.random() * 900000)}`;
      this.renderCheckoutForm();
      this.toggleCheckoutModal(true);
    }

    buildFallbackQrSvg() {
      return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-label="Mã QR VietQR"><rect width="100" height="100" fill="#fde8f0"/><path d="M10 10h26v26H10zm5 5v16h16V15zm5 5h6v6h-6zM64 10h26v26H64zm5 5v16h16V15zm5 5h6v6h-6zM10 64h26v26H10zm5 5v16h16V69zm5 5h6v6h-6zM42 12h6v6h-6zm10 0h6v10h-6zm-10 12h8v6h-8zm12 6h6v6h-6zM12 42h10v6H12zm16 0h10v6H28zm14 0h16v6H42zm22 0h12v6H64zm16 0h10v6H80zM12 52h6v6H12zm12 0h12v6H24zm18 0h6v10h-6zm12 0h10v6H54zm18 0h16v6H72zM44 66h12v6H44zm18 0h10v10H62zm16 0h12v6H78zM44 78h6v12h-6zm10 6h14v6H54zm22-4h14v10H76z" fill="#0b0c0f"/></svg>`;
    }

    renderVietQRBox(amount, memo) {
      const bankAcc = '0988686868';
      const qrUrl = `https://img.vietqr.io/image/MB-${bankAcc}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(memo)}&accountName=OSCAL%20GEAR`;
      return `
        <div class="vietqr-box">
          <div class="vietqr-frame" id="vietqr-frame">
            <img src="${qrUrl}" alt="Mã QR thanh toán VietQR MB Bank ${formatVND(amount)}" loading="lazy"
                 onerror="this.parentElement.innerHTML='${this.buildFallbackQrSvg().replace(/'/g, "\\'")}'">
          </div>
          <div class="vietqr-info">
            <div>Ngân hàng: <strong>MB Bank (Quân Đội)</strong></div>
            <div>Chủ TK: <strong>OSCAL GEAR VIETNAM</strong></div>
            <div>Số TK: <strong>${bankAcc}</strong>
              <button type="button" class="copy-mini-btn" data-copy="${bankAcc}">Sao chép</button>
            </div>
            <div>Số tiền: <strong style="color:var(--pink);">${formatVND(amount)}</strong></div>
            <div>Nội dung CK: <strong>${memo}</strong>
              <button type="button" class="copy-mini-btn" data-copy="${memo}">Sao chép</button>
            </div>
          </div>
        </div>
      `;
    }

    renderCheckoutForm() {
      if (!this.checkoutBody) return;
      const { subtotal, shipping, discount, total } = this.getCartTotals();

      this.checkoutBody.innerHTML = `
        <form id="checkout-form" novalidate>
          <div class="form-grid form-grid-2">
            <div class="form-field">
              <label for="co-name">Họ và tên *</label>
              <input id="co-name" name="name" type="text" required placeholder="Nguyễn Văn A">
            </div>
            <div class="form-field">
              <label for="co-phone">Số điện thoại *</label>
              <input id="co-phone" name="phone" type="tel" required placeholder="09xx xxx xxx">
            </div>
          </div>

          <div class="form-grid form-grid-2" style="margin-top:12px;">
            <div class="form-field">
              <label for="co-city">Khu vực giao hàng *</label>
              <select id="co-city" name="city">
                <option value="hn">Hà Nội (Giao hỏa tốc 2h)</option>
                <option value="hcm">TP. Hồ Chí Minh (Giao hỏa tốc 2h)</option>
                <option value="other">Tỉnh / Thành khác (1-3 ngày)</option>
              </select>
            </div>
            <div class="form-field">
              <label for="co-payment">Phương thức thanh toán</label>
              <select id="co-payment" name="payment">
                <option value="cod" ${this.selectedPayment === 'cod' ? 'selected' : ''}>COD — Thanh toán khi nhận hàng</option>
                <option value="vietqr" ${this.selectedPayment === 'vietqr' ? 'selected' : ''}>Chuyển khoản VietQR 24/7</option>
                <option value="installment" ${this.selectedPayment === 'installment' ? 'selected' : ''}>Trả góp 0% thẻ tín dụng</option>
              </select>
            </div>
          </div>

          <div id="vietqr-container">${this.selectedPayment === 'vietqr' ? this.renderVietQRBox(total, this.pendingOrderCode) : ''}</div>

          <div class="form-field" style="margin-top:12px;">
            <label for="co-address">Địa chỉ nhận hàng *</label>
            <input id="co-address" name="address" type="text" required placeholder="Số nhà, tên đường, phường/xã">
          </div>

          <div class="form-field" style="margin-top:12px;">
            <label for="co-coupon">Mã giảm giá (Thử: OSCAL10 hoặc ESPORTS200)</label>
            <div class="coupon-row">
              <input id="co-coupon" type="text" placeholder="Nhập mã ưu đãi..." value="${this.appliedCoupon || ''}">
              <button id="apply-coupon-btn" type="button" class="btn btn-secondary">Áp dụng</button>
            </div>
          </div>

          <div class="order-summary-box">
            <div class="summary-line"><span>Tạm tính:</span><span>${formatVND(subtotal)}</span></div>
            <div class="summary-line"><span>Phí vận chuyển:</span><span>${shipping === 0 ? 'Miễn phí' : formatVND(shipping)}</span></div>
            ${discount > 0 ? `<div class="summary-line" style="color:var(--status-green);"><span>Giảm giá (${this.appliedCoupon}):</span><span>-${formatVND(discount)}</span></div>` : ''}
            <div class="summary-line total"><span>Tổng thanh toán (VAT):</span><span style="color:var(--pink);">${formatVND(total)}</span></div>
          </div>

          <p id="co-error" class="form-error" hidden></p>

          <button type="submit" class="btn btn-primary" style="width:100%;margin-top:14px;">
            Xác nhận đặt hàng ngay
          </button>
        </form>
      `;

      document.getElementById('apply-coupon-btn')?.addEventListener('click', () => {
        const code = document.getElementById('co-coupon').value.trim().toUpperCase();
        if (!code) {
          this.appliedCoupon = null;
          this.renderCheckoutForm();
          return;
        }
        if (COUPONS[code]) {
          this.appliedCoupon = code;
          this.showToast(`Đã áp dụng mã ${code} (${COUPONS[code].label})`);
          this.renderCheckoutForm();
        } else {
          const err = document.getElementById('co-error');
          if (err) {
            err.textContent = 'Mã giảm giá không hợp lệ. Hãy thử OSCAL10 hoặc ESPORTS200.';
            err.hidden = false;
          }
        }
      });

      document.getElementById('co-payment')?.addEventListener('change', (e) => {
        this.selectedPayment = e.target.value;
        const qrContainer = document.getElementById('vietqr-container');
        if (qrContainer) {
          qrContainer.innerHTML = this.selectedPayment === 'vietqr' ? this.renderVietQRBox(total, this.pendingOrderCode) : '';
        }
      });

      document.getElementById('checkout-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitOrder(new FormData(e.target));
      });
    }

    submitOrder(formData) {
      const name = String(formData.get('name') || '').trim();
      const phone = String(formData.get('phone') || '').replace(/\s+/g, '');
      const address = String(formData.get('address') || '').trim();
      const city = String(formData.get('city') || 'hn');
      const err = document.getElementById('co-error');

      if (name.length < 2) {
        if (err) {
          err.textContent = 'Vui lòng nhập họ và tên hợp lệ.';
          err.hidden = false;
        }
        return;
      }

      if (!/^0[35789]\d{8}$/.test(phone)) {
        if (err) {
          err.textContent = 'Số điện thoại Việt Nam phải gồm 10 chữ số (bắt đầu bằng 03, 05, 07, 08, 09).';
          err.hidden = false;
        }
        return;
      }

      if (address.length < 6) {
        if (err) {
          err.textContent = 'Vui lòng nhập địa chỉ nhận hàng chi tiết.';
          err.hidden = false;
        }
        return;
      }

      const { total } = this.getCartTotals();
      const payment = String(formData.get('payment') || 'cod');
      const orderCode = this.pendingOrderCode || `OS-${Math.floor(100000 + Math.random() * 900000)}`;
      const eta = city === 'other' ? '1-3 ngày làm việc' : 'trong vòng 2 giờ tới';

      this.saveOrder({
        orderCode,
        name,
        phone,
        address,
        city,
        payment,
        items: this.cart.map((item) => ({
          name: `${PRODUCTS[item.id]?.name || item.id} (${item.color})`,
          qty: item.qty,
        })),
        total,
        status: payment === 'vietqr' ? 'Chờ xác nhận chuyển khoản VietQR' : (city === 'other' ? 'Đang đóng gói giao tỉnh' : 'Đang chuẩn bị giao hỏa tốc 2h'),
        createdAt: new Date().toLocaleString('vi-VN'),
      });

      this.cart = [];
      this.appliedCoupon = null;
      this.selectedPayment = 'cod';
      this.pendingOrderCode = null;
      this.saveCart();
      this.renderCart();

      this.checkoutBody.innerHTML = `
        <div class="order-success-box">
          <div style="font-size:2.2rem;color:var(--status-green);">&#10004;</div>
          <h3 style="font-size:1.3rem;font-weight:800;margin-top:6px;">Đặt hàng thành công!</h3>
          <span class="order-code">Mã đơn: #${escapeHtml(orderCode)}</span>
          <p style="color:var(--text-body);font-size:0.93rem;">
            Cảm ơn <strong>${escapeHtml(name)}</strong>. Tổng đơn <strong>${formatVND(total)}</strong> sẽ được giao tới <strong>${escapeHtml(address)}</strong> dự kiến <strong>${eta}</strong>. Nhân viên OSCAL GEAR sẽ gọi xác nhận qua số <strong>${escapeHtml(phone)}</strong> trong 5 phút.
          </p>
          ${payment === 'vietqr' ? `<div style="text-align:left;margin-top:14px;">${this.renderVietQRBox(total, orderCode)}</div>` : ''}
          <button id="done-order-btn" type="button" class="btn btn-primary" style="margin-top:18px;">Tiếp tục mua sắm</button>
        </div>
      `;

      document.getElementById('done-order-btn')?.addEventListener('click', () => {
        this.toggleCheckoutModal(false);
      });
    }

    toggleLookupModal(open) {
      this.lookupModal?.classList.toggle('open', open);
      this.drawerBackdrop?.classList.toggle('open', open);
      this.lookupModal?.setAttribute('aria-hidden', String(!open));
      this.drawerBackdrop?.setAttribute('aria-hidden', String(!open));
      if (open) {
        this.lookupQuery?.focus();
      }
    }

    loadOrders() {
      try {
        const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    saveOrder(order) {
      try {
        const orders = this.loadOrders();
        orders.unshift(order);
        localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders.slice(0, 20)));
      } catch {
        // Ignore storage quota errors
      }
    }

    renderLookupResults(rawQuery) {
      if (!this.lookupResult) return;
      const query = rawQuery.trim().toUpperCase().replace(/^#/, '');
      const orders = this.loadOrders();

      if (orders.length === 0) {
        this.lookupResult.innerHTML = '<p style="color:var(--text-muted);font-size:0.9rem;">Chưa có đơn hàng nào được đặt trên trình duyệt này.</p>';
        return;
      }

      const matched = query
        ? orders.filter((o) => o.orderCode.toUpperCase().includes(query) || o.phone.includes(query))
        : orders.slice(0, 3);

      if (matched.length === 0) {
        this.lookupResult.innerHTML = '<p style="color:var(--status-danger);font-size:0.9rem;">Không tìm thấy đơn hàng khớp với mã đơn hoặc SĐT vừa nhập.</p>';
        return;
      }

      this.lookupResult.innerHTML = matched
        .map(
          (o) => `
          <div class="order-card">
            <div class="order-card-head">
              <strong>#${escapeHtml(o.orderCode)}</strong>
              <span class="order-status-badge">${escapeHtml(o.status)}</span>
            </div>
            <div style="color:var(--text-body);font-size:0.85rem;margin-bottom:5px;">
              Người nhận: <strong>${escapeHtml(o.name)}</strong> • ${escapeHtml(o.phone)}
            </div>
            <div style="color:var(--text-body);font-size:0.85rem;margin-bottom:5px;">
              Địa chỉ: ${escapeHtml(o.address)}
            </div>
            <div style="color:var(--text-body);font-size:0.85rem;margin-bottom:8px;">
              Sản phẩm: ${o.items.map((i) => `${escapeHtml(i.name)} (x${i.qty})`).join(', ')}
            </div>
            <div style="display:flex;justify-content:space-between;font-weight:700;">
              <span style="color:var(--text-muted);font-size:0.8rem;">${escapeHtml(o.createdAt)}</span>
              <span style="color:var(--pink);">${formatVND(o.total)}</span>
            </div>
          </div>
        `
        )
        .join('');
    }

    toggleConsultHistoryModal(open) {
      if (!open) clearTimeout(this.consultHistoryTimer);
      this.consultHistoryModal?.classList.toggle('open', open);
      this.drawerBackdrop?.classList.toggle('open', open);
      this.consultHistoryModal?.setAttribute('aria-hidden', String(!open));
      this.drawerBackdrop?.setAttribute('aria-hidden', String(!open));
    }

    loadConsults() {
      try {
        const raw = localStorage.getItem(CONSULT_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    saveConsult(entry) {
      try {
        const list = this.loadConsults();
        list.unshift(entry);
        localStorage.setItem(CONSULT_STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
      } catch {
        // Ignore storage quota errors
      }
    }

    consultStatus(entry) {
      return Date.now() - entry.createdAt >= CONSULT_RESPONSE_MS ? 'done' : 'processing';
    }

    updateConsultCount(count = this.loadConsults().length) {
      if (!this.consultHistoryCount) return;
      this.consultHistoryCount.textContent = String(count);
      this.consultHistoryCount.hidden = count === 0;
    }

    renderConsultHistory() {
      if (!this.consultHistoryList) return;
      clearTimeout(this.consultHistoryTimer);
      const list = this.loadConsults();
      this.updateConsultCount(list.length);
      if (list.length === 0) {
        this.consultHistoryList.innerHTML =
          '<div class="consult-history-empty">Bạn chưa gửi yêu cầu tư vấn nào từ trình duyệt này.<br>Hãy điền form “Liên hệ &amp; Tư vấn” để được OSCAL GEAR hỗ trợ.</div>';
        return;
      }
      this.consultHistoryList.innerHTML = list
        .map((item) => {
          const status = this.consultStatus(item);
          return `
          <div class="consult-history-item">
            <div class="consult-history-item-head">
              <span class="consult-history-code">#${escapeHtml(item.code)}</span>
              <span class="consult-status-badge ${status}">${status === 'done' ? 'Đã xử lý thành công' : 'Đang xử lý'}</span>
            </div>
            <div class="consult-history-row">Người gửi: <strong>${escapeHtml(item.name)}</strong> • ${escapeHtml(item.contact)}</div>
            <div class="consult-history-row">Chủ đề: <strong>${escapeHtml(item.topic)}</strong></div>
            <div class="consult-history-message">${escapeHtml(item.message)}</div>
            ${
              status === 'done'
                ? '<div class="consult-history-row consult-history-replied">Đã phản hồi đến bạn qua thông tin liên hệ ở trên.</div>'
                : '<div class="consult-history-row consult-history-waiting">OSCAL GEAR sẽ phản hồi đến bạn trong khoảng 1 phút.</div>'
            }
            <div class="consult-history-row consult-history-time" style="margin-top:8px;">Gửi lúc: ${escapeHtml(item.createdAtText)}</div>
          </div>
        `;
        })
        .join('');

      const pending = list.filter((item) => this.consultStatus(item) === 'processing');
      if (pending.length && this.consultHistoryModal?.classList.contains('open')) {
        const soonest = Math.min(...pending.map((item) => CONSULT_RESPONSE_MS - (Date.now() - item.createdAt)));
        this.consultHistoryTimer = setTimeout(() => this.renderConsultHistory(), Math.max(soonest, 0) + 250);
      }
    }

    showToast(message) {
      if (!this.toastEl) return;
      this.toastEl.textContent = message;
      this.toastEl.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('show');
      }, 2800);
    }

    mountChatWidget() {
      if (document.getElementById('oscal-chatbox')) return;

      const faqChipsHtml = FAQS.map(
        (faq) => `
          <button type="button" class="chat-faq-chip" data-chat-faq="${faq.id}">
            ${faq.question}
          </button>
        `
      ).join('');

      const widgetHtml = `
        <div id="contact-hub-menu" class="contact-hub-menu" role="menu" aria-label="Kênh liên hệ OSCAL GEAR" aria-hidden="true">
          <button id="open-chat-panel-btn" type="button" class="contact-hub-item" role="menuitem">
            <span class="contact-hub-icon contact-hub-icon-chat" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            </span>
            <span>Hỏi đáp &amp; Phản hồi</span>
          </button>
          <a href="https://zalo.me/0398314350" target="_blank" rel="noopener noreferrer" class="contact-hub-item" role="menuitem">
            <span class="contact-hub-icon contact-hub-icon-zalo" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><text x="12" y="15.2" text-anchor="middle" fill="currentColor" font-family="Arial, sans-serif" font-size="8.5" font-weight="800">Zalo</text></svg>
            </span>
            <span>Liên hệ Zalo</span>
          </a>
          <a href="https://www.facebook.com/share/1ACUbJJwEr/?mibextid=wwXIfr" target="_blank" rel="noopener noreferrer" class="contact-hub-item" role="menuitem">
            <span class="contact-hub-icon contact-hub-icon-fb" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>
            </span>
            <span>Liên hệ Facebook</span>
          </a>
        </div>

        <button id="chat-fab-btn" class="chat-fab" type="button" aria-expanded="false" aria-controls="contact-hub-menu">
          <span>Liên hệ</span>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6"/>
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
          </svg>
        </button>

        <section id="oscal-chatbox" class="chat-panel" role="dialog" aria-label="Hỗ trợ &amp; Phản hồi khách hàng" aria-hidden="true">
          <div class="chat-header">
            <div class="chat-header-title">
              <div class="chat-avatar" aria-hidden="true">OS</div>
              <div>
                <h2>OSCAL GEAR Hỗ trợ</h2>
                <div class="chat-status">● Trả lời tự động &amp; Nhận phản hồi</div>
              </div>
            </div>
            <div class="chat-header-actions">
              <button id="chat-close-btn" class="chat-icon-btn" type="button" aria-label="Đóng hộp chat">&times;</button>
            </div>
          </div>

          <div class="chat-mode-bar" role="tablist" aria-label="Chế độ chat">
            <button type="button" class="chat-mode-tab active" data-chat-tab="qa" role="tab" aria-selected="true">Hỏi đáp (Gợi ý FAQ)</button>
            <button type="button" class="chat-mode-tab" data-chat-tab="feedback" role="tab" aria-selected="false">Gửi phản hồi</button>
          </div>

          <div id="chat-qa-view" style="display:flex;flex-direction:column;flex:1;min-height:0;">
            <div id="chat-messages" class="chat-messages" aria-live="polite">
              <div class="chat-msg bot">
                Xin chào! Bạn cần tư vấn thiết bị Xanh Pastel – Trắng, Đen – Hồng Pastel hay bảo hành? Chọn nhanh <strong>câu hỏi thường gặp</strong> bên dưới hoặc nhập câu hỏi / phản hồi của bạn nhé!
              </div>
            </div>

            <div id="chat-faq-section" class="chat-faq-section">
              <div class="chat-faq-heading">
                <span>Gợi ý từ Câu hỏi thường gặp (${FAQS.length})</span>
                <button id="chat-faq-toggle" type="button" style="color:var(--text-muted);font-size:0.72rem;font-weight:700;">Thu gọn</button>
              </div>
              <div id="chat-faq-chips" class="chat-faq-chips">
                ${faqChipsHtml}
              </div>
            </div>

            <form id="chat-qa-form" class="chat-composer" novalidate>
              <label for="chat-qa-input" class="sr-only">Nhập câu hỏi hoặc phản hồi nhanh</label>
              <input id="chat-qa-input" type="text" placeholder="Hỏi về sản phẩm, giá, bảo hành..." autocomplete="off">
              <button type="submit" class="chat-send-btn">Gửi</button>
            </form>
          </div>

          <div id="chat-feedback-view" class="chat-feedback-pane" hidden>
            <p style="font-size:0.83rem;color:var(--text-body);">
              Ý kiến của bạn giúp OSCAL GEAR cải thiện sản phẩm và dịch vụ tốt hơn. Đánh giá &amp; phản hồi được lưu trực tiếp cho đội ngũ CSKH.
            </p>
            <form id="chat-feedback-form" novalidate style="display:grid;gap:10px;">
              <div>
                <div style="font-size:0.78rem;font-weight:700;color:var(--text-body);margin-bottom:5px;">Đánh giá trải nghiệm:</div>
                <div class="chat-stars" id="chat-stars">
                  <button type="button" class="chat-star-btn" data-rating="3">3★</button>
                  <button type="button" class="chat-star-btn" data-rating="4">4★</button>
                  <button type="button" class="chat-star-btn active" data-rating="5">5★ Tuyệt vời</button>
                </div>
              </div>
              <div class="form-field">
                <label for="fb-topic">Chủ đề phản hồi</label>
                <select id="fb-topic" name="topic">
                  <option value="Tư vấn sản phẩm & Cấu hình">Tư vấn sản phẩm &amp; Cấu hình</option>
                  <option value="Chất lượng thiết bị Oscal">Chất lượng thiết bị Oscal</option>
                  <option value="Giao hàng hỏa tốc & Bảo hành">Giao hàng hỏa tốc &amp; Bảo hành</option>
                  <option value="Góp ý giao diện & Nội dung web">Góp ý giao diện &amp; Nội dung web</option>
                </select>
              </div>
              <div class="form-field">
                <label for="fb-contact">Tên hoặc SĐT/Email liên hệ (không bắt buộc)</label>
                <input id="fb-contact" name="contact" type="text" placeholder="VD: Minh • 09xx xxx xxx">
              </div>
              <div class="form-field">
                <label for="fb-message">Nội dung phản hồi *</label>
                <textarea id="fb-message" name="message" required placeholder="Nhập góp ý, trải nghiệm hoặc yêu cầu hỗ trợ của bạn..."></textarea>
              </div>
              <p id="fb-error" class="form-error" style="margin-top:0;" hidden></p>
              <button type="submit" class="btn btn-primary" style="width:100%;">Gửi phản hồi cho OSCAL GEAR</button>
            </form>
            <div id="chat-fb-history" class="chat-fb-history"></div>
          </div>
        </section>
      `;

      document.body.insertAdjacentHTML('beforeend', widgetHtml);

      this.chatFabBtn = document.getElementById('chat-fab-btn');
      this.contactHubMenu = document.getElementById('contact-hub-menu');
      this.openChatPanelBtn = document.getElementById('open-chat-panel-btn');
      this.chatPanel = document.getElementById('oscal-chatbox');
      this.chatCloseBtn = document.getElementById('chat-close-btn');
      this.chatTabs = this.chatPanel.querySelectorAll('[data-chat-tab]');
      this.chatQaView = document.getElementById('chat-qa-view');
      this.chatFeedbackView = document.getElementById('chat-feedback-view');
      this.chatMessages = document.getElementById('chat-messages');
      this.chatFaqChips = document.getElementById('chat-faq-chips');
      this.chatFaqToggle = document.getElementById('chat-faq-toggle');
      this.chatQaForm = document.getElementById('chat-qa-form');
      this.chatQaInput = document.getElementById('chat-qa-input');
      this.chatFeedbackForm = document.getElementById('chat-feedback-form');
      this.chatFeedbackHistory = document.getElementById('chat-fb-history');
      this.selectedFeedbackRating = 5;

      const toggleContactHub = (open) => {
        if (!this.contactHubMenu || !this.chatFabBtn) return;
        this.contactHubMenu.classList.toggle('open', open);
        this.contactHubMenu.setAttribute('aria-hidden', String(!open));
        this.chatFabBtn.setAttribute('aria-expanded', String(open));
      };

      this.chatFabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.chatPanel.classList.contains('open')) {
          this.toggleChatbox(false);
          toggleContactHub(true);
          return;
        }
        const isMenuOpen = this.contactHubMenu.classList.contains('open');
        toggleContactHub(!isMenuOpen);
      });

      const switchChatTab = (mode) => {
        this.chatTabs.forEach((t) => {
          const active = t.dataset.chatTab === mode;
          t.classList.toggle('active', active);
          t.setAttribute('aria-selected', String(active));
        });
        this.chatQaView.hidden = mode !== 'qa';
        this.chatFeedbackView.hidden = mode !== 'feedback';
        if (mode === 'feedback') {
          this.renderFeedbackHistory();
        }
      };

      this.openChatPanelBtn?.addEventListener('click', () => {
        toggleContactHub(false);
        switchChatTab('qa');
        this.toggleChatbox(true);
      });

      document.getElementById('open-feedback-from-faq-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleContactHub(false);
        switchChatTab('feedback');
        this.toggleChatbox(true);
        document.getElementById('chat-fb-name')?.focus();
      });

      document.addEventListener('click', (e) => {
        if (this.contactHubMenu?.classList.contains('open') && !this.contactHubMenu.contains(e.target) && !this.chatFabBtn.contains(e.target)) {
          toggleContactHub(false);
        }
      });

      this.chatCloseBtn.addEventListener('click', () => this.toggleChatbox(false));

      this.chatTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          switchChatTab(tab.dataset.chatTab);
        });
      });

      this.chatFaqToggle.addEventListener('click', () => {
        const collapsed = this.chatFaqChips.hidden;
        this.chatFaqChips.hidden = !collapsed;
        this.chatFaqToggle.textContent = collapsed ? 'Thu gọn' : 'Hiện gợi ý';
      });

      this.chatFaqChips.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-chat-faq]');
        if (!chip || this.isChatThinking) return;
        const faq = FAQS.find((f) => f.id === chip.dataset.chatFaq);
        if (!faq) return;
        this.appendChatMessage('user', faq.question);
        this.replyWithThinkingDelay(() => ({ text: faq.answer, link: faq.link }));
      });

      this.chatQaForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (this.isChatThinking) return;
        const text = this.chatQaInput.value.trim();
        if (!text) return;
        this.chatQaInput.value = '';
        this.appendChatMessage('user', text);
        this.replyWithThinkingDelay(() => this.buildReplyForUserMessage(text));
      });

      this.chatPanel.querySelectorAll('[data-rating]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedFeedbackRating = Number(btn.dataset.rating || 5);
          this.chatPanel.querySelectorAll('[data-rating]').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
        });
      });

      this.chatFeedbackForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(this.chatFeedbackForm);
        const topic = String(fd.get('topic') || 'Góp ý');
        const contact = String(fd.get('contact') || '').trim();
        const message = String(fd.get('message') || '').trim();
        const err = document.getElementById('fb-error');

        if (message.length < 5) {
          if (err) {
            err.textContent = 'Vui lòng nhập nội dung phản hồi tối thiểu 5 ký tự.';
            err.hidden = false;
          }
          return;
        }
        if (err) err.hidden = true;

        const code = `FB-${Math.floor(100000 + Math.random() * 900000)}`;
        this.saveFeedback({
          code,
          rating: this.selectedFeedbackRating,
          topic,
          contact: contact || 'Khách ghé thăm',
          message,
          createdAt: new Date().toLocaleString('vi-VN'),
        });

        this.chatFeedbackForm.reset();
        this.renderFeedbackHistory();
        this.showToast(`Đã gửi phản hồi #${code}. Cảm ơn bạn!`);
      });

      document.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-chat-action]');
        if (!actionBtn) return;
        const act = actionBtn.dataset.chatAction;
        if (act === 'lookup') {
          this.toggleChatbox(false);
          this.toggleLookupModal(true);
          this.renderLookupResults('');
        } else if (act === 'cart') {
          this.toggleChatbox(false);
          this.toggleCart(true);
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.chatPanel?.classList.contains('open')) {
          this.toggleChatbox(false);
        }
      });
    }

    toggleChatbox(open) {
      if (!this.chatPanel || !this.chatFabBtn) return;
      this.chatPanel.classList.toggle('open', open);
      this.chatPanel.setAttribute('aria-hidden', String(!open));
      this.chatFabBtn.setAttribute('aria-expanded', String(open));
      if (open && !this.chatQaView.hidden) {
        this.chatQaInput?.focus();
      }
    }

    populateChatBubble(bubble, text, linkObj) {
      bubble.className = 'chat-msg bot';
      bubble.textContent = text;

      if (linkObj) {
        if (linkObj.action) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chat-msg-link';
          btn.dataset.chatAction = linkObj.action;
          btn.textContent = `${linkObj.label} →`;
          bubble.appendChild(document.createElement('br'));
          bubble.appendChild(btn);
        } else if (linkObj.href) {
          const a = document.createElement('a');
          a.className = 'chat-msg-link';
          a.href = `${this.assetPrefix}${linkObj.href}`;
          a.textContent = `${linkObj.label} →`;
          bubble.appendChild(document.createElement('br'));
          bubble.appendChild(a);
        }
      }
    }

    appendChatMessage(sender, text, linkObj) {
      if (!this.chatMessages) return;
      const bubble = document.createElement('div');
      bubble.className = `chat-msg ${sender}`;
      if (sender === 'bot') {
        this.populateChatBubble(bubble, text, linkObj);
      } else {
        bubble.textContent = text;
      }

      this.chatMessages.appendChild(bubble);
      this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
      return bubble;
    }

    setChatChipsDisabled(disabled) {
      if (!this.chatFaqChips) return;
      this.chatFaqChips.querySelectorAll('.chat-faq-chip').forEach((chip) => {
        chip.disabled = disabled;
      });
    }

    replyWithThinkingDelay(buildReplyFn) {
      if (!this.chatMessages) return;
      this.isChatThinking = true;
      this.setChatChipsDisabled(true);

      const thinkingBubble = document.createElement('div');
      thinkingBubble.className = 'chat-msg bot chat-thinking';
      thinkingBubble.innerHTML =
        '<span class="thinking-label">Đang suy nghĩ</span><span class="thinking-dots" aria-hidden="true"><span></span><span></span><span></span></span>';
      this.chatMessages.appendChild(thinkingBubble);
      this.chatMessages.scrollTop = this.chatMessages.scrollHeight;

      const delayMs = 2300 + Math.floor(Math.random() * 600);
      clearTimeout(this.chatThinkTimer);
      this.chatThinkTimer = setTimeout(() => {
        const reply = buildReplyFn();
        this.populateChatBubble(thinkingBubble, reply.text, reply.link);
        this.isChatThinking = false;
        this.setChatChipsDisabled(false);
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
      }, delayMs);
    }

    buildReplyForUserMessage(rawText) {
      const q = rawText.toLowerCase();

      // Match products by name or SKU
      const matchedProduct = Object.values(PRODUCTS).find(
        (p) => q.includes(p.name.toLowerCase()) || q.includes(p.id.replace(/-/g, ' ')) || q.includes(p.sku.toLowerCase())
      );
      if (matchedProduct) {
        return {
          text: `${matchedProduct.name} (${matchedProduct.sku}) đang có giá niêm yết ${formatVND(matchedProduct.price)} (đã gồm VAT), màu tiêu biểu: ${matchedProduct.defaultColor}. Hỗ trợ giao hỏa tốc 2h & 1 đổi 1 trong 30 ngày.`,
          link: { label: 'Xem sản phẩm', href: matchedProduct.url || 'index.html#catalog' },
        };
      }

      // Match FAQ keywords
      const keywordRules = [
        { keys: ['màu', 'hồng', 'pastel', 'đen', 'sakura'], faqId: 'colors' },
        { keys: ['giao', 'ship', 'hỏa tốc', 'bảo hành', 'đổi', 'serial'], faqId: 'shipping-warranty' },
        { keys: ['burn', 'oled', 'lưu ảnh', '360hz', '240hz', 'ultrawide'], faqId: 'oled-burnin' },
        { keys: ['chuột', 'viper', 'aero', 'ergo', '39g', '49g', '8000hz'], faqId: 'mouse-choice' },
        { keys: ['phím', 'rapid', 'hall effect', 'socd', 'apex', 'studio 98'], faqId: 'hall-effect-esports' },
        { keys: ['phần mềm', 'driver', 'mac', 'ps5', 'cài'], faqId: 'driver-os' },
        { keys: ['showroom', 'địa chỉ', 'long bình', 'đồng nai', 'khu phố 2', '289c/5', 'hotline', '0398314350', 'email', 'vat', 'trả góp'], faqId: 'showroom-vat' },
        { keys: ['giảm giá', 'mã', 'coupon', 'combo', 'oscal10', 'esports200'], faqId: 'combo-coupon' },
      ];

      const matchedRule = keywordRules.find((r) => r.keys.some((k) => q.includes(k)));
      if (matchedRule) {
        const faq = FAQS.find((f) => f.id === matchedRule.faqId);
        if (faq) {
          return { text: faq.answer, link: faq.link };
        }
      }

      // Save general message/feedback automatically so user feedback is never lost
      const code = `FB-${Math.floor(100000 + Math.random() * 900000)}`;
      this.saveFeedback({
        code,
        rating: 5,
        topic: 'Tin nhắn từ Chatbox',
        contact: 'Khách chat trực tiếp',
        message: rawText,
        createdAt: new Date().toLocaleString('vi-VN'),
      });
      return {
        text: `OSCAL GEAR đã ghi nhận câu hỏi/phản hồi của bạn (#${code}). Bạn có thể bấm các câu hỏi thường gặp phía dưới để xem giải đáp ngay hoặc gọi Hotline 0398314350 (8:30–9:30) / Email oscalhaune1904@gmail.com.`,
      };
    }

    loadFeedbacks() {
      try {
        const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    saveFeedback(entry) {
      try {
        const list = this.loadFeedbacks();
        list.unshift(entry);
        localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
      } catch {
        // Ignore storage quota errors
      }
    }

    renderFeedbackHistory() {
      if (!this.chatFeedbackHistory) return;
      const list = this.loadFeedbacks();
      if (list.length === 0) {
        this.chatFeedbackHistory.innerHTML = '';
        return;
      }
      this.chatFeedbackHistory.innerHTML = `
        <div style="font-size:0.75rem;font-weight:700;color:var(--pink);margin-top:4px;">Phản hồi bạn đã gửi (${list.length}):</div>
        ${list
          .slice(0, 3)
          .map(
            (fb) => `
            <div class="chat-fb-item">
              <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:3px;">
                <strong style="color:var(--pink);">#${escapeHtml(fb.code)} • ${fb.rating}★</strong>
                <span style="color:var(--text-muted);">${escapeHtml(fb.createdAt)}</span>
              </div>
              <div style="font-weight:600;color:var(--text-main);">${escapeHtml(fb.topic)}</div>
              <div>${escapeHtml(fb.message)}</div>
            </div>
          `
          )
          .join('')}
      `;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    new OscalStoreApp();
  });
})();
