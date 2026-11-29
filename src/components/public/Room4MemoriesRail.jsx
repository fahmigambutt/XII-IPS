import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Film } from 'lucide-react';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room4MemoriesRail({ memories = [], scrollToY }) {
  const sectionRef = useRef(null);
  const shutterStageRef = useRef(null);
  const triggerRef = useRef(null);
  const [floatIndex, setFloatIndex] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );
  const [brokenMap, setBrokenMap] = useState({});
  const [zoomedMemory, setZoomedMemory] = useState(null);
  const touchStartX = useRef(0);

  const items = memories.length
    ? memories
    : [
        {
          id: 'fallback-frame',
          code: 'FRAME 01 // ARCHIVE',
          title: 'Dokumentasi Kebersamaan XII E IPS',
          date: '2027',
          description: 'Unggah foto kenangan bersama melalui Panel Admin (/admin).',
          photo: '',
        },
      ];

  const total = items.length;
  const activeIndex = Math.max(0, Math.min(total - 1, Math.round(floatIndex)));
  const activeItem = items[activeIndex] || items[0];
  const scrubberPct = `${((activeIndex / Math.max(1, total - 1)) * 100).toFixed(1)}%`;

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      // Anamorphic Cinema Shutter Aperture Reveal into Room 4
      if (!prefersReduced && shutterStageRef.current) {
        gsap.fromTo(
          shutterStageRef.current,
          {
            clipPath: 'inset(14% 7% 14% 7% round 24px)',
            scale: 0.93,
            opacity: 0.15,
          },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            scale: 1,
            opacity: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 86%',
              end: 'top 6%',
              scrub: 0.75,
            },
          },
        );
      }

      triggerRef.current = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: `+=${Math.max(1, total) * 520}`,
        pin: true,
        scrub: prefersReduced ? false : 0.85,
        anticipatePin: 1,
        onUpdate: (self) => {
          setFloatIndex(self.progress * Math.max(0, total - 1));
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [total]);

  const scrollToFrame = (idx) => {
    const st = triggerRef.current;
    if (!st || total <= 1) return;
    const clamped = Math.max(0, Math.min(total - 1, idx));
    const y = st.start + (clamped / (total - 1)) * (st.end - st.start);
    if (scrollToY) scrollToY(y);
    else window.scrollTo({ top: y, behavior: 'smooth' });
  };

  const handleSkip = () => {
    const st = triggerRef.current;
    if (!st) return;
    const afterPin = st.end + window.innerHeight;
    if (scrollToY) scrollToY(afterPin);
    else window.scrollTo({ top: afterPin, behavior: 'smooth' });
  };

  const isMobile = viewportWidth < 768;

  return (
    <section
      ref={sectionRef}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const diff = touchStartX.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 45) scrollToFrame(activeIndex + (diff > 0 ? 1 : -1));
      }}
      aria-label="Galeri Foto Kenangan 35mm"
      className="relative h-screen w-full overflow-hidden select-none touch-pan-y"
    >
      <div
        ref={shutterStageRef}
        className="w-full h-full flex flex-col justify-between py-6 sm:py-8 px-4 will-change-transform"
      >
        {/* Header (Clean — zero room counter explanation) */}
        <div className="z-20 flex items-center justify-between max-w-6xl w-full mx-auto pt-14 sm:pt-16 gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl text-[#F4EFEA] tracking-[0.16em]">
              JEJAK KEBERSAMAAN
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="pavilion-pill min-h-[40px] text-[11px] tracking-[0.2em] uppercase text-[#D6B98C] hover:text-[#F4EFEA] px-4 py-1.5 rounded-full cursor-pointer"
          >
            Lewati ↓
          </button>
        </div>

        {/* 3D Diagonal 35mm Cinema Film Stage */}
        <div
          className="relative flex-1 w-full flex items-center justify-center"
          style={{ perspective: '1400px', transformStyle: 'preserve-3d' }}
        >
          {items.map((item, idx) => {
            const offset = idx - floatIndex;
            if (offset < -1.05 || offset > 2.35) return null;

            const translateX = offset * (isMobile ? 270 : 480);
            const translateY = offset * (isMobile ? 42 : 62);
            const translateZ = -offset * 380;
            const rotateY = -offset * 18;
            const opacity =
              offset < -0.9 || offset > 2.2
                ? 0
                : Math.max(0, 1 - Math.abs(offset) * 0.44);
            const isCurrent = Math.abs(offset) < 0.45;
            const hasPhoto = Boolean(item.photo) && !brokenMap[item.id];

            return (
              <article
                key={item.id}
                onClick={() => (isCurrent ? setZoomedMemory(item) : scrollToFrame(idx))}
                style={{
                  transform: `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg)`,
                  opacity,
                  zIndex: Math.round(40 - Math.abs(offset) * 10),
                  willChange: 'transform, opacity',
                }}
                className={`absolute w-[90vw] max-w-[590px] rounded-2xl overflow-hidden bg-[#0b0608] border cursor-pointer transition-shadow duration-300 ${
                  isCurrent
                    ? 'border-[#D6B98C]/80 shadow-[0_30px_90px_rgba(158,17,36,0.48),0_0_32px_rgba(214,185,140,0.12)]'
                    : 'border-white/10 brightness-50'
                }`}
              >
                {/* Top 35mm Sprocket Strip */}
                <div className="px-3.5 py-1.5 bg-black/92 border-b border-[#D6B98C]/20 flex items-center justify-between text-[9px] tracking-[0.28em] text-[#D6B98C]/80 uppercase">
                  <span>
                    {item.code || `FRAME ${String(idx + 1).padStart(2, '0')} // ${item.date || 'ARCHIVE'}`}
                  </span>
                  <span>35MM KODAK VISION · XII E IPS</span>
                </div>
                <div className="film-sprockets bg-black/92" />

                {/* Aspect 16:10 Landscape Viewport */}
                <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-[#2a070d] via-[#0e0608] to-[#050304] overflow-hidden">
                  {hasPhoto ? (
                    <img
                      src={item.photo}
                      alt={item.title}
                      loading="lazy"
                      onError={() => setBrokenMap((prev) => ({ ...prev, [item.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative">
                      <div className="absolute inset-4 border border-dashed border-[#D6B98C]/20 rounded-lg pointer-events-none" />
                      <Film className="w-8 h-8 text-[#D6B98C]/55 mb-3" />
                      <p className="font-display text-base sm:text-lg tracking-[0.18em] text-[#F4EFEA]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#D6B98C]/75 tracking-[0.2em] uppercase mt-1">
                        {item.date || 'DOKUMENTASI KELAS'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="film-sprockets bg-black/92" />
                <div className="px-4 py-2.5 bg-black/92 border-t border-[#D6B98C]/20 flex items-center justify-between gap-3">
                  <span className="font-serif italic text-sm text-[#F4EFEA]/85 truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] font-mono text-[#D6B98C] shrink-0">
                    {String(idx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Active Frame Story & Gold-Filled Scrubber */}
        <div className="z-20 max-w-xl w-full mx-auto flex flex-col items-center text-center gap-2.5 pb-2">
          <div>
            <h3 className="font-display text-sm sm:text-base text-[#F4EFEA] tracking-wider">
              {activeItem?.title}
              {activeItem?.date ? (
                <span className="text-[#D6B98C] text-xs ml-2">({activeItem.date})</span>
              ) : null}
            </h3>
            {activeItem?.description && (
              <p className="text-xs sm:text-sm text-[#F4EFEA]/70 max-w-lg mt-0.5 line-clamp-2">
                {activeItem.description}
              </p>
            )}
          </div>

          {total > 1 && (
            <input
              type="range"
              min={0}
              max={total - 1}
              step={1}
              value={activeIndex}
              style={{ '--scrubber-pct': scrubberPct }}
              aria-label="Geser frame foto kenangan"
              onChange={(e) => scrollToFrame(Number(e.target.value))}
              className="pavilion-scrubber w-full cursor-pointer mt-1"
            />
          )}
        </div>
      </div>

      <PavilionModal
        open={Boolean(zoomedMemory)}
        onClose={() => setZoomedMemory(null)}
        subtitle={zoomedMemory?.code || zoomedMemory?.date || 'FRAME KENANGAN'}
        title={zoomedMemory?.title || ''}
        maxWidthClass="max-w-2xl"
      >
        {zoomedMemory && (
          <div className="flex flex-col gap-4">
            {zoomedMemory.photo && !brokenMap[zoomedMemory.id] && (
              <img
                src={zoomedMemory.photo}
                alt={zoomedMemory.title}
                className="w-full max-h-[60dvh] object-contain rounded-lg border border-[#D6B98C]/25 bg-black"
              />
            )}
            <p className="text-sm sm:text-base text-[#F4EFEA]/85 leading-relaxed">
              {zoomedMemory.description || 'Dokumentasi kebersamaan keluarga XII E IPS.'}
            </p>
          </div>
        )}
      </PavilionModal>
    </section>
  );
}
