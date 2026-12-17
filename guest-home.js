(async () => {
  const grid = document.querySelector('#homePostGrid'); if (!grid) return;
  try {
    const response = await fetch('/api/posts'); if (!response.ok) throw new Error();
    const { posts } = await response.json(); grid.replaceChildren();
    if (!posts.length) { grid.textContent = 'No guest posts yet. Share the first one!'; return; }
    posts.slice(0, 3).forEach(post => {
      const card=document.createElement('article');card.className='guest-card';
      const link=document.createElement('a');link.className='guest-card-link';link.href='/'+encodeURIComponent(post.slug);
      if (post.imageUrl) { try { const url = new URL(post.imageUrl); if (['http:', 'https:'].includes(url.protocol)) { const img=document.createElement('img');img.className='guest-card-image';img.src=url.href;img.alt='';img.loading='lazy';img.onerror=()=>img.remove();link.append(img); } } catch {} }
      const content=document.createElement('div');content.className='guest-card-content';
      const tag=document.createElement('p');tag.className='profile-kicker';tag.textContent=post.category;
      const title=document.createElement('h3');title.textContent=post.title;
      const excerpt=document.createElement('p');excerpt.textContent=post.excerpt || post.metaDescription || '';
      const more=document.createElement('span');more.className='guest-read';more.textContent='Read guest post →';
      content.append(tag,title,excerpt,more);link.append(content);card.append(link);grid.append(card);
    });
  } catch { grid.textContent='Guest posts are temporarily unavailable.'; }
})();
