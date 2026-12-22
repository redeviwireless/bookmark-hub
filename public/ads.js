/* Ad placements. Ads load automatically; use a compliant CMP if required. */
(() => {
  'use strict';
  const nativeId = '955b09901119d05067a8fedca204b848';
  let started = false;
  const script = (src, async = true) => {
    const el = document.createElement('script');
    el.async = async; el.dataset.cfasync = 'false'; el.src = src;
    document.body.append(el);
  };
  const label = slot => {
    const el = document.createElement('span'); el.className = 'ad-label'; el.textContent = 'Advertisement'; slot.append(el);
  };
  function mount(slot) {
    if (slot.dataset.adLoaded || !slot.getClientRects().length) return;
    slot.dataset.adLoaded = 'true';
    label(slot);
    if (slot.dataset.ad === 'native') {
      const container = document.createElement('div'); container.id = 'container-' + nativeId;
      slot.append(container);
      const el = document.createElement('script'); el.async = true; el.fetchPriority = 'high';
      el.dataset.cfasync = 'false'; el.src = 'https://bicea.org/21/' + nativeId;
      slot.append(el);
    } else {
      const wide = slot.dataset.ad === 'leaderboard';
      const key = wide ? 'dca647639c57e7fc5d9501a67adf3fea' : 'e6a0be927dd5e4e48ff8443d682d4a9c';
      const width = wide ? 728 : 160, height = wide ? 90 : 600;
      // Isolate the two atOptions globals and document.write-based banner scripts.
      const frame = document.createElement('iframe');
      frame.title = 'Advertisement'; frame.width = width; frame.height = height;
      frame.style.cssText = 'display:block;border:0;overflow:hidden'; frame.scrolling = 'no';
      frame.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden}</style></head><body>' +
        '<script>var atOptions={key:"' + key + '",format:"iframe",height:' + height + ',width:' + width + ',params:{}};<\/script>' +
        '<script data-cfasync="false" src="https://bicea.org/22/' + key + '"><\/script></body></html>';
      slot.append(frame);
    }
  }
  let observer;
  function watchSlots() {
    document.querySelectorAll('[data-ad]').forEach(slot => {
      if (slot.dataset.adLoaded) return;
      if (observer) observer.observe(slot); else mount(slot);
    });
  }
  function start() {
    if (started) return;
    started = true;
    script('https://afders.org/1/05bb049b3a73b1cbe056aaa8f21796d6');
    script('https://bicea.org/14/f305203a319c18134b9f9fdd683e2d3f');
    if ('IntersectionObserver' in window) observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { mount(entry.target); if (entry.target.dataset.adLoaded) observer.unobserve(entry.target); }
    }), {rootMargin:'150px'});
    watchSlots();
    // Creation modal is injected by app.js; also observes it when it becomes visible.
    new MutationObserver(() => watchSlots()).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class']});
    window.addEventListener('resize', watchSlots, {passive:true});
  }
  start();
})();
