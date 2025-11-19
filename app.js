// app.js - full client app with idempotent includes loader, header UI, card app
// Save as app.js and include in your layout (e.g. <script src="/app.js"></script>)

(function () {
  'use strict';

  /* ========== CONFIG ========== */
  const DATA_URL = 'data.json';
  const BATCH_SIZE = 10;
  const SENTINEL_ID = 'sentinel';
  const CARDS_CONTAINER_ID = 'cardsArea';
  const SPINNER_ID = 'spinner';
  const ENDMSG_ID = 'endMessage';
  const STATS_ID = 'stats';

  /* ========== UTILITIES ========== */
  const qs = (sel, parent = document) => parent.querySelector(sel);
  const qsa = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

  function safeText(s) {
    if (!s && s !== 0) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function safeAttr(s) {
    if (!s && s !== 0) return '';
    return String(s).replace(/"/g, '%22');
  }

  /* ========== INCLUDES LOADER (IDEMPOTENT) ========== */
  async function fetchText(url) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } catch (e) {
      // silent fail to avoid noisy console in production
      console.warn('include-loader: failed to fetch', url, e && e.message);
      return '';
    }
  }

  function computeBase() {
    // Use Jekyll-injected window.SITE_BASE if present, otherwise try <base>, else ''
    if (window.SITE_BASE) return window.SITE_BASE.endsWith('/') ? window.SITE_BASE.slice(0, -1) : window.SITE_BASE;
    try {
      const baseTag = document.querySelector('base');
      if (baseTag && baseTag.href) {
        const u = new URL(baseTag.href);
        return u.pathname.replace(/\/$/, '');
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  async function injectIncludesIfMissing() {
    const BASE = computeBase();

    const includes = [
      { name: 'header', where: 'body', pos: 'top', url: `${BASE}/_includes/header.html`, detect: '.site-header, [data-injected-header]' },
      { name: 'footer', where: 'main', pos: 'bottom', url: `${BASE}/_includes/footer.html`, detect: 'footer, [data-injected-footer]' },
      { name: 'wa', where: 'body', pos: 'bottom', url: `${BASE}/_includes/wa.html`, detect: '#injected-wa-btn, .whatsapp-btn' }
    ];

    for (const inc of includes) {
      try {
        if (inc.detect && document.querySelector(inc.detect)) {
          // already present on page
          continue;
        }
      } catch (e) {
        // ignore selector errors
      }

      const html = await fetchText(inc.url);
      if (!html) continue;
      const target = document.querySelector(inc.where);
      if (!target) continue;

      const wrapper = document.createElement('div');
      if (inc.name === 'header') {
        wrapper.setAttribute('data-injected-header', '1');
        wrapper.className = 'injected-header';
      } else if (inc.name === 'footer') {
        wrapper.setAttribute('data-injected-footer', '1');
        wrapper.className = 'injected-footer';
      } else if (inc.name === 'wa') {
        wrapper.id = 'injected-wa-btn';
        wrapper.className = 'injected-wa';
      }
      wrapper.innerHTML = html;

      if (inc.pos === 'top') target.insertAdjacentElement('afterbegin', wrapper);
      else target.insertAdjacentElement('beforeend', wrapper);
    }

    // notify other logic that includes are present
    document.dispatchEvent(new CustomEvent('includes:loaded', { detail: { base: BASE } }));
  }

  /* ========== UI: Overlay + Mobile Menu ========== */
  function createOverlay() {
    let o = qs('#menuOverlay');
    if (!o) {
      o = document.createElement('div');
      o.id = 'menuOverlay';
      Object.assign(o.style, {
        position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.28)', zIndex: 140,
        opacity: '0', transition: 'opacity .22s ease'
      });
      document.body.appendChild(o);
      o.addEventListener('click', () => closeMobileMenu());
    }
    return o;
  }

  function showOverlay() {
    const o = createOverlay();
    o.style.opacity = '1';
  }
  function hideOverlay() {
    const o = qs('#menuOverlay');
    if (!o) return;
    o.style.opacity = '0';
    setTimeout(() => { if (o.parentNode) o.parentNode.removeChild(o); }, 260);
  }

  function openMobileMenu() {
    const menu = qs('#mobileMenu');
    if (!menu) return;
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    showOverlay();
  }

  function closeMobileMenu() {
    const menu = qs('#mobileMenu');
    if (!menu) return;
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    hideOverlay();
  }

  /* ========== HEADER HIDE/SHOW ON SCROLL ========== */
  function initHeaderScrollHide() {
    const header = qs('#siteHeader');
    if (!header) return;
    let last = window.scrollY;
    let ticking = false;
    window.addEventListener('scroll', () => {
      const current = window.scrollY;
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (current > last && current > 120) {
            header.classList.add('hidden');
            header.classList.remove('visible');
          } else {
            header.classList.remove('hidden');
            header.classList.add('visible');
          }
          last = current;
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  /* ========== CARDS APP: load, batch render, search ========== */
  let allData = [];
  let index = 0;
  let observer = null;

  function placeholderSVG() {
    return `<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><rect width="100%" height="100%" fill="#f4f6f8"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#b0b7bd" font-size="13">No image</text></svg>`;
  }

  function createCard(item) {
    const article = document.createElement('article');
    article.className = 'card';

    const imgHtml = item.img ? `<img src="${safeAttr(item.img)}" alt="${safeText(item.title)}" loading="lazy">` : placeholderSVG();

    article.innerHTML = `
      <div class="card-content">
        <div class="media">${imgHtml}</div>
        <div class="body">
          <h3 class="title">${safeText(item.title)}</h3>
          <div class="hr"></div>
          <p class="desc">${safeText(item.desc || '')}</p>
          <div class="offer-row">
            <div class="offer-text">ডিসকাউন্ট পেতে এখানে কিনুন</div>
            <a class="btn" href="${safeAttr(item.link)}" target="_blank" rel="noopener noreferrer">Buy Now</a>
          </div>
        </div>
      </div>`.trim();

    return article;
  }

  function appendBatch() {
    const container = qs(`#${CARDS_CONTAINER_ID}`);
    const spinner = qs(`#${SPINNER_ID}`);
    const endmsg = qs(`#${ENDMSG_ID}`);
    if (!container) return;

    spinner && (spinner.hidden = false);
    setTimeout(() => {
      const batch = allData.slice(index, index + BATCH_SIZE);
      for (const it of batch) container.appendChild(createCard(it));
      index += batch.length;
      spinner && (spinner.hidden = true);

      if (index >= allData.length) {
        endmsg && (endmsg.hidden = false);
        if (observer && qs(`#${SENTINEL_ID}`)) {
          try { observer.unobserve(qs(`#${SENTINEL_ID}`)); } catch (e) { /* ignore */ }
        }
      }
    }, 100);
  }

  async function loadData() {
    try {
      const r = await fetch(DATA_URL);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      allData = await r.json();
      const stats = qs(`#${STATS_ID}`);
      if (stats) stats.textContent = `${allData.length} items`;
      appendBatch();
    } catch (err) {
      console.error('loadData error', err);
      const stats = qs(`#${STATS_ID}`);
      if (stats) stats.textContent = 'Failed to load items';
    }
  }

  function performSearch(q) {
    q = (q || '').trim().toLowerCase();
    const container = qs(`#${CARDS_CONTAINER_ID}`);
    if (!container) return;
    container.innerHTML = '';
    index = 0;
    qs(`#${ENDMSG_ID}`) && (qs(`#${ENDMSG_ID}`).hidden = true);

    if (!q) {
      appendBatch();
      qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent = `${allData.length} items`);
      return;
    }

    const results = allData.filter(item => {
      const hay = (item.title || '') + ' ' + (item.desc || '') + ' ' + (item.full_desc || '');
      return hay.toLowerCase().includes(q);
    });

    qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent = `${results.length} matches`);
    for (const it of results) container.appendChild(createCard(it));
  }

  function initObserver() {
    const sentinel = qs(`#${SENTINEL_ID}`);
    if (!sentinel) {
      console.warn('No sentinel found for lazy-loading');
      return;
    }
    observer = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) appendBatch(); });
    }, { rootMargin: '400px' });
    observer.observe(sentinel);
  }

  /* ========== BIND UI CONTROLS ========== */
  function bindHeaderUI() {
    // menu buttons
    const toggle = qs('#menuToggle');
    const closeBtn = qs('#mobileMenuClose');
    if (toggle) toggle.addEventListener('click', openMobileMenu);
    if (closeBtn) closeBtn.addEventListener('click', closeMobileMenu);

    const mobileMenu = qs('#mobileMenu');
    if (mobileMenu) {
      mobileMenu.addEventListener('click', ev => {
        if (ev.target.closest && ev.target.closest('a')) closeMobileMenu();
      });
    }

    // Escape closes mobile menu
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closeMobileMenu(); });

    // search bindings (desktop)
    const desktopSearchBtn = qs('#searchBtn');
    const desktopSearchInput = qs('#globalSearch');
    if (desktopSearchBtn && desktopSearchInput) {
      desktopSearchBtn.addEventListener('click', () => performSearch(desktopSearchInput.value));
      desktopSearchInput.addEventListener('keydown', e => { if (e.key === 'Enter') performSearch(desktopSearchInput.value); });
    }

    // mobile top-row search
    const mobileSearchInput = qs('#globalSearchMobile');
    const mobileSearchBtn = qs('#mobileSearchBtnTop');
    if (mobileSearchInput && mobileSearchBtn) {
      mobileSearchBtn.addEventListener('click', () => performSearch(mobileSearchInput.value));
      mobileSearchInput.addEventListener('keydown', e => { if (e.key === 'Enter') performSearch(mobileSearchInput.value); });
    }
  }

  /* ========== INIT SEQUENCE ========== */
  async function init() {
    // 1) inject includes if needed (header/footer/wa)
    await injectIncludesIfMissing();

    // 2) bind header UI (after includes injected)
    // Wait briefly to ensure header DOM is present
    await new Promise(resolve => setTimeout(resolve, 30));
    bindHeaderUI();

    // 3) header hide on scroll
    initHeaderScrollHide();

    // 4) fetch data and start observer
    await loadData();
    initObserver();
  }

  // Start when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* ========== EXPORTS (for optional debug) ========== */
  window._rpc = window._rpc || {};
  window._rpc.performSearch = performSearch;
  window._rpc.openMobileMenu = openMobileMenu;
  window._rpc.closeMobileMenu = closeMobileMenu;

})(); // end IIFE
