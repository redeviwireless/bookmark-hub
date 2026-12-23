import {parseDocument} from 'htmlparser2';
import {allRecords,bySlug,cleanHtml,plain,safeUrl,excerptOf,readMinutes} from '../lib/data.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BASE=(process.env.SITE_URL||'https://bookmark-hub.netlify.app').replace(/\/$/,'');
const SITE='Bookmark Hub';
const LOGO=BASE+'/logo-512.png', OG_DEFAULT=BASE+'/og-image.png';
const headers={'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=0, must-revalidate','x-content-type-options':'nosniff'};
const svg=d=>`<svg class="pi" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON={pin:svg('<path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),phone:svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),mail:svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),globe:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>'),clock:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')};
const date=v=>{try{return new Intl.DateTimeFormat('en',{year:'numeric',month:'long',day:'numeric'}).format(new Date(v))}catch{return ''}};
const iso=v=>{try{const d=new Date(v);return isNaN(d)?'':d.toISOString()}catch{return ''}};
const jsonLd=o=>`<script type="application/ld+json">${JSON.stringify(o).replace(/</g,'\\u003c')}</script>`;
const clip=(t,n)=>{t=String(t||'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).replace(/\s+\S*$/,'')+'…':t};
// Brand data shared by every page so Google can read the site name and logo.
const siteSchema=()=>jsonLd({'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':BASE+'/#org',name:SITE,url:BASE+'/',logo:{'@type':'ImageObject',url:LOGO,width:512,height:512}},{'@type':'WebSite','@id':BASE+'/#website',url:BASE+'/',name:SITE,alternateName:['Bookmark Hub Directory'],publisher:{'@id':BASE+'/#org'}}]});
const GTM=`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-KFNBD4H4');</script>`;
const GTM_NS='<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-KFNBD4H4" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>';
const ICONS=`<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/brand-mark.svg"><link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png"><link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#285f45">`;
// fullTitle is the exact <title>; the page title is the record title plus the brand.
// Use the network's supplied tags directly; no wrapper iframe or automatic refresh.
const banner=(kind)=>{const [key,width,height]=kind==='small'?['76f6b88ef8453f3e2ca1d0a96b9e048f',320,50]:['a6576c2b388cd380bac6c2a21de5d221',300,250];return `<div class="ad-placement ad-banner ad-banner-${kind}" aria-label="Advertisement"><span class="ad-label">Advertisement</span><script>var atOptions = {'key':'${key}','format':'iframe','height':${height},'width':${width},'params':{}};</script><script data-cfasync="false" src="https://bicea.org/22/${key}"></script></div>`};
const sponsor=`<aside class="sponsor-note" aria-label="Sponsored link"><span class="sponsor-note-label">Sponsored</span><a href="https://arwf.org/4/1509562aa713929649a1a1b44c144a9c" target="_blank" rel="sponsored nofollow noopener noreferrer">Visit a sponsored offer ↗</a></aside>`;
// Only split at a top-level sanitized HTML node boundary; keep short articles uninterrupted.
function articleWithAd(html){
  const doc=parseDocument(html,{withStartIndices:true,withEndIndices:true});
  const nodes=doc.children.filter(n=>n.type==='tag');
  if(nodes.length<4 || plain(html).length<800)return html;
  const cut=nodes[Math.floor(nodes.length/2)-1]?.endIndex;
  return Number.isInteger(cut)?html.slice(0,cut+1)+banner('medium')+html.slice(cut+1):html;
}
const layout=(fullTitle,body,extra='',showAds=true)=>`<!doctype html><html lang="en"><head>${GTM}<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(fullTitle)}</title><meta property="og:site_name" content="${SITE}">${ICONS}<link rel="stylesheet" href="/style.css">${showAds?'<link rel="stylesheet" href="/ads.css"><script defer src="/access-check.js"></script><script defer src="/ads.js"></script>':''}${extra}</head><body>${GTM_NS}<header class="public-header"><a class="brand" href="/" aria-label="${SITE} home"><img src="/brand-mark.svg" alt="" class="brand-icon" width="32" height="32"><span>Bookmark <span class="brand-dot">Hub</span></span></a><nav aria-label="Main"><a href="/directories">Directories</a> <a href="/guest-posts">Guest posts</a></nav></header><main class="public-main">${body}${showAds?sponsor:''}${showAds?'<div class="ad-placement ad-native" data-ad="native" aria-label="Advertisement"></div>':''}</main><footer class="public-footer"><img src="/brand-mark.svg" alt="" width="28" height="28" style="vertical-align:middle;margin-right:8px">${SITE} · Business directories &amp; guest posts · <a href="/">Home</a></footer></body></html>`;

