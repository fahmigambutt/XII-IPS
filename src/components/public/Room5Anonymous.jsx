import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MessageSquarePlus, RotateCw, X } from 'lucide-react';
import { ROOM_WINDOWS, applyStageEnvelope } from '../../data/timelineConfig.js';
import PavilionModal from './PavilionModal.jsx';

const THEME_STYLES = {
  Crimson: {
    front:
      'bg-gradient-to-br from-[#6E0D22]/88 via-[#2A050D]/93 to-[#0B0205]/97 border-[#DFC292]/45 shadow-[0_20px_54px_rgba(3,0,1,0.88),inset_0_1px_0_rgba(246,241,235,0.16)]',
    back: 'bg-gradient-to-br from-[#7C0F26] via-[#310610] to-[#0D0206] border-[#DFC292]/75',
    accent: 'text-[#DFC292]',
  },
  Gold: {
    front:
      'bg-gradient-to-br from-[#4E3115]/88 via-[#260B0F]/93 to-[#0B0305]/97 border-[#DFC292]/60 shadow-[0_20px_54px_rgba(3,0,1,0.88),inset_0_1px_0_rgba(246,241,235,0.18)]',
    back: 'bg-gradient-to-br from-[#5A3918] via-[#2C0E12] to-[#0C0306] border-[#DFC292]/85',
    accent: 'text-[#EED8B4]',
  },
  Obsidian: {
    front:
      'bg-gradient-to-br from-[#340914]/88 via-[#150409]/94 to-[#070204]/98 border-[#C9A96E]/36 shadow-[0_20px_54px_rgba(3,0,1,0.88),inset_0_1px_0_rgba(246,241,235,0.13)]',
    back: 'bg-gradient-to-br from-[#420B19] via-[#1B050B] to-[#080205] border-[#DFC292]/65',
    accent: 'text-[#DFC292]/90',
  },
};

