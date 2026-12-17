/* Bookmark Hub front-end — shared by index.html (home) and directories.html */
const API = '/api';
const PAGE = document.body.dataset.page || 'home';
const HOME_LIMIT = 10;      // homepage shows only 10 listings
const PER_PAGE = 12;        // directories page: listings per page
const state = {
  user: null, token: localStorage.getItem('bm_token'), bookmarks: [], keywords: [],
  slugTimer: null, activeTag: '', page: 1, onlyMine: false, editing: null
};
const $ = s => document.querySelector(s);
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const toast = (msg, error = false) => {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('error', error); t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
};

async function api(path, options = {}) {
  const h = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) h.Authorization = `Bearer ${state.token}`;
  const r = await fetch(`${API}${path}`, { ...options, headers: h });
  let d = {};
  try { d = await r.json(); } catch { d = { error: `Server API not available (HTTP ${r.status}). Check that Netlify Functions are deployed.` }; if (r.ok) throw new Error(d.error); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
  return d;
}

function slugify(x) {
  return x.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/, '');
}
function shortDate(v) {
  try { return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(v)); } catch { return ''; }
}
function openModal(id) { $(id).classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
function closeModal(id) { $(id).classList.add('hidden'); document.body.style.overflow = ''; }

/* ---------- navigation / auth UI ---------- */
function bindOpeners() {
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = e => {
    e.preventDefault(); setAuthMode(b.dataset.open); openModal('#authModal');
  });
}
function syncNav() {
  const box = $('#navActions');
  if (state.user) {
    box.innerHTML = `<span class="user-greeting">Hi, ${esc(state.user.name?.split(' ')[0] || 'there')}</span><button class="btn btn-outline btn-small" id="myBookmarks">My bookmarks</button><button class="btn btn-primary btn-small" id="addListing">${ic('plus')} Add listing</button><button class="btn btn-text" id="signout">Sign out</button>`;
    $('#addListing').onclick = () => openSubmit();
    $('#signout').onclick = () => {
      state.user = null; state.token = null; state.onlyMine = false; localStorage.removeItem('bm_token');
      syncNav(); render(); toast('You have signed out.');
    };
    $('#myBookmarks').onclick = () => {
      if (!state.bookmarks.some(b => b.ownerId === state.user.id && (b.type === 'guest') === (PAGE === 'guest'))) { toast('You haven’t added a bookmark yet.'); return; }
      state.onlyMine = !state.onlyMine; state.page = 1; render();
      toast(state.onlyMine ? 'Showing only your bookmarks.' : 'Showing all bookmarks.');
      $('#explore')?.scrollIntoView({ behavior: 'smooth' });
    };
  } else {
    box.innerHTML = `<button class="btn btn-text" data-open="signin">Sign in</button><button class="btn btn-primary btn-small" data-open="signup">Join free ${ic('arrow')}</button>`;
  }
  bindOpeners();
}
function setAuthMode(mode) {
  document.querySelectorAll('.auth-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === mode));
  $('#nameField').closest('label').classList.toggle('hidden', mode === 'signin');
  $('#nameField').required = mode === 'signup';
  $('#modalTitle').textContent = mode === 'signup' ? 'Join the good list.' : 'Welcome back.';
  $('.modal-sub').textContent = mode === 'signup' ? 'Create an account to share businesses worth discovering.' : 'Sign in to manage your saved businesses.';
  $('#authSubmit').innerHTML = (mode === 'signup' ? 'Create my account ' : 'Sign in ') + ic('arrow');
  $('#authForm').dataset.mode = mode;
  $('#authError').textContent = '';
  $('#authForm').querySelector('[name=password]').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
}
document.querySelectorAll('.auth-tab').forEach(b => b.onclick = () => setAuthMode(b.dataset.tab));
$('#closeAuth').onclick = () => closeModal('#authModal');
$('#closeSubmit').onclick = () => closeModal('#submitModal');
document.querySelectorAll('.modal-backdrop').forEach(el => el.addEventListener('click', e => { if (e.target === el) closeModal('#' + el.id); }));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal('#authModal'); closeModal('#submitModal'); }
  if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
    e.preventDefault(); $('#searchInput').focus();
  }
});
const menuBtn = $('#mobileMenu');
if (menuBtn) menuBtn.onclick = () => {
  const open = $('#mainNav').classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
};