function guestPage(b){
  const image=safeUrl(b.imageUrl),lead=b.excerpt?`<p class="post-lead">${esc(b.excerpt)}</p>`:'';
  return `<a class="back-link narrow" href="/guest-posts">← Back to guest posts</a><article class="post-article"><header class="post-head"><span class="post-kicker">${esc(b.category||'Guest post')}</span><h1>${esc(b.title)}</h1><div class="post-meta"><span>${esc(date(b.createdAt))}</span><span>·</span><span>${readMinutes(b)} min read</span></div>${lead}</header>${image?`<figure class="post-hero"><img src="${esc(image)}" alt="${esc(b.title)}" referrerpolicy="no-referrer"></figure>`:''}${banner('small')}<div class="post-body">${articleWithAd(cleanHtml(b.description,'guest'))}</div>${(b.keywords||[]).length?`<div class="post-tags">${b.keywords.map(k=>`<span>#${esc(k)}</span>`).join('')}</div>`:''}</article>`;
}
function directoryPage(b){
  const image=safeUrl(b.imageUrl),website=safeUrl(b.url),phone=String(b.phone||'').trim(),email=String(b.email||'').trim(),addr=[b.address,b.zip].filter(Boolean).join(', ');
  const row=(icon,label,val)=>`<li>${icon}<div><small>${label}</small><span>${val}</span></div></li>`;
  const rows=[addr&&row(ICON.pin,'Address',esc(addr)),phone&&row(ICON.phone,'Contact number',`<a href="tel:${esc(phone.replace(/[^\d+]/g,''))}">${esc(phone)}</a>`),email&&row(ICON.mail,'Business email',`<a href="mailto:${esc(email)}">${esc(email)}</a>`),website&&row(ICON.globe,'Website',`<a href="${esc(website)}" target="_blank">${esc(website.replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,''))}</a>`)].filter(Boolean).join('');
  const services=(b.services||[]).length?`<section class="biz-section"><h2>Services</h2><div class="service-tags">${b.services.map(s=>`<span>${esc(s)}</span>`).join('')}</div></section>`:'';
  const kw=(b.keywords||[]).length?`<div class="public-keywords">${b.keywords.map(k=>`<span>${esc(k)}</span>`).join('')}</div>`:'';
  return `<a class="back-link wide" href="/directories">← Back to directories</a><article class="biz"><header class="biz-hero">${image?`<img class="biz-cover" src="${esc(image)}" alt="" referrerpolicy="no-referrer">`:`<span class="biz-cover biz-cover-ph">${esc((b.title||'?').trim().charAt(0).toUpperCase())}</span>`}<div><span class="post-kicker">${esc(b.category||'Business directory')}</span><h1>${esc(b.title)}</h1>${website?`<a class="btn btn-primary" href="${esc(website)}" target="_blank">Visit website ↗</a>`:''}</div></header><div class="biz-grid"><div class="biz-main"><section class="biz-section"><h2>About</h2><div class="post-body">${cleanHtml(b.description,'directory')}</div></section>${banner('medium')}${services}${kw}</div>${rows?`<aside class="biz-card"><h2>Contact &amp; location</h2><ul>${rows}</ul></aside>`:''}</div></article>`;
}

