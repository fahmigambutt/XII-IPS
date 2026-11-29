import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import TheatricalCurtains from './TheatricalCurtains.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room6Closing({ closing, onReplay }) {
  const sectionRef = useRef(null);
  const epilogueRef = useRef(null);
  const leftMainRef = useRef(null);
  const rightMainRef = useRef(null);
  const leftInnerRef = useRef(null);
  const rightInnerRef = useRef(null);
  const replayPromptRef = useRef(null);

  const lines = closing?.epilogueLines?.length
    ? closing.epilogueLines
    : [
        'Waktu tidak pernah benar-benar menghentikan langkah kita.',
        'Ia hanya menyimpan tawa, nama, dan tatapan di balik tirai ingatan.',
        'Tiga puluh dua cerita pernah duduk di bawah atap yang sama,',
        'sebelum masing-masing melangkah menuju langitnya sendiri.',
      ];

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      const lineEls = gsap.utils.toArray('[data-epilogue-line]', epilogueRef.current);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: '+=185%',
          pin: true,
          scrub: prefersReduced ? false : 0.85,
          anticipatePin: 1,
        },
      });

      // Phase 0% -> 50%: Pure GPU line-by-line poetic rise (zero blur jank)
      tl.fromTo(
        lineEls,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          stagger: 0.09,
          duration: 0.34,
          ease: 'power3.out',
        },
        0.04,
      );

      // Phase 52% -> 90%: Grand Opera Crimson Velvet Curtains sweep closed
      tl.fromTo(
        leftInnerRef.current,
        { xPercent: -104, scaleX: 0.9, opacity: 0 },
        { xPercent: 0, scaleX: 1, opacity: 0.95, duration: 0.34, ease: 'power2.inOut' },
        0.5,
      )
        .fromTo(
          rightInnerRef.current,
          { xPercent: 104, scaleX: 0.9, opacity: 0 },
          { xPercent: 0, scaleX: 1, opacity: 0.95, duration: 0.34, ease: 'power2.inOut' },
          0.5,
        )
        .fromTo(
          leftMainRef.current,
          { xPercent: -102, scaleX: 0.86 },
          { xPercent: 0, scaleX: 1, duration: 0.38, ease: 'power2.inOut' },
          0.54,
        )
        .fromTo(
          rightMainRef.current,
          { xPercent: 102, scaleX: 0.86 },
          { xPercent: 0, scaleX: 1, duration: 0.38, ease: 'power2.inOut' },
          0.54,
        )
        // Phase 86% -> 100%: Minimalist borderless "PUTAR ULANG DARI AWAL" prompt at bottom-center
        .fromTo(
          replayPromptRef.current,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.16, ease: 'power3.out' },
          0.86,
        );
    }, sectionRef);

    return () => ctx.revert();
  }, [lines.length]);

  return (
    <section
      ref={sectionRef}
      aria-label="Penutup dan Epilog XII E IPS"
      className="relative h-screen w-full overflow-hidden flex items-center justify-center select-none"
    >
      {/* Phase 1: Poetic Epilogue & Credits (Clean — zero room counter explanation) */}
      <div
        ref={epilogueRef}
        className="relative z-10 max-w-3xl mx-auto px-6 text-center flex flex-col items-center gap-4"
      >
        {lines.map((line, i) => (
          <p
            key={i}
            data-epilogue-line
            className="font-serif italic text-xl sm:text-2xl md:text-3xl text-[#F4EFEA]/92 leading-relaxed will-change-transform"
          >
            {line}
          </p>
        ))}

        <div data-epilogue-line className="pavilion-hairline w-40 sm:w-56 my-3" />

        <div data-epilogue-line className="flex flex-col items-center gap-1.5 will-change-transform">
          <p className="font-display text-xs sm:text-sm tracking-[0.38em] text-[#D6B98C] uppercase">
            {closing?.credits || 'XII E IPS — CLASS OF 2027'}
          </p>
          <p className="font-serif italic text-sm sm:text-base text-[#D6B98C]/80">
            “{closing?.closingQuote || 'Every ending is a quiet beginning'}”
          </p>
        </div>
      </div>

      {/* Phase 2: Closing Multi-Layered Opera Velvet Curtains */}
      <TheatricalCurtains
        leftMainRef={leftMainRef}
        rightMainRef={rightMainRef}
        leftInnerRef={leftInnerRef}
        rightInnerRef={rightInnerRef}
        zIndexClass="z-20"
      />

      {/* Phase 3: Borderless Minimalist Replay Prompt (Mirrors "SCROLL TO ENTER" — Zero Box/Table) */}
      <div
        ref={replayPromptRef}
        className="absolute bottom-7 left-1/2 -translate-x-1/2 z-30 opacity-0 will-change-transform"
      >
        <button
          type="button"
          onClick={onReplay}
          data-testid="replay-from-start"
          className="group min-h-[48px] px-6 py-2 flex flex-col items-center gap-2.5 bg-transparent border-0 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#D6B98C] focus-visible:outline-offset-4 rounded-sm"
        >
          <span className="scroll-thread-line w-[1px] h-8 bg-gradient-to-t from-[#D6B98C] to-transparent origin-bottom transition-transform duration-300 group-hover:-translate-y-1" />
          <span className="text-[10px] tracking-[0.44em] uppercase text-[#D6B98C]/90 group-hover:text-[#F4EFEA] transition-colors duration-300 whitespace-nowrap">
            PUTAR ULANG DARI AWAL
          </span>
        </button>
      </div>
    </section>
  );
}
