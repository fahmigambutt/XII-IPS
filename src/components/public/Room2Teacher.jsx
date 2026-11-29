import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Sparkles } from 'lucide-react';
import { getMonogram } from '../../data/classData.js';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room2Teacher({ teacher }) {
  const sectionRef = useRef(null);
  const headerRef = useRef(null);
  const apertureRef = useRef(null);
  const monolithRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, lx: 50, ly: 35 });
  const [imgError, setImgError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [teacher?.photo]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      // Smooth 3D Architectural Portal Entrance scrubbed with scroll
      const enterTl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 86%',
          end: 'top 22%',
          scrub: 0.75,
        },
      });

      enterTl
        .fromTo(
          apertureRef.current,
          { scaleX: 0, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.4, ease: 'power3.out' },
          0,
        )
        .fromTo(
          headerRef.current,
          { y: 34, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' },
          0.08,
        )
        .fromTo(
          monolithRef.current,
          { y: 76, scale: 0.9, rotateX: 14, opacity: 0 },
          { y: 0, scale: 1, rotateX: 0, opacity: 1, duration: 0.65, ease: 'power3.out' },
          0.14,
        );

      // Smooth Spatial Exit into Room 3
      gsap.fromTo(
        monolithRef.current,
        { y: 0, scale: 1, opacity: 1 },
        {
          y: -44,
          scale: 0.94,
          opacity: 0.2,
          ease: 'power2.in',
          immediateRender: false,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'bottom 68%',
            end: 'bottom top',
            scrub: 0.75,
          },
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const handlePointerMove = (e) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = Math.max(-7, Math.min(7, (nx - 0.5) * 14));
    const rx = Math.max(-7, Math.min(7, (0.5 - ny) * 14));
    setTilt({ rx, ry, lx: nx * 100, ly: ny * 100 });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, lx: 50, ly: 35 });

  const name = teacher?.name || 'Perdini Adma Sari, S.Pd.';
  const role = teacher?.role || 'Wali Kelas XII E IPS';
  const quote =
    teacher?.quote ||
    'Jadilah generasi yang tidak hanya cerdas dalam berpikir, tetapi juga luas hatinya dalam melangkah.';
  const message = teacher?.message || quote;
  const hasPhoto = Boolean(teacher?.photo) && !imgError;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="room2-heading"
      style={{ perspective: '1300px' }}
      className="relative min-h-screen w-full py-28 px-4 flex flex-col items-center justify-center"
    >
      {/* Seamless Radial Stage Halo (fades to zero well inside bounds — zero cut-off line) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <div
          className="w-[82vw] max-w-[760px] aspect-square rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(214,185,140,0.09) 0%, rgba(158,17,36,0.16) 32%, rgba(92,7,17,0.06) 54%, transparent 72%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-col items-center text-center">
        <div ref={apertureRef} className="pavilion-hairline w-36 sm:w-52 mb-6 origin-center" />

        <div ref={headerRef} className="mb-11 will-change-transform">
          <h2
            id="room2-heading"
            className="font-display text-2xl sm:text-3xl md:text-4xl tracking-[0.16em] text-[#F4EFEA]"
          >
            SOSOK PEMBIMBING KAMI
          </h2>
        </div>

        {/* 3D Tilt Cartier Dark-Glass Monolith */}
        <div
          ref={monolithRef}
          style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
          className="w-full max-w-2xl will-change-transform"
        >
          <div
            onPointerMove={handlePointerMove}
            onPointerLeave={resetTilt}
            style={{
              transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
              transformStyle: 'preserve-3d',
            }}
            className="relative pavilion-glass rounded-2xl p-6 sm:p-8 md:p-10 border border-[#D6B98C]/35 shadow-[0_32px_95px_rgba(0,0,0,0.88),0_0_65px_rgba(92,7,17,0.32)] transition-transform duration-300 ease-out grid md:grid-cols-[240px_1fr] gap-7 items-center text-left"
          >
            {/* Inner Architectural Gold Hairline Bezel */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-xl border border-[#D6B98C]/12"
            />

            {/* Dynamic Specular Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-60"
              style={{
                background: `radial-gradient(circle at ${tilt.lx}% ${tilt.ly}%, rgba(214,185,140,0.15), transparent 58%)`,
              }}
            />

            {/* Portrait Frame */}
            <div className="relative w-[200px] sm:w-[230px] md:w-full aspect-[3/4] mx-auto rounded-xl overflow-hidden border border-[#D6B98C]/45 bg-gradient-to-b from-[#2a070d] via-[#120507] to-[#050304] shadow-inner">
              {hasPhoto ? (
                <img
                  src={teacher.photo}
                  alt={name}
                  fetchPriority="high"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center relative">
                  <div className="absolute inset-3 border border-[#D6B98C]/20 rounded-lg pointer-events-none" />
                  <span className="font-display text-5xl text-[#D6B98C]/80 tracking-[0.2em]">
                    {getMonogram(name)}
                  </span>
                  <span className="mt-3 text-[10px] tracking-[0.28em] uppercase text-[#D6B98C]/60">
                    WALI KELAS
                  </span>
                </div>
              )}
            </div>

            {/* Editorial Copy & Luxury Pill Trigger */}
            <div className="relative z-10 flex flex-col gap-4">
              <div>
                <span className="inline-block text-[10px] tracking-[0.32em] uppercase text-[#D6B98C] mb-1.5">
                  {role}
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-[#F4EFEA] tracking-wide">
                  {name}
                </h3>
              </div>

              <blockquote className="font-serif italic text-lg sm:text-xl text-[#F4EFEA]/90 leading-relaxed border-l border-[#D6B98C]/50 pl-4">
                “{quote}”
              </blockquote>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="pavilion-cta min-h-[44px] inline-flex items-center gap-3 px-5 py-2.5 rounded-full text-xs tracking-[0.22em] uppercase text-[#F4EFEA] cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D6B98C] shadow-[0_0_8px_#D6B98C]" />
                  <span>Lihat Pesan Wali Kelas</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#D6B98C]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PavilionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        subtitle={role}
        title={name}
        maxWidthClass="max-w-xl"
      >
        <div className="flex flex-col gap-4">
          <blockquote className="font-serif italic text-lg text-[#D6B98C] border-l border-[#D6B98C]/50 pl-4">
            “{quote}”
          </blockquote>
          <p className="text-sm sm:text-base text-[#F4EFEA]/85 leading-relaxed whitespace-pre-line">
            {message}
          </p>
        </div>
      </PavilionModal>
    </section>
  );
}