$('#authForm').onsubmit = async e => {
  e.preventDefault();
  const form = new FormData(e.currentTarget), mode = e.currentTarget.dataset.mode, button = $('#authSubmit');
  button.disabled = true; button.textContent = 'Please wait…'; $('#authError').textContent = '';
  try {
    const data = await api(mode === 'signup' ? '/auth/signup' : '/auth/signin', {
      method: 'POST', body: JSON.stringify({ name: form.get('name'), email: form.get('email'), password: form.get('password') })
    });
    state.token = data.token; state.user = data.user; localStorage.setItem('bm_token', state.token);
    syncNav(); closeModal('#authModal');
    toast(mode === 'signup' ? 'Welcome to Bookmark Hub!' : 'You’re signed in.');
    if (mode === 'signup') openSubmit(); else await loadBookmarks();
  } catch (err) {
    $('#authError').textContent = err.message;
  } finally {
    button.disabled = false; button.innerHTML = (mode === 'signup' ? 'Create my account ' : 'Sign in ') + ic('arrow');
  }
};

/* ---------- submit a listing ---------- */
function openSubmit(record = null) {
  if (!state.user) { setAuthMode('signup'); openModal('#authModal'); return; }
  $('#bookmarkForm').reset(); $('#descriptionEditor').innerHTML = ''; $('#keywordPills').innerHTML = '';
  state.editing = record; state.keywords = []; $('#slugInput').value = ''; $('#slugStatus').textContent = 'Auto'; $('#slugStatus').className = 'slug-status';
  $('#slugStatus').dataset.locked = ''; $('#bookmarkError').textContent = '';
  const form = $('#bookmarkForm');
  $('#contentType').value = record?.type || (PAGE === 'guest' ? 'guest' : 'directory');
  $('#contentType').disabled = !!record;
  if (record) {
    form.elements.title.value = record.title || ''; form.elements.url.value = record.url || '';
    form.elements.category.value = record.category || ''; form.elements.imageUrl.value = record.imageUrl || '';
    $('#slugInput').value = record.slug || ''; $('#slugStatus').dataset.locked = 'true'; $('#slugStatus').textContent = 'Current';
    $('#descriptionEditor').innerHTML = sanitizeDescription(record.description || '');
    (record.keywords || []).forEach(addKeyword);
  }
  $('#submitTitle').textContent = record ? 'Edit your content.' : 'Share something new.';
  $('#publishButton').textContent = record ? 'Save changes' : 'Publish now';
  updateContentType(); openModal('#submitModal');
}
$('#slugPrefix').textContent = location.host + '/';
$('#businessTitle').addEventListener('input', e => {
  if ($('#slugStatus').dataset.locked === 'true') return;
  const slug = slugify(e.target.value); $('#slugInput').value = slug; checkSlug(slug);
});
$('#slugInput').addEventListener('input', e => {
  $('#slugStatus').dataset.locked = 'true'; e.target.value = slugify(e.target.value); checkSlug(e.target.value);
});
async function checkSlug(slug) {
  clearTimeout(state.slugTimer);
  const status = $('#slugStatus');
  if (state.editing && slug === state.editing.slug) { status.textContent = 'Current'; status.className = 'slug-status ok'; return; }
  if (!slug) { status.textContent = 'Auto'; status.className = 'slug-status'; return; }
  status.textContent = 'Checking…'; status.className = 'slug-status';
  state.slugTimer = setTimeout(async () => {
    try {
      const d = await api(`/slug-check?slug=${encodeURIComponent(slug)}`);
      status.textContent = d.available ? 'Available' : 'Already exists';
      status.className = 'slug-status ' + (d.available ? 'ok' : 'error');
    } catch { status.textContent = ''; }
  }, 350);
}
document.querySelectorAll('.editor-toolbar [data-command]').forEach(b => b.onclick = () => {
  document.execCommand(b.dataset.command, false, null); $('#descriptionEditor').focus();
});
$('#linkButton').onclick = () => {
  const url = prompt('Enter a link (https://…)');
  if (!url) return;
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol)) throw 0;
    document.execCommand('createLink', false, u.href);
  } catch { toast('Please enter a valid http(s) link.', true); }
};
const keywordInput = $('#keywordInput');
function addKeyword(v) {
  const word = v.trim().replace(/,$/, '');
  if (word && !state.keywords.some(x => x.toLowerCase() === word.toLowerCase()) && state.keywords.length < 12) {
    state.keywords.push(word);
    const span = document.createElement('span');
    span.className = 'keyword-pill';
    span.innerHTML = esc(word) + ' <button type="button" aria-label="Remove ' + esc(word) + '">' + ic('close') + '</button>';
    span.querySelector('button').onclick = () => { state.keywords = state.keywords.filter(x => x !== word); span.remove(); };
    $('#keywordPills').append(span);
  }
  keywordInput.value = '';
}
keywordInput.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addKeyword(keywordInput.value); } });
keywordInput.addEventListener('blur', () => { if (keywordInput.value.trim()) addKeyword(keywordInput.value); });

