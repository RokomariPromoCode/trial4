// assets/include-loader.js (safe, idempotent)
// Loads header/footer/wa fragments from _includes only if missing.
// Dispatches 'includes:loaded' when done.

(async function(){
  // compute base path (use Jekyll-injected window.SITE_BASE when available)
  function getBase(){
    if(window.SITE_BASE) return window.SITE_BASE.endsWith('/') ? window.SITE_BASE.slice(0,-1) : window.SITE_BASE;
    try {
      const baseTag = document.querySelector('base');
      if(baseTag && baseTag.href){
        const url = new URL(baseTag.href);
        return url.pathname.replace(/\/$/, '');
      }
    } catch(e){}
    return '';
  }
  const BASE = getBase();

  const includes = [
    { name: 'header', where: 'body', pos: 'top', url: `${BASE}/_includes/header.html`, checkSelector: '.site-header, [data-injected-header]' },
    { name: 'footer', where: 'main', pos: 'bottom', url: `${BASE}/_includes/footer.html`, checkSelector: 'footer, [data-injected-footer]' },
    { name: 'wa',     where: 'body', pos: 'bottom', url: `${BASE}/_includes/wa.html`, checkSelector: '#injected-wa-btn, .whatsapp-btn' }
  ];

  async function fetchText(url){
    try {
      const r = await fetch(url, {cache:'no-store'});
      if(!r.ok) throw new Error('HTTP '+r.status);
      return await r.text();
    } catch (e){
      // silent fail
      return '';
    }
  }

  for(const inc of includes){
    try {
      if(inc.checkSelector && document.querySelector(inc.checkSelector)) continue;
    } catch(e){}

    const html = await fetchText(inc.url);
    if(!html) continue;
    const target = document.querySelector(inc.where);
    if(!target) continue;

    const wrapper = document.createElement('div');
    if(inc.name === 'header'){ wrapper.setAttribute('data-injected-header','1'); wrapper.className='injected-header'; }
    else if(inc.name === 'footer'){ wrapper.setAttribute('data-injected-footer','1'); wrapper.className='injected-footer'; }
    else if(inc.name === 'wa'){ wrapper.id='injected-wa-btn'; wrapper.className='injected-wa'; }

    wrapper.innerHTML = html;
    if(inc.pos === 'top') target.insertAdjacentElement('afterbegin', wrapper);
    else target.insertAdjacentElement('beforeend', wrapper);
  }

  document.dispatchEvent(new CustomEvent('includes:loaded', { detail: { base: BASE } }));
})();
