import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MessageSquarePlus, RotateCw, X } from 'lucide-react';
import { ROOM_WINDOWS, applyStageEnvelope } from '../../data/timelineConfig.js';
import PavilionModal from './PavilionModal.jsx';

const THEME_STYLES = {
  Crimson: {
    front:
      'bg-gradient-to-br from-[#3e060e]/86 via-[#170408]/90 to-[#070304]/95 border-[#9E1124]/45',
    back: 'bg-gradient-to-br from-[#5C0711] via-[#24050a] to-[#0a0406] border-[#D6B98C]/65',
    accent: 'text-[#D6B98C]',
  },
  Gold: {
    front:
      'bg-gradient-to-br from-[#2b1f10]/86 via-[#141009]/90 to-[#070503]/95 border-[#D6B98C]/45',
    back: 'bg-gradient-to-br from-[#3a2a14] via-[#1b140b] to-[#090705] border-[#D6B98C]/80',
    accent: 'text-[#D6B98C]',
  },
  Obsidian: {
    front:
      'bg-gradient-to-br from-[#15121a]/86 via-[#0c0a0f]/90 to-[#050304]/95 border-white/15',
    back: 'bg-gradient-to-br from-[#1f1c26] via-[#100e14] to-[#050304] border-[#D6B98C]/55',
    accent: 'text-[#F4EFEA]/80',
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
  const [activeCard, setActiveCard] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  const [recipient, setRecipient] = useState('Untuk Semua');
  const [body, setBody] = useState('');
  const [theme, setTheme] = useState('Crimson');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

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

  const visibleMessages = useMemo(() => {
    const publicList = messages.filter((m) => !m.hidden);
    if (recipientFilter === 'ALL') return publicList.slice(0, 24);
    return publicList.filter((m) => m.recipient === recipientFilter).slice(0, 24);
  }, [messages, recipientFilter]);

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
      style={{ visibility: 'hidden', opacity: 0, pointerEvents: 'none' }}
      className="absolute inset-0 w-full h-full pt-20 sm:pt-24 pb-10 px-5 sm:px-8 flex flex-col justify-center overflow-hidden will-change-[transform,opacity]"
    >
      <div className="max-w-6xl w-full mx-auto z-10 flex flex-col max-h-full">
        {/* Header + Pure Borderless Filter & Compose Controls (Zero Rounded Pill Boxes) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8 sm:mb-10 shrink-0">
          <div>
            <h2
              id="room5-heading"
              className="type-editorial-title uppercase text-[#F4EFEA]"
              style={{ fontSize: 'clamp(1.4rem, 1rem + 1.6vw, 2.35rem)' }}
            >
              PESAN TANPA NAMA
            </h2>
            <p className="type-poetic italic text-base sm:text-lg text-[#F4EFEA]/75 mt-1">
              Ketuk surat di ruang bintang untuk membalik 180° dan membaca secara utuh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 sm:gap-8">
            <div className="relative inline-flex items-center">
              <select
                aria-label="Filter penerima pesan"
                value={recipientFilter}
                onChange={(e) => setRecipientFilter(e.target.value)}
                className="ghost-select min-h-[44px] pr-6 py-2 text-xs tracking-[0.22em] uppercase max-w-[235px] cursor-pointer"
              >
                <option value="ALL" className="bg-[#080406] text-[#F4EFEA]">
                  Semua Pesan ({messages.filter((m) => !m.hidden).length})
                </option>
                {recipientOptions.map((opt) => (
                  <option key={opt} value={opt} className="bg-[#080406] text-[#F4EFEA]">
                    Untuk: {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#D6B98C] pointer-events-none absolute right-0.5" />
            </div>

            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="ghost-action min-h-[44px] py-2 text-xs tracking-[0.26em] uppercase text-[#F4EFEA] cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#D6B98C]" />
              <span>+ Kirim Pesan Anonim</span>
            </button>
          </div>
        </div>

        {/* Constellation Grid of Floating 3D Letters (Contained cleanly inside viewport — zero bottom shadow seam) */}
        {visibleMessages.length === 0 ? (
          <div className="py-14 text-center max-w-lg mx-auto">
            <p className="type-poetic italic text-xl text-[#F4EFEA]/80">
              Belum ada pesan untuk penerima ini.
            </p>
            <button
              type="button"
              onClick={() => {
                if (recipientFilter !== 'ALL') setRecipient(recipientFilter);
                setComposeOpen(true);
              }}
              className="ghost-action mt-4 min-h-[44px] py-2 text-xs tracking-[0.26em] uppercase cursor-pointer"
            >
              <span>Tulis Pesan Pertama ↗</span>
            </button>
          </div>
        ) : (
          <div
            className="overflow-y-auto overscroll-contain pt-4 pb-16 px-4 -mx-4 max-h-[64dvh]"
            style={{ perspective: '1150px' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
              {visibleMessages.map((card, idx) => {
                const palette = THEME_STYLES[card.theme] || THEME_STYLES.Crimson;
                const rot = ((idx % 5) - 2) * 0.75;
                const zDepth = (idx % 3) * 10;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => openFlipCard(card)}
                    style={{
                      '--card-z': `${zDepth}px`,
                      '--card-rot': `${rot}deg`,
                      '--float-dur': `${5.6 + (idx % 4) * 0.7}s`,
                      '--float-delay': `${(idx % 5) * -0.8}s`,
                    }}
                    data-message-card={card.id}
                    className={`floating-constellation-card w-full text-left p-5 sm:p-6 rounded-2xl border backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.65)] hover:border-[#D6B98C]/80 transition-colors duration-300 cursor-pointer flex flex-col justify-between min-h-[176px] ${palette.front}`}
                  >
                    <div>
                      {/* Pure Borderless Recipient Label (Zero Pill Badge) */}
                      <span
                        className={`block text-[0.62rem] tracking-[0.28em] uppercase truncate ${palette.accent}`}
                      >
                        UNTUK · {card.recipient}
                      </span>
                      <p className="type-poetic text-lg text-[#F4EFEA]/92 mt-3 line-clamp-2">
                        “{card.body}”
                      </p>
                    </div>

                    <div className="pt-3 mt-4 border-t border-white/[0.08] flex items-center justify-between text-[0.6rem] tracking-[0.26em] uppercase text-[#D6B98C]/75">
                      <span>Ketuk untuk balik</span>
                      <RotateCw className="w-3 h-3" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Focused 3D 180° Flip Overlay */}
      {activeCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pesan anonim untuk ${activeCard.recipient}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFlipCard();
          }}
          className="fixed inset-0 z-50 bg-black/84 backdrop-blur-md flex items-center justify-center p-4"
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
              <span className="text-[0.65rem] tracking-[0.32em] uppercase text-[#D6B98C]">
                UNTUK · {activeCard.recipient}
              </span>
              <p className="type-poetic italic text-xl text-[#F4EFEA]/85 line-clamp-3">
                “{activeCard.body}”
              </p>
              <span className="text-[0.62rem] tracking-[0.28em] uppercase text-[#D6B98C]">
                Membalik kartu 180°…
              </span>
            </div>

            {/* Back Face (180° Flipped Full Letter) */}
            <div
              style={{ transform: 'rotateY(180deg)' }}
              className={`absolute inset-0 backface-hidden rounded-2xl border p-7 flex flex-col justify-between shadow-[0_30px_90px_rgba(158,17,36,0.45)] ${
                (THEME_STYLES[activeCard.theme] || THEME_STYLES.Crimson).back
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#D6B98C]/22 pb-3">
                <div>
                  <span className="text-[0.62rem] tracking-[0.3em] uppercase text-[#D6B98C] block">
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
                  className="ghost-action w-9 h-9 justify-center text-[#D6B98C] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="type-poetic text-xl sm:text-2xl text-[#F4EFEA] my-4 overflow-y-auto max-h-48">
                “{activeCard.body}”
              </p>

              <div className="type-tabular flex items-center justify-between text-[0.62rem] tracking-[0.22em] uppercase text-[#D6B98C]/75 border-t border-[#D6B98C]/20 pt-3">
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
            <label className="block text-[0.62rem] tracking-[0.28em] uppercase text-[#D6B98C] mb-1.5">
              Penerima Pesan
            </label>
            <select
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-black/70 border border-[#D6B98C]/35 text-sm text-[#F4EFEA] focus:outline-none focus:border-[#D6B98C]"
            >
              {recipientOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#0b0708]">
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[0.62rem] tracking-[0.28em] uppercase text-[#D6B98C] mb-1.5">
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
                      ? 'border-[#D6B98C] bg-[#5C0711]/60 text-[#F4EFEA]'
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
              <label className="text-[0.62rem] tracking-[0.28em] uppercase text-[#D6B98C]">
                Isi Pesan
              </label>
              <span className="type-tabular text-[0.68rem] text-[#D6B98C]/75">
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
              className="w-full px-3.5 py-2.5 rounded-lg bg-black/70 border border-[#D6B98C]/35 text-sm text-[#F4EFEA] placeholder:text-[#F4EFEA]/35 focus:outline-none focus:border-[#D6B98C]"
            />
          </div>

          {formError && <p className="text-xs text-red-400">{formError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 min-h-[44px] py-3 px-6 rounded-full bg-[#7d0b1b] hover:bg-[#9e1124] border border-[#D6B98C]/55 text-xs tracking-[0.24em] uppercase text-[#F4EFEA] transition cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Meluncurkan Kartu…' : 'Terbitkan Kartu 3D'}
          </button>
        </form>
      </PavilionModal>
    </section>
  );
}
