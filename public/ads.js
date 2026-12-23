/* Provider placements; integrate a compliant CMP where required. */
(() => {
  'use strict';
  const nativeId = '955b09901119d05067a8fedca204b848';
  const bannerOptions = {
    small: {key: '76f6b88ef8453f3e2ca1d0a96b9e048f', width: 320, height: 50},
    medium: {key: 'a6576c2b388cd380bac6c2a21de5d221', width: 300, height: 250}
  };
  function pageScript(src) {
    const el = document.createElement('script');
    el.async = true; el.dataset.cfasync = 'false'; el.src = src;
    document.body.append(el);
  }
  let observer;
  const pending = [];
  let running = false;
  function nextBanner() {
    if (running || !pending.length) return;
    const slot = pending.shift();
    // Do not request an ad after its dialog has closed while it waited.
    if (!slot.isConnected || !slot.getClientRects().length) {
      delete slot.dataset.adLoaded;
      if (observer && slot.isConnected) observer.observe(slot);
      nextBanner();
      return;
    }
    const {key, width, height} = bannerOptions[slot.dataset.adSize];
    running = true;
    window.atOptions = {key, format: 'iframe', height, width, params: {}};
    const el = document.createElement('script');
    el.async = true; el.dataset.cfasync = 'false';
    el.src = 'https://bicea.org/22/' + key;
    const finish = () => { running = false; nextBanner(); };
    el.onload = finish; el.onerror = finish;
    slot.append(el);
  }
  function mount(slot) {
    if (slot.dataset.adLoaded || !slot.getClientRects().length) return;
    if (slot.dataset.ad === 'banner' && bannerOptions[slot.dataset.adSize]) {
      slot.dataset.adLoaded = 'true';
      pending.push(slot);
      nextBanner();
    } else if (slot.dataset.ad === 'native') {
      slot.dataset.adLoaded = 'true';
      const label = document.createElement('span');
      label.className = 'ad-label'; label.textContent = 'Advertisement'; slot.append(label);
      const container = document.createElement('div'); container.id = 'container-' + nativeId;
      slot.append(container);
      const el = document.createElement('script'); el.async = true; el.dataset.cfasync = 'false';
      el.src = 'https://bicea.org/21/' + nativeId;
      slot.append(el);
    }
  }
  function watchSlots() {
    document.querySelectorAll('[data-ad]').forEach(slot => {
      if (slot.dataset.adLoaded) return;
      if (observer) observer.observe(slot); else mount(slot);
    });
  }
  pageScript('https://afders.org/1/05bb049b3a73b1cbe056aaa8f21796d6');
  pageScript('https://bicea.org/14/f305203a319c18134b9f9fdd683e2d3f');
  if ('IntersectionObserver' in window) observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      mount(entry.target);
      if (entry.target.dataset.adLoaded) observer.unobserve(entry.target);
    }
  }), {rootMargin:'150px'});
  watchSlots();
  new MutationObserver(watchSlots).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class']});
  window.addEventListener('resize', watchSlots, {passive:true});
})();
