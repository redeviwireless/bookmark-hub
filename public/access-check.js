/* A best-effort cosmetic-filter check; does not bypass browser privacy settings. */
(() => {
  'use strict';
  let dialog = null;
  let checking = false;
  let clearChecks = 0;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function sample() {
    const bait = document.createElement('div');
    bait.className = 'adsbox adsbygoogle ad-banner ad-unit ad-container';
    bait.setAttribute('aria-hidden', 'true');
    bait.style.cssText = 'position:absolute;left:-10000px;top:0;width:2px;height:2px;min-width:2px;min-height:2px;overflow:hidden;pointer-events:none';
    document.body.appendChild(bait);
    await pause(500);
    const style = getComputedStyle(bait);
    const hidden = !bait.isConnected || style.display === 'none' || style.visibility === 'hidden' || bait.getBoundingClientRect().height === 0 || bait.getBoundingClientRect().width === 0;
    bait.remove();
    return hidden;
  }
  async function blocked() {
    if (!(await sample())) return false;
    await pause(500);
    return sample();
  }
  function showNotice() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'access-notice';
    dialog.setAttribute('aria-labelledby', 'access-notice-title');
    dialog.setAttribute('aria-describedby', 'access-notice-text');
    dialog.innerHTML = '<h2 id="access-notice-title">Please allow ads</h2><p id="access-notice-text">An ad blocker or privacy setting may be preventing ads from displaying. Please allow ads for this website, then check again. Ads help support Bookmark Hub.</p><button type="button" class="access-check-button">Check again</button><p class="access-check-message" role="status" aria-live="polite"></p>';
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.querySelector('button').addEventListener('click', async () => {
      if (checking) return;
      checking = true;
      const button = dialog.querySelector('button');
      const message = dialog.querySelector('.access-check-message');
      button.disabled = true;
      message.textContent = 'Checking…';
      const stillBlocked = await blocked();
      if (stillBlocked) {
        message.textContent = 'Ads still appear to be blocked. Please check your browser or extension settings and try again.';
        button.disabled = false;
        checking = false;
      } else {
        message.textContent = 'Settings updated. Reloading…';
        location.reload();
      }
    });
    document.body.appendChild(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else { dialog.setAttribute('open', ''); dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); }
    dialog.querySelector('button').focus();
    setInterval(async () => {
      if (checking || document.hidden) return;
      checking = true;
      if (await blocked()) clearChecks = 0;
      else if (++clearChecks >= 2) location.reload();
      checking = false;
    }, 3000);
  }
  async function start() { if (await blocked()) showNotice(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
