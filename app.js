/* assets/app.js - combined include-loader + header UI + card app (INJECTION DISABLED) */
(function(){
  'use strict';

  /* CONFIG */
  const DATA_URL = (window.SITE_BASE || '') + '/data.json';
  const BATCH_SIZE = 10;
  const SENTINEL_ID = 'sentinel';
  const CARDS_CONTAINER_ID = 'cardsArea';
  const SPINNER_ID = 'spinner';
  const ENDMSG_ID = 'endMessage';
  const STATS_ID = 'stats';

  /* HELPERS */
  const qs = (s,p=document)=>p.querySelector(s);
  const qsa = (s,p=document)=>Array.from((p||document).querySelectorAll(s));
  function safeText(s){ if(!s&&s!==0) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function safeAttr(s){ if(!s&&s!==0) return ''; return String(s).replace(/"/g,'%22'); }

  /* INCLUDE LOADER (kept but not auto-invoked)
     NOTE: we intentionally DO NOT auto-inject includes here because this site uses Jekyll server-side includes.
     If you later want client-side fallback for standalone HTML pages, you may call injectIncludes() manually.
  */
  async function fetchText(url){
    try{ const r = await fetch(url,{cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.text(); }
    catch(e){ console.warn('include-loader fetch fail',url,e && e.message); return ''; }
  }

  function computeBase(){
    if(window.SITE_BASE) return window.SITE_BASE.replace(/\/$/,'');
    try{
      const b=document.querySelector('base');
      if(b && b.href) return (new URL(b.href)).pathname.replace(/\/$/,'');
    } catch(e){}
    return '';
  }

  async function injectIncludes(){
    // This function exists for optional client-side fallback.
    // It will only be used if you explicitly call it; by default we DO NOT call it (to avoid duplication).
    const BASE = computeBase();
    const includes = [
      { name:'header', where:'body', pos:'top', url:`${BASE}/_includes/header.html`, detect:'.site-header, [data-injected-header]' },
      { name:'footer', where:'main, body', pos:'bottom', url:`${BASE}/_includes/footer.html`, detect:'footer, [data-injected-footer]' },
      { name:'wa', where:'body', pos:'bottom', url:`${BASE}/_includes/wa.html`, detect:'#waBtn, .whatsapp-btn, [data-injected-wa]' }
    ];
    for(const inc of includes){
      try{
        if(inc.detect && document.querySelector(inc.detect)){
          continue;
        }
      }catch(e){}
      const html = await fetchText(inc.url);
      if(!html) continue;
      const parent = document.querySelector(inc.where) || document.body;
      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-injected-' + inc.name, '1');
      wrapper.innerHTML = html;
      if(inc.pos === 'top') parent.insertBefore(wrapper, parent.firstChild);
      else parent.appendChild(wrapper);
    }
    document.dispatchEvent(new CustomEvent('includes:loaded'));
  }

  /* Since we use Jekyll includes, do NOT call injectIncludes() automatically.
     Instead, immediately emit includes:loaded so rest of script can bind to existing server-rendered header/footer.
  */
  document.dispatchEvent(new CustomEvent('includes:loaded', { detail:[{name:'server-includes',loaded:true}] }));

  /* HEADER UI: overlay + mobile menu */
  function createOverlay(){
    let o = qs('#menuOverlay');
    if(!o){
      o = document.createElement('div'); o.id='menuOverlay';
      Object.assign(o.style,{position:'fixed',inset:'0',background:'rgba(0,0,0,0.28)',zIndex:'140',opacity:'0',transition:'opacity .22s ease'});
      document.body.appendChild(o);
      o.addEventListener('click', ()=> closeMobileMenu());
    }
    return o;
  }
  function showOverlay(){ const o = createOverlay(); o.style.opacity='1'; }
  function hideOverlay(){ const o = qs('#menuOverlay'); if(!o) return; o.style.opacity='0'; setTimeout(()=> o.parentNode && o.parentNode.removeChild(o),260); }

  function openMobileMenu(){
    const m = qs('#mobileMenu'); if(!m) return;
    m.classList.add('open'); m.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden'; showOverlay();
  }
  function closeMobileMenu(){
    const m = qs('#mobileMenu'); if(!m) return;
    m.classList.remove('open'); m.setAttribute('aria-hidden','true'); document.body.style.overflow=''; hideOverlay();
  }

  /* Header hide on scroll */
  function initHeaderHide(){
    const header = qs('#siteHeader');
    if(!header) return;
    let last = window.scrollY, ticking=false;
    window.addEventListener('scroll', ()=>{
      const cur = window.scrollY;
      if(!ticking){
        window.requestAnimationFrame(()=>{
          if(cur > last && cur > 120){ header.classList.add('hidden'); header.classList.remove('visible'); }
          else { header.classList.remove('hidden'); header.classList.add('visible'); }
          last = cur; ticking=false;
        });
        ticking=true;
      }
    }, {passive:true});
  }

  /* CARDS APP */
  let allData = [], index = 0, observer = null;
  function placeholderSVG(){ return `<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#f4f6f8"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#b0b7bd" font-size="13">No image</text></svg>`; }

  function createCard(item){
    const article = document.createElement('article'); article.className='card';
    const imgHtml = item.img ? `<img src="${safeAttr(item.img)}" alt="${safeText(item.title)}" loading="lazy">` : placeholderSVG();
    article.innerHTML = `
      <div class="card-content">
        <div class="media">${imgHtml}</div>
        <div class="body">
          <h3 class="title">${safeText(item.title)}</h3>
          <div class="hr"></div>
          <p class="desc">${safeText(item.desc||'')}</p>
          <div class="offer-row">
            <div class="offer-text">ডিসকাউন্ট পেতে এখানে কিনুন</div>
            <a class="btn" href="${safeAttr(item.link)}" target="_blank" rel="noopener noreferrer">Buy Now</a>
          </div>
        </div>
      </div>`.trim();
    return article;
  }

  function appendBatch(){
    const container = qs(`#${CARDS_CONTAINER_ID}`); const spinner = qs(`#${SPINNER_ID}`); const endmsg = qs(`#${ENDMSG_ID}`);
    if(!container) return;
    spinner && (spinner.hidden=false);
    setTimeout(()=>{
      const batch = allData.slice(index, index+BATCH_SIZE);
      for(const it of batch) container.appendChild(createCard(it));
      index += batch.length; spinner && (spinner.hidden=true);
      if(index >= allData.length){
        endmsg && (endmsg.hidden=false);
        if(observer && qs(`#${SENTINEL_ID}`)) try{ observer.unobserve(qs(`#${SENTINEL_ID}`)); }catch(e){}
      }
    },120);
  }

  async function loadData(){
    try{
      const r = await fetch(DATA_URL);
      if(!r.ok) throw new Error('HTTP '+r.status);
      allData = await r.json();
      qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent = `${allData.length} items`);
      appendBatch();
    }catch(e){ console.error('loadData',e); qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent='Failed'); }
  }

  function performSearch(q){
    q = (q||'').trim().toLowerCase();
    const container = qs(`#${CARDS_CONTAINER_ID}`); if(!container) return;
    container.innerHTML=''; index=0; qs(`#${ENDMSG_ID}`) && (qs(`#${ENDMSG_ID}`).hidden=true);
    if(!q){ appendBatch(); qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent = `${allData.length} items`); return; }
    const results = allData.filter(item => ((item.title||'')+' '+(item.desc||'')+' '+(item.full_desc||'')).toLowerCase().includes(q));
    qs(`#${STATS_ID}`) && (qs(`#${STATS_ID}`).textContent = `${results.length} matches`);
    for(const it of results) container.appendChild(createCard(it));
  }

  function initObserver(){
    const sentinel = qs(`#${SENTINEL_ID}`); if(!sentinel){ console.warn('no sentinel'); return; }
    observer = new IntersectionObserver(entries=>{ entries.forEach(e=>{ if(e.isIntersecting) appendBatch(); }); }, { rootMargin:'400px' });
    observer.observe(sentinel);
  }

  /* UI BINDINGS */
  function bindUI(){
    // menu
    const toggle = qs('#menuToggle'); const closeBtn = qs('#mobileMenuClose');
    if(toggle) toggle.addEventListener('click', openMobileMenu);
    if(closeBtn) closeBtn.addEventListener('click', closeMobileMenu);
    const mm = qs('#mobileMenu'); if(mm) mm.addEventListener('click', ev=>{ if(ev.target.closest && ev.target.closest('a')) closeMobileMenu(); });
    window.addEventListener('keydown', e=>{ if(e.key==='Escape') closeMobileMenu(); });

    // desktop search
    const desktopBtn = qs('#searchBtn'); const desktopInput = qs('#globalSearch');
    if(desktopBtn && desktopInput){ desktopBtn.addEventListener('click', ()=> performSearch(desktopInput.value)); desktopInput.addEventListener('keydown', e=>{ if(e.key==='Enter') performSearch(desktopInput.value); }); }

    // mobile top search
    const mobileInput = qs('#globalSearchMobile'); const mobileBtn = qs('#mobileSearchBtnTop');
    if(mobileBtn && mobileInput){ mobileBtn.addEventListener('click', ()=> performSearch(mobileInput.value)); mobileInput.addEventListener('keydown', e=>{ if(e.key==='Enter') performSearch(mobileInput.value); }); }
  }

  /* INIT */
  async function init(){
    // includes are provided by Jekyll server-side, we already signaled includes:loaded above
    // small wait for DOM and for header to be present
    await new Promise(r=>setTimeout(r,30));
    bindUI();
    initHeaderHide();
    await loadData();
    initObserver();
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  /* expose for debug */
  window.rpc = window.rpc || {}; window.rpc.performSearch = performSearch;
})();
