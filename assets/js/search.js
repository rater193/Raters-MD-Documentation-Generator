(function(){
  const input = document.getElementById('search');
  const panel = document.getElementById('search-results');
  if(!input || !panel) return;

  let index = [];
  let ready = false;

  // Prefer the inlined index (works from file://)
  if (Array.isArray(window.__SEARCH_INDEX__)) {
    index = window.__SEARCH_INDEX__;
    ready = true;
    maybeRunFromQuery();
  } else {
    // Fallback for when served over http(s)
    fetch((window.__ASSET_PATH__ || 'assets') + '/search-index.json')
      .then(r => r.json())
      .then(data => { index = data; ready = true; maybeRunFromQuery(); })
      .catch(()=>{ /* ignore */ });
  }

  input.addEventListener('input', () => {
    const q = input.value.trim();
    if(q.length === 0){ panel.classList.remove('active'); panel.innerHTML=''; return; }
    if(!ready){ return; }
    const results = search(index, q).slice(0, 20);
    render(results, q);
  });

  input.addEventListener('focus', () => {
    if(panel.innerHTML.trim() !== '') panel.classList.add('active');
  });
  document.addEventListener('click', (e)=> {
    if(!panel.contains(e.target) && e.target !== input) panel.classList.remove('active');
  });

  function search(docs, query){
    const terms = tokenize(query);
    if(terms.length === 0) return [];
    const scored = [];
    for(const doc of docs){
      let score = 0;
      const hay = doc.text.toLowerCase();
      for(const t of terms){
        if(doc.title.toLowerCase().includes(t)) score += 5;
        score += countOccurrences(hay, t);
      }
      if(score > 0) scored.push({doc, score});
    }
    scored.sort((a,b)=> b.score - a.score || a.doc.title.localeCompare(b.doc.title));
    return scored.map(s => ({ href: s.doc.href, title: s.doc.title, snippet: makeSnippet(s.doc.text, terms) }));
  }

  function tokenize(s){ return s.toLowerCase().split(/[^a-z0-9_]+/).filter(Boolean); }
  function countOccurrences(hay, needle){
    let idx = 0, c = 0;
    while((idx = hay.indexOf(needle, idx)) !== -1){ c++; idx += needle.length; }
    return c;
  }
  function makeSnippet(text, terms){
    const lower = text.toLowerCase();
    let pos = -1;
    for(const t of terms){
      const p = lower.indexOf(t);
      if(p !== -1 && (pos === -1 || p < pos)) pos = p;
    }
    if(pos === -1) pos = 0;
    const start = Math.max(0, pos - 60);
    const end = Math.min(text.length, pos + 140);
    let snippet = text.slice(start, end).replace(/\s+/g,' ').trim();
    for(const t of terms){
      const re = new RegExp('('+escapeRegExp(t)+')','ig');
      snippet = snippet.replace(re, '<mark>$1</mark>');
    }
    return (start>0?'… ':'') + snippet + (end<text.length?' …':'');
  }
  function escapeRegExp(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function render(items){
    if(items.length === 0){ panel.innerHTML = '<div class="item"><span class="snippet">No results</span></div>'; panel.classList.add('active'); return; }
    panel.innerHTML = items.map(item => (
      '<a class="item" href="'+item.href+'"><span class="title">'+item.title+'</span><div class="snippet">'+item.snippet+'</div></a>'
    )).join('');
    panel.classList.add('active');
  }

  function maybeRunFromQuery(){
    const u = new URL(window.location.href);
    const q = u.searchParams.get('q');
    if(q){
      input.value = q;
      const results = search(index, q).slice(0, 20);
      render(results, q);
      panel.classList.add('active');
      input.scrollIntoView({behavior:'smooth'});
    }
  }
})();
