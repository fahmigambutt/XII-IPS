import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TheatricalCurtains from './TheatricalCurtains.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room1Opening({ meta }) {
  const sectionRef = useRef(null);
  const leftMainRef = useRef(null);
  const rightMainRef = useRef(null);
  const leftInnerRef = useRef(null);
  const rightInnerRef = useRef(null);
  const glowRef = useRef(null);
  const welcomeRef = useRef(null);
  const titleGroupRef = useRef(null);
  const hairlineRef = useRef(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: '+=240%',
          pin: true,
          scrub: prefersReduced ? false : 0.85,
          anticipatePin: 1,
        },
      });

      // Phase 0% -> 38%: Multi-plane Opera Velvet Curtains part with organic fabric gather
      tl.fromTo(
        leftMainRef.current,
        { xPercent: 0, scaleX: 1 },
        { xPercent: -102, scaleX: 0.86, duration: 0.38, ease: 'power2.inOut' },
        0,
      )
        .fromTo(
          rightMainRef.current,
          { xPercent: 0, scaleX: 1 },
          { xPercent: 102, scaleX: 0.86, duration: 0.38, ease: 'power2.inOut' },
          0,
        )
        .fromTo(
          leftInnerRef.current,
          { xPercent: 0, scaleX: 1, opacity: 0.95 },
          { xPercent: -104, scaleX: 0.9, opacity: 0, duration: 0.44, ease: 'power2.out' },
          0.02,
        )
        .fromTo(
          rightInnerRef.current,
          { xPercent: 0, scaleX: 1, opacity: 0.95 },
          { xPercent: 104, scaleX: 0.9, opacity: 0, duration: 0.44, ease: 'power2.out' },
          0.02,
        )
        .fromTo(
          glowRef.current,
          { opacity: 0.9, scale: 0.85 },
          { opacity: 0, scale: 1.35, duration: 0.38, ease: 'power2.out' },
          0,
        );

      // Phase 32% -> 64%: Pure GPU Z-Axis "WELCOME TO CLASS" Glide (no blur rasterization jank)
      tl.fromTo(
        welcomeRef.current,
        { scale: 0.84, opacity: 0, y: 12 },
        { scale: 1.06, opacity: 1, y: 0, duration: 0.14, ease: 'power2.out' },
        0.31,
      ).to(
        welcomeRef.current,
        {
          scale: prefersReduced ? 1.18 : 2.65,
          opacity: 0,
          y: -10,
          duration: 0.18,
          ease: 'power2.in',
        },
        0.46,
      );

      // Phase 62% -> 88%: Majestic "XII E IPS" Architectural Reveal
      tl.fromTo(
        titleGroupRef.current,
        { scale: 0.9, opacity: 0, y: 28 },
        { scale: 1, opacity: 1, y: 0, duration: 0.24, ease: 'power3.out' },
        0.61,
      ).fromTo(
        hairlineRef.current,
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 1, duration: 0.2, ease: 'power3.out' },
        0.66,
      );

      // Phase 88% -> 100%: Seamless Spatial Recede Handoff into Room 2
      if (!prefersReduced) {
        tl.to(
          titleGroupRef.current,
          { scale: 0.93, y: -34, opacity: 0.18, duration: 0.12, ease: 'power2.in' },
          0.88,
        );
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const classNameText = meta?.className || 'XII E IPS';
  const cohortYear = meta?.cohortYear || 'CLASS OF 2027';

  return (
    <section
      ref={sectionRef}
      aria-label="Pembukaan XII E IPS"
      className="relative h-screen w-full overflow-hidden flex items-center justify-center select-none"
    >
      {/* Diffused Crimson Stage Aura (fades cleanly before edges) */}
      <div
        className="absolute w-[78vw] max-w-[720px] aspect-square rounded-full pointer-events-none opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(158,17,36,0.3) 0%, rgba(92,7,17,0.11) 46%, transparent 70%)',
        }}
        aria-hidden="true"
      />

      {/* Phase 2: Z-Axis Fly-Through Text */}
      <div
        ref={welcomeRef}
        className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 opacity-0 will-change-transform"
      >
        <p className="font-display text-sm sm:text-xl md:text-3xl text-[#D6B98C] tracking-[0.46em] uppercase text-center">
          WELCOME TO CLASS
        </p>
      </div>

      {/* Phase 3: Majestic Class Reveal + Floor Reflection */}
      <div
        ref={titleGroupRef}
        className="relative z-10 flex flex-col items-center text-center px-6 opacity-0 will-change-transform"
      >
        <p className="text-[10px] sm:text-xs tracking-[0.44em] uppercase text-[#D6B98C]/90 mb-4">
          {cohortYear}
        </p>

        <h1 className="font-display text-5xl sm:text-7xl md:text-8xl lg:text-9xl tracking-[0.15em] text-[#F4EFEA] drop-shadow-[0_12px_45px_rgba(158,17,36,0.52)]">
          {classNameText}
        </h1>

        {/* Architectural Floor Reflection */}
        <div
          aria-hidden="true"
          className="font-display text-5xl sm:text-7xl md:text-8xl lg:text-9xl tracking-[0.15em] text-[#D6B98C]/20 select-none pointer-events-none -mt-2 sm:-mt-4 scale-y-[-0.4]"
          style={{
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.48), transparent 76%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.48), transparent 76%)',
          }}
        >
          {classNameText}
        </div>

        <div ref={hairlineRef} className="pavilion-hairline w-40 sm:w-56 my-4 origin-center" />

        <p className="font-serif italic text-base sm:text-xl text-[#F4EFEA]/82 max-w-md">
          “Sebuah ruang abadi untuk tiga puluh dua cerita yang pernah melangkah bersama.”
        </p>
      </div>

      {/* Multi-Layered Opera Velvet Curtains */}
      <TheatricalCurtains
        leftMainRef={leftMainRef}
        rightMainRef={rightMainRef}
        leftInnerRef={leftInnerRef}
        rightInnerRef={rightInnerRef}
        glowRef={glowRef}
        zIndexClass="z-30"
      />
    </section>
  );
}