export default function Room5Anonymous({
  messages = [],
  students = [],
  teacherName = 'Perdini Adma Sari, S.Pd.',
  onAddMessage,
  subscribeTimeline,
}) {
  const sectionRef = useRef(null);
  const [recipientFilter, setRecipientFilter] = useState('ALL');
  const [pageIdx, setPageIdx] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );
  const [activeCard, setActiveCard] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  const [recipient, setRecipient] = useState('Untuk Semua');
  const [body, setBody] = useState('');
  const [theme, setTheme] = useState('Crimson');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!subscribeTimeline) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return subscribeTimeline((p) => {
      applyStageEnvelope(sectionRef.current, p, ROOM_WINDOWS.room5, prefersReduced);
    });
  }, [subscribeTimeline]);

  const recipientOptions = useMemo(() => {
    return ['Untuk Semua', teacherName, ...students.map((s) => s.name)];
  }, [students, teacherName]);

  const filteredMessages = useMemo(() => {
    const publicList = messages.filter((m) => !m.hidden);
    if (recipientFilter === 'ALL') return publicList;
    return publicList.filter((m) => m.recipient === recipientFilter);
  }, [messages, recipientFilter]);

  // Zero nested vertical scrollbars: clean page slices so mobile vertical touch ALWAYS scrolls the 3D journey
  const cardsPerPage = viewportWidth < 640 ? 3 : viewportWidth < 1280 ? 6 : 8;
  const totalPages = Math.max(1, Math.ceil(filteredMessages.length / cardsPerPage));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const visibleMessages = filteredMessages.slice(
    safePage * cardsPerPage,
    (safePage + 1) * cardsPerPage,
  );

  const openFlipCard = (card) => {
    setActiveCard(card);
    setFlipped(false);
    requestAnimationFrame(() => {
      setTimeout(() => setFlipped(true), 60);
    });
  };

  const closeFlipCard = () => {
    setFlipped(false);
    setTimeout(() => setActiveCard(null), 220);
  };

  useEffect(() => {
    if (!activeCard) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeFlipCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCard]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await onAddMessage?.({ recipient, body, theme });
      setBody('');
      setPageIdx(0);
      setComposeOpen(false);
    } catch (err) {
      setFormError(err.message || 'Gagal mengirim pesan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="room5-heading"
      data-interactive="false"
      style={{ visibility: 'hidden', opacity: 0, pointerEvents: 'none' }}
      className="stage-room absolute inset-0 w-full h-full pt-16 sm:pt-20 pb-8 px-5 sm:px-8 flex flex-col justify-center overflow-hidden will-change-[transform,opacity]"
    >
      <div className="max-w-6xl w-full mx-auto z-10 flex flex-col">
        {/* Header + Pure Borderless Filter & Compose Controls (100% touch-passthrough on text) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-5 mb-5 sm:mb-8 shrink-0">
          <div>
            <h2
              id="room5-heading"
              className="type-editorial-title uppercase text-[#F4EFEA]"
              style={{ fontSize: 'clamp(1.35rem, 1rem + 1.5vw, 2.3rem)' }}
            >
              PESAN TANPA NAMA
            </h2>
            <p className="type-poetic italic text-sm sm:text-lg text-[#F4EFEA]/78 mt-1">
              Ketuk surat di ruang bintang untuk membalik 180° dan membaca secara utuh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-8">
            <div className="relative inline-flex items-center">
              <select
                aria-label="Filter penerima pesan"
                value={recipientFilter}
                onChange={(e) => {
                  setRecipientFilter(e.target.value);
                  setPageIdx(0);
                }}
                className="stage-hit ghost-select min-h-[44px] pr-6 py-2 text-xs tracking-[0.22em] uppercase max-w-[235px] cursor-pointer"
              >
                <option value="ALL" className="bg-[#120307] text-[#F4EFEA]">
                  Semua Pesan ({messages.filter((m) => !m.hidden).length})
                </option>
                {recipientOptions.map((opt) => (
                  <option key={opt} value={opt} className="bg-[#120307] text-[#F4EFEA]">
                    Untuk: {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#DFC292] pointer-events-none absolute right-0.5" />
            </div>

            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="stage-hit ghost-action min-h-[44px] py-2 text-xs tracking-[0.26em] uppercase text-[#F4EFEA] cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#DFC292]" />
              <span>+ Kirim Pesan Anonim</span>
            </button>
          </div>
        </div>

        {/* Unclipped Constellation Grid — zero nested overflow-y-auto scroll trap on mobile */}
        {visibleMessages.length === 0 ? (
          <div className="py-12 text-center max-w-lg mx-auto">
            <p className="type-poetic italic text-xl text-[#F4EFEA]/80">
              Belum ada pesan untuk penerima ini.
            </p>
            <button
              type="button"
              onClick={() => {
                if (recipientFilter !== 'ALL') setRecipient(recipientFilter);
                setComposeOpen(true);
              }}
              className="stage-hit ghost-action mt-4 min-h-[44px] py-2 text-xs tracking-[0.26em] uppercase cursor-pointer"
            >
              <span>Tulis Pesan Pertama ↗</span>
            </button>
          </div>
        ) : (
          <div style={{ perspective: '1150px' }} className="py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {visibleMessages.map((card, idx) => {
                const palette = THEME_STYLES[card.theme] || THEME_STYLES.Crimson;
                const rot = ((idx % 5) - 2) * 0.65;
                const zDepth = (idx % 3) * 8;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => openFlipCard(card)}
                    style={{
                      '--card-z': `${zDepth}px`,
                      '--card-rot': `${rot}deg`,
                      '--float-dur': `${5.8 + (idx % 4) * 0.7}s`,
                      '--float-delay': `${(idx % 5) * -0.8}s`,
                    }}
                    data-message-card={card.id}
                    className={`stage-hit floating-constellation-card w-full text-left p-4 sm:p-5 rounded-2xl border backdrop-blur-md hover:border-[#DFC292]/85 transition-colors duration-300 cursor-pointer flex flex-col justify-between min-h-[122px] sm:min-h-[168px] ${palette.front}`}
                  >
                    <div>
                      <span
                        className={`block text-[0.6rem] sm:text-[0.62rem] tracking-[0.28em] uppercase truncate ${palette.accent}`}
                      >
                        UNTUK · {card.recipient}
                      </span>
                      <p className="type-poetic text-base sm:text-lg text-[#F4EFEA]/94 mt-2 sm:mt-3 line-clamp-2">
                        “{card.body}”
                      </p>
                    </div>

                    <div className="pt-2.5 mt-3 border-t border-[#DFC292]/15 flex items-center justify-between text-[0.58rem] sm:text-[0.6rem] tracking-[0.26em] uppercase text-[#DFC292]/82">
                      <span>Ketuk untuk balik</span>
                      <RotateCw className="w-3 h-3" />
                    </div>
                  </button>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-5 flex items-center justify-center gap-6 text-xs">
                <button
                  type="button"
                  disabled={safePage <= 0}
                  onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                  className="stage-hit ghost-action min-h-[40px] py-1.5 text-[0.68rem] tracking-[0.26em] uppercase cursor-pointer disabled:opacity-30"
                >
                  <span>← Sebelumnya</span>
                </button>
                <span className="type-tabular text-[0.68rem] tracking-[0.28em] text-[#DFC292]/85">
                  {String(safePage + 1).padStart(2, '0')} / {String(totalPages).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
                  className="stage-hit ghost-action min-h-[40px] py-1.5 text-[0.68rem] tracking-[0.26em] uppercase cursor-pointer disabled:opacity-30"
                >
                  <span>Berikutnya →</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Focused 3D 180° Flip Overlay */}
      {activeCard && (
        <div
          role="dialog"
          aria-modal="true"
          data-lenis-prevent
          aria-label={`Pesan anonim untuk ${activeCard.recipient}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFlipCard();
          }}
          className="stage-hit fixed inset-0 z-50 bg-[#060204]/86 backdrop-blur-md flex items-center justify-center p-4"
          style={{ perspective: '1400px' }}
        >
          <div
            onClick={() => setFlipped((f) => !f)}
            style={{
              transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative w-full max-w-md min-h-[320px] preserve-3d transition-transform duration-700 cursor-pointer"
          >
            {/* Front Face */}
            <div
              className={`absolute inset-0 backface-hidden rounded-2xl border p-7 flex flex-col justify-between shadow-2xl ${
                (THEME_STYLES[activeCard.theme] || THEME_STYLES.Crimson).front
              }`}
            >
              <span className="text-[0.65rem] tracking-[0.32em] uppercase text-[#DFC292]">
                UNTUK · {activeCard.recipient}
              </span>
              <p className="type-poetic italic text-xl text-[#F4EFEA]/88 line-clamp-3">
                “{activeCard.body}”
              </p>
              <span className="text-[0.62rem] tracking-[0.28em] uppercase text-[#DFC292]">
                Membalik kartu 180°…
              </span>
            </div>

            {/* Back Face (180° Flipped Full Letter) */}
            <div
              style={{ transform: 'rotateY(180deg)' }}
              className={`absolute inset-0 backface-hidden rounded-2xl border p-7 flex flex-col justify-between shadow-[0_32px_90px_rgba(3,0,1,0.95),0_0_42px_rgba(108,13,33,0.38)] ${
                (THEME_STYLES[activeCard.theme] || THEME_STYLES.Crimson).back
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#DFC292]/24 pb-3">
                <div>
                  <span className="text-[0.62rem] tracking-[0.3em] uppercase text-[#DFC292] block">
                    SURAT ANONIM · {activeCard.theme.toUpperCase()}
                  </span>
                  <strong className="type-editorial-title text-sm tracking-wider text-[#F4EFEA]">
                    Untuk: {activeCard.recipient}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeFlipCard();
                  }}
                  aria-label="Tutup kartu pesan"
                  className="ghost-action w-9 h-9 justify-center text-[#DFC292] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p
                data-lenis-prevent
                className="type-poetic text-xl sm:text-2xl text-[#F4EFEA] my-4 overflow-y-auto max-h-48"
              >
                “{activeCard.body}”
              </p>

              <div className="type-tabular flex items-center justify-between text-[0.62rem] tracking-[0.22em] uppercase text-[#DFC292]/80 border-t border-[#DFC292]/20 pt-3">
                <span>
                  {new Date(activeCard.createdAt).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span>XII E IPS</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compose Anonymous Message Modal */}
      <PavilionModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        subtitle="SURAT TANPA NAMA"
        title="KIRIM PESAN ANONIM"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-[0.62rem] tracking-[0.28em] uppercase text-[#DFC292] mb-1.5">
              Penerima Pesan
            </label>
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0206]/85 border border-[#DFC292]/35 text-sm text-[#F4EFEA] focus:outline-none focus:border-[#DFC292]"
            >
              {recipientOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#120307]">
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[0.62rem] tracking-[0.28em] uppercase text-[#DFC292] mb-1.5">
              Tema Kartu 3D
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['Crimson', 'Gold', 'Obsidian'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`py-2 px-3 rounded-lg text-xs tracking-wider uppercase border transition cursor-pointer ${
                    theme === t
                      ? 'border-[#DFC292] bg-[#6E0D22]/65 text-[#F4EFEA]'
                      : 'border-white/15 bg-black/40 text-[#F4EFEA]/65'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[0.62rem] tracking-[0.28em] uppercase text-[#DFC292]">
                Isi Pesan
              </label>
              <span className="type-tabular text-[0.68rem] text-[#DFC292]/80">
                {body.length} / 350
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={350}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis kesan, doa, atau terima kasih tanpa nama…"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0206]/85 border border-[#DFC292]/35 text-sm text-[#F4EFEA] placeholder:text-[#F4EFEA]/35 focus:outline-none focus:border-[#DFC292]"
            />
          </div>

          {formError && <p className="text-xs text-red-400">{formError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 min-h-[44px] py-3 px-6 rounded-full bg-[#740D23] hover:bg-[#9E1124] border border-[#DFC292]/60 text-xs tracking-[0.24em] uppercase text-[#F4EFEA] transition cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Meluncurkan Kartu…' : 'Terbitkan Kartu 3D'}
          </button>
        </form>
      </PavilionModal>
    </section>
  );
}
