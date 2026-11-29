import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function Room1Opening({ meta, onEnterRoom }) {
  const sectionRef = useRef(null);
  const leftCurtainRef = useRef(null);
  const rightCurtainRef = useRef(null);
  const seamGlowRef = useRef(null);
  const welcomeRef = useRef(null);
  const titleGroupRef = useRef(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: '+=220%',
          pin: true,
          scrub: prefersReduced ? false : 0.55,
          anticipatePin: 1,
          onEnter: () => onEnterRoom?.(1),
          onEnterBack: () => onEnterRoom?.(1),
        },
      });

      // Phase 0% -> 35%: Realistic Crimson Velvet Curtains part with subtle fabric sway
      tl.fromTo(
        leftCurtainRef.current,
        { xPercent: 0, skewX: 0, scaleX: 1 },
        { xPercent: -103, skewX: -4, scaleX: 0.92, duration: 0.35, ease: 'power2.inOut' },
        0,
      )
        .fromTo(
          rightCurtainRef.current,
          { xPercent: 0, skewX: 0, scaleX: 1 },
          { xPercent: 103, skewX: 4, scaleX: 0.92, duration: 0.35, ease: 'power2.inOut' },
          0,
        )
        .fromTo(
          seamGlowRef.current,
          { opacity: 0.85, scaleX: 1 },
          { opacity: 0, scaleX: 18, duration: 0.32, ease: 'power2.out' },
          0,
        );

      // Phase 35% -> 68%: "WELCOME TO CLASS" Z-Axis Fly-Through
      tl.fromTo(
        welcomeRef.current,
        { scale: 0.78, opacity: 0, filter: 'blur(6px)' },
        { scale: 1.15, opacity: 1, filter: 'blur(0px)', duration: 0.15, ease: 'power2.out' },
        0.33,
      ).to(
        welcomeRef.current,
        {
          scale: prefersReduced ? 1.3 : 4.5,
          opacity: 0,
          filter: prefersReduced ? 'blur(0px)' : 'blur(12px)',
          duration: 0.2,
          ease: 'power2.in',
        },
        0.48,
      );

      // Phase 68% -> 100%: "XII E IPS" Majestic Focus Reveal
      tl.fromTo(
        titleGroupRef.current,
        { scale: 0.88, opacity: 0, filter: 'blur(10px)', y: 18 },
        { scale: 1, opacity: 1, filter: 'blur(0px)', y: 0, duration: 0.28, ease: 'power3.out' },
        0.68,
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [onEnterRoom]);

  const classNameText = meta?.className || 'XII E IPS';
  const pavilionSub = meta?.pavilionTitle || 'THE CRIMSON PAVILION';
  const cohortYear = meta?.cohortYear || 'CLASS OF 2027';

  return (
    <section
      ref={sectionRef}
      aria-label="Pembukaan XII E IPS"
      className="relative h-screen w-full overflow-hidden flex items-center justify-center select-none"
    >
      {/* Ambient Crimson Halo Behind Main Title */}
      <div
        className="absolute w-[75vw] max-w-[680px] aspect-square rounded-full pointer-events-none opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(158,17,36,0.34) 0%, rgba(92,7,17,0.12) 48%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Phase 2: Z-Axis Fly-Through Text */}
      <div
        ref={welcomeRef}
        className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 opacity-0 will-change-transform"
      >
        <p className="font-display text-sm sm:text-xl md:text-3xl text-[#D6B98C] tracking-[0.45em] uppercase text-center">
          WELCOME TO CLASS
        </p>
      </div>

      {/* Phase 3: Majestic Class Reveal + Subtle Floor Reflection */}
      <div
        ref={titleGroupRef}
        className="relative z-10 flex flex-col items-center text-center px-6 opacity-0 will-change-transform"
      >
        <p className="text-[10px] sm:text-xs tracking-[0.42em] uppercase text-[#D6B98C] mb-4">
          {pavilionSub} · {cohortYear}
        </p>

        <h1 className="font-display text-5xl sm:text-7xl md:text-8xl lg:text-9xl tracking-[0.14em] text-[#F4EFEA] drop-shadow-[0_10px_40px_rgba(158,17,36,0.55)]">
          {classNameText}
        </h1>

        {/* Architectural Floor Reflection */}
        <div
          aria-hidden="true"
          className="font-display text-5xl sm:text-7xl md:text-8xl lg:text-9xl tracking-[0.14em] text-[#D6B98C]/20 select-none pointer-events-none -mt-2 sm:-mt-4 scale-y-[-0.42] blur-[1.5px]"
          style={{
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.55), transparent 78%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.55), transparent 78%)',
          }}
        >
          {classNameText}
        </div>

        <p className="font-serif italic text-base sm:text-xl text-[#F4EFEA]/80 max-w-md mt-3">
          “Sebuah ruang abadi untuk tiga puluh dua cerita yang pernah melangkah bersama.”
        </p>
      </div>

      {/* Center Golden-Crimson Light Leak Between Closed Curtains */}
      <div
        ref={seamGlowRef}
        aria-hidden="true"
        className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[4px] z-20 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(214,185,140,0.85) 28%, rgba(158,17,36,0.95) 52%, rgba(214,185,140,0.85) 75%, transparent 100%)',
          boxShadow: '0 0 38px 10px rgba(158, 17, 36, 0.72), 0 0 18px 3px rgba(214, 185, 140, 0.55)',
        }}
      />

      {/* Left & Right 3D Pleated Crimson Velvet Curtains */}
      <div
        ref={leftCurtainRef}
        aria-hidden="true"
        className="velvet-curtain-left absolute inset-y-0 left-0 w-[51%] z-30 pointer-events-none"
      />
      <div
        ref={rightCurtainRef}
        aria-hidden="true"
        className="velvet-curtain-right absolute inset-y-0 right-0 w-[51%] z-30 pointer-events-none"
      />
    </section>
  );
}
