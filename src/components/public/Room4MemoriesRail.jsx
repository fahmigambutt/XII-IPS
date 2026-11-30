import React, { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import {
  ROOM_WINDOWS,
  applyStageEnvelope,
  rangeProgress,
} from '../../data/timelineConfig.js';
import PavilionModal from './PavilionModal.jsx';

export default function Room4MemoriesRail({
  memories = [],
  subscribeTimeline,
  scrollToProgress,
}) {
  const sectionRef = useRef(null);
  const lastFloatRef = useRef(0);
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
    if (!subscribeTimeline) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const win = ROOM_WINDOWS.room4;

    return subscribeTimeline((p) => {
      const { visible } = applyStageEnvelope(sectionRef.current, p, win, prefersReduced);
      if (!visible) return;

      const scrubT = rangeProgress(p, win.enterEnd, win.exitStart);
      const nextFloat = scrubT * Math.max(0, total - 1);
      if (Math.abs(nextFloat - lastFloatRef.current) > 0.002) {
        lastFloatRef.current = nextFloat;
        setFloatIndex(nextFloat);
      }
    });
  }, [subscribeTimeline, total]);

  const scrollToFrame = (idx) => {
    if (total <= 1) return;
    const win = ROOM_WINDOWS.room4;
    const clamped = Math.max(0, Math.min(total - 1, idx));
    const targetP = win.enterEnd + (clamped / (total - 1)) * (win.exitStart - win.enterEnd);
    scrollToProgress?.(targetP);
  };

  const handleSkip = () => {
    scrollToProgress?.(ROOM_WINDOWS.room5.focus);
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
      style={{ visibility: 'hidden', opacity: 0, pointerEvents: 'none' }}
      className="absolute inset-0 w-full h-full overflow-hidden flex flex-col justify-between py-6 sm:py-8 px-5 sm:px-8 select-none touch-pan-y will-change-[transform,opacity]"
    >
      {/* Header — Pure Floating Text (Zero Pill Box) */}
      <div className="z-20 flex items-center justify-between max-w-6xl w-full mx-auto pt-14 sm:pt-16 gap-4">
        <h2
          className="type-editorial-title uppercase text-[#F4EFEA]"
          style={{ fontSize: 'clamp(1.1rem, 0.85rem + 1.1vw, 1.75rem)' }}
        >
          JEJAK KEBERSAMAAN
        </h2>

        <button
          type="button"
          onClick={handleSkip}
          className="ghost-action min-h-[44px] py-2 text-[0.7rem] tracking-[0.26em] uppercase cursor-pointer"
        >
          <span>Lewati ↓</span>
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
              className={`absolute w-[90vw] max-w-[590px] rounded-2xl overflow-hidden bg-[#090406] border cursor-pointer transition-shadow duration-300 ${
                isCurrent
                  ? 'border-[#D6B98C]/75 shadow-[0_30px_90px_rgba(158,17,36,0.46),0_0_32px_rgba(214,185,140,0.12)]'
                  : 'border-white/10 brightness-50'
              }`}
            >
              {/* Top 35mm Sprocket Strip */}
              <div className="type-tabular px-3.5 py-1.5 bg-black/92 border-b border-[#D6B98C]/20 flex items-center justify-between text-[0.58rem] tracking-[0.26em] text-[#D6B98C]/80 uppercase">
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
                    <p className="type-editorial-title text-base sm:text-lg uppercase text-[#F4EFEA]">
                      {item.title}
                    </p>
                    <p className="type-tabular text-[0.68rem] text-[#D6B98C]/75 tracking-[0.24em] uppercase mt-1.5">
                      {item.date || 'DOKUMENTASI KELAS'}
                    </p>
                  </div>
                )}
              </div>

              <div className="film-sprockets bg-black/92" />
              <div className="px-4 py-2.5 bg-black/92 border-t border-[#D6B98C]/20 flex items-center justify-between gap-3">
                <span className="type-poetic italic text-base text-[#F4EFEA]/90 truncate">
                  {item.title}
                </span>
                <span className="type-tabular text-[0.65rem] text-[#D6B98C] shrink-0">
                  {String(idx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Active Frame Story & Gold-Filled Scrubber */}
      <div className="z-20 max-w-xl w-full mx-auto flex flex-col items-center text-center gap-2 pb-2">
        <div>
          <h3 className="type-editorial-title text-sm sm:text-base text-[#F4EFEA] tracking-wider">
            {activeItem?.title}
            {activeItem?.date ? (
              <span className="type-tabular text-[#D6B98C] text-xs ml-2">({activeItem.date})</span>
            ) : null}
          </h3>
          {activeItem?.description && (
            <p className="type-poetic text-sm sm:text-base text-[#F4EFEA]/75 max-w-[52ch] mt-0.5 line-clamp-2">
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
            <p className="text-sm sm:text-base text-[#F4EFEA]/85 leading-relaxed max-w-[60ch]">
              {zoomedMemory.description || 'Dokumentasi kebersamaan keluarga XII E IPS.'}
            </p>
          </div>
        )}
      </PavilionModal>
    </section>
  );
}
