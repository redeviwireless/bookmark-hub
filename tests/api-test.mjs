import assert from 'node:assert/strict';
process.env.JWT_SECRET='this-is-only-a-test-secret';
const {default:api}=await import('../netlify/functions/api.mjs');
const {default:pub}=await import('../netlify/functions/public-page.mjs');
async function call(path,{method='GET',body,token}={}){let r=await api(new Request('http://localhost/api'+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})}));return {status:r.status,data:await r.json()}}
const signup=await call('/auth/signup',{method:'POST',body:{name:'Test User',email:'test@example.com',password:'password123'}});assert.equal(signup.status,201);const token=signup.data.token;
const signup2=await call('/auth/signup',{method:'POST',body:{name:'Other User',email:'other@example.com',password:'password123'}});const other=signup2.data.token;
const initial={type:'directory',title:'HireVA',url:'https://example.com',description:'A trusted business services listing for you.',slug:'hireva',category:'Services',imageUrl:'https://example.com/img.jpg',keywords:['VA','service']};
let cr=await call('/bookmarks',{method:'POST',token,body:initial});assert.equal(cr.status,201);const id=cr.data.bookmark.id;
assert.equal((await call('/bookmarks')).data.bookmarks.length,1);
let page=await pub(new Request('https://bookmark-hub.netlify.app/.netlify/functions/public-page?slug=hireva'));assert.equal(page.status,200);assert.match(await page.text(),/HireVA/);
let forbidden=await call('/bookmarks/'+id,{method:'PUT',token:other,body:initial});assert.equal(forbidden.status,403);
assert.equal((await call('/bookmarks/'+id,{method:'DELETE',token:other})).status,403);
let updated=await call('/bookmarks/'+id,{method:'PUT',token,body:{...initial,title:'HireVA updated',slug:'hireva-new',category:'Agency'}});assert.equal(updated.status,200);assert.equal(updated.data.bookmark.category,'Agency');
assert.equal((await pub(new Request('http://x/?slug=hireva'))).status,404);assert.equal((await pub(new Request('http://x/?slug=hireva-new'))).status,200);
let invalid=await call('/bookmarks',{method:'POST',token,body:{...initial,slug:'long',description:'x'.repeat(1001)}});assert.equal(invalid.status,400);
invalid=await call('/bookmarks',{method:'POST',token,body:{...initial,slug:'links',description:'valid content with a link https://spam.example.com inside it'}});assert.equal(invalid.status,400);
const stripped=await call('/bookmarks',{method:'POST',token,body:{...initial,slug:'strip-links',description:'Plain <b>bold</b> text with <a href="https://x.com">anchor</a> and <h2>head</h2><img src="https://x.com/a.png">'}});assert.equal(stripped.status,201);assert.doesNotMatch(stripped.data.bookmark.description,/<a |<h2|<img/);assert.match(stripped.data.bookmark.description,/<strong>bold<\/strong>|<b>bold<\/b>/);
const guest={type:'guest',title:'Guest story',url:'',slug:'guest-story',description:'word '.repeat(2000),keywords:['news']};let post=await call('/bookmarks',{method:'POST',token,body:guest});assert.equal(post.status,201);
invalid=await call('/bookmarks',{method:'POST',token,body:{...guest,slug:'guest-long',description:'word '.repeat(2001)}});assert.equal(invalid.status,400);
let sitemap=await (await pub(new Request('http://x/?kind=sitemap'))).text();assert.match(sitemap,/hireva-new/);assert.match(sitemap,/guest-story/);
assert.equal((await call('/bookmarks/'+id,{method:'DELETE',token})).status,200);sitemap=await (await pub(new Request('http://x/?kind=sitemap'))).text();assert.doesNotMatch(sitemap,/hireva-new/);assert.equal((await pub(new Request('http://x/?slug=hireva-new'))).status,404);
let xss=await call('/bookmarks',{method:'POST',token,body:{...initial,slug:'safe',description:'This is a test description. <img src=x onerror=alert(1)><script>alert(1)</script>'}});assert.equal(xss.status,201);assert.doesNotMatch(xss.data.bookmark.description,/<script|onerror/);
console.log('PASS: signup, public access, owner authorization, edit, slug change, limits, sitemap, deletion and XSS.');
const {db}=await import('../netlify/lib/data.mjs');
await db().setJSON('post:abc123',{id:'abc123',slug:'old-post',title:'Old post',contentHtml:'<p>Legacy guest post content</p>',ownerId:'x',createdAt:new Date().toISOString()});
assert.ok((await call('/bookmarks')).data.bookmarks.some(b=>b.slug==='old-post'));
for(const p of ['old-post','safe'])assert.equal((await pub(new Request('https://x.test/'+p))).status,200);
assert.match(await (await pub(new Request('https://x.test/sitemap.xml'))).text(),/old-post/);
assert.equal((await call('/health')).status,200);
console.log('PASS: clean URLs, sitemap path, legacy posts, health.');

