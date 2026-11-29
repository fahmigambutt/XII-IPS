import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Sparkles } from 'lucide-react';
import { getMonogram } from '../../data/classData.js';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room2Teacher({ teacher, onEnterRoom }) {
  const sectionRef = useRef(null);
  const monolithRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, lx: 50, ly: 35 });
  const [imgError, setImgError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [teacher?.photo]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => onEnterRoom?.(2),
        onEnterBack: () => onEnterRoom?.(2),
      });

      gsap.fromTo(
        monolithRef.current,
        { y: 48, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 72%',
            once: true,
          },
        },
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [onEnterRoom]);

  const handlePointerMove = (e) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = Math.max(-8, Math.min(8, (nx - 0.5) * 16));
    const rx = Math.max(-8, Math.min(8, (0.5 - ny) * 16));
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
      className="relative min-h-screen w-full py-24 px-4 flex flex-col items-center justify-center overflow-hidden"
    >
      {/* Overhead Theatrical Spotlight Cone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] max-w-[95vw] h-[640px] opacity-65"
        style={{
          background:
            'conic-gradient(from 162deg at 50% 0%, transparent 0deg, rgba(214,185,140,0.16) 18deg, rgba(158,17,36,0.22) 36deg, transparent 54deg)',
          filter: 'blur(26px)',
        }}
      />

      <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-col items-center text-center">
        <p className="text-[11px] tracking-[0.38em] uppercase text-[#D6B98C] mb-2">
          02 / 06 — THE ALCOVE OF HONOR
        </p>
        <h2 id="room2-heading" className="font-display text-2xl sm:text-3xl md:text-4xl tracking-[0.14em] text-[#F4EFEA] mb-10">
          SOSOK PEMBIMBING KAMI
        </h2>

        {/* 3D Tilt Dark-Glass Monolith */}
        <div
          ref={monolithRef}
          style={{ perspective: '1200px' }}
          className="w-full max-w-2xl"
        >
          <div
            onPointerMove={handlePointerMove}
            onPointerLeave={resetTilt}
            style={{
              transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
              transformStyle: 'preserve-3d',
            }}
            className="relative pavilion-glass rounded-2xl p-6 sm:p-8 md:p-10 border border-[#D6B98C]/35 shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_60px_rgba(92,7,17,0.35)] transition-transform duration-200 ease-out grid md:grid-cols-[240px_1fr] gap-7 items-center text-left"
          >
            {/* Dynamic Specular Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl opacity-60"
              style={{
                background: `radial-gradient(circle at ${tilt.lx}% ${tilt.ly}%, rgba(214,185,140,0.14), transparent 58%)`,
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
                  className="w-full h-full object-cover"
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

            {/* Editorial Copy & Pulsing Hotspot */}
            <div className="relative z-10 flex flex-col gap-4">
              <div>
                <span className="inline-block text-[10px] tracking-[0.32em] uppercase text-[#D6B98C] mb-1.5">
                  {role}
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-[#F4EFEA] tracking-wide">
                  {name}
                </h3>
              </div>

              <blockquote className="font-serif italic text-lg sm:text-xl text-[#F4EFEA]/90 leading-relaxed border-l-2 border-[#D6B98C]/50 pl-4">
                “{quote}”
              </blockquote>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="group inline-flex items-center gap-3 px-5 py-2.5 rounded-full border border-[#D6B98C]/55 bg-[#5C0711]/45 hover:bg-[#9E1124]/55 text-xs tracking-[0.22em] uppercase text-[#F4EFEA] transition cursor-pointer"
                >
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D6B98C] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#D6B98C]" />
                  </span>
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
          <blockquote className="font-serif italic text-lg text-[#D6B98C] border-l-2 border-[#D6B98C]/50 pl-4">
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
