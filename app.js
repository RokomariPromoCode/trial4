// app.js
const DATA_URL = 'data.json'; // relative path — works with baseurl
const BATCH_SIZE = 10;
let allData = [];
let index = 0;

function escapeHtml(s){ if(!s) return ''; return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function escapeAttr(s){ if(!s) return ''; return s.replace(/"/g,'%22'); }

async function loadData(){
  try{
    const res = await fetch(DATA_URL);
    allData = await res.json();
    document.getElementById('stats').textContent = `${allData.length} items`;
    loadNextBatch();
  }catch(e){
    console.error('Failed to load data.json', e);
    document.getElementById('stats').textContent = 'Failed to load items';
  }
}

function createCard(item){
  const el = document.createElement('article');
  el.className = 'card';
  const imgHtml = item.img ? `<img src="${escapeAttr(item.img)}" alt="${escapeHtml(item.title)}" loading="lazy">` :
    `<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><rect width="100%" height="100%" fill="#f4f6f8"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#b0b7bd" font-size="13">No image</text></svg>`;
  el.innerHTML = `
    <div class="card-content">
      <div class="media">${imgHtml}</div>
      <div class="body">
        <h3 class="title">${escapeHtml(item.title)}</h3>
        <div class="hr"></div>
        <p class="desc">${escapeHtml(item.desc)}</p>
        <div class="offer-row">
          <div class="offer-text">ডিসকাউন্ট পেতে এখানে কিনুন</div>
          <a class="btn" href="${escapeAttr(item.link)}" target="_blank" rel="noopener">Buy Now</a>
        </div>
      </div>
    </div>`;
  return el;
}

function loadNextBatch(){
  const spinner = document.getElementById('spinner');
  const endMsg = document.getElementById('endMessage');
  spinner.hidden = false;
  setTimeout(()=>{
    const container = document.getElementById('cardsArea');
    const batch = allData.slice(index, index + BATCH_SIZE);
    for(const it of batch) container.appendChild(createCard(it));
    index += batch.length;
    spinner.hidden = true;
    if(index >= allData.length){
      endMsg.hidden = false;
      observer.unobserve(document.getElementById('sentinel'));
    }
  }, 180);
}

const observer = new IntersectionObserver(entries=>{
  entries.forEach(e=>{
    if(e.isIntersecting) loadNextBatch();
  });
},{rootMargin:'400px'});

function performSearch(q){
  q = (q||'').trim().toLowerCase();
  const container = document.getElementById('cardsArea');
  container.innerHTML = '';
  index = 0;
  if(!q){
    loadNextBatch();
    document.getElementById('stats').textContent = `${allData.length} items`;
    return;
  }
  const results = allData.filter(item => {
    const hay = (item.title + ' ' + (item.desc||'') + ' ' + (item.full_desc||'')).toLowerCase();
    return hay.includes(q);
  });
  document.getElementById('stats').textContent = `${results.length} matches`;
  for(const it of results) container.appendChild(createCard(it));
}

async function init(){
  // bind search
  document.addEventListener('click', (e)=>{
    if(e.target && e.target.id === 'searchBtn'){
      const v = document.getElementById('globalSearch').value;
      performSearch(v);
    }
  });
  document.addEventListener('keydown', (e)=>{
    if(e.key === 'Enter' && document.activeElement && document.activeElement.id === 'globalSearch'){
      performSearch(document.getElementById('globalSearch').value);
    }
  });

  await loadData();
  observer.observe(document.getElementById('sentinel'));
}

init();
