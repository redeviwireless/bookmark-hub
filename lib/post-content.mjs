// Guest posts use a small structured document rather than accepting arbitrary HTML.
// All text and URLs are escaped on the server before any HTML is emitted.
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function httpUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; }
}
export function renderPostContent(nodes) {
  let links = 0, count = 0, chars = 0, plain = '';
  const types = new Set(['p','div','h2','h3','strong','em','u','ul','ol','li','blockquote']);
  function render(node, depth = 0, inLink = false) {
    if (++count > 5000 || depth > 20 || !node || typeof node !== 'object' || Array.isArray(node)) throw new Error('Invalid or overly complex post content.');
    if (node.type === 'text') {
      if (typeof node.text !== 'string') throw new Error('Invalid post text.');
      chars += node.text.length; if (chars > 50000) throw new Error('Post content is too long.');
      plain += node.text + ' '; return escape(node.text);
    }
    if (node.type === 'br') return '<br>';
    if (node.type === 'img') { const src = httpUrl(node.src); if (!src) throw new Error('Images must use a valid http or https URL.'); return `<img src="${escape(src)}" alt="${escape(typeof node.alt === 'string' ? node.alt.slice(0,160) : '')}" loading="lazy">`; }
    if (!Array.isArray(node.children)) throw new Error('Invalid post content.');
    if (node.type === 'a') {
      if (inLink) throw new Error('Nested links are not allowed.');
      const href = httpUrl(node.href); if (!href) throw new Error('Links must use a valid http or https URL.');
      if (++links > 4) throw new Error('A guest post can contain up to 4 links.');
      return `<a href="${escape(href)}">${node.children.map(n => render(n, depth + 1, true)).join('')}</a>`;
    }
    if (!types.has(node.type)) throw new Error('Unsupported post content.');
    const tag = node.type === 'div' ? 'p' : node.type;
    return `<${tag}>${node.children.map(n => render(n, depth + 1, inLink)).join('')}</${tag}>`;
  }
  if (!Array.isArray(nodes)) throw new Error('Invalid post content.');
  const html = nodes.map(n => render(n)).join('');
  return { html, plain: plain.replace(/\s+/g, ' ').trim(), links };
}
