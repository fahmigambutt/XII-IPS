import React, { useEffect, useRef } from 'react';
import TheatricalCurtains from './TheatricalCurtains.jsx';
import {
  ROOM_WINDOWS,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  rangeProgress,
} from '../../data/timelineConfig.js';

export default function Room1Opening({ meta, subscribeTimeline }) {
  const sectionRef = useRef(null);
  const curtainWrapRef = useRef(null);
  const leftMainRef = useRef(null);
  const rightMainRef = useRef(null);
  const leftInnerRef = useRef(null);
  const rightInnerRef = useRef(null);
  const glowRef = useRef(null);
  const welcomeRef = useRef(null);
  const titleGroupRef = useRef(null);
  const hairlineRef = useRef(null);

  useEffect(() => {
    if (!subscribeTimeline) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const win = ROOM_WINDOWS.room1;

    return subscribeTimeline((p) => {
      const section = sectionRef.current;
      if (!section) return;

      // Strictly vanish with zero remnant past Room 1's window
      if (p > win.end) {
        if (section.style.visibility !== 'hidden') {
          section.style.visibility = 'hidden';
          section.style.opacity = '0';
          section.style.pointerEvents = 'none';
        }
        return;
      }

      section.style.visibility = 'visible';

      // Room 1 overall exit envelope (0.125 -> 0.145)
      const roomExit = easeInCubic(rangeProgress(p, 0.125, win.end));
      const roomOpacity = 1 - roomExit;
      section.style.opacity = roomOpacity.toFixed(4);
      section.style.pointerEvents = roomOpacity > 0.3 ? 'auto' : 'none';

      // 1. Crimson Velvet Curtains part (0.000 -> 0.048)
      const cMain = easeInOutCubic(rangeProgress(p, 0, 0.045));
      const cInner = easeOutCubic(rangeProgress(p, 0.002, 0.05));
      if (curtainWrapRef.current) {
        curtainWrapRef.current.style.visibility = cInner >= 0.999 ? 'hidden' : 'visible';
      }
      if (leftMainRef.current) {
        leftMainRef.current.style.transform = `translate3d(${(-cMain * 103).toFixed(2)}%, 0, 0) scaleX(${(1 - cMain * 0.14).toFixed(3)})`;
      }
      if (rightMainRef.current) {
        rightMainRef.current.style.transform = `translate3d(${(cMain * 103).toFixed(2)}%, 0, 0) scaleX(${(1 - cMain * 0.14).toFixed(3)})`;
      }
      if (leftInnerRef.current) {
        leftInnerRef.current.style.transform = `translate3d(${(-cInner * 105).toFixed(2)}%, 0, 0) scaleX(${(1 - cInner * 0.1).toFixed(3)})`;
        leftInnerRef.current.style.opacity = (0.95 * (1 - cInner)).toFixed(3);
      }
      if (rightInnerRef.current) {
        rightInnerRef.current.style.transform = `translate3d(${(cInner * 105).toFixed(2)}%, 0, 0) scaleX(${(1 - cInner * 0.1).toFixed(3)})`;
        rightInnerRef.current.style.opacity = (0.95 * (1 - cInner)).toFixed(3);
      }
      if (glowRef.current) {
        glowRef.current.style.opacity = (0.85 * (1 - cMain)).toFixed(3);
        glowRef.current.style.transform = `translate(-50%, -50%) scale(${(0.88 + cMain * 0.45).toFixed(3)})`;
      }

      // 2. "WELCOME TO CLASS" 3D Z-Fly-Through (0.042 -> 0.082)
      if (welcomeRef.current) {
        if (p < 0.042 || p > 0.082) {
          welcomeRef.current.style.opacity = '0';
          welcomeRef.current.style.visibility = 'hidden';
        } else {
          welcomeRef.current.style.visibility = 'visible';
          const wIn = easeOutCubic(rangeProgress(p, 0.042, 0.058));
          const wOut = easeInCubic(rangeProgress(p, 0.064, 0.082));
          const wOpacity = Math.min(wIn, 1 - wOut);
          const wScale = prefersReduced ? 1 : 0.82 + wIn * 0.22 + wOut * 1.45;
          welcomeRef.current.style.opacity = wOpacity.toFixed(4);
          welcomeRef.current.style.transform = `translate3d(0, 0, 0) scale(${wScale.toFixed(3)})`;
        }
      }

      // 3. "XII E IPS" Monumental Space Reveal (0.082 -> 0.145) — zero floor reflection
      if (titleGroupRef.current) {
        if (p < 0.08) {
          titleGroupRef.current.style.opacity = '0';
          titleGroupRef.current.style.visibility = 'hidden';
        } else {
          titleGroupRef.current.style.visibility = 'visible';
          const tIn = easeOutCubic(rangeProgress(p, 0.08, 0.104));
          const tOpacity = tIn * (1 - roomExit);
          titleGroupRef.current.style.opacity = tOpacity.toFixed(4);

          if (prefersReduced || (tIn >= 1 && roomExit <= 0)) {
            titleGroupRef.current.style.transform = 'none';
          } else if (roomExit > 0) {
            const sc = (1 + roomExit * 0.22).toFixed(4);
            const ty = (-roomExit * 22).toFixed(1);
            titleGroupRef.current.style.transform = `translate3d(0, ${ty}px, 0) scale(${sc})`;
          } else {
            const sc = (0.86 + tIn * 0.14).toFixed(4);
            const ty = ((1 - tIn) * 26).toFixed(1);
            titleGroupRef.current.style.transform = `translate3d(0, ${ty}px, 0) scale(${sc})`;
          }
        }
      }

      if (hairlineRef.current) {
        const hIn = easeOutCubic(rangeProgress(p, 0.088, 0.11));
        hairlineRef.current.style.transform = `scaleX(${hIn.toFixed(3)})`;
        hairlineRef.current.style.opacity = hIn.toFixed(3);
      }
    });
  }, [subscribeTimeline]);

  const classNameText = meta?.className || 'XII E IPS';
  const cohortYear = meta?.cohortYear || 'CLASS OF 2027';

  return (
    <section
      ref={sectionRef}
      aria-label="Pembukaan XII E IPS"
      className="absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center select-none will-change-[opacity,transform]"
    >
      {/* Subtle Cosmic Crimson Nebula Halo */}
      <div
        className="absolute w-[76vw] max-w-[700px] aspect-square rounded-full pointer-events-none opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(158,17,36,0.26) 0%, rgba(92,7,17,0.09) 46%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Phase 2: Z-Axis Fly-Through Text */}
      <div
        ref={welcomeRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 will-change-[transform,opacity]"
      >
        <p className="type-editorial-title text-sm sm:text-xl md:text-2xl text-[#D6B98C] tracking-[0.48em] uppercase text-center">
          WELCOME TO CLASS
        </p>
      </div>

      {/* Phase 3: Pure Outer-Space Monumental Class Title (No Floor Reflection) */}
      <div
        ref={titleGroupRef}
        style={{ opacity: 0, visibility: 'hidden' }}
        className="relative z-10 flex flex-col items-center text-center px-6 will-change-[transform,opacity]"
      >
        <p className="type-tabular text-[0.68rem] sm:text-xs tracking-[0.46em] uppercase text-[#D6B98C]/90 mb-5">
          {cohortYear}
        </p>

        <h1
          className="type-monument font-normal tracking-[0.18em] text-[#F4EFEA] drop-shadow-[0_12px_48px_rgba(158,17,36,0.5)]"
          style={{ fontSize: 'clamp(2.85rem, 1.4rem + 5.8vw, 7.1rem)', lineHeight: 1.08 }}
        >
          {classNameText}
        </h1>

        <div ref={hairlineRef} className="pavilion-hairline w-40 sm:w-60 my-6 origin-center" />

        <p
          className="type-poetic italic text-[#F4EFEA]/84 max-w-[38ch]"
          style={{ fontSize: 'clamp(1.05rem, 0.95rem + 0.5vw, 1.4rem)' }}
        >
          “Sebuah ruang abadi di antara bintang-bintang untuk tiga puluh dua cerita yang pernah melangkah bersama.”
        </p>
      </div>

      {/* Multi-Layered Opera Velvet Curtains */}
      <div ref={curtainWrapRef} className="absolute inset-0 z-30 pointer-events-none">
        <TheatricalCurtains
          leftMainRef={leftMainRef}
          rightMainRef={rightMainRef}
          leftInnerRef={leftInnerRef}
          rightInnerRef={rightInnerRef}
          glowRef={glowRef}
          zIndexClass="z-30"
        />
      </div>
    </section>
  );
}
