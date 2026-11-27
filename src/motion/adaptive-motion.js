import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class AdaptiveMotionController {
  constructor(settings = {}) {
    this.settings = settings;
    this.reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    this.listeners = new Set();
    this.tier = this.computeTier();
    this.applyTier();

    this.onMediaChange = () => {
      const next = this.computeTier();
      if (next !== this.tier) {
        this.tier = next;
        this.applyTier();
        this.listeners.forEach((fn) => fn(this.tier));
      }
    };
    this.reducedQuery.addEventListener('change', this.onMediaChange);
    this.pointerQuery.addEventListener('change', this.onMediaChange);
  }

  computeTier() {
    if (this.reducedQuery.matches) return 'reduced';
    const quality = this.settings?.quality || 'balanced';
    if (quality === 'lite') return 'minimal';
    const cores = Number(navigator.hardwareConcurrency || 4);
    const memory = Number(navigator.deviceMemory || 4);
    if (cores <= 2 || memory <= 2) return 'minimal';
    if (!this.pointerQuery.matches || window.innerWidth < 768) return 'moderate';
    return quality === 'high' ? 'full' : 'moderate';
  }

  updateSettings(settings = {}) {
    this.settings = settings;
    const next = this.computeTier();
    const changed = next !== this.tier;
    this.tier = next;
    this.applyTier();
    if (changed) this.listeners.forEach((fn) => fn(this.tier));
  }

  applyTier() {
    document.documentElement.dataset.motionTier = this.tier;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get canTilt() {
    return (this.tier === 'full' || this.tier === 'moderate') && this.pointerQuery.matches;
  }

  get canChoreograph() {
    return this.tier === 'full' || this.tier === 'moderate';
  }

  dispose() {
    this.reducedQuery.removeEventListener('change', this.onMediaChange);
    this.pointerQuery.removeEventListener('change', this.onMediaChange);
    this.listeners.clear();
  }
}

/**
 * Delegated CSS 3D perspective & velocity-aware specular light tracker.
 * Runs a single rAF frame ONLY when the pointer moves over a card; zero idle loop.
 */
export function bindInteractiveDepth(root, motion) {
  let activeCard = null;
  let rafId = 0;
  let lastX = 0;
  let lastY = 0;
  let pendingEvent = null;

  const resetCard = (card) => {
    if (!card) return;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--lx', '50%');
    card.style.setProperty('--ly', '50%');
    card.classList.remove('is-tilting');
  };

  const commitFrame = () => {
    rafId = 0;
    if (!pendingEvent || !activeCard || !motion.canTilt) return;
    const rect = activeCard.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (pendingEvent.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (pendingEvent.clientY - rect.top) / rect.height));
    const vx = Math.max(-1, Math.min(1, (pendingEvent.clientX - lastX) / 36));
    const vy = Math.max(-1, Math.min(1, (pendingEvent.clientY - lastY) / 36));
    lastX = pendingEvent.clientX;
    lastY = pendingEvent.clientY;

    const maxDeg = motion.tier === 'full' ? 6.2 : 4.2;
    const ry = Math.max(-maxDeg, Math.min(maxDeg, (nx - 0.5) * maxDeg * 2 + vx * 0.8));
    const rx = Math.max(-maxDeg, Math.min(maxDeg, (0.5 - ny) * maxDeg * 2 - vy * 0.8));

    activeCard.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    activeCard.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    activeCard.style.setProperty('--lx', `${(nx * 100).toFixed(1)}%`);
    activeCard.style.setProperty('--ly', `${(ny * 100).toFixed(1)}%`);
    activeCard.classList.add('is-tilting');
  };

  const onPointerMove = (event) => {
    if (!motion.canTilt || event.pointerType === 'touch') return;
    const card = event.target.closest('[data-tilt-card]');
    if (card !== activeCard) {
      resetCard(activeCard);
      activeCard = card;
      lastX = event.clientX;
      lastY = event.clientY;
    }
    if (!activeCard) {
      const mag = event.target.closest('[data-magnetic]');
      if (mag) applyMagnetic(mag, event);
      return;
    }
    pendingEvent = event;
    if (!rafId) rafId = requestAnimationFrame(commitFrame);
  };

  const onPointerLeave = (event) => {
    const card = event.target.closest?.('[data-tilt-card]');
    if (card && !card.contains(event.relatedTarget)) {
      resetCard(card);
      if (activeCard === card) activeCard = null;
    }
    const mag = event.target.closest?.('[data-magnetic]');
    if (mag && !mag.contains(event.relatedTarget)) {
      mag.style.transform = '';
    }
  };

  function applyMagnetic(el, event) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = Math.max(-4.5, Math.min(4.5, ((event.clientX - (rect.left + rect.width / 2)) / rect.width) * 9));
    const dy = Math.max(-4.5, Math.min(4.5, ((event.clientY - (rect.top + rect.height / 2)) / rect.height) * 9));
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  }

  root.addEventListener('pointermove', onPointerMove, { passive: true });
  root.addEventListener('pointerout', onPointerLeave, { passive: true });

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    resetCard(activeCard);
    root.removeEventListener('pointermove', onPointerMove);
    root.removeEventListener('pointerout', onPointerLeave);
  };
}

/**
 * Shared-element FLIP transition from a clicked memory poster to the detail media container.
 * Always settles to a clean identity state even if interrupted or disabled.
 */
export function animateSharedElement(sourceRect, targetEl, motion) {
  if (!targetEl || !sourceRect || !motion.canChoreograph) return;
  const targetRect = targetEl.getBoundingClientRect();
  if (!targetRect.width || !targetRect.height || !sourceRect.width || !sourceRect.height) return;

  const dx = sourceRect.left + sourceRect.width / 2 - (targetRect.left + targetRect.width / 2);
  const dy = sourceRect.top + sourceRect.height / 2 - (targetRect.top + targetRect.height / 2);
  const sx = Math.max(0.25, Math.min(2.5, sourceRect.width / targetRect.width));
  const sy = Math.max(0.25, Math.min(2.5, sourceRect.height / targetRect.height));

  gsap.killTweensOf(targetEl);
  gsap.fromTo(
    targetEl,
    { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.72 },
    {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      duration: 0.52,
      ease: 'expo.out',
      clearProps: 'transform,opacity',
    },
  );
}

/**
 * Scroll-linked typography, hero parallax layers, and section cadence.
 * Returns a cleanup function that kills all GSAP timelines and ScrollTriggers.
 */
export function mountScrollChoreography(container, motion) {
  if (!container || !motion.canChoreograph) return () => {};

  const ctx = gsap.context(() => {
    const hero = container.querySelector('[data-hero-stage]');
    if (hero && window.innerWidth >= 768) {
      const bgLayer = hero.querySelector('[data-hero-layer="bg"]');
      const titleLayer = hero.querySelector('[data-scroll-title]');
      if (bgLayer) {
        gsap.to(bgLayer, {
          yPercent: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.5,
          },
        });
      }
      if (titleLayer) {
        gsap.to(titleLayer, {
          yPercent: -8,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.4,
          },
        });
      }
    }

    const sections = gsap.utils.toArray('[data-reveal-section]', container);
    for (const section of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) continue;
      gsap.fromTo(
        section,
        { y: 26, opacity: 0.01 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }
  }, container);

  return () => {
    ctx.revert();
  };
}
