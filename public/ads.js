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
    // Observe any native slots added by the application.
    new MutationObserver(() => watchSlots()).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class']});
    window.addEventListener('resize', watchSlots, {passive:true});
  }
  start();
})();
