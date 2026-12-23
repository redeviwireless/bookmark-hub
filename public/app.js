/* Bookmark Hub front-end — shared by index.html (home), directories.html and guest-posts.html */
const API = '/api';
const PAGE = document.body.dataset.page || 'home';
const HOME_LIMIT = 10;      // homepage shows only 10 listings
const PER_PAGE = 12;        // listing pages: items per page
const MAX_LINKS = 4, MAX_IMAGES = 20, MAX_WORDS = 2000, MAX_DIR_CHARS = 1000;
const state = {
  user: null, token: localStorage.getItem('bm_token'), bookmarks: [], keywords: [], services: [],
  slugTimer: null, activeTag: '', page: 1, onlyMine: false, editing: null, type: 'directory', range: null
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/* extra icons used by the new UI (added to the existing sprite) */
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></symbol>
<symbol id="i-phone" viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/></symbol>
<symbol id="i-image" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></symbol>
<symbol id="i-chev-d" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-pen" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/></symbol>
</defs></svg>`);

const toast = (msg, error = false) => {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('error', error); t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
};

/* ---------- submit modal (injected, so all pages share one copy) ---------- */
$('#submitMount').innerHTML = `
<div class="modal-backdrop hidden" id="submitModal" role="dialog" aria-modal="true" aria-labelledby="submitTitle"><div class="modal submit-modal">
<button class="modal-close" id="closeSubmit" aria-label="Close">${ic('close')}</button>
<span class="eyebrow green-eyebrow" id="submitEyebrow"></span>
<h2 id="submitTitle"></h2><p class="modal-sub" id="submitSub"></p>
<div><form id="bookmarkForm" data-type="directory" novalidate>
  <input type="hidden" id="contentType" name="type" value="directory">
  <div class="type-switch" id="typeSwitch" role="tablist" aria-label="Content type">
    <button type="button" role="tab" data-type="guest">${ic('pen')} Guest post</button>
    <button type="button" role="tab" data-type="directory">${ic('store')} Business directory</button>
  </div>
  <label><span id="titleLabel">Title</span><input name="title" id="businessTitle" required maxlength="120"></label>

  <fieldset class="sub" data-guest>
    <label>Featured image URL <span class="label-hint">Shown on the post card and above the post</span>
      <input name="imageUrl" id="guestImage" type="url" placeholder="https://example.com/featured-image.jpg"></label>
    <div class="img-preview hidden" id="guestImagePreview"><img alt="Featured image preview" referrerpolicy="no-referrer"></div>
    <label>Short description <span class="label-hint" id="excerptCount">0 / 200</span>
      <textarea name="excerpt" id="excerptInput" maxlength="200" rows="2" placeholder="One or two sentences that appear on the post card. Leave empty to use the start of your post."></textarea></label>
  </fieldset>

  <fieldset class="sub" data-dir>
    <label>Business website<input name="url" id="dirUrl" type="url" required placeholder="https://yourbusiness.com"></label>
    <div class="field-grid">
      <label class="span2">Address <span class="label-hint">Optional</span><input name="address" maxlength="200" placeholder="123 Main Street, Suite 4, City"></label>
      <label>Zip / postal code <span class="label-hint">Optional</span><input name="zip" maxlength="12" placeholder="10001" autocomplete="postal-code"></label>
      <label>Contact number <span class="label-hint">Optional</span><input name="phone" maxlength="25" type="tel" placeholder="+1 555 123 4567" autocomplete="tel"></label>
      <label class="span2">Business email <span class="label-hint">Optional</span><input name="email" type="email" maxlength="254" placeholder="hello@yourbusiness.com" autocomplete="email"></label>
    </div>
    <label>Services <span class="label-hint">Press Enter or comma to add</span><input id="serviceInput" placeholder="e.g. Web design, SEO, Logo design"><div class="keyword-pills" id="servicePills"></div></label>
    <label>Logo or photo URL <span class="label-hint">Optional; use an image you have permission to use</span><input name="imageUrl" id="dirImage" type="url" placeholder="https://example.com/logo.jpg"></label>
    <label>Short description <span class="label-hint" id="dirExcerptCount">0 / 200</span>
      <textarea name="excerpt" id="dirExcerptInput" maxlength="200" rows="2" placeholder="One or two sentences used on the listing card and as the page's search description. Leave empty to use the start of your description."></textarea></label>
  </fieldset>

  <div class="form-ad-target" id="submitAdTarget"></div>

  <div class="editor-head"><span id="descriptionLabel" class="editor-label">Description</span><span class="label-hint" id="contentCount"></span></div>
  <div class="editor-toolbar" role="toolbar" aria-label="Text formatting" id="editorToolbar">
    <button type="button" data-command="bold" title="Bold"><b>B</b></button>
    <span data-guest class="tb-group">
      <button type="button" data-command="italic" title="Italic"><i>I</i></button>
      <button type="button" data-command="underline" title="Underline"><u>U</u></button>
      <span class="toolbar-divider"></span>
      <button type="button" data-block="p" title="Paragraph">¶</button>
      <button type="button" data-block="h2" title="Heading 2">H2</button>
      <button type="button" data-block="h3" title="Heading 3">H3</button>
      <button type="button" data-block="h4" title="Heading 4">H4</button>
      <button type="button" data-block="h5" title="Heading 5">H5</button>
      <span class="toolbar-divider"></span>
      <button type="button" data-list="ul" title="Bulleted list">•&nbsp;List</button>
      <button type="button" data-list="1" title="Numbered list (1, 2, 3)">1.</button>
      <button type="button" data-list="a" title="Lettered list (a, b, c)">a.</button>
      <button type="button" data-list="A" title="Capital lettered list (A, B, C)">A.</button>
      <button type="button" data-list="i" title="Roman numeral list (i, ii, iii)">i.</button>
      <span class="toolbar-divider"></span>
      <button type="button" data-block="blockquote" title="Quote">❝</button>
      <button type="button" id="linkButton" title="Add link (max 4)">${ic('link')} Link</button>
      <button type="button" id="imageButton" title="Insert image from a URL">${ic('image')} Image</button>
    </span>
  </div>
  <div class="insert-panel hidden" id="insertPanel">
    <strong id="insertTitle"></strong>
    <input id="insertUrl" type="url" placeholder="https://…" aria-label="URL">
    <input id="insertText" aria-label="Text">
    <div class="insert-actions"><button type="button" class="btn btn-primary btn-small" id="insertGo">Insert</button><button type="button" class="btn btn-outline btn-small" id="insertCancel">Cancel</button></div>
    <div class="form-error" id="insertError"></div>
  </div>
  <div class="rich-editor" id="descriptionEditor" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder=""></div>
  <p class="form-hint" id="contentHint"></p>

  <fieldset class="sub" data-guest><div class="editor-stats" id="editorStats"></div></fieldset>

  <label>Category <span class="label-hint">Optional</span><input name="category" maxlength="80" placeholder="e.g. Marketing"></label>
  <label><span id="keywordLabel">Keywords</span> <span class="label-hint">Press Enter or comma to add</span><input id="keywordInput" placeholder="e.g. artisan, local, handmade"><div class="keyword-pills" id="keywordPills"></div></label>
  <label>Your bookmark link <span class="label-hint">Clean, memorable &amp; unique</span><div class="slug-field"><span id="slugPrefix">bookmark-hub.netlify.app/</span><input id="slugInput" name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxlength="100" placeholder="your-page-name"><span class="slug-status" id="slugStatus">Auto</span></div></label>
  <div class="form-error" id="bookmarkError"></div>
  <button class="btn btn-primary btn-full" type="submit" id="publishButton">Publish now</button>
  <p class="publish-note">No approval queue. Your page is visible as soon as you publish.</p>
  <aside class="form-sponsored" aria-label="Sponsored link"><span>Sponsored</span><a href="https://arwf.org/4/1509562aa713929649a1a1b44c144a9c" target="_blank" rel="sponsored nofollow noopener noreferrer">Visit a sponsored offer ↗</a></aside>
</form></div></div></div>`;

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
// Reuse the page's single native unit: the provider identifies it by a fixed ID.
// Never create duplicate provider containers or force an ad refresh.
const nativeAd = document.querySelector('main [data-ad="native"]');
const nativeAdHome = document.createComment('native ad home');
if (nativeAd) nativeAd.before(nativeAdHome);
function openModal(id) {
  const modal = $(id);
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const target = modal.querySelector('.form-ad-target');
  if (target && nativeAd) target.append(nativeAd);
}
function closeModal(id) {
  const modal = $(id);
  if (nativeAd && modal.contains(nativeAd) && nativeAdHome.parentNode) nativeAdHome.after(nativeAd);
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

/* ---------- navigation / auth UI ---------- */
function bindOpeners() {
  document.querySelectorAll('[data-open]').forEach(b => b.onclick = e => {
    e.preventDefault(); setAuthMode(b.dataset.open); openModal('#authModal');
  });
}
function syncNav() {
  const box = $('#navActions');
  if (state.user) {
    box.innerHTML = `<span class="user-greeting">Hi, ${esc(state.user.name?.split(' ')[0] || 'there')}</span><button class="btn btn-outline btn-small" id="myBookmarks">My content</button>
    <div class="create-menu"><button class="btn btn-primary btn-small" id="createBtn" aria-haspopup="menu" aria-expanded="false">${ic('plus')} Create ${ic('chev-d')}</button>
      <div class="create-pop hidden" id="createPop" role="menu">
        <button type="button" role="menuitem" data-create="guest"><strong>${ic('pen')} Guest post</strong><small>Article with images, H2–H5 headings, lists and up to 4 links</small></button>
        <button type="button" role="menuitem" data-create="directory"><strong>${ic('store')} Business directory</strong><small>Address, contact details, services and website</small></button>
      </div></div>
    <button class="btn btn-text" id="signout">Sign out</button>`;
    $('#createBtn').onclick = e => { e.stopPropagation(); const pop = $('#createPop'); const open = pop.classList.toggle('hidden') === false; $('#createBtn').setAttribute('aria-expanded', open); };
    document.querySelectorAll('[data-create]').forEach(b => b.onclick = () => { $('#createPop').classList.add('hidden'); openSubmit(null, b.dataset.create); });
    $('#signout').onclick = () => {
      state.user = null; state.token = null; state.onlyMine = false; localStorage.removeItem('bm_token');
      syncNav(); render(); toast('You have signed out.');
    };
    $('#myBookmarks').onclick = () => {
      if (!state.bookmarks.some(b => b.ownerId === state.user.id && (b.type === 'guest') === (PAGE === 'guest'))) { toast(PAGE === 'guest' ? 'You haven’t published a guest post yet.' : 'You haven’t added a directory yet.'); return; }
      state.onlyMine = !state.onlyMine; state.page = 1; render();
      toast(state.onlyMine ? 'Showing only your content.' : 'Showing everything.');
      $('#explore')?.scrollIntoView({ behavior: 'smooth' });
    };
  } else {
    box.innerHTML = `<button class="btn btn-text" data-open="signin">Sign in</button><button class="btn btn-primary btn-small" data-open="signup">Join free ${ic('arrow')}</button>`;
  }
  bindOpeners();
}
document.addEventListener('click', e => { const pop = $('#createPop'); if (pop && !e.target.closest('.create-menu')) { pop.classList.add('hidden'); $('#createBtn')?.setAttribute('aria-expanded', 'false'); } });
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
  if (e.key === 'Escape') { closeModal('#authModal'); closeModal('#submitModal'); $('#createPop')?.classList.add('hidden'); }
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

/* ---------- content helpers (mirror the server rules) ---------- */
const GUEST_TAGS = new Set(['P','BR','DIV','B','STRONG','I','EM','U','UL','OL','LI','BLOCKQUOTE','H2','H3','H4','H5','A','IMG']);
const DIR_TAGS = new Set(['P','BR','DIV','B','STRONG']);
const LIST_TYPES = ['1', 'a', 'A', 'i', 'I'];
const httpUrl = v => { try { const u = new URL(String(v || '').trim()); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
function sanitizeContent(html, type) {
  const guest = type === 'guest', allowed = guest ? GUEST_TAGS : DIR_TAGS;
  const t = document.createElement('template'); t.innerHTML = html;
  t.content.querySelectorAll('script,style,iframe,object,embed,form,svg,math,template,video,audio,link,meta').forEach(n => n.remove());
  t.content.querySelectorAll('*').forEach(n => {
    if (!allowed.has(n.tagName)) { n.replaceWith(...n.childNodes); return; }
    const href = n.getAttribute('href'), src = n.getAttribute('src'), alt = n.getAttribute('alt'), lt = n.getAttribute('type');
    [...n.attributes].forEach(a => n.removeAttribute(a.name));
    if (n.tagName === 'A') { const u = httpUrl(href); if (u) { n.href = u; n.target = '_blank'; n.removeAttribute('rel'); } else n.replaceWith(...n.childNodes); }
    if (n.tagName === 'IMG') { const u = httpUrl(src); if (u) { n.src = u; n.alt = (alt || '').slice(0, 160); n.referrerPolicy = 'no-referrer'; } else n.remove(); }
    if (n.tagName === 'OL' && LIST_TYPES.includes(lt)) n.setAttribute('type', lt);
  });
  return t.innerHTML;
}
function plainText(html) {
  const spaced = String(html || '').replace(/<\/(p|div|li|ul|ol|h[1-6]|blockquote)>|<br\s*\/?>/gi, ' ');
  return (new DOMParser().parseFromString(spaced, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
}
const excerptOf = (b, n = 160) => { const e = (b.excerpt || '').trim(); if (e) return e; const t = plainText(b.description); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t; };
const readMinutes = b => Math.max(1, Math.ceil(plainText(b.description).split(/\s+/).filter(Boolean).length / 200));
function countLinks(html) {
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const anchors = tmp.querySelectorAll('a[href]').length; tmp.querySelectorAll('a').forEach(a => a.remove());
  return anchors + ((tmp.textContent || '').match(/(?:https?:\/\/|www\.)[^\s<>]+/gi) || []).length;
}

/* ---------- tag inputs (keywords + services) ---------- */
function tagInput(input, pills, key, max) {
  const add = v => {
    const word = String(v).trim().replace(/,$/, '').slice(0, key === 'services' ? 40 : 35);
    if (word && !state[key].some(x => x.toLowerCase() === word.toLowerCase()) && state[key].length < max) {
      state[key].push(word);
      const span = document.createElement('span'); span.className = 'keyword-pill';
      span.innerHTML = esc(word) + ' <button type="button" aria-label="Remove ' + esc(word) + '">' + ic('close') + '</button>';
      span.querySelector('button').onclick = () => { state[key] = state[key].filter(x => x !== word); span.remove(); };
      pills.append(span);
    }
    input.value = '';
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input.value); } });
  input.addEventListener('blur', () => { if (input.value.trim()) add(input.value); });
  return { add, reset() { state[key] = []; pills.innerHTML = ''; input.value = ''; } };
}
const keywordsUI = tagInput($('#keywordInput'), $('#keywordPills'), 'keywords', 12);
const servicesUI = tagInput($('#serviceInput'), $('#servicePills'), 'services', 20);
const addKeyword = keywordsUI.add;

/* ---------- editor ---------- */
const editor = $('#descriptionEditor');
const insideEditor = n => n && editor.contains(n.nodeType === 1 ? n : n.parentNode);
const closestIn = sel => { const n = getSelection().anchorNode; if (!insideEditor(n)) return null; const el = (n.nodeType === 1 ? n : n.parentNode).closest(sel); return el && editor.contains(el) ? el : null; };
function saveRange() { const s = getSelection(); if (s.rangeCount && insideEditor(s.anchorNode)) state.range = s.getRangeAt(0).cloneRange(); else { const r = document.createRange(); r.selectNodeContents(editor); r.collapse(false); state.range = r; } }
function restoreRange() { editor.focus(); if (state.range) { const s = getSelection(); s.removeAllRanges(); s.addRange(state.range); } }
function blockCmd(tag) {
  editor.focus();
  const cur = (closestIn('h2,h3,h4,h5,blockquote,p')?.tagName || '').toLowerCase();
  document.execCommand('formatBlock', false, cur === tag ? 'p' : tag);
  updateStats();
}
function listCmd(kind) {
  editor.focus();
  const cur = closestIn('ul,ol'), t = kind;
  if (kind === 'ul') {
    if (cur?.tagName === 'OL') document.execCommand('insertOrderedList');       // switch off the numbered list first
    document.execCommand('insertUnorderedList'); return;
  }
  if (cur?.tagName === 'OL') {
    const now = cur.getAttribute('type') || '1';
    if (now === t) { document.execCommand('insertOrderedList'); return; }        // same style again = remove list
    cur.setAttribute('type', t); return;                                          // different style = just change numbering
  }
  if (cur?.tagName === 'UL') document.execCommand('insertUnorderedList');
  document.execCommand('insertOrderedList');
  const ol = closestIn('ol'); if (ol) ol.setAttribute('type', t);
  updateStats();
}
$('#editorToolbar').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });   // keep the text selection
$('#editorToolbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.command) { editor.focus(); document.execCommand(b.dataset.command, false, null); updateStats(); }
  else if (b.dataset.block) blockCmd(b.dataset.block);
  else if (b.dataset.list) listCmd(b.dataset.list);
});

/* link + image panel */
let insertMode = '';
function openInsert(mode) {
  saveRange(); insertMode = mode;
  const link = mode === 'link';
  $('#insertTitle').textContent = link ? 'Add a link' : 'Insert an image';
  $('#insertUrl').value = ''; $('#insertText').value = ''; $('#insertError').textContent = '';
  $('#insertText').placeholder = link ? 'Link text (only needed if no text is selected)' : 'Image description (alt text, helps SEO & accessibility)';
  $('#insertPanel').classList.remove('hidden'); $('#insertUrl').focus();
}
const closeInsert = () => { $('#insertPanel').classList.add('hidden'); insertMode = ''; };
$('#linkButton').onclick = () => openInsert('link');
$('#imageButton').onclick = () => openInsert('image');
$('#insertCancel').onclick = closeInsert;
$('#insertPanel').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#insertGo').click(); } });
$('#insertGo').onclick = () => {
  const err = $('#insertError'), url = httpUrl($('#insertUrl').value), text = $('#insertText').value.trim();
  if (!url) { err.textContent = 'Please enter a valid http(s) URL.'; return; }
  if (insertMode === 'link') {
    if (countLinks(editor.innerHTML) >= MAX_LINKS) { err.textContent = `A post can contain at most ${MAX_LINKS} links.`; return; }
    restoreRange();
    if (state.range.collapsed) {
      if (!text) { err.textContent = 'Select some text first, or type the link text.'; return; }
      document.execCommand('insertHTML', false, `<a href="${esc(url)}">${esc(text)}</a>&nbsp;`);
    } else document.execCommand('createLink', false, url);
  } else {
    if ((editor.querySelectorAll('img').length) >= MAX_IMAGES) { err.textContent = `A post can contain at most ${MAX_IMAGES} images.`; return; }
    restoreRange();
    document.execCommand('insertHTML', false, `<img src="${esc(url)}" alt="${esc(text.slice(0, 160))}">`);
  }
  closeInsert(); updateStats();
};

/* paste: keep only what the current content type allows */
editor.addEventListener('paste', e => {
  e.preventDefault();
  const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
  const out = state.type === 'guest' && html ? sanitizeContent(html, 'guest') : esc(text).replace(/\r?\n/g, '<br>');
  document.execCommand('insertHTML', false, out); updateStats();
});
editor.addEventListener('input', updateStats);
editor.addEventListener('drop', e => e.preventDefault());

function updateStats() {
  const guest = state.type === 'guest', text = editor.innerText.trim();
  if (guest) {
    const words = text ? text.split(/\s+/).length : 0, links = countLinks(editor.innerHTML), imgs = editor.querySelectorAll('img').length;
    $('#contentCount').textContent = `${words.toLocaleString()} / ${MAX_WORDS.toLocaleString()} words`;
    $('#editorStats').innerHTML = `<span class="${links > MAX_LINKS ? 'bad' : ''}">Links <b>${links}</b> / ${MAX_LINKS}</span><span class="${imgs > MAX_IMAGES ? 'bad' : ''}">Images <b>${imgs}</b></span><span>Your title is the page’s H1 automatically</span>`;
  } else {
    const n = Array.from(text).length;
    $('#contentCount').innerHTML = `<span class="${n > MAX_DIR_CHARS ? 'bad' : ''}">${n.toLocaleString()} / ${MAX_DIR_CHARS.toLocaleString()} characters</span>`;
  }
  $('#excerptCount').textContent = `${$('#excerptInput').value.length} / 200`;
}
$('#excerptInput').addEventListener('input', updateStats);
$('#dirExcerptInput').addEventListener('input', () => { $('#dirExcerptCount').textContent = `${$('#dirExcerptInput').value.length} / 200`; });
$('#guestImage').addEventListener('input', () => {
  const box = $('#guestImagePreview'), img = box.querySelector('img'), u = httpUrl($('#guestImage').value);
  if (!u) { box.classList.add('hidden'); return; }
  img.onload = () => box.classList.remove('hidden'); img.onerror = () => box.classList.add('hidden'); img.src = u;
});

/* ---------- open / configure the form ---------- */
function setType(type) {
  state.type = type; const guest = type === 'guest', form = $('#bookmarkForm');
  form.dataset.type = type; $('#contentType').value = type;
  form.querySelectorAll('fieldset[data-guest]').forEach(f => f.disabled = !guest);
  form.querySelectorAll('fieldset[data-dir]').forEach(f => f.disabled = guest);
  document.querySelectorAll('#typeSwitch button').forEach(b => { b.classList.toggle('active', b.dataset.type === type); b.setAttribute('aria-selected', b.dataset.type === type); b.disabled = !!state.editing; });
  $('#titleLabel').textContent = guest ? 'Post title (becomes the H1)' : 'Business name';
  $('#businessTitle').maxLength = guest ? 120 : 90;
  $('#businessTitle').placeholder = guest ? 'e.g. 7 ways to grow your local business online' : 'e.g. Sunday Supply Co.';
  $('#descriptionLabel').textContent = guest ? 'Post content' : 'Business description';
  editor.dataset.placeholder = guest ? 'Write your post. Use the toolbar for H2–H5 headings, lists, links and images…' : 'What do you offer? What makes it special? Plain text with optional bold.';
  editor.classList.toggle('is-guest', guest);
  $('#contentHint').textContent = guest ? `Up to ${MAX_WORDS.toLocaleString()} words, ${MAX_LINKS} links and ${MAX_IMAGES} images. Put your links on keywords inside the text.` : `Up to ${MAX_DIR_CHARS.toLocaleString()} characters. Bold and plain text only — no links here; your website goes in the Business website field.`;
  $('#keywordLabel').textContent = guest ? 'Tags' : 'Keywords';
  $('#slugInput').placeholder = guest ? 'your-post-title' : 'your-business-name';
  $('#submitEyebrow').textContent = guest ? 'SHARE AN IDEA' : 'A GOOD BUSINESS, SHARED';
  $('#submitTitle').textContent = state.editing ? (guest ? 'Edit your post.' : 'Edit your directory.') : (guest ? 'Write a guest post.' : 'Add your business.');
  $('#submitSub').textContent = guest ? 'Publish a full article with a featured image, headings, lists and images.' : 'Add your contact details and services so customers can find you.';
  $('#publishButton').textContent = state.editing ? 'Save changes' : (guest ? 'Publish post' : 'Publish directory');
  editor.innerHTML = sanitizeContent(editor.innerHTML, type);
  closeInsert(); updateStats();
}
document.querySelectorAll('#typeSwitch button').forEach(b => b.onclick = () => { if (!state.editing) setType(b.dataset.type); });

function openSubmit(record = null, forced = '') {
  if (!state.user) { setAuthMode('signup'); openModal('#authModal'); return; }
  const form = $('#bookmarkForm');
  form.reset(); editor.innerHTML = ''; keywordsUI.reset(); servicesUI.reset(); $('#guestImagePreview').classList.add('hidden');
  state.editing = record;
  $('#slugInput').value = ''; $('#slugStatus').textContent = 'Auto'; $('#slugStatus').className = 'slug-status'; $('#slugStatus').dataset.locked = ''; $('#bookmarkError').textContent = '';
  const type = record?.type || forced || (PAGE === 'guest' ? 'guest' : 'directory');
  setType(type);
  if (record) {
    const guest = type === 'guest', f = form.elements;
    f.title.value = record.title || ''; f.category.value = record.category || '';
    $('#slugInput').value = record.slug || ''; $('#slugStatus').dataset.locked = 'true'; $('#slugStatus').textContent = 'Current';
    editor.innerHTML = sanitizeContent(record.description || '', type);
    (record.keywords || []).forEach(addKeyword);
    if (guest) { $('#guestImage').value = record.imageUrl || ''; $('#excerptInput').value = record.excerpt || ''; $('#guestImage').dispatchEvent(new Event('input')); }
    else {
      $('#dirUrl').value = record.url || ''; $('#dirImage').value = record.imageUrl || '';
      $('#dirExcerptInput').value = record.excerpt || ''; f.address.value = record.address || ''; f.zip.value = record.zip || ''; f.phone.value = record.phone || ''; f.email.value = record.email || '';
      (record.services || []).forEach(servicesUI.add);
    }
    updateStats();
  }
  openModal('#submitModal');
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

$('#bookmarkForm').onsubmit = async e => {
  e.preventDefault();
  const form = e.currentTarget, f = form.elements, type = state.type, guest = type === 'guest', err = $('#bookmarkError');
  err.textContent = '';
  const text = editor.innerText.trim(), description = sanitizeContent(editor.innerHTML.trim(), type);
  const title = $('#businessTitle').value.trim(), slug = $('#slugInput').value;
  if (title.length < 2) { err.textContent = 'Please add a title.'; return; }
  if (!slug) { err.textContent = 'Please add a bookmark link (slug).'; return; }
  if (text.length < 15) { err.textContent = 'Please add at least 15 characters of content.'; return; }
  let payload;
  if (guest) {
    if (text.split(/\s+/).filter(Boolean).length > MAX_WORDS) { err.textContent = 'Guest posts can contain at most 2,000 words.'; return; }
    if (countLinks(description) > MAX_LINKS) { err.textContent = 'A guest post can contain at most 4 links.'; return; }
    if (editor.querySelectorAll('img').length > MAX_IMAGES) { err.textContent = 'A guest post can contain at most 20 images.'; return; }
    const img = $('#guestImage').value.trim(); if (img && !httpUrl(img)) { err.textContent = 'Please enter a valid featured image URL (https://…).'; return; }
    payload = { type, title, slug, description, imageUrl: img, excerpt: $('#excerptInput').value.trim(), category: f.category.value, keywords: state.keywords };
  } else {
    if (!httpUrl($('#dirUrl').value)) { err.textContent = 'Please enter a valid business website URL (https://…).'; return; }
    if (Array.from(text).length > MAX_DIR_CHARS) { err.textContent = 'Directory descriptions can contain at most 1,000 characters.'; return; }
    if (/(?:https?:\/\/|www\.)\S+/i.test(text)) { err.textContent = 'Links are not allowed in a directory description. Use the Business website field instead.'; return; }
    const img = $('#dirImage').value.trim(); if (img && !httpUrl(img)) { err.textContent = 'Please enter a valid image URL (https://…).'; return; }
    if (servicesUI && $('#serviceInput').value.trim()) servicesUI.add($('#serviceInput').value);
    payload = { type, title, slug, description, excerpt: $('#dirExcerptInput').value.trim(), url: $('#dirUrl').value.trim(), imageUrl: img, address: f.address.value, zip: f.zip.value, phone: f.phone.value, email: f.email.value, services: state.services, category: f.category.value, keywords: state.keywords };
  }
  if ($('#keywordInput').value.trim()) { keywordsUI.add($('#keywordInput').value); payload.keywords = state.keywords; }
  const button = $('#publishButton'); button.disabled = true; button.textContent = 'Saving…';
  try {
    const id = state.editing?.id;
    const d = await api(id ? '/bookmarks/' + encodeURIComponent(id) : '/bookmarks', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    state.bookmarks = state.bookmarks.filter(x => x.id !== d.bookmark.id); state.bookmarks.unshift(d.bookmark);
    state.page = 1; state.activeTag = ''; state.onlyMine = false; $('#searchInput').value = '';
    closeModal('#submitModal'); renderChips(); render();
    toast(id ? 'Changes saved.' : 'Published: /' + d.bookmark.slug);
    if (!id && (d.bookmark.type === 'guest') !== (PAGE === 'guest') && PAGE !== 'home') setTimeout(() => toast('View it at /' + d.bookmark.slug), 3000);
  } catch (e2) { err.textContent = e2.message; }
  finally { button.disabled = false; button.textContent = state.editing ? 'Save changes' : (guest ? 'Publish post' : 'Publish directory'); }
};

/* ---------- listing display ---------- */
function filtered() {
  const q = $('#searchInput').value.toLowerCase().trim(), sort = $('#sortSelect').value, tag = state.activeTag.toLowerCase();
  const arr = state.bookmarks.filter(b => {
    if ((b.type === 'guest') !== (PAGE === 'guest')) return false;
    const hay = [b.title, plainText(b.description), b.excerpt, b.url, b.address, b.zip, b.category, ...(b.services || []), ...(b.keywords || [])].join(' ').toLowerCase();
    return (!q || hay.includes(q))
      && (!tag || (b.keywords || []).some(k => k.toLowerCase().includes(tag)))
      && (!state.onlyMine || (state.user && b.ownerId === state.user.id));
  });
  if (sort === 'az') arr.sort((a, b) => a.title.localeCompare(b.title));
  else arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return arr;
}

function savedIds() { try { return JSON.parse(localStorage.getItem('bh_saved') || '[]'); } catch { return []; } }
function wireCard(card, b) {
  const save = card.querySelector('.card-save');
  const sync = () => { const yes = savedIds().includes(b.id); save.classList.toggle('saved', yes); save.setAttribute('aria-pressed', String(yes)); save.title = yes ? 'Remove saved bookmark' : 'Save in this browser'; };
  sync();
  save.onclick = () => { let ids = savedIds(); ids = ids.includes(b.id) ? ids.filter(x => x !== b.id) : [...ids, b.id]; localStorage.setItem('bh_saved', JSON.stringify(ids)); sync(); toast(ids.includes(b.id) ? 'Saved in this browser.' : 'Removed from saved bookmarks.'); };
  if (state.user && b.ownerId === state.user.id) {
    const controls = document.createElement('div'); controls.className = 'owner-controls';
    const edit = document.createElement('button'); edit.type = 'button'; edit.textContent = 'Edit'; edit.onclick = () => openSubmit(b);
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Delete'; del.onclick = async () => {
      if (!confirm('Delete this content and remove its public page and sitemap link?')) return;
      del.disabled = true;
      try { await api('/bookmarks/' + encodeURIComponent(b.id), { method: 'DELETE' }); state.bookmarks = state.bookmarks.filter(x => x.id !== b.id); renderChips(); render(); toast('Deleted.'); }
      catch (e) { toast(e.message, true); del.disabled = false; }
    };
    controls.append(edit, del); (card.querySelector('.post-card-body, .biz-card-body') || card).append(controls);
  }
  card.querySelectorAll('img[data-img]').forEach(img => { img.onerror = () => { img.closest('.post-card-media, .business-avatar')?.classList.add('noimg'); img.remove(); }; });
}
const toHtml = h => { const w = document.createElement('div'); w.innerHTML = h.trim(); return w.firstElementChild; };
const heart = () => `<button class="card-save" type="button" title="Save bookmark" aria-label="Save bookmark">${ic('heart')}</button>`;

function guestCard(b) {
  const href = '/' + encodeURIComponent(b.slug), img = httpUrl(b.imageUrl);
  const card = toHtml(`<article class="post-card">
    <a class="post-card-media ${img ? '' : 'noimg'}" href="${esc(href)}" tabindex="-1" aria-hidden="true">${img ? `<img data-img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="post-card-ph">${esc((b.title || '?').trim().charAt(0).toUpperCase())}</span><span class="post-card-cat">${esc(b.category || 'Guest post')}</span></a>
    <div class="post-card-body">
      <div class="post-card-meta"><span>${esc(shortDate(b.createdAt))}</span><span>·</span><span>${readMinutes(b)} min read</span></div>
      <h3 class="post-card-title"><a href="${esc(href)}">${esc(b.title)}</a></h3>
      <p class="post-card-excerpt">${esc(excerptOf(b))}</p>
      <div class="post-card-foot"><a class="post-card-more" href="${esc(href)}">Read article ${ic('arrow')}</a>${heart()}</div>
    </div></article>`);
  wireCard(card, b); return card;
}
function directoryCard(b) {
  const href = '/' + encodeURIComponent(b.slug), img = httpUrl(b.imageUrl), svc = b.services || [];
  const where = [b.address, b.zip].filter(Boolean).join(', ');
  const card = toHtml(`<article class="bookmark-card dir-card">
    <div class="bookmark-card-top"><div class="business-avatar">${esc((b.title || '?').trim().charAt(0).toUpperCase())}${img ? `<img data-img src="${esc(img)}" alt="" referrerpolicy="no-referrer">` : ''}</div>${heart()}</div>
    <div class="biz-card-body">
      <div class="card-meta"><span class="card-category">${esc((b.category || (b.keywords || [])[0] || 'Business').toUpperCase())}</span><span class="card-date">${esc(shortDate(b.createdAt))}</span></div>
      <h3 class="card-title"><a href="${esc(href)}">${esc(b.title)}</a></h3>
      <p class="card-description">${esc(excerptOf(b, 150))}</p>
      ${svc.length ? `<div class="service-tags small">${svc.slice(0, 4).map(s => `<span>${esc(s)}</span>`).join('')}${svc.length > 4 ? `<span class="more">+${svc.length - 4}</span>` : ''}</div>` : ''}
      ${(where || b.phone) ? `<ul class="card-contact">${where ? `<li>${ic('pin')}<span>${esc(where)}</span></li>` : ''}${b.phone ? `<li>${ic('phone')}<span>${esc(b.phone)}</span></li>` : ''}</ul>` : ''}
      <a class="card-link" href="${esc(href)}"><span>View profile</span>${ic('arrow')}</a>
      <div class="card-slug">/${esc(b.slug)}</div>
    </div></article>`);
  wireCard(card, b); return card;
}
const buildCard = b => b.type === 'guest' ? guestCard(b) : directoryCard(b);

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
  const arr = filtered(), grid = $('#bookmarkGrid'); grid.classList.toggle('post-grid', PAGE === 'guest');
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
  if (mt) { mt.hidden = !state.user; mt.textContent = state.onlyMine ? 'Show everything' : 'My content'; }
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
  if (!state.bookmarks.some(b => b.ownerId === state.user?.id && (b.type === 'guest') === (PAGE === 'guest'))) { toast(PAGE === 'guest' ? 'You haven’t published a guest post yet.' : 'You haven’t added a directory yet.'); return; }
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
