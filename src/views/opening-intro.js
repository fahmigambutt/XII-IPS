import gsap from 'gsap';
import { escapeHTML as esc } from '../utils/dom.js';

const INTRO_STORAGE_KEY = 'xii_afterframe_intro_seen_v1';

export function shouldShowOpeningIntro(content, motion, initialRoute) {
  if (!content?.experience?.introEnabled) return false;
  if (motion?.tier === 'reduced') return false;
  if (initialRoute?.view && initialRoute.view !== 'home') return false;
  try {
    if (sessionStorage.getItem(INTRO_STORAGE_KEY) === '1') return false;
  } catch {
    /* ignore storage restrictions */
  }
  return true;
}

export function mountOpeningIntro(host, { content, onComplete }) {
  if (!host) {
    onComplete?.();
    return () => {};
  }

  let finished = false;
  const markSeen = () => {
    try { sessionStorage.setItem(INTRO_STORAGE_KEY, '1'); } catch { /* noop */ }
  };

  host.hidden = false;
  host.innerHTML = `
    <div class="af-intro" role="region" aria-label="Pembuka XII After the Frame">
      <div class="af-intro-frame">
        <span class="af-mono af-intro-code">XII IPS · ${esc(content?.cover?.year || '2025/2026/2027')}</span>
        <p class="af-serif af-intro-title">${esc(content?.experience?.title || 'AFTER THE FRAME')}</p>
        <p class="af-mono af-intro-tag">${esc(content?.experience?.tagline || 'A LIVING ARCHIVE OF EVERYTHING WE SHARED')}</p>
        <div class="af-intro-meter" aria-hidden="true"><span data-intro-bar></span></div>
      </div>
      <button type="button" class="af-intro-skip" data-intro-skip>
        Lewati Intro <span class="af-mono">[Esc]</span>
      </button>
    </div>
  `;

  const skipBtn = host.querySelector('[data-intro-skip]');
  const bar = host.querySelector('[data-intro-bar]');
  const wrap = host.querySelector('.af-intro');

  let tl;
  const finish = () => {
    if (finished) return;
    finished = true;
    markSeen();
    window.removeEventListener('keydown', onKey);
    tl?.kill();
    host.hidden = true;
    host.innerHTML = '';
    onComplete?.();
  };

  const onKey = (e) => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      finish();
    }
  };

  skipBtn?.addEventListener('click', finish);
  window.addEventListener('keydown', onKey);

  tl = gsap.timeline({ onComplete: finish });
  if (bar) {
    tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1.05, ease: 'power2.inOut' }, 0);
  }
  if (wrap) {
    tl.to(wrap, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 1.05);
  }

  return finish;
}