const noindex='<meta name="robots" content="noindex">';
export default async req=>{const u=new URL(req.url),path=u.pathname,kind=u.searchParams.get('kind')||(path==='/sitemap.xml'?'sitemap':path==='/robots.txt'?'robots':'');
try{
if(kind==='robots')return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${BASE}/sitemap.xml\n`,{headers:{...headers,'content-type':'text/plain; charset=utf-8'}});
if(kind==='sitemap'){
  const rows=(await allRecords()).filter(b=>b&&b.slug).sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')));
  const img=(loc,title)=>loc?`<image:image><image:loc>${esc(loc)}</image:loc>${title?`<image:title>${esc(title)}</image:title>`:''}</image:image>`:'';
  const latest=iso(rows[0]?.updatedAt||rows[0]?.createdAt);
  const fixed=[['/','1.0','daily',[[LOGO,'Bookmark Hub logo'],[OG_DEFAULT,'Bookmark Hub business directory and guest posts']]],['/directories','0.9','daily',[[LOGO,'Bookmark Hub logo']]],['/guest-posts','0.9','daily',[[LOGO,'Bookmark Hub logo']]]];
  const urls=fixed.map(([p,pr,fr,im])=>`<url><loc>${esc(BASE+p)}</loc>${latest?`<lastmod>${latest}</lastmod>`:''}<changefreq>${fr}</changefreq><priority>${pr}</priority>${im.map(([l,t])=>img(l,t)).join('')}</url>`)
   .concat(rows.map(b=>{const lm=iso(b.updatedAt||b.createdAt),im=safeUrl(b.imageUrl);return `<url><loc>${esc(BASE+'/'+encodeURIComponent(b.slug))}</loc>${lm?`<lastmod>${lm}</lastmod>`:''}<changefreq>weekly</changefreq><priority>0.7</priority>${img(im,b.title)}</url>`}));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls.join('')}</urlset>`,{headers:{...headers,'content-type':'application/xml; charset=utf-8'}})}
const slug=u.searchParams.get('slug')||decodeURIComponent(path.replace(/^\/+|\/+$/g,'')),b=await bySlug(slug);
if(!b)return new Response(layout('Page not found | '+SITE,'<h1>Page not found.</h1><p>This listing may have been removed or its address changed.</p><a href="/directories">Browse the directory →</a>',noindex,false),{status:404,headers});
const guest=b.type==='guest',image=safeUrl(b.imageUrl),canonical=BASE+'/'+encodeURIComponent(b.slug);
// Meta title = the post/listing title (fetched via its slug). Description = its short description. Keywords = its keywords.
const metaTitle=clip(b.title,70)+' | '+SITE;
const desc=clip(excerptOf(b,160),160)||clip(plain(b.description),160);
const kwList=[...new Set([...(b.keywords||[]),...(guest?[]:(b.services||[])),b.category].filter(Boolean).map(String))].slice(0,20);
const ogImage=LOGO;
const contentImage=image||OG_DEFAULT;
const crumbs={'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:BASE+'/'},{'@type':'ListItem',position:2,name:guest?'Guest posts':'Directories',item:BASE+(guest?'/guest-posts':'/directories')},{'@type':'ListItem',position:3,name:b.title,item:canonical}]};
const ld=guest?{'@context':'https://schema.org','@type':'Article',headline:clip(b.title,110),description:desc,datePublished:b.createdAt,dateModified:b.updatedAt||b.createdAt,mainEntityOfPage:canonical,image:[contentImage],...(kwList.length?{keywords:kwList.join(', ')}:{}),publisher:{'@type':'Organization',name:SITE,logo:{'@type':'ImageObject',url:LOGO}}}
 :{'@context':'https://schema.org','@type':'LocalBusiness',name:b.title,description:desc,url:safeUrl(b.url)||canonical,image:contentImage,...(b.phone?{telephone:b.phone}:{}),...(b.email?{email:b.email}:{}),...((b.address||b.zip)?{address:{'@type':'PostalAddress',streetAddress:b.address||'',postalCode:b.zip||''}}:{}),...(kwList.length?{keywords:kwList.join(', ')}:{})};
const extra=`<meta name="description" content="${esc(desc)}">${kwList.length?`<meta name="keywords" content="${esc(kwList.join(', '))}">`:''}<meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="${guest?'article':'website'}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:title" content="${esc(b.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(ogImage)}">${guest?`<meta property="article:published_time" content="${esc(iso(b.createdAt))}"><meta property="article:modified_time" content="${esc(iso(b.updatedAt||b.createdAt))}">${kwList.map(k=>`<meta property="article:tag" content="${esc(k)}">`).join('')}`:''}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(b.title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(ogImage)}">${siteSchema()}${jsonLd(ld)}${jsonLd({'@context':'https://schema.org',...crumbs})}`;
return new Response(layout(metaTitle,guest?guestPage(b):directoryPage(b),extra),{headers})}
catch(e){console.error('Public page error:',e);return new Response(layout('Temporarily unavailable | '+SITE,'<h1>Temporarily unavailable.</h1><p>Please try again shortly.</p>',noindex,false),{status:503,headers:{...headers,'cache-control':'no-store'}})}};
