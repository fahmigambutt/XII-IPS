import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export default function Room6Closing({ closing, classNameTitle = 'XII E IPS', onReplay, onEnterRoom }) {
  const sectionRef = useRef(null);
  const epilogueRef = useRef(null);
  const leftCurtainRef = useRef(null);
  const rightCurtainRef = useRef(null);
  const finalEmblemRef = useRef(null);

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
          end: '+=165%',
          pin: true,
          scrub: prefersReduced ? false : 0.55,
          anticipatePin: 1,
          onEnter: () => onEnterRoom?.(6),
          onEnterBack: () => onEnterRoom?.(6),
        },
      });

      // Phase 0% -> 55%: Line-by-line cinematic focus reveal
      tl.fromTo(
        lineEls,
        { opacity: 0, y: 20, filter: 'blur(8px)' },
        {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          stagger: 0.1,
          duration: 0.35,
          ease: 'power2.out',
        },
        0.04,
      );

      // Phase 55% -> 100%: Crimson Velvet Curtains close back in from left & right
      tl.fromTo(
        leftCurtainRef.current,
        { xPercent: -104, skewX: -3 },
        { xPercent: 0, skewX: 0, duration: 0.38, ease: 'power2.inOut' },
        0.55,
      )
        .fromTo(
          rightCurtainRef.current,
          { xPercent: 104, skewX: 3 },
          { xPercent: 0, skewX: 0, duration: 0.38, ease: 'power2.inOut' },
          0.55,
        )
        .fromTo(
          finalEmblemRef.current,
          { opacity: 0, scale: 0.92, y: 14 },
          { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: 'power3.out' },
          0.84,
        );
    }, sectionRef);

    return () => ctx.revert();
  }, [lines.length, onEnterRoom]);

  return (
    <section
      ref={sectionRef}
      aria-label="Penutup dan Epilog XII E IPS"
      className="relative h-screen w-full overflow-hidden flex items-center justify-center select-none"
    >
      {/* Phase 1: Poetic Epilogue & Credits */}
      <div
        ref={epilogueRef}
        className="relative z-10 max-w-3xl mx-auto px-6 text-center flex flex-col items-center gap-4"
      >
        <p className="text-[11px] tracking-[0.38em] uppercase text-[#D6B98C] mb-2">
          06 / 06 — THE FINAL CURTAIN
        </p>

        {lines.map((line, i) => (
          <p
            key={i}
            data-epilogue-line
            className="font-serif italic text-xl sm:text-2xl md:text-3xl text-[#F4EFEA]/92 leading-relaxed"
          >
            {line}
          </p>
        ))}

        <div data-epilogue-line className="pt-6 mt-2 border-t border-[#D6B98C]/25">
          <p className="font-display text-xs sm:text-sm tracking-[0.38em] text-[#D6B98C] uppercase">
            {closing?.credits || 'XII E IPS — CLASS OF 2027'}
          </p>
        </div>
      </div>

      {/* Phase 2: Closing Crimson Velvet Curtains */}
      <div
        ref={leftCurtainRef}
        aria-hidden="true"
        className="velvet-curtain-left absolute inset-y-0 left-0 w-[50.5%] z-20 pointer-events-none"
      />
      <div
        ref={rightCurtainRef}
        aria-hidden="true"
        className="velvet-curtain-right absolute inset-y-0 right-0 w-[50.5%] z-20 pointer-events-none"
      />

      {/* Final Emblem Over Closed Curtains */}
      <div
        ref={finalEmblemRef}
        className="absolute inset-0 z-30 flex flex-col items-center justify-center text-center px-6 opacity-0 pointer-events-none"
      >
        <div className="pointer-events-auto flex flex-col items-center gap-4 pavilion-glass px-8 py-9 rounded-2xl border border-[#D6B98C]/40 shadow-[0_25px_80px_rgba(0,0,0,0.9)]">
          <div className="w-12 h-12 rounded-full border border-[#D6B98C]/60 grid place-items-center font-display text-xs tracking-widest text-[#D6B98C]">
            XII
          </div>
          <h2 className="font-display text-2xl sm:text-3xl tracking-[0.26em] text-[#F4EFEA]">
            {classNameTitle}
          </h2>
          <p className="font-serif italic text-base sm:text-lg text-[#D6B98C]">
            “{closing?.closingQuote || 'Every ending is a quiet beginning'}”
          </p>
          <button
            type="button"
            onClick={onReplay}
            className="mt-2 inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#D6B98C]/65 bg-[#5C0711]/60 hover:bg-[#9E1124]/70 text-xs tracking-[0.24em] uppercase text-[#F4EFEA] transition cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#D6B98C]" />
            <span>Putar Ulang dari Awal ↑</span>
          </button>
        </div>
      </div>
    </section>
  );
}