function updateContentType() {
  const guest = $('#contentType').value === 'guest';
  $('#titleLabel').textContent = guest ? 'Post title' : 'Business name';
  $('#websiteLabel').textContent = guest ? 'Website (optional)' : 'Business website';
  $('#bookmarkForm').elements.url.required = !guest;
  $('#descriptionLabel').textContent = guest ? 'Post content' : 'Your description';
  $('#contentHint').textContent = guest ? 'Maximum 2,000 words.' : 'Maximum 1,000 characters and 4 links total, including your business website.';
  const text = $('#descriptionEditor').innerText.trim();
  $('#contentCount').textContent = guest ? `${text ? text.split(/\s+/).length : 0} / 2,000 words` : `${Array.from(text).length} / 1,000 characters`;
}
$('#contentType').addEventListener('change', updateContentType);
$('#descriptionEditor').addEventListener('input', updateContentType);
$('#bookmarkForm').onsubmit = async e => {
  e.preventDefault(); const form = e.currentTarget, text = $('#descriptionEditor').innerText.trim();
  const type = $('#contentType').value, guest = type === 'guest';
  const title = $('#businessTitle').value.trim(), url = form.elements.url.value.trim(), slug = $('#slugInput').value, description = $('#descriptionEditor').innerHTML.trim();
  const err = $('#bookmarkError'); err.textContent = '';
  if (text.length < 15) { err.textContent = 'Please add at least 15 characters.'; return; }
  if (!guest && Array.from(text).length > 1000) { err.textContent = 'Directory descriptions can contain at most 1,000 characters.'; return; }
  if (guest && text.split(/\s+/).filter(Boolean).length > 2000) { err.textContent = 'Guest posts can contain at most 2,000 words.'; return; }
  if (!guest) { const temp=document.createElement('div'); temp.innerHTML=description; const count=temp.querySelectorAll('a[href]').length; temp.querySelectorAll('a').forEach(a=>a.remove()); const plainLinks=(temp.textContent.match(/https?:\/\/[^\s<>]+/gi)||[]).length; if (1+count+plainLinks>4) {err.textContent='Directories can include at most 4 links total, including the business website.'; return;} }
  if (keywordInput.value.trim()) addKeyword(keywordInput.value);
  const button = $('#publishButton'); button.disabled = true; button.textContent = 'Saving…';
  try {
    const id = state.editing?.id;
    const d = await api(id ? '/bookmarks/' + encodeURIComponent(id) : '/bookmarks', { method: id ? 'PUT' : 'POST', body: JSON.stringify({ type, title, url, description, keywords: state.keywords, slug, category:form.elements.category.value, imageUrl:form.elements.imageUrl.value }) });
    state.bookmarks = state.bookmarks.filter(x => x.id !== d.bookmark.id); state.bookmarks.unshift(d.bookmark);
    state.page = 1; state.activeTag = ''; state.onlyMine = false; $('#searchInput').value = '';
    closeModal('#submitModal'); renderChips(); render(); toast(id ? 'Changes saved.' : 'Published: /' + d.bookmark.slug);
  } catch (e) { err.textContent = e.message; }
  finally { button.disabled = false; button.textContent = state.editing ? 'Save changes' : 'Publish now'; }
};

/* ---------- listing display ---------- */
function sanitizeDescription(html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const allowed = new Set(['P','BR','DIV','B','STRONG','I','EM','U','UL','OL','LI','BLOCKQUOTE','H2','H3','A']);
  t.content.querySelectorAll('script,style,iframe,object,embed,form,svg,math,template').forEach(n=>n.remove());
  t.content.querySelectorAll('*').forEach(n=>{
    if(!allowed.has(n.tagName)){ n.replaceWith(...n.childNodes); return; }
    const href = n.getAttribute('href'); [...n.attributes].forEach(a=>n.removeAttribute(a.name));
    if(n.tagName==='A' && href) { try { const u = new URL(href); if(['https:','http:'].includes(u.protocol)) {n.href=u.href; n.target='_blank'; n.rel='noopener noreferrer ugc nofollow';} } catch {} }
  }); return t.innerHTML;
}

