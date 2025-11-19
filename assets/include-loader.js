// assets/include-loader.js
(async function() {
  // Paths to include files (adjust if needed)
  const includes = [
    { sel: 'body', before: true, url: '/_includes/header.html' },   // insert at top of body
    { sel: 'main', before: false, url: '/_includes/footer.html' },  // insert after main
    { sel: 'body', before: false, url: '/_includes/wa.html' }       // append whatsapp to body
  ];

  // small helper to fetch text
  async function fetchHtml(path) {
    try {
      const r = await fetch(path);
      if (!r.ok) throw new Error('Failed to fetch ' + path);
      return await r.text();
    } catch (e) {
      console.warn('Include loader:', e.message);
      return '';
    }
  }

  for (const inc of includes) {
    const html = await fetchHtml(inc.url);
    if (!html) continue;
    // find target element
    const target = document.querySelector(inc.sel);
    if (!target) continue;

    // create container
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;

    if (inc.before) {
      target.insertAdjacentElement('afterbegin', wrapper);
    } else {
      target.insertAdjacentElement('beforeend', wrapper);
    }
  }

  // Small enhancement: add event listeners for mobile menu etc (if needed)
  document.dispatchEvent(new Event('includes:loaded'));
})();
