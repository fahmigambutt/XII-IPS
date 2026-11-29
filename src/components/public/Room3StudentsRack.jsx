import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Instagram, Search, User } from 'lucide-react';
import { getMonogram } from '../../data/classData.js';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

export default function Room3StudentsRack({ students = [], scrollToY }) {
  const sectionRef = useRef(null);
  const stageEntranceRef = useRef(null);
  const triggerRef = useRef(null);
  const [floatIndex, setFloatIndex] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );
  const [brokenPhotos, setBrokenPhotos] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  const total = students.length || 32;
  const activeIndex = Math.max(0, Math.min(total - 1, Math.round(floatIndex)));
  const currentStudent = students[activeIndex] || students[0];
  const scrubberPct = `${((activeIndex / Math.max(1, total - 1)) * 100).toFixed(1)}%`;

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      // Smooth 3D Stage Entrance as Room 3 approaches pin
      if (!prefersReduced && stageEntranceRef.current) {
        gsap.fromTo(
          stageEntranceRef.current,
          { scale: 0.9, y: 60, rotateX: 12, opacity: 0 },
          {
            scale: 1,
            y: 0,
            rotateX: 0,
            opacity: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 88%',
              end: 'top 10%',
              scrub: 0.75,
            },
          },
        );
      }

      triggerRef.current = ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top top',
        end: `+=${total * 165}`,
        pin: true,
        scrub: prefersReduced ? false : 0.85,
        anticipatePin: 1,
        onUpdate: (self) => {
          setFloatIndex(self.progress * (total - 1));
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [total]);

  const scrollToStudent = (targetIdx) => {
    const st = triggerRef.current;
    if (!st) return;
    const clamped = Math.max(0, Math.min(total - 1, targetIdx));
    const targetScroll = st.start + (clamped / Math.max(1, total - 1)) * (st.end - st.start);
    if (scrollToY) scrollToY(targetScroll);
    else window.scrollTo({ top: targetScroll, behavior: 'smooth' });
  };

  const handleSkipRoom = () => {
    const st = triggerRef.current;
    if (!st) return;
    const afterPin = st.end + window.innerHeight;
    if (scrollToY) scrollToY(afterPin);
    else window.scrollTo({ top: afterPin, behavior: 'smooth' });
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    const dx = touchStartX.current - e.changedTouches[0].clientX;
    const dy = Math.abs(touchStartY.current - e.changedTouches[0].clientY);
    if (Math.abs(dx) > 42 && Math.abs(dx) > dy) {
      scrollToStudent(activeIndex + (dx > 0 ? 1 : -1));
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.nickname || '').toLowerCase().includes(q) ||
        String(s.number || '').includes(q),
    );
  }, [students, searchQuery]);

  const isMobile = viewportWidth < 768;
  const xSpacing = isMobile ? 168 : 275;

  return (
    <section
      ref={sectionRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Galeri 32 Anggota Kelas XII E IPS"
      style={{ perspective: '1400px' }}
      className="relative h-screen w-full overflow-hidden select-none touch-pan-y"
    >
      <div
        ref={stageEntranceRef}
        className="w-full h-full flex flex-col justify-between py-6 sm:py-8 px-4 will-change-transform"
      >
        {/* Top Room Header (Clean — zero room counter explanation) */}
        <div className="z-20 flex items-center justify-between max-w-6xl w-full mx-auto pt-14 sm:pt-16 gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-2xl text-[#F4EFEA] tracking-[0.16em]">
              KELUARGA XII E IPS
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="pavilion-pill min-h-[40px] inline-flex items-center gap-2 text-[11px] tracking-[0.2em] uppercase text-[#F4EFEA] px-4 py-1.5 rounded-full cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#D6B98C]" />
              <span className="hidden sm:inline">Cari Nama</span>
            </button>

            <button
              type="button"
              onClick={handleSkipRoom}
              className="pavilion-pill min-h-[40px] text-[11px] tracking-[0.2em] uppercase text-[#D6B98C] hover:text-[#F4EFEA] px-4 py-1.5 rounded-full cursor-pointer"
            >
              Lewati ke Kenangan ↓
            </button>
          </div>
        </div>

        {/* 3D Curved Boutique Rack Stage (DOM Virtualized: <= 7 cards at any time) */}
        <div
          className="relative flex-1 w-full flex items-center justify-center my-2"
          style={{ perspective: '1350px', transformStyle: 'preserve-3d' }}
        >
          {students.map((student, idx) => {
            const offset = idx - floatIndex;
            if (Math.abs(offset) > 3.2) return null;

            const absOffset = Math.abs(offset);
            const translateX = offset * xSpacing;
            const translateZ = 145 - absOffset * 215;
            const rotateY = Math.max(-46, Math.min(46, -offset * 27));
            const scale = Math.max(0.7, 1 - absOffset * 0.115);
            const opacity = Math.max(0, 1 - absOffset * 0.29);
            const zIndex = Math.round(50 - absOffset * 10);
            const isCurrent = absOffset < 0.45;
            const hasPhoto = Boolean(student.photo) && !brokenPhotos[student.id];

            return (
              <article
                key={student.id}
                onClick={() => (isCurrent ? setSelectedStudent(student) : scrollToStudent(idx))}
                style={{
                  transform: `translate3d(${translateX.toFixed(1)}px, 0px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
                  opacity,
                  zIndex,
                  willChange: 'transform, opacity',
                }}
                data-student-card={student.id}
                className={`absolute w-[225px] h-[320px] sm:w-[258px] sm:h-[368px] md:w-[292px] md:h-[414px] rounded-2xl overflow-hidden cursor-pointer border transition-shadow duration-300 ${
                  isCurrent
                    ? 'border-[#D6B98C]/85 shadow-[0_28px_85px_rgba(158,17,36,0.52),0_0_30px_rgba(214,185,140,0.14)]'
                    : 'border-white/10 brightness-50'
                }`}
              >
                {hasPhoto ? (
                  <img
                    src={student.photo}
                    alt={student.name}
                    loading="lazy"
                    onError={() => setBrokenPhotos((prev) => ({ ...prev, [student.id]: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-b from-[#2b070e] via-[#120407] to-[#050304] flex flex-col items-center justify-center relative">
                    <div className="absolute inset-3 border border-[#D6B98C]/22 rounded-xl pointer-events-none" />
                    <span className="font-display text-5xl text-[#D6B98C]/80 tracking-[0.2em]">
                      {getMonogram(student.name)}
                    </span>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/72 to-transparent p-4">
                  <p className="text-[10px] tracking-[0.3em] text-[#D6B98C]">
                    NO. {String(idx + 1).padStart(2, '0')} / {total}
                  </p>
                  <h3 className="font-display text-xs sm:text-sm md:text-base text-[#F4EFEA] truncate mt-0.5 tracking-wider">
                    {student.name}
                  </h3>
                  {student.nickname && (
                    <p className="text-[11px] text-[#F4EFEA]/70 truncate">“{student.nickname}”</p>
                  )}
                  {isCurrent && (
                    <span className="inline-block mt-2 text-[10px] tracking-[0.25em] uppercase text-[#D6B98C] border-b border-[#D6B98C]/50 pb-0.5">
                      Ketuk untuk Detail
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom Controls: Counter, Gold-Filled Scrubber, Detail */}
        <div className="z-20 max-w-xl w-full mx-auto flex flex-col items-center gap-3 pb-2">
          <div className="flex items-center justify-between w-full text-xs text-[#D6B98C] tracking-[0.2em] gap-3">
            <span className="shrink-0 font-mono">
              {String(activeIndex + 1).padStart(2, '0')} / {total}
            </span>
            <span className="text-[#F4EFEA] font-medium truncate text-center">
              {currentStudent?.name}
            </span>
            <button
              type="button"
              onClick={() => currentStudent && setSelectedStudent(currentStudent)}
              className="pavilion-pill shrink-0 inline-flex items-center gap-1.5 text-[10px] tracking-[0.24em] uppercase text-[#D6B98C] px-3 py-1.5 rounded-full cursor-pointer"
            >
              <User className="w-3 h-3" />
              <span>Detail</span>
            </button>
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0, total - 1)}
            step={1}
            value={activeIndex}
            style={{ '--scrubber-pct': scrubberPct }}
            aria-label="Geser urutan 32 anggota kelas"
            onChange={(e) => scrollToStudent(Number(e.target.value))}
            className="pavilion-scrubber w-full cursor-pointer"
          />
        </div>
      </div>

      {/* Student Detail Modal */}
      <PavilionModal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        subtitle={selectedStudent ? `ANGGOTA NO. ${selectedStudent.number} / ${total}` : ''}
        title={selectedStudent?.name || ''}
      >
        {selectedStudent && (
          <div className="grid sm:grid-cols-[150px_1fr] gap-5 items-start">
            <div className="w-[140px] sm:w-full aspect-[3/4] mx-auto rounded-lg overflow-hidden border border-[#D6B98C]/35 bg-gradient-to-b from-[#2a070d] to-[#050304] flex items-center justify-center">
              {selectedStudent.photo && !brokenPhotos[selectedStudent.id] ? (
                <img
                  src={selectedStudent.photo}
                  alt={selectedStudent.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-4xl text-[#D6B98C]/80 tracking-widest">
                  {getMonogram(selectedStudent.name)}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-3 text-sm">
              {selectedStudent.nickname && (
                <div>
                  <span className="text-[10px] tracking-[0.28em] uppercase text-[#D6B98C] block">
                    Sapaan / Julukan
                  </span>
                  <p className="text-[#F4EFEA]">{selectedStudent.nickname}</p>
                </div>
              )}

              {selectedStudent.hobby && (
                <div>
                  <span className="text-[10px] tracking-[0.28em] uppercase text-[#D6B98C] block">
                    Minat & Hobi
                  </span>
                  <p className="text-[#F4EFEA]/85">{selectedStudent.hobby}</p>
                </div>
              )}

              <div>
                <span className="text-[10px] tracking-[0.28em] uppercase text-[#D6B98C] block">
                  Pesan / Kutipan
                </span>
                <p className="font-serif italic text-base text-[#F4EFEA]/90 mt-0.5">
                  {selectedStudent.quote
                    ? `“${selectedStudent.quote}”`
                    : 'Anggota resmi keluarga besar XII E IPS.'}
                </p>
              </div>

              {selectedStudent.instagram && (
                <a
                  href={`https://instagram.com/${selectedStudent.instagram.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-2 text-xs tracking-[0.2em] text-[#D6B98C] hover:text-[#F4EFEA] transition w-fit"
                >
                  <Instagram className="w-4 h-4" />
                  <span>@{selectedStudent.instagram.replace(/^@/, '')}</span>
                </a>
              )}
            </div>
          </div>
        )}
      </PavilionModal>

      {/* Quick Search Jump Modal */}
      <PavilionModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        subtitle="LONCAT CEPAT 01 — 32"
        title="CARI ANGGOTA KELAS"
      >
        <div className="flex flex-col gap-4">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ketik nama atau nomor urut…"
            className="w-full px-4 py-2.5 rounded-lg bg-black/60 border border-[#D6B98C]/35 text-sm text-[#F4EFEA] placeholder:text-[#F4EFEA]/40 focus:outline-none focus:border-[#D6B98C]"
          />
          <div className="max-h-72 overflow-y-auto divide-y divide-white/10">
            {filteredDirectory.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  scrollToStudent(s.id - 1);
                }}
                className="w-full py-2.5 px-2 flex items-center justify-between text-left hover:bg-[#5C0711]/35 rounded transition cursor-pointer"
              >
                <span className="text-xs sm:text-sm text-[#F4EFEA]">{s.name}</span>
                <span className="text-[11px] font-mono text-[#D6B98C]">#{s.number}</span>
              </button>
            ))}
            {!filteredDirectory.length && (
              <p className="py-6 text-center text-xs text-[#F4EFEA]/50">Nama tidak ditemukan.</p>
            )}
          </div>
        </div>
      </PavilionModal>
    </section>
  );
}
