// Page addresses. Every page has a real path (/venue/wrigley); links are plain <a href="/…"> and
// main.js draws the matching view without reloading. Old #/… links are turned into real paths.
const listeners = new Set();
export const onNavigate = fn => listeners.add(fn);
const changed = () => listeners.forEach(fn => fn());

// "/venues/" and "/venues.html" read as "/venues"
export const currentPath = () => {
  const p = location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  try { return decodeURIComponent(p); } catch { return p; }
};

export function navigate(url, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
  // After the current view finishes, since a view may redirect while it's being drawn
  queueMicrotask(changed);
}

// Links shared before real addresses existed: fancrd.com/#/venue/wrigley. The checklist also moved.
export function upgradeOldLink() {
  if (!location.hash.startsWith('#/')) return false;
  const url = location.hash.slice(1).replace(/^\/log\/season/, '/season').replace(/^\/+/, '/');
  history.replaceState(null, '', url);
  return true;
}

export function startRouter() {
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href^="/"]');
    if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
    e.preventDefault();
    navigate(a.getAttribute('href'));
  });
  window.addEventListener('popstate', () => { upgradeOldLink(); changed(); });
}
