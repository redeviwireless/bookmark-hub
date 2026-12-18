import {getStore} from '@netlify/blobs';
import sanitizeHtml from 'sanitize-html';
import {parseDocument} from 'htmlparser2';
import {textContent} from 'domutils';
let store;
export const db=()=>store ||= getStore({name:'bookmarkly-data',consistency:'strong'});
export const read=async(k,f=null)=>(await db().get(k,{type:'json'}))??f;
export const slugify=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/g,'');
export const reserved=new Set(['directories','guest-posts','api','index','index-html','directories-html','guest-posts-html','style','style-css','app','app-js','brand-mark','brand-mark-svg','netlify','admin','login','signin','signup','robots','robots-txt','sitemap','sitemap-xml','favicon-ico','favicon','img','og-image','logo-512','apple-touch-icon','favicon-48x48','favicon-96x96','favicon-192x192','site-webmanifest','manifest']);
const guestOpts={allowedTags:['p','br','div','b','strong','i','em','u','ul','ol','li','blockquote','h2','h3','h4','h5','a','img'],allowedAttributes:{a:['href','target','rel'],ol:[{name:'type',multiple:false,values:['1','a','A','i','I']}],img:['src','alt','loading','referrerpolicy']},allowedSchemes:['http','https'],allowProtocolRelative:false,transformTags:{div:'p',a:sanitizeHtml.simpleTransform('a',{target:'_blank',rel:'noopener noreferrer ugc nofollow'},true),img:sanitizeHtml.simpleTransform('img',{loading:'lazy',referrerpolicy:'no-referrer'},true)},exclusiveFilter:f=>f.tag==='img'&&!/^https?:\/\//i.test(f.attribs.src||'')};
// Directory descriptions: bold + plain paragraphs only. No links, headings, lists or images.
const directoryOpts={allowedTags:['p','br','div','b','strong'],allowedAttributes:{},transformTags:{div:'p'}};
export function cleanHtml(value,type='guest'){const html=typeof value==='string'?value.slice(0,100000):'';return sanitizeHtml(html,type==='directory'?directoryOpts:guestOpts)}
export function plain(html){const tree=parseDocument(String(html||''));const blocks=['p','div','br','li','ul','ol','h2','h3','h4','h5','blockquote'];function walk(node){if(node.type==='text')return node.data||'';const boundary=blocks.includes(node.name);return (boundary?' ':'')+(node.children||[]).map(walk).join('')+(boundary?' ':'')}return walk(tree).replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim()}
export const excerptOf=(b,n=160)=>{const e=String(b.excerpt||'').trim();if(e)return e;const t=plain(b.description);return t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t};
export const readMinutes=b=>Math.max(1,Math.ceil(plain(b.description).split(/\s+/).filter(Boolean).length/200));
export async function updateIndex(id,add){for(let n=0;n<15;n++){const item=await db().getWithMetadata('bookmark-index',{type:'json'});const ids=Array.isArray(item?.data)?item.data:[];const next=ids.filter(x=>x!==id);if(add)next.unshift(id);const result=await db().setJSON('bookmark-index',next,item?.etag?{onlyIfMatch:item.etag}:{onlyIfNew:true});if(result.modified)return;}throw Error('Could not update listing index; retry shortly.')}
export const fromPost=p=>p&&p.id&&p.slug?{...p,type:'guest',description:p.description||p.contentHtml||'',url:p.url||'',keywords:p.keywords||[]}:null;
export async function legacyPosts(){const ids=new Set(await read('post-index',[]));for await(const page of db().list({prefix:'post:',paginate:true}))for(const b of page.blobs)ids.add(b.key.slice(5));return (await Promise.all([...ids].map(id=>read('post:'+id)))).map(fromPost).filter(Boolean)}
export async function allRecords(){const ids=new Set(await read('bookmark-index',[]));for await(const page of db().list({prefix:'bookmark:',paginate:true}))for(const b of page.blobs)ids.add(b.key.slice('bookmark:'.length));const rows=(await Promise.all([...ids].map(id=>read('bookmark:'+id)))).filter(b=>b&&b.id&&b.slug);const seen=new Set(rows.map(b=>b.id));return rows.concat((await legacyPosts()).filter(p=>!seen.has(p.id)))}
export async function bySlug(slug){let ref=await read('slug:'+slug);let b=ref?.id&&await read('bookmark:'+ref.id);if(b&&b.slug===slug)return b;return (await allRecords()).find(b=>b.slug===slug)||null}
export function safeUrl(value){try{const u=new URL(String(value||''));return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}}
const BARE_URL=/(?:https?:\/\/|www\.)[^\s<>]+/i, BARE_URL_G=/(?:https?:\/\/|www\.)[^\s<>]+/gi;
export function countLinks(html){const anchors=(html.match(/<a\b[^>]*href=/gi)||[]).length;const rest=html.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi,'');return anchors+(plain(rest).match(BARE_URL_G)||[]).length}
const clean=(v,n)=>String(v||'').replace(/\s+/g,' ').trim().slice(0,n);
const tags=(list,len,max)=>{if(!Array.isArray(list))return [];const seen=new Set();return list.map(x=>clean(x,len)).filter(x=>x&&!seen.has(x.toLowerCase())&&seen.add(x.toLowerCase())).slice(0,max)};
export function validate(b){
  if(typeof b.description==='string'&&b.description.length>100000)throw Error('Content is too large. Please shorten it.');
  const type=b.type==='guest'?'guest':'directory',guest=type==='guest';
  const title=String(b.title||'').trim().slice(0,guest?120:90),slug=slugify(b.slug);
  const description=cleanHtml(b.description,type),text=plain(description);
  const imageUrl=b.imageUrl?safeUrl(b.imageUrl):'';
  if(title.length<2)throw Error('Title must be at least 2 characters.');
  if(!slug||reserved.has(slug))throw Error('Please choose a valid, non-reserved slug.');
  if(b.imageUrl&&!imageUrl)throw Error(guest?'Please enter a valid http(s) featured image URL.':'Please enter a valid http(s) image URL.');
  if(text.length<15)throw Error('Please add at least 15 characters of description.');
  const out={type,title,slug,description,imageUrl,category:clean(b.category,80),keywords:tags(b.keywords,35,12)};
  if(guest){
    if(text.split(/\s+/).filter(Boolean).length>2000)throw Error('Guest posts can contain at most 2,000 words.');
    if(countLinks(description)>4)throw Error('A guest post can contain at most 4 links.');
    if((description.match(/<img\b/gi)||[]).length>20)throw Error('A guest post can contain at most 20 images.');
    out.url='';out.excerpt=clean(b.excerpt,200);
  }else{
    const url=safeUrl(b.url);
    if(!url)throw Error('Please enter a valid business website URL.');
    if(Array.from(text).length>1000)throw Error('Directory descriptions can contain at most 1,000 characters.');
    if(BARE_URL.test(text))throw Error('Links are not allowed in a directory description. Use the Business website field instead.');
    const address=clean(b.address,200),zip=clean(b.zip,12),phone=clean(b.phone,25),email=clean(b.email,254).toLowerCase();
    if(zip&&!/^[A-Za-z0-9][A-Za-z0-9 -]{1,10}[A-Za-z0-9]$/.test(zip))throw Error('Please enter a valid zip / postal code.');
    if(phone&&!(/^[+()\d][\d\s().+-]{5,24}$/.test(phone)&&phone.replace(/\D/g,'').length>=6))throw Error('Please enter a valid contact number.');
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Please enter a valid business email.');
    Object.assign(out,{url,address,zip,phone,email,services:tags(b.services,40,20),excerpt:clean(b.excerpt,200)});
  }
  return out}
