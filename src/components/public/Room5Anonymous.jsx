import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MessageSquarePlus, RotateCw, X } from 'lucide-react';
import PavilionModal from './PavilionModal.jsx';

gsap.registerPlugin(ScrollTrigger);

const THEME_STYLES = {
  Crimson: {
    front: 'bg-gradient-to-br from-[#42060f]/88 via-[#1b0509]/90 to-[#090406]/95 border-[#9E1124]/55',
    back: 'bg-gradient-to-br from-[#5C0711] via-[#24050a] to-[#0a0406] border-[#D6B98C]/65',
    badge: 'bg-[#9E1124]/35 text-[#F4EFEA] border-[#D6B98C]/35',
  },
  Gold: {
    front: 'bg-gradient-to-br from-[#2d2111]/88 via-[#16110a]/90 to-[#080604]/95 border-[#D6B98C]/55',
    back: 'bg-gradient-to-br from-[#3a2a14] via-[#1b140b] to-[#090705] border-[#D6B98C]/80',
    badge: 'bg-[#D6B98C]/20 text-[#D6B98C] border-[#D6B98C]/45',
  },
  Obsidian: {
    front: 'bg-gradient-to-br from-[#16141b]/88 via-[#0d0b10]/90 to-[#050304]/95 border-white/20',
    back: 'bg-gradient-to-br from-[#1f1c26] via-[#100e14] to-[#050304] border-[#D6B98C]/55',
    badge: 'bg-white/10 text-[#F4EFEA] border-white/20',
  },
};

