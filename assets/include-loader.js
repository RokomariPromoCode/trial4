// assets/include-loader.js
// Loads _includes/header.html, footer.html and wa.html and inserts them into page.
// Works with GitHub Pages project base (window.SITE_BASE) or calculates base automatically.

(async function(){
  // compute base path (use Jekyll-injected window.SITE_BASE when available)
  function getBase(){
    if(window.SITE_BASE) return window.SITE_BASE.endsWith('/') ? window.SITE_BASE.slice(0,-1) : window.SITE_BASE;
    // fallback: determine base from current URL and repo path guess (best-effort)
    // If site hosted at https://user.github.io/repo/, the base should be '/repo'
    // If hosting at root, base should be ''
    try {
      // if there is a <base> tag, use it
      const baseTag = document.querySelector('base');
      if(baseTag && baseTag.href){
        const url = new URL(baseTag.href);
        return url.pathname.replace(/\/$/, '');
      }
    } catch(e){}
    // If path looks like /<repo>/..., return '/' + first dir
    const p = location.pathname.split('/').filter(Boolean);
    if(p.length >= 1 && (p[0].toLowerCase() !== 'index.html')) {
      // Heuristic: if path contains 'trial' or similar, we might be in project page.
      // But default to '' to be safe.
      return '';
    }
    return '';
  }

  const BASE = getBase();

  const includes = [
    { where: 'body', pos: 'top', url: `${BASE}/_includes/header.html` },
    { where: 'main', pos: 'bottom', url: `${BASE}/_includes/footer.html` },
    { where: 'body', pos: 'bottom', url: `${BASE}/_includes/wa.html` }
  ];

  async function fetchText(url){
    try {
      const r = await fetch(url, {cache: 'no-store'});
      if(!r.ok) throw new Error('HTTP '+r.status);
      return await r.text();
    } catch (e){
      console.warn('include-loader: failed to fetch', url, e.message);
      return '';
    }
  }

  // Insert wrappers with marker attributes so repeated runs do not duplicate
  for(const inc of includes){
    const html = await fetchText(inc.url);
    if(!html) continue;
    let target;
    try {
      target = document.querySelector(inc.where);
    } catch(e) { target = null; }
    if(!target) continue;

    // Decide wrapper class/marker
    let wrapper = document.createElement('div');
    if(inc.url.endsWith('header.html')){
      if(target.querySelector('[data-injected-header]')) continue; // already injected
      wrapper.setAttribute('data-injected-header','1');
    } else if(inc.url.endsWith('footer.html')){
      if(target.querySelector('[data-injected-footer]')) continue;
      wrapper.setAttribute('data-injected-footer','1');
    } else if(inc.url.endsWith('wa.html')){
      if(document.getElementById('injected-wa-btn')) continue;
      wrapper.id = 'injected-wa-btn';
    }

    wrapper.innerHTML = html;

    if(inc.pos === 'top'){
      target.insertAdjacentElement('afterbegin', wrapper);
    } else {
      target.insertAdjacentElement('beforeend', wrapper);
    }
  }

  // notify other scripts that includes are present
  document.dispatchEvent(new CustomEvent('includes:loaded', { detail: { base: BASE } }));
})();
