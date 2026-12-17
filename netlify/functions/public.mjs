import { getStore } from '@netlify/blobs';

// This function renders public listings and the sitemap from the same Blobs
// records used by the API, so new listings appear without a redeploy.
const store = () => getStore({ name: 'bookmarkly-data', consistency: 'strong' });
const read = async (db, key, fallback = null) => (await db.get(key, { type: 'json' })) ?? fallback;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = value => {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
const text = html => String(html || '')
  .replace(/<\s*br\s*\/?\s*>/gi, '\n')
  .replace(/<\s*\/\s*(p|div|li|h[1-6])\s*>/gi, '\n\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
  .trim();
function siteOrigin(event) {
  const configured = safeUrl(process.env.SITE_URL || process.env.URL || '');
  if (configured) return new URL(configured).origin;
  const host = (event.headers?.['x-forwarded-host'] || event.headers?.host || '').split(',')[0].trim();
  if (!/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) throw new Error('A valid site URL is required.');
  const protocol = (event.headers?.['x-forwarded-proto'] || 'https').split(',')[0].trim() === 'http' ? 'http' : 'https';
  return `${protocol}://${host}`;
}
const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' };
function page(statusCode, title, body, meta = '') {
  return { statusCode, headers, body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>${meta}<link rel="icon" href="/brand-mark.svg"><link rel="stylesheet" href="/style.css"></head><body><header class="profile-header"><a class="brand" href="/"><img src="/brand-mark.svg" alt="" class="brand-icon"><span>bookmark<span class="brand-dot">ly</span></span></a><nav class="public-nav"><a href="/directories">Directories</a><a href="/guest-posts.html">Guest posts</a></nav></header><main class="profile-shell">${body}</main><footer class="profile-footer"><a href="/">Bookmarkly</a> · Discover independent businesses</footer></body></html>` };
}
function notFound() {
  return page(404, 'Listing not found | Bookmarkly', '<section class="profile-panel"><p class="profile-kicker">DIRECTORY</p><h1>Listing not found.</h1><p>This business profile does not exist or is no longer available.</p><a class="profile-button" href="/directories">Browse all directories</a></section>', '<meta name="robots" content="noindex">');
}
export async function handler(event) {
  if (!['GET', 'HEAD'].includes(event.httpMethod)) return { statusCode: 405, headers: { Allow: 'GET, HEAD' }, body: '' };
  try {
    const db = store(), origin = siteOrigin(event);
    if (event.queryStringParameters?.view === 'sitemap') {
      const ids = await read(db, 'bookmark-index', []);
      const postIds = await read(db, 'post-index', []);
      const listings = await Promise.all([...ids.map(id => read(db, `bookmark:${id}`)), ...postIds.map(id => read(db, `post:${id}`))]);
      const paths = [{ path: '/' }, { path: '/directories' }, { path: '/guest-posts.html' }, ...listings.filter(b => b && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.slug || '')).map(b => ({ path: '/' + b.slug, date: b.updatedAt || b.createdAt }))];
      const seen = new Set();
      const entries = paths.filter(x => !seen.has(x.path) && seen.add(x.path)).map(x => {
        const date = x.date && !Number.isNaN(Date.parse(x.date)) ? `<lastmod>${new Date(x.date).toISOString()}</lastmod>` : '';
        return `<url><loc>${escape(origin + x.path)}</loc>${date}</url>`;
      }).join('');
      return { statusCode: 200, headers: { ...headers, 'content-type': 'application/xml; charset=utf-8' }, body: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>` };
    }
    const slug = event.queryStringParameters?.slug || '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return notFound();
    const ref = await read(db, `slug:${slug}`);
    const b = ref?.id ? await read(db, `${ref.type === 'post' ? 'post' : 'bookmark'}:${ref.id}`) : null;
    if (!b || b.slug !== slug) return notFound();
    if (ref.type === 'post') {
      const canonical = `${origin}/${encodeURIComponent(slug)}`;
      const seoTitle = b.metaTitle || b.title, description = b.metaDescription || '', image = safeUrl(b.imageUrl);
      const keywords = Array.isArray(b.keywords) ? b.keywords : [];
      const meta = `<meta name="description" content="${escape(description)}"><meta name="keywords" content="${escape(keywords.join(', '))}"><link rel="canonical" href="${escape(canonical)}"><meta property="og:type" content="article"><meta property="article:section" content="${escape(b.category || '')}">${keywords.map(k => `<meta property="article:tag" content="${escape(k)}">`).join('')}<meta property="og:title" content="${escape(seoTitle)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(canonical)}">${image ? `<meta property="og:image" content="${escape(image)}">` : ''}<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="twitter:title" content="${escape(seoTitle)}"><meta name="twitter:description" content="${escape(description)}">`;
      const cover = image ? `<img class="post-cover" src="${escape(image)}" alt="${escape(b.title)}" onerror="this.hidden=true">` : '';
      const tags = keywords.map(k => `<span>${escape(k)}</span>`).join('');
      // contentHtml is generated by the structured-content validator on publication.
      const body = `<a class="profile-back" href="/guest-posts.html">← All guest posts</a><article class="profile-panel post-article"><p class="profile-kicker"><a href="/guest-posts.html?category=${encodeURIComponent(b.category || '')}">${escape(b.category)}</a> · GUEST POST</p><h1>${escape(b.title)}</h1><p class="post-byline">By ${escape(b.author || 'Guest author')} · ${escape(new Date(b.createdAt).toLocaleDateString('en', {year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}))}</p>${cover}<div class="post-body">${b.contentHtml || ''}</div><div class="profile-keywords">${tags}</div><p class="profile-permalink">Public post: <a href="${escape(canonical)}">${escape(canonical)}</a></p></article>`;
      return page(200, seoTitle, body, meta);
    }
    const name = String(b.title || 'Business'), website = safeUrl(b.url);
    const favicon = website ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(website).hostname)}&sz=128` : '';
    const image = safeUrl(b.imageUrl) || favicon;
    const description = text(b.description), excerpt = description.replace(/\s+/g, ' ').slice(0, 160);
    const canonical = `${origin}/${encodeURIComponent(slug)}`;
    const meta = `<meta name="description" content="${escape(excerpt)}"><link rel="canonical" href="${escape(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(name)} | Bookmarkly"><meta property="og:description" content="${escape(excerpt)}"><meta property="og:url" content="${escape(canonical)}">${image ? `<meta property="og:image" content="${escape(image)}">` : ''}`;
    const category = b.category || (Array.isArray(b.keywords) && b.keywords[0]) || 'Business';
    const keywords = Array.isArray(b.keywords) ? b.keywords.map(k => `<span>${escape(k)}</span>`).join('') : '';
    const img = image ? `<img src="${escape(image)}" data-fallback="${escape(favicon)}" alt="${escape(name)} logo" onerror="if(this.dataset.fallback &amp;&amp; this.src!==this.dataset.fallback){this.src=this.dataset.fallback}else{this.hidden=true}">` : '';
    const link = website ? `<a class="profile-button" href="${escape(website)}" target="_blank">Visit business ↗</a><p class="profile-site">${escape(new URL(website).hostname)}</p>` : '';
    const body = `<a class="profile-back" href="/directories">← Back to directories</a><article class="profile-panel"><div class="profile-avatar"><span>${escape(name.trim().charAt(0).toUpperCase() || '?')}</span>${img}</div><p class="profile-kicker"><a href="/directories?category=${encodeURIComponent(category)}">${escape(category)}</a> · BUSINESS PROFILE</p><h1>${escape(name)}</h1><div class="profile-keywords">${keywords}</div><hr><h2>About ${escape(name)}</h2><div class="profile-description">${escape(description)}</div>${link}<p class="profile-permalink">Public profile: <a href="${escape(canonical)}">${escape(canonical)}</a></p></article>`;
    return page(200, `${name} | Bookmarkly`, body, meta);
  } catch (error) {
    console.error('Public listing error:', error);
    return page(500, 'Temporarily unavailable | Bookmarkly', '<section class="profile-panel"><h1>Temporarily unavailable.</h1><p>Please try again shortly.</p></section>', '<meta name="robots" content="noindex">');
  }
}
