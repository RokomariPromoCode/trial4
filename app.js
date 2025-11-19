// app.js - improved: waits DOM, binds menu/search, loads data.json in batches
const DATA_URL = 'data.json';    // relative path (do not start with /)
const BATCH_SIZE = 10;

let allData = [];
let index = 0;
let observer = null;

// HTML escaping
function escapeHtml(s){ if(!s) return ''; return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escapeAttr(s){ if(!s) return ''; return s.replace(/"/g,'%22'); }

// Create card element (keeps stable order: media then body)
function createCard(item){
  const article = document.createElement('article');
  article.className = 'card';
  article.innerHTML = `
    <div class="card-content">
      <div class="media">${ item.img ? `<img src="${escapeAttr(item.img)}" alt="${escapeHtml(item.title)}" loading="lazy">` : placeholderSVG() }</div>
      <div class="body">
        <h3 class="title">${escapeHtml(item.title)}</h3>
        <div class="hr"></div>
        <p class="desc">${escapeHtml(item.desc || '')}</p>
        <div class="offer-row">
          <div class="offer-text">ডিসকাউন্ট পেতে এখানে কিনুন</div>
          <a class="btn" href="${escapeAttr(item.link)}" target="_blank" rel="noopener">Buy Now</a>
        </div>
      </div>
    </div>`;
  return article;
}

function placeholderSVG(){
  return `<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <rect width="100%" height="100%" fill="#f4f6f8"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#b0b7bd" font-size="13">No image</text></svg>`;
}

async function fetchData(){
  try{
    const res = await fetch(DATA_URL);
    if(!res.ok) throw new Error('HTTP '+res.status);
    allData = await res.json();
    document.getElementById('stats').textContent = `${allData.length} items`;
    loadNextBatch();
  }catch(err){
    console.error('Failed to load data.json', err);
    document.getElementById('stats').textContent = 'Failed to load items';
  }
}

function loadNextBatch(){
  const spinner = document.getElementById('spinner');
  const endMsg = document.getElementById('endMessage');
  spinner.hidden = false;
  setTimeout(()=>{
    const container = document.getElementById('cardsArea');
    const slice = allData.slice(index, index + BATCH_SIZE);
    slice.forEach(item => container.appendChild(createCard(item)));
    index += slice.length;
    spinner.hidden = true;
    if(index >= allData.length){
      endMsg.hidden = false;
      if(observer && document.getElementById('sentinel')) observer.unobserve(document.getElementById('sentinel'));
    }
  }, 120);
}

function performSearch(q){
  q = (q||'').trim().toLowerCase();
  const container = document.getElementById('cardsArea');
  container.innerHTML = '';
  index = 0;
  document.getElementById('endMessage').hidden = true;

  if(!q){
    // reset to initial state
    loadNextBatch();
    document.getElementById('stats').textContent = `${allData.length} items`;
    return;
  }

  const results = allData.filter(item=>{
    const hay = (item.title + ' ' + (item.desc||'') + ' ' + (item.full_desc||'')).toLowerCase();
    return hay.includes(q);
  });

  document.getElementById('stats').textContent = `${results.length} matches`;

  // show only results (no lazy loading for search results)
  results.forEach(it => container.appendChild(createCard(it)));
}

function bindUI(){
  // Menu toggle (mobile)
  const menuBtn = document.getElementById('menuToggle');
  const menuItems = document.getElementById('menuItems');
  if(menuBtn && menuItems){
    menuBtn.addEventListener('click', ()=> menuItems.classList.toggle('open'));
  }

  // Search
  const searchBtn = document.getElementById('searchBtn');
  const searchInput = document.getElementById('globalSearch');
  if(searchBtn && searchInput){
    searchBtn.addEventListener('click', ()=> performSearch(searchInput.value));
    searchInput.addEventListener('keydown', (e)=> { if(e.key === 'Enter') performSearch(searchInput.value); });
  }
}

// IntersectionObserver for infinite load
function initObserver(){
  const sentinel = document.getElementById('sentinel');
  if(!sentinel) return;
  observer = new IntersectionObserver(entries=>{
    entries.forEach(entry => { if(entry.isIntersecting) loadNextBatch(); });
  }, {rootMargin: '400px'});
  observer.observe(sentinel);
}

// Wait for DOM and init everything (header/footer from Jekyll already present)
document.addEventListener('DOMContentLoaded', async ()=>{
  bindUI();
  await fetchData();
  initObserver();
});
