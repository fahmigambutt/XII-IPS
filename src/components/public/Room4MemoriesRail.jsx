import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Film } from 'lucide-react';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room4MemoriesRail({ memories = [], scrollToY, onEnterRoom }) {
  const sectionRef = useRef(null);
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

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      triggerRef.current = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: `+=${Math.max(1, total) * 520}`,
        pin: true,
        scrub: 0.65,
        anticipatePin: 1,
        onEnter: () => onEnterRoom?.(4),
        onEnterBack: () => onEnterRoom?.(4),
        onUpdate: (self) => {
          setFloatIndex(self.progress * Math.max(0, total - 1));
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [total, onEnterRoom]);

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
      className="relative h-screen w-full overflow-hidden flex flex-col justify-between py-6 sm:py-8 px-4 select-none touch-pan-y"
    >
      {/* Header */}
      <div className="z-20 flex items-center justify-between max-w-6xl w-full mx-auto pt-12 sm:pt-14 gap-3">
        <div>
          <p className="text-[10px] sm:text-[11px] tracking-[0.35em] text-[#D6B98C] uppercase">
            04 / 06 — THE DIAGONAL FILM RAIL
          </p>
          <h2 className="font-display text-lg sm:text-2xl text-[#F4EFEA] tracking-[0.14em]">
            JEJAK KEBERSAMAAN
          </h2>
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[38px] text-[11px] tracking-[0.2em] uppercase text-[#D6B98C]/90 hover:text-[#F4EFEA] border border-[#D6B98C]/30 bg-black/40 px-3.5 py-1.5 rounded-full backdrop-blur-md transition cursor-pointer"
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
          const translateY = offset * (isMobile ? 44 : 65);
          const translateZ = -offset * 380;
          const rotateY = -offset * 18;
          const opacity =
            offset < -0.9 || offset > 2.2
              ? 0
              : Math.max(0, 1 - Math.abs(offset) * 0.45);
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
              className={`absolute w-[90vw] max-w-[580px] rounded-xl overflow-hidden bg-[#0b0608] border cursor-pointer transition-shadow duration-300 ${
                isCurrent
                  ? 'border-[#D6B98C]/80 shadow-[0_28px_85px_rgba(158,17,36,0.48)]'
                  : 'border-white/10 brightness-50'
              }`}
            >
              {/* Top 35mm Sprocket Strip */}
              <div className="px-3 py-1.5 bg-black/90 border-b border-[#D6B98C]/20 flex items-center justify-between text-[9px] tracking-[0.28em] text-[#D6B98C]/80 uppercase">
                <span>{item.code || `FRAME ${String(idx + 1).padStart(2, '0')} // ${item.date || 'ARCHIVE'}`}</span>
                <span>35MM KODAK VISION · XII E IPS</span>
              </div>
              <div className="film-sprockets bg-black/90" />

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
                    <div className="absolute inset-4 border border-dashed border-[#D6B98C]/20 rounded pointer-events-none" />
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

              <div className="film-sprockets bg-black/90" />
              <div className="px-4 py-2.5 bg-black/90 border-t border-[#D6B98C]/20 flex items-center justify-between gap-3">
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

      {/* Active Frame Story & Scrubber */}
      <div className="z-20 max-w-xl w-full mx-auto flex flex-col items-center text-center gap-2 pb-2">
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
            aria-label="Geser frame foto kenangan"
            onChange={(e) => scrollToFrame(Number(e.target.value))}
            className="pavilion-scrubber w-full cursor-pointer mt-1"
          />
        )}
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