// ---- v3: directory fields, rich guest posts, 4-link limit, featured image ----
const dir={...initial,slug:'full-dir',url:'https://biz.example.com',address:'12 Main St',zip:'10001',phone:'+1 (555) 123-4567',email:'Hello@Biz.com',services:['SEO','Web design','seo']};
let d1=await call('/bookmarks',{method:'POST',token,body:dir});assert.equal(d1.status,201);
assert.equal(d1.data.bookmark.email,'hello@biz.com');assert.deepEqual(d1.data.bookmark.services,['SEO','Web design']);assert.equal(d1.data.bookmark.zip,'10001');
for(const bad of [{zip:'!!'},{phone:'abc'},{email:'nope'}])assert.equal((await call('/bookmarks',{method:'POST',token,body:{...dir,slug:'bad-'+Object.keys(bad)[0],...bad}})).status,400);
let dp=await (await pub(new Request('https://x.test/full-dir'))).text();assert.match(dp,/12 Main St, 10001/);assert.match(dp,/tel:\+15551234567/);assert.match(dp,/mailto:hello@biz.com/);assert.match(dp,/service-tags/);assert.match(dp,/LocalBusiness/);
const links=n=>Array.from({length:n},(_,i)=>`<a href="https://l${i}.com">key${i}</a>`).join(' ');
const body=`<h2>Two</h2><h3>Three</h3><h4>Four</h4><h5>Five</h5><ol type="a"><li>one</li><li>two</li></ol><ol type="x"><li>bad</li></ol><ul><li>dot</li></ul><p>Intro text here ok <img src="https://img.example.com/1.jpg" alt="one"> middle <img src="https://img.example.com/2.jpg" alt="two"> ${links(4)}</p><script>alert(1)</script><img src="javascript:alert(1)"><img src="/relative.png">`;
const g={type:'guest',title:'My Rich Post',slug:'rich-post',description:body,excerpt:'Short card text',imageUrl:'https://img.example.com/feature.jpg',keywords:['seo'],url:'https://ignored.example.com'};
let g1=await call('/bookmarks',{method:'POST',token,body:g});assert.equal(g1.status,201,JSON.stringify(g1.data));
const gd=g1.data.bookmark;assert.equal(gd.url,'');assert.equal(gd.excerpt,'Short card text');assert.equal(gd.imageUrl,'https://img.example.com/feature.jpg');
for(const t of ['<h2>','<h3>','<h4>','<h5>','<ol type="a">','<ul>'])assert.ok(gd.description.includes(t),t);
assert.doesNotMatch(gd.description,/type="x"|<script|javascript:|relative\.png/);assert.equal((gd.description.match(/<img /g)||[]).length,2);
let gp=await (await pub(new Request('https://x.test/rich-post'))).text();assert.match(gp,/<h1>My Rich Post<\/h1>/);assert.match(gp,/post-hero/);assert.match(gp,/feature\.jpg/);assert.match(gp,/Article/);assert.doesNotMatch(gp,/Visit website/);
assert.equal((await call('/bookmarks',{method:'POST',token,body:{...g,slug:'five-links',description:'Five links in this post. '+links(5)}})).status,400);
assert.equal((await call('/bookmarks',{method:'POST',token,body:{...g,slug:'bare-links',description:'Four anchors '+links(4)+' plus bare https://extra.example.com'}})).status,400);
assert.equal((await call('/bookmarks',{method:'POST',token,body:{...g,slug:'bad-feature',imageUrl:'ftp://x'}})).status,400);
// one account, many items of both types
const mine=(await call('/bookmarks')).data.bookmarks.filter(b=>b.ownerId===signup.data.user.id);assert.ok(mine.filter(b=>b.type==='guest').length>=2&&mine.filter(b=>b.type==='directory').length>=2);
// editing a guest post keeps its type and cannot become a directory
const ed=await call('/bookmarks/'+gd.id,{method:'PUT',token,body:{...g,type:'directory',title:'Renamed post'}});assert.equal(ed.status,200);assert.equal(ed.data.bookmark.type,'guest');
console.log('PASS: directory fields, rich guest posts, link/image limits, featured image, both types per user.');
// Ad assets are present on real content pages but absent from error pages.
for (const html of [dp, gp]) {
  assert.match(html, /src="\/ads\.js"/);
  assert.match(html, /class="ad-placement ad-banner/);
  assert.match(html, /property="og:image" content="https:\/\/bookmark-hub\.netlify\.app\/logo-512\.png"/);
  assert.match(html, /data-ad="native"/);
}
const notFound = await (await pub(new Request('https://x.test/not-found-for-ad-test'))).text();
assert.doesNotMatch(notFound, /src="\/ads\.js"|data-ad=/);
console.log('PASS: ads on dynamic listing and post pages, not error pages.');

// Additional labelled banner placements, long article boundaries, and sitemap isolation.
const paragraphs = Array.from({length:6}, (_,i)=>`<p>Paragraph ${i+1}: ${'useful original content '.repeat(12)}</p>`).join('');
const longPost=await call('/bookmarks',{method:'POST',token,body:{...guest,slug:'long-post-with-ad',description:paragraphs}});
assert.equal(longPost.status,201);
const longHtml=await (await pub(new Request('https://x.test/long-post-with-ad'))).text();
assert.match(longHtml,/ad-banner-small/);assert.match(longHtml,/ad-banner-medium/);
assert.ok(longHtml.indexOf('Paragraph 3') < longHtml.indexOf('ad-banner-medium'));
assert.ok(longHtml.indexOf('ad-banner-medium') < longHtml.indexOf('Paragraph 4'));
assert.doesNotMatch(sitemap,/a6576c2b388cd380bac6c2a21de5d221|<script|ad-banner/);
const {readFile}=await import('node:fs/promises');
for(const file of ['index.html','directories.html','guest-posts.html']){
  const html=await readFile(new URL('../public/'+file,import.meta.url),'utf8');
  assert.equal((html.match(/class="ad-placement ad-banner ad-banner-/g)||[]).length,3);
  assert.match(html, /class="ad-placement ad-banner form-ad-slot auth-ad-slot" data-ad="banner" data-ad-size="small"/);
  assert.match(html,/logo-512\.png/);
  assert.match(html,/76f6b88ef8453f3e2ca1d0a96b9e048f/);
  assert.match(html,/a6576c2b388cd380bac6c2a21de5d221/);
}
console.log('PASS: banner sizes, logo metadata, long-article placement, sitemap isolation.');

// The sponsor is an explicit link, and ad-block detection never affects XML.
const sponsorUrl='https://arwf.org/4/1509562aa713929649a1a1b44c144a9c';
for (const html of [dp,gp]) {
  assert.match(html,/src="\/access-check\.js"/);
  assert.ok(html.includes(sponsorUrl));
  assert.match(html,/rel="sponsored nofollow noopener noreferrer"/);
}
assert.doesNotMatch(sitemap,/arwf\.org|access-check\.js/);
assert.doesNotMatch(notFound,/arwf\.org|access-check\.js/);
for(const file of ['index.html','directories.html','guest-posts.html']){
 const html=await readFile(new URL('../public/'+file,import.meta.url),'utf8');
 assert.equal(html.split(sponsorUrl).length-1,file === "index.html" ? 0 : 1);
 assert.match(html,/src="\/access-check\.js"/);
}
console.log('PASS: optional sponsor links and access checks on content pages only.');

const appJs = await readFile(new URL('../public/app.js',import.meta.url),'utf8');
assert.equal((appJs.match(/class="ad-placement ad-banner form-ad-slot" data-ad="banner"/g)||[]).length, 2);
assert.doesNotMatch(appJs, /nativeAdHome|target\.append\(nativeAd\)/);
console.log('PASS: independent form ad slots and native ad not moved.');

const homeHtml=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
assert.ok(homeHtml.indexOf('data-placement="homepage-top"') < homeHtml.indexOf('<section class="hero"'));
assert.ok(homeHtml.indexOf('data-placement="after-hero"') > homeHtml.indexOf('<section class="hero"'));
assert.ok(homeHtml.indexOf('data-placement="after-hero"') < homeHtml.indexOf('<section class="photo-feature section-wrap">'));
assert.doesNotMatch(homeHtml, /class="sponsor-note"/);
console.log('PASS: homepage top and post-hero placements, standalone sponsor removed.');
