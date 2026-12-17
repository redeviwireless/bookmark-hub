const $ = selector => document.querySelector(selector);
const app = { token: localStorage.getItem('bm_token'), user: null, posts: [], categories: [], slugLocked: false, titleLocked: false, timer: null };
const slugify = v => v.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/g,'');
async function api(path, options = {}) {
  const response = await fetch('/api' + path, { ...options, headers: { 'Content-Type':'application/json', ...(app.token ? { Authorization:'Bearer ' + app.token } : {}), ...options.headers } });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Something went wrong.'); return data;
}
function validUrl(value) { try { const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }
function makePostCard(post) {
  const article = document.createElement('article'); article.className = 'guest-card';
  const link = document.createElement('a'); link.className = 'guest-card-link'; link.href = '/' + encodeURIComponent(post.slug);
  if (post.imageUrl && validUrl(post.imageUrl)) { const img = document.createElement('img'); img.className='guest-card-image'; img.loading='lazy'; img.src=post.imageUrl; img.alt=''; img.onerror=()=>img.remove(); link.append(img); }
  const content=document.createElement('div'); content.className='guest-card-content';
  const category=document.createElement('p'); category.className='profile-kicker'; category.textContent=post.category;
  const title=document.createElement('h3'); title.textContent=post.title;
  const excerpt=document.createElement('p'); excerpt.textContent=post.excerpt || post.metaDescription || '';
  const more=document.createElement('span'); more.className='guest-read'; more.textContent='Read guest post →';
  content.append(category,title,excerpt,more);link.append(content);article.append(link);return article;
}
function renderPosts() {
  const q=$('#postSearch').value.toLowerCase().trim(), category=$('#categoryFilter').value.toLowerCase();
  const matches=app.posts.filter(p=>(!category || p.category.toLowerCase()===category) && (!q || [p.title,p.category,p.excerpt,...(p.keywords||[])].join(' ').toLowerCase().includes(q)));
  const list=$('#postList');list.replaceChildren(); if (!matches.length) { const p=document.createElement('p');p.textContent='No guest posts found. Be the first to share one!';list.append(p);return; }
  matches.forEach(p=>list.append(makePostCard(p)));
}
function setCategories() {
  const filter=$('#categoryFilter'), picker=$('#postCategory'), selectedFilter=filter.value, selectedPicker=picker.value;
  filter.replaceChildren(new Option('All categories',''));
  picker.replaceChildren(new Option('Select a category',''), ...app.categories.map(c=>new Option(c,c)), new Option('+ Add a new category','__new__'));
  app.categories.forEach(c=>filter.add(new Option(c,c))); filter.value=selectedFilter; if(selectedPicker) picker.value=selectedPicker;
}
async function loadPosts() {
  try { const [posts, categories]=await Promise.all([api('/posts'),api('/categories')]);app.posts=posts.posts;app.categories=categories.categories;setCategories();
    const chosen=new URLSearchParams(location.search).get('category');if(chosen && app.categories.includes(chosen)) $('#categoryFilter').value=chosen;
    renderPosts();
  } catch(error){$('#postList').textContent='Could not load guest posts. Please refresh.';}
}
function showAccount() { $('#authPanel').hidden=!!app.user;$('#editorPanel').hidden=!app.user;if(app.user)$('#signedInAs').textContent='Signed in as '+app.user.name; }
$('#authMode').onchange=()=>{const signup=$('#authMode').value==='signup';$('#nameWrap').hidden=!signup;$('#authName').required=signup;$('#authPassword').autocomplete=signup?'new-password':'current-password';};
$('#guestAuthForm').onsubmit=async e=>{e.preventDefault();$('#authError').textContent='';const button=e.currentTarget.querySelector('button');button.disabled=true;
  try { const data=await api('/auth/'+$('#authMode').value,{method:'POST',body:JSON.stringify({name:$('#authName').value,email:$('#authEmail').value,password:$('#authPassword').value})});app.token=data.token;app.user=data.user;localStorage.setItem('bm_token',app.token);showAccount(); }
  catch(error){$('#authError').textContent=error.message;}finally{button.disabled=false;}};
$('#guestSignOut').onclick=()=>{app.token=null;app.user=null;localStorage.removeItem('bm_token');showAccount();};
$('#postSearch').oninput=renderPosts; $('#categoryFilter').onchange=()=>{const u=new URL(location.href);if($('#categoryFilter').value)u.searchParams.set('category',$('#categoryFilter').value);else u.searchParams.delete('category');history.replaceState(null,'',u);renderPosts();};
$('#postCategory').onchange=()=>{const isNew=$('#postCategory').value==='__new__';$('#customCategoryWrap').hidden=!isNew;$('#customCategory').required=isNew;};
let previewTimer;
$('#postImage').addEventListener('input', () => {
  clearTimeout(previewTimer);
  const raw = $('#postImage').value.trim(), box = $('#featuredPreview'), img = $('#featuredPreviewImage'), error = $('#featuredPreviewError');
  img.hidden = true; error.hidden = true; box.hidden = !raw;
  if (!raw) { img.removeAttribute('src'); return; }
  const url = validUrl(raw);
  if (!url) { error.textContent = 'Enter a valid http or https image URL.'; error.hidden = false; return; }
  previewTimer = setTimeout(() => {
    img.onload = () => { if ($('#postImage').value.trim() === raw) { img.hidden = false; error.hidden = true; } };
    img.onerror = () => { if ($('#postImage').value.trim() === raw) { img.hidden = true; error.textContent = 'Image could not be loaded. Check that the URL is public and points directly to an image.'; error.hidden = false; } };
    img.src = url;
  }, 400);
});
$('#postPrefix').textContent=location.host+'/';
$('#postTitle').oninput=()=>{if(!app.slugLocked){$('#postSlug').value=slugify($('#postTitle').value);checkSlug();}if(!app.titleLocked)$('#postMetaTitle').value=$('#postTitle').value.slice(0,70);};
$('#postMetaTitle').oninput=()=>{app.titleLocked=true;};
$('#postSlug').oninput=()=>{app.slugLocked=true;$('#postSlug').value=slugify($('#postSlug').value);checkSlug();};
function checkSlug(){clearTimeout(app.timer);const slug=$('#postSlug').value;$('#postSlugStatus').textContent=slug?'Checking…':'';if(!slug)return;app.timer=setTimeout(async()=>{try{const d=await api('/slug-check?slug='+encodeURIComponent(slug));if($('#postSlug').value===slug)$('#postSlugStatus').textContent=d.available?'Available':'Already used or reserved';}catch{$('#postSlugStatus').textContent='';}},300);}
// Keep the selection when a formatting button is clicked.
document.querySelectorAll('.guest-toolbar button').forEach(button=>button.addEventListener('mousedown',e=>e.preventDefault()));
document.querySelectorAll('[data-cmd]').forEach(button=>button.onclick=()=>{document.execCommand(button.dataset.cmd,false,null);$('#postEditor').focus();updateCount();});
document.querySelectorAll('[data-block]').forEach(button=>button.onclick=()=>{document.execCommand('formatBlock',false,button.dataset.block);$('#postEditor').focus();});
$('#postLink').onclick=()=>{if($('#postEditor').querySelectorAll('a[href]').length>=4){$('#postError').textContent='A post can contain up to 4 links.';return;}const selection=window.getSelection();if(!selection.rangeCount || selection.isCollapsed || !$('#postEditor').contains(selection.anchorNode)){$('#postError').textContent='Select some post text before adding a link.';return;}const value=prompt('Enter a full website URL (https://...)');if(value===null)return;const url=validUrl(value);if(!url){$('#postError').textContent='Please enter a valid http or https URL.';return;}document.execCommand('createLink',false,url);$('#postError').textContent='';updateCount();};
$('#postInsertImage').onclick=()=>{const value=prompt('Enter a public image URL (https://...)');if(value===null)return;const url=validUrl(value);if(!url){$('#postError').textContent='Please enter a valid image URL.';return;}$('#postEditor').focus();document.execCommand('insertImage',false,url);$('#postError').textContent='';};
function updateCount(){$('#postCounts').textContent=$('#postEditor').querySelectorAll('a[href]').length+' / 4 links';}
$('#postEditor').oninput=updateCount;
// Serialize only a small safe document model; the server independently validates every node.
function serialize(node) {
 if(node.nodeType===Node.TEXT_NODE)return {type:'text',text:node.nodeValue};
 if(node.nodeType!==Node.ELEMENT_NODE)return null;
 const type=node.tagName.toLowerCase(), skip=['script','style','iframe','object','embed','svg','math','form'];if(skip.includes(type))return null;
 if(type==='br')return {type:'br'};if(type==='img')return {type:'img',src:node.getAttribute('src')||'',alt:node.getAttribute('alt')||''};
 const children=[...node.childNodes].map(serialize).filter(Boolean);if(type==='a')return {type:'a',href:node.getAttribute('href')||'',children};
 const mapping={b:'strong',i:'em',p:'p',div:'div',h1:'h2',h2:'h2',h3:'h3',strong:'strong',em:'em',u:'u',ul:'ul',ol:'ol',li:'li',blockquote:'blockquote'};
 return mapping[type]?{type:mapping[type],children}:{type:'div',children};
}
$('#postForm').onsubmit=async e=>{e.preventDefault();$('#postError').textContent='';const keywords=$('#postKeywords').value.split(',').map(x=>x.trim()).filter(Boolean);if(keywords.length>8){$('#postError').textContent='A post can have up to 8 keywords.';return;}if($('#postEditor').querySelectorAll('a[href]').length>4){$('#postError').textContent='A post can contain up to 4 links.';return;}
 const button=$('#publishPost');button.disabled=true;button.textContent='Publishing…';
 try {const data=await api('/posts',{method:'POST',body:JSON.stringify({title:$('#postTitle').value,slug:$('#postSlug').value,category:$('#postCategory').value==='__new__'?$('#customCategory').value:$('#postCategory').value,keywords,imageUrl:$('#postImage').value.trim(),metaTitle:$('#postMetaTitle').value,metaDescription:$('#postMetaDescription').value,content:[...$('#postEditor').childNodes].map(serialize).filter(Boolean)})});location.href='/'+encodeURIComponent(data.post.slug);}
 catch(error){$('#postError').textContent=error.message;button.disabled=false;button.textContent='Publish guest post →';}};
(async()=>{showAccount();if(app.token){try{app.user=(await api('/auth/me')).user;}catch{app.token=null;localStorage.removeItem('bm_token');}showAccount();}await loadPosts();})();
