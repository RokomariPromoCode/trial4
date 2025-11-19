// app.js
// Full client-side application: data load, lazy batching, search, mobile slide menu, header hide-on-scroll
// Place at repo root and ensure your page references "/app.js" (use relative_url in Jekyll).

(() => {
  // CONFIG
  const DATA_URL = 'data.json';      // relative path
  const BATCH_SIZE = 10;
  const SENTINEL_ID = 'sentinel';
  const CARDS_CONTAINER_ID = 'cardsArea';
  const SPINNER_ID = 'spinner';
  const ENDMSG_ID = 'endMessage';
  const STATS_ID = 'stats';

  // state
  let allData = [];
  let index = 0;
  let io = null;

  // ----------------- Utilities -----------------
  const qs = (sel, parent = document) => parent.querySelector(sel);
  const qsa = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

  function safeText(s) {
    if (!s) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
  function safeAttr(s) {
    if (!s) return '';
    return String(s).replace(/"/g, '%22');
  }

  function placeholderSVG() {
    return `<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
      <rect width="100%" height="100%" fill="#f4f6f8"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#b0b7bd" font-size="13">No image</text>
    </svg>`;
  }

  // ----------------- Card creation -----------------
  function createCard(item) {
    // item: { title, img, desc, full_desc, link }
    const article = document.createElement('article');
    article.className = 'card';

    const imgHtml = item.img
      ? `<img src="${safeAttr(item.img)}" alt="${safeText(item.title)}" loading="lazy">`
      : placeholderSVG();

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
      </div>
    `;
    return article;
  }

  // ----------------- Rendering / Batching -----------------
  function appendBatch() {
    const container = document.getElementById(CARDS_CONTAINER_ID);
    const spinner = document.getElementById(SPINNER_ID);
    const endmsg = document.getElementById(ENDMSG_ID);
    if (!container) return;

    spinner && (spinner.hidden = false);

    // tiny delay for UX
    setTimeout(() => {
      const batch = allData.slice(index, index + BATCH_SIZE);
      for (const item of batch) {
        container.appendChild(createCard(item));
      }
      index += batch.length;
      spinner && (spinner.hidden = true);

      if (index >= allData.length) {
        endmsg && (endmsg.hidden = false);
        // stop observing sentinel
        if (io && document.getElementById(SENTINEL_ID)) {
          try { io.unobserve(document.getElementById(SENTINEL_ID)); } catch(e) {}
        }
      }
    }, 120);
  }

  // ----------------- Data fetch -----------------
  async function loadData() {
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      allData = await res.json();
      document.getElementById(STATS_ID) && (document.getElementById(STATS_ID).textContent = `${allData.length} items`);
      appendBatch();
    } catch (err) {
      console.error('Failed to load data.json:', err);
      document.getElementById(STATS_ID) && (document.getElementById(STATS_ID).textContent = 'Failed to load items');
    }
  }

  // ----------------- Search -----------------
  function performSearch(q) {
    q = (q || '').trim().toLowerCase();
    const container = document.getElementById(CARDS_CONTAINER_ID);
    if (!container) return;
    container.innerHTML = '';
    index = 0;
    document.getElementById(ENDMSG_ID) && (document.getElementById(ENDMSG_ID).hidden = true);

    if (!q) {
      // restore lazy loading
      appendBatch();
      document.getElementById(STATS_ID) && (document.getElementById(STATS_ID).textContent = `${allData.length} items`);
      return;
    }

    const matches = allData.filter(item => {
      const hay = (item.title || '') + ' ' + (item.desc || '') + ' ' + (item.full_desc || '');
      return hay.toLowerCase().includes(q);
    });

    document.getElementById(STATS_ID) && (document.getElementById(STATS_ID).textContent = `${matches.length} matches`);
    for (const it of matches) container.appendChild(createCard(it));
  }

  // ----------------- IntersectionObserver -----------------
  function initObserver() {
    const sentinel = document.getElementById(SENTINEL_ID);
    if (!sentinel) {
      console.warn('No sentinel element found for lazy loading.');
      return;
    }
    io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) appendBatch();
      }
    }, { rootMargin: '400px' });
    io.observe(sentinel);
  }

  // ----------------- Mobile Menu (slide from right) -----------------
  function openMobileMenu() {
    const menu = document.getElementById('mobileMenu');
    if (!menu) return;
    menu.classList.add('open');
    menu.setAttribute('aria-hidden', 'false');
    // add overlay
    showMenuOverlay();
    // lock body scroll
    document.body.style.overflow = 'hidden';
  }

  function closeMobileMenu() {
    const menu = document.getElementById('mobileMenu');
    if (!menu) return;
    menu.classList.remove('open');
    menu.setAttribute('aria-hidden', 'true');
    hideMenuOverlay();
    document.body.style.overflow = '';
  }

  function showMenuOverlay() {
    let overlay = document.getElementById('menuOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'menuOverlay';
      overlay.style.position = 'fixed';
      overlay.style.inset = '0';
      overlay.style.background = 'rgba(0,0,0,0.28)';
      overlay.style.zIndex = '115';
      overlay.style.opacity = '0';
      overlay.style.transition = 'opacity .22s ease';
      document.body.appendChild(overlay);
      // click closes menu
      overlay.addEventListener('click', () => closeMobileMenu());
      // pressing Escape closes menu
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMobileMenu(); });
      // prevent overlay from intercepting touches from underlying content accidentally
      overlay.addEventListener('touchstart', (ev)=> ev.stopPropagation());
    }
    overlay.style.opacity = '1';
  }

  function hideMenuOverlay() {
    const overlay = document.getElementById('menuOverlay');
    if (!overlay) return;
    overlay.style.opacity = '0';
    setTimeout(() => { overlay.parentNode && overlay.parentNode.removeChild(overlay); }, 260);
  }

  // ----------------- Header hide on scroll -----------------
  function initHeaderScrollHide() {
    const header = document.getElementById('siteHeader');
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

  // ----------------- Bind UI elements -----------------
  function bindUI() {
    // Desktop search
    const desktopSearchBtn = qs('#searchBtn');
    const desktopSearchInput = qs('#globalSearch');
    if (desktopSearchBtn && desktopSearchInput) {
      desktopSearchBtn.addEventListener('click', () => performSearch(desktopSearchInput.value));
      desktopSearchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') performSearch(desktopSearchInput.value); });
    }

    // Mobile search (inside slide)
    const mobileSearchBtn = qs('#mobileSearchBtn');
    const mobileSearchInput = qs('#mobileSearch');
    if (mobileSearchBtn && mobileSearchInput) {
      mobileSearchBtn.addEventListener('click', () => {
        performSearch(mobileSearchInput.value);
        closeMobileMenu();
      });
      mobileSearchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { performSearch(mobileSearchInput.value); closeMobileMenu(); }});
    }

    // Menu toggle (mobile)
    const menuToggle = qs('#menuToggle');
    const menuClose = qs('#mobileMenuClose');
    const mobileMenu = qs('#mobileMenu');
    if (menuToggle && mobileMenu) {
      menuToggle.addEventListener('click', () => openMobileMenu());
    }
    if (menuClose && mobileMenu) {
      menuClose.addEventListener('click', () => closeMobileMenu());
    }

    // Close mobile menu when clicking a link inside it
    if (mobileMenu) {
      mobileMenu.addEventListener('click', (ev) => {
        const a = ev.target.closest && ev.target.closest('a');
        if (a) closeMobileMenu();
      });
    }

    // Desktop inline menu links: no special behavior needed

    // Accessibility: close menu on Escape globally
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMobileMenu();
      }
    });
  }

  // ----------------- Init all -----------------
  async function init() {
    // ensure required DOM elements exist (graceful fallback)
    if (!document.getElementById(CARDS_CONTAINER_ID)) {
      console.warn(`Element #${CARDS_CONTAINER_ID} not found — cards will not render.`);
    }
    if (!document.getElementById(SENTINEL_ID)) {
      console.warn(`Element #${SENTINEL_ID} (sentinel) not found — lazy loading will not work.`);
    }

    bindUI();
    initHeaderScrollHide();
    await loadData();
    initObserver();
  }

  // Start when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