function filtered() {
  const q = $('#searchInput').value.toLowerCase().trim(), sort = $('#sortSelect').value, tag = state.activeTag.toLowerCase();
  const arr = state.bookmarks.filter(b => {
    if ((b.type === 'guest') !== (PAGE === 'guest')) return false;
    const hay = [b.title, b.description?.replace(/<[^>]*>/g, ' '), b.url, ...(b.keywords || [])].join(' ').toLowerCase();
    return (!q || hay.includes(q))
      && (!tag || (b.keywords || []).some(k => k.toLowerCase().includes(tag)))
      && (!state.onlyMine || (state.user && b.ownerId === state.user.id));
  });
  if (sort === 'az') arr.sort((a, b) => a.title.localeCompare(b.title));
  else arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return arr;
}

function buildCard(b) {
  const card = $('#bookmarkTemplate').content.firstElementChild.cloneNode(true);
  const avatar=card.querySelector('.business-avatar'); avatar.textContent = (b.title || '?').trim().charAt(0).toUpperCase();
  if (b.imageUrl) { try { const u=new URL(b.imageUrl); if(['http:','https:'].includes(u.protocol)) { const img=document.createElement('img'); img.src=u.href; img.alt=''; img.referrerPolicy='no-referrer'; img.onerror=()=>img.remove(); avatar.append(img); } } catch {} }
  card.querySelector('.card-title').textContent = b.title;
  card.querySelector('.card-category').textContent = (b.type === 'guest' ? 'GUEST POST' : (b.category || (b.keywords || [])[0] || 'Business')).toUpperCase();
  card.querySelector('.card-date').textContent = shortDate(b.createdAt);
  card.querySelector('.card-description').innerHTML = sanitizeDescription(b.description || '');
  card.querySelector('.card-keywords').innerHTML = (b.keywords || []).slice(0, 4).map(k => `<span>${esc(k)}</span>`).join('');
  const link = card.querySelector('.card-link'); link.href = '/' + encodeURIComponent(b.slug); link.target = '_self'; link.querySelector('span').textContent = b.type === 'guest' ? 'Read post' : 'View profile';
  card.querySelector('.card-slug').textContent = '/' + b.slug;
  if (state.user && b.ownerId === state.user.id) {
    const controls=document.createElement('div'); controls.className='owner-controls';
    const edit=document.createElement('button'); edit.type='button'; edit.textContent='Edit'; edit.onclick=()=>openSubmit(b);
    const del=document.createElement('button'); del.type='button'; del.textContent='Delete'; del.onclick=async()=>{
      if(!confirm('Delete this content and remove its public page and sitemap link?'))return;
      del.disabled=true; try { await api('/bookmarks/'+encodeURIComponent(b.id),{method:'DELETE'}); state.bookmarks=state.bookmarks.filter(x=>x.id!==b.id);renderChips();render();toast('Deleted.'); } catch(e){toast(e.message,true);del.disabled=false;}
    }; controls.append(edit,del); card.append(controls);
  }
  const save = card.querySelector('.card-save');
  const getSaved=()=>{try{return JSON.parse(localStorage.getItem('bh_saved')||'[]')}catch{return []}};
  const setSaved=()=>{ const yes=getSaved().includes(b.id); save.classList.toggle('saved',yes); save.setAttribute('aria-pressed',String(yes)); save.title=yes?'Remove saved bookmark':'Save in this browser'; };
  setSaved(); save.onclick=()=>{let ids=getSaved(); ids=ids.includes(b.id)?ids.filter(x=>x!==b.id):[...ids,b.id]; localStorage.setItem('bh_saved',JSON.stringify(ids));setSaved();toast(ids.includes(b.id)?'Saved in this browser.':'Removed from saved bookmarks.');};
  return card;
}

function renderChips() {
  const box = $('#tagFilter'); if (!box) return;
  const counts = new Map();
  state.bookmarks.forEach(b => (b.keywords || []).forEach(k => {
    const key = k.toLowerCase(); const cur = counts.get(key) || { label: k, n: 0 }; cur.n++; counts.set(key, cur);
  }));
  const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 8).map(x => x.label);
  if (state.activeTag && !top.some(t => t.toLowerCase() === state.activeTag.toLowerCase())) top.unshift(state.activeTag);
  if (!top.length) return; // keep the static fallback chips
  box.innerHTML = `<button class="filter-chip" data-tag="">All bookmarks</button>` + top.map(t => `<button class="filter-chip" data-tag="${esc(t)}">${esc(t)}</button>`).join('');
  markChips();
}
function markChips() {
  document.querySelectorAll('.filter-chip').forEach(x => x.classList.toggle('active', x.dataset.tag.toLowerCase() === state.activeTag.toLowerCase()));
}