export default function Room5Anonymous({
  messages = [],
  students = [],
  teacherName = 'Perdini Adma Sari, S.Pd.',
  onAddMessage,
  onEnterRoom,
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
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => onEnterRoom?.(5),
        onEnterBack: () => onEnterRoom?.(5),
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [onEnterRoom]);

  const recipientOptions = useMemo(() => {
    return ['Untuk Semua', teacherName, ...students.map((s) => s.name)];
  }, [students, teacherName]);

  const visibleMessages = useMemo(() => {
    const publicList = messages.filter((m) => !m.hidden);
    if (recipientFilter === 'ALL') return publicList.slice(0, 20);
    return publicList.filter((m) => m.recipient === recipientFilter).slice(0, 20);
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
      className="relative min-h-screen w-full py-24 px-4 sm:px-8 flex flex-col justify-between"
    >
      <div className="max-w-6xl w-full mx-auto z-10">
        {/* Header + Filter + Compose Action */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-[11px] tracking-[0.38em] uppercase text-[#D6B98C] mb-2">
              05 / 06 — THE CONSTELLATION OF FLOATING CARDS
            </p>
            <h2
              id="room5-heading"
              className="font-display text-2xl sm:text-3xl md:text-4xl tracking-[0.14em] text-[#F4EFEA]"
            >
              PESAN TANPA NAMA
            </h2>
            <p className="font-serif italic text-base sm:text-lg text-[#F4EFEA]/75 mt-1">
              Ketuk kartu untuk membalik 180° dan membaca surat secara utuh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter penerima pesan"
              value={recipientFilter}
              onChange={(e) => setRecipientFilter(e.target.value)}
              className="min-h-[42px] px-4 py-2 rounded-full pavilion-glass text-xs tracking-wider text-[#F4EFEA] focus:outline-none focus:border-[#D6B98C] max-w-[230px]"
            >
              <option value="ALL" className="bg-[#0b0708]">
                Semua Pesan ({messages.filter((m) => !m.hidden).length})
              </option>
              {recipientOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-[#0b0708]">
                  Untuk: {opt}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#9E1124] hover:bg-[#b5152b] border border-[#D6B98C]/55 text-xs tracking-[0.2em] uppercase text-[#F4EFEA] shadow-[0_10px_30px_rgba(158,17,36,0.45)] transition cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#D6B98C]" />
              <span>+ Kirim Pesan Anonim</span>
            </button>
          </div>
        </div>

        {/* Constellation Grid of Floating 3D Cards */}
        {visibleMessages.length === 0 ? (
          <div className="pavilion-glass rounded-2xl p-10 text-center max-w-lg mx-auto">
            <p className="font-serif italic text-xl text-[#F4EFEA]/85">
              Belum ada pesan untuk penerima ini.
            </p>
            <button
              type="button"
              onClick={() => {
                if (recipientFilter !== 'ALL') setRecipient(recipientFilter);
                setComposeOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full border border-[#D6B98C]/50 text-xs tracking-[0.2em] uppercase text-[#D6B98C] hover:bg-[#D6B98C]/15 transition cursor-pointer"
            >
              Tulis Pesan Pertama
            </button>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6"
            style={{ perspective: '1100px' }}
          >
            {visibleMessages.map((card, idx) => {
              const palette = THEME_STYLES[card.theme] || THEME_STYLES.Crimson;
              const rot = ((idx % 5) - 2) * 0.9;
              const zDepth = (idx % 3) * 14;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => openFlipCard(card)}
                  style={{
                    '--card-z': `${zDepth}px`,
                    '--card-rot': `${rot}deg`,
                    '--float-dur': `${5.4 + (idx % 4) * 0.7}s`,
                    '--float-delay': `${(idx % 5) * -0.8}s`,
                  }}
                  data-message-card={card.id}
                  className={`floating-constellation-card text-left p-5 rounded-xl border backdrop-blur-md shadow-[0_18px_45px_rgba(0,0,0,0.65)] hover:border-[#D6B98C] transition cursor-pointer flex flex-col justify-between min-h-[175px] ${palette.front}`}
                >
                  <div>
                    <span
                      className={`inline-block text-[10px] tracking-[0.22em] uppercase px-2.5 py-1 rounded-full border truncate max-w-full ${palette.badge}`}
                    >
                      Untuk: {card.recipient}
                    </span>
                    <p className="font-serif text-base text-[#F4EFEA]/90 mt-3 line-clamp-2 leading-relaxed">
                      “{card.body}”
                    </p>
                  </div>

                  <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between text-[10px] tracking-[0.22em] uppercase text-[#D6B98C]/80">
                    <span>Ketuk untuk balik</span>
                    <RotateCw className="w-3 h-3" />
                  </div>
                </button>
              );
            })}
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
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          style={{ perspective: '1400px' }}
        >
          <div
            onClick={() => setFlipped((f) => !f)}
            style={{
              transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            }}
            className="relative w-full max-w-md min-h-[320px] preserve-3d transition-transform duration-700 ease-out cursor-pointer"
          >
            {/* Front Face */}
            <div
              className={`absolute inset-0 backface-hidden rounded-2xl border p-7 flex flex-col justify-between shadow-2xl ${
                (THEME_STYLES[activeCard.theme] || THEME_STYLES.Crimson).front
              }`}
            >
              <span className="text-[11px] tracking-[0.3em] uppercase text-[#D6B98C]">
                UNTUK: {activeCard.recipient}
              </span>
              <p className="font-serif italic text-xl text-[#F4EFEA]/85 line-clamp-3">
                “{activeCard.body}”
              </p>
              <span className="text-[10px] tracking-[0.28em] uppercase text-[#D6B98C]">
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
              <div className="flex items-start justify-between gap-3 border-b border-[#D6B98C]/25 pb-3">
                <div>
                  <span className="text-[10px] tracking-[0.3em] uppercase text-[#D6B98C] block">
                    SURAT ANONIM · {activeCard.theme.toUpperCase()}
                  </span>
                  <strong className="font-display text-sm tracking-wider text-[#F4EFEA]">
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
                  className="w-8 h-8 rounded-full border border-[#D6B98C]/35 grid place-items-center text-[#D6B98C] hover:bg-[#D6B98C]/15 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="font-serif text-lg sm:text-xl text-[#F4EFEA] leading-relaxed my-4 overflow-y-auto max-h-48">
                “{activeCard.body}”
              </p>

              <div className="flex items-center justify-between text-[10px] tracking-[0.22em] uppercase text-[#D6B98C]/75 border-t border-[#D6B98C]/20 pt-3">
                <span>
                  {new Date(activeCard.createdAt).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span>XII E IPS ARCHIVE</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compose Anonymous Message Modal */}
      <PavilionModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        subtitle="CONSTELLATION LETTER"
        title="KIRIM PESAN ANONIM"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-[10px] tracking-[0.28em] uppercase text-[#D6B98C] mb-1.5">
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
            <label className="block text-[10px] tracking-[0.28em] uppercase text-[#D6B98C] mb-1.5">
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
              <label className="text-[10px] tracking-[0.28em] uppercase text-[#D6B98C]">
                Isi Pesan
              </label>
              <span className="text-[11px] font-mono text-[#D6B98C]/75">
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
            className="mt-1 py-3 px-6 rounded-full bg-[#9E1124] hover:bg-[#b8162c] border border-[#D6B98C]/60 text-xs tracking-[0.24em] uppercase text-[#F4EFEA] transition cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Meluncurkan Kartu…' : 'Terbitkan Kartu 3D'}
          </button>
        </form>
      </PavilionModal>
    </section>
  );
}
