import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { getMonogram } from '../../data/classData.js';
import { ROOM_WINDOWS, applyStageEnvelope } from '../../data/timelineConfig.js';
import PavilionModal from './PavilionModal.jsx';

export default function Room2Teacher({ teacher, subscribeTimeline }) {
  const sectionRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, lx: 50, ly: 35 });
  const [imgError, setImgError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [teacher?.photo]);

  useEffect(() => {
    if (!subscribeTimeline) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return subscribeTimeline((p) => {
      applyStageEnvelope(sectionRef.current, p, ROOM_WINDOWS.room2, prefersReduced);
    });
  }, [subscribeTimeline]);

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
      style={{ visibility: 'hidden', opacity: 0, pointerEvents: 'none' }}
      className="absolute inset-0 w-full h-full px-5 sm:px-8 flex flex-col items-center justify-center will-change-[transform,opacity]"
    >
      <div className="relative z-10 max-w-4xl w-full mx-auto flex flex-col items-center">
        {/* Pure Floating Editorial Title (Zero Boxes) */}
        <h2
          id="room2-heading"
          className="type-editorial-title uppercase text-[#F4EFEA] text-center mb-10 sm:mb-14"
          style={{ fontSize: 'clamp(1.45rem, 1rem + 1.8vw, 2.5rem)' }}
        >
          SOSOK PEMBIMBING KAMI
        </h2>

        {/* Frameless Deep-Space Editorial Split: Floating 3D Portrait + Pure Typography */}
        <div
          style={{ perspective: '1200px' }}
          className="w-full max-w-3xl grid md:grid-cols-[230px_1fr] gap-8 sm:gap-12 items-center"
        >
          {/* Floating 3D Portrait Frame */}
          <div
            onPointerMove={handlePointerMove}
            onPointerLeave={resetTilt}
            style={{
              transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
              transformStyle: 'preserve-3d',
            }}
            className="relative w-[185px] sm:w-[215px] md:w-full aspect-[3/4] mx-auto rounded-2xl overflow-hidden border border-[#D6B98C]/40 bg-gradient-to-b from-[#2a070d] via-[#120507] to-[#050304] shadow-[0_28px_80px_rgba(0,0,0,0.9),0_0_50px_rgba(158,17,36,0.28)] transition-transform duration-300 ease-out"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 opacity-55"
              style={{
                background: `radial-gradient(circle at ${tilt.lx}% ${tilt.ly}%, rgba(214,185,140,0.2), transparent 58%)`,
              }}
            />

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
                <div className="absolute inset-3 border border-[#D6B98C]/18 rounded-xl pointer-events-none" />
                <span className="type-monument text-5xl text-[#D6B98C]/85 tracking-[0.2em]">
                  {getMonogram(name)}
                </span>
                <span className="mt-3 text-[0.62rem] tracking-[0.32em] uppercase text-[#D6B98C]/60">
                  WALI KELAS
                </span>
              </div>
            )}
          </div>

          {/* Pure Floating Editorial Copy & Borderless Action (Zero Outer Box, Zero Pill Button) */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left gap-4">
            <div>
              <span className="block text-[0.68rem] tracking-[0.36em] uppercase text-[#D6B98C]/90 mb-2">
                {role}
              </span>
              <h3
                className="type-editorial-title text-[#F4EFEA] tracking-[0.06em]"
                style={{ fontSize: 'clamp(1.5rem, 1.15rem + 1.2vw, 2.25rem)' }}
              >
                {name}
              </h3>
            </div>

            <div className="pavilion-hairline w-28 md:origin-left" />

            <blockquote
              className="type-poetic italic text-[#F4EFEA]/90 max-w-[44ch]"
              style={{ fontSize: 'clamp(1.12rem, 1rem + 0.55vw, 1.45rem)' }}
            >
              “{quote}”
            </blockquote>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="ghost-action min-h-[44px] py-2 text-xs tracking-[0.28em] uppercase cursor-pointer"
              >
                <span>Lihat Pesan Wali Kelas</span>
                <ArrowUpRight className="w-4 h-4 text-[#D6B98C]" />
              </button>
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
          <blockquote className="type-poetic italic text-xl text-[#D6B98C] border-l border-[#D6B98C]/45 pl-4">
            “{quote}”
          </blockquote>
          <p className="text-sm sm:text-base text-[#F4EFEA]/85 leading-relaxed whitespace-pre-line max-w-[60ch]">
            {message}
          </p>
        </div>
      </PavilionModal>
    </section>
  );
}