function renderPager(total, pages) {
  const pager = $('#pager'); if (!pager) return;
  if (pages <= 1) { pager.classList.add('hidden'); pager.innerHTML = ''; return; }
  const nums = []; const add = n => { if (!nums.includes(n) && n >= 1 && n <= pages) nums.push(n); };
  add(1); add(state.page - 1); add(state.page); add(state.page + 1); add(pages);
  nums.sort((a, b) => a - b);
  let html = `<button class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Previous page">${ic('chev-l')}</button>`;
  let prev = 0;
  nums.forEach(n => {
    if (n - prev > 1) html += '<span class="page-gap">…</span>';
    html += `<button class="page-btn ${n === state.page ? 'active' : ''}" data-page="${n}" ${n === state.page ? 'aria-current="page"' : ''}>${n}</button>`;
    prev = n;
  });
  html += `<button class="page-btn" data-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''} aria-label="Next page">${ic('chev-r')}</button>`;
  pager.innerHTML = html; pager.classList.remove('hidden');
}

function syncUrl() {
  if (PAGE !== 'directories' && PAGE !== 'guest') return;
  const p = new URLSearchParams();
  if (state.activeTag) p.set('tag', state.activeTag);
  if (state.page > 1) p.set('page', state.page);
  const q = $('#searchInput').value.trim(); if (q) p.set('q', q);
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
}

function render() {
  const arr = filtered(), grid = $('#bookmarkGrid');
  let shown, pages = 1;
  if (PAGE === 'home') {
    shown = arr.slice(0, HOME_LIMIT);
  } else {
    pages = Math.max(1, Math.ceil(arr.length / PER_PAGE));
    if (state.page > pages) state.page = pages;
    shown = arr.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
  }
  grid.innerHTML = '';
  const total = arr.length;
  if (PAGE === 'home') {
    $('#resultCount').textContent = total > HOME_LIMIT ? `Showing ${shown.length} of ${total} bookmarks` : `${total} ${total === 1 ? 'bookmark' : 'bookmarks'}`;
  } else {
    const from = total ? (state.page - 1) * PER_PAGE + 1 : 0;
    $('#resultCount').textContent = total ? `Showing ${from}–${from + shown.length - 1} of ${total} ${total === 1 ? 'bookmark' : 'bookmarks'}` : '0 bookmarks';
  }
  $('#emptyState').classList.toggle('hidden', total > 0);
  grid.classList.toggle('hidden', total === 0);
  shown.forEach(b => grid.appendChild(buildCard(b)));
  markChips(); renderPager(total, pages); syncUrl();
  const mt = $('#myToggle');
  if (mt) { mt.hidden = !state.user; mt.textContent = state.onlyMine ? 'Show all bookmarks' : 'My bookmarks'; }
}

$('#searchInput').addEventListener('input', () => { state.page = 1; render(); });
$('#sortSelect').onchange = () => { state.page = 1; render(); };
$('#tagFilter').onclick = e => {
  const b = e.target.closest('[data-tag]'); if (!b) return;
  state.activeTag = b.dataset.tag; state.page = 1; render();
};
const pagerEl = $('#pager');
if (pagerEl) pagerEl.onclick = e => {
  const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
  state.page = Number(b.dataset.page); render();
  $('#explore')?.scrollIntoView({ behavior: 'smooth' });
};
const myToggle = $('#myToggle');
if (myToggle) myToggle.onclick = () => {
  if (!state.bookmarks.some(b => b.ownerId === state.user?.id && (b.type === 'guest') === (PAGE === 'guest'))) { toast('You haven’t added a bookmark yet.'); return; }
  state.onlyMine = !state.onlyMine; state.page = 1; render();
};

async function loadBookmarks() {
  try {
    const d = await api('/bookmarks'); state.bookmarks = d.bookmarks || [];
    renderChips(); render();
  } catch (e) {
    $('#bookmarkGrid').innerHTML = '<div class="loading-state">Couldn’t load bookmarks. Please refresh to try again.</div>';
  }
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  if (state.token) {
    try { const d = await api('/auth/me'); state.user = d.user; } catch { state.token = null; localStorage.removeItem('bm_token'); }
  }
  // URL parameters on the directories page: ?tag=Design&page=2&q=coffee
  const params = new URLSearchParams(location.search);
  if (PAGE === 'directories' || PAGE === 'guest') {
    state.activeTag = params.get('tag') || '';
    state.page = Math.max(1, parseInt(params.get('page'), 10) || 1);
    $('#searchInput').value = params.get('q') || '';
  }
  syncNav();
  await loadBookmarks();

}
init();
