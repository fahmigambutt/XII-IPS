const VALID_VIEWS = new Set(['home', 'collections', 'archive', 'videos', 'people', 'about', 'admin']);

export function parseHash(hash = window.location.hash) {
  const clean = String(hash || '').replace(/^#\/?/, '').trim();
  if (!clean || clean === 'home') return { view: 'home', param: '' };
  if (clean === 'admin') return { view: 'admin', param: '' };
  if (clean.startsWith('memory/')) {
    const id = decodeURIComponent(clean.slice('memory/'.length)).trim();
    return id ? { view: 'memory', param: id } : { view: 'archive', param: '' };
  }
  if (clean.startsWith('archive/')) {
    const cat = decodeURIComponent(clean.slice('archive/'.length)).trim();
    return { view: 'archive', param: cat };
  }
  if (VALID_VIEWS.has(clean)) return { view: clean, param: '' };
  return { view: 'home', param: '' };
}

export function navigateTo(target) {
  const next = target.startsWith('#') ? target : `#${target}`;
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = next;
}
