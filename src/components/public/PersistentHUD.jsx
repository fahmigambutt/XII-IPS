import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Volume2, VolumeX } from 'lucide-react';

const ROOM_LABELS = [
  '01 / 06 — THE CURTAIN',
  '02 / 06 — THE ALCOVE',
  '03 / 06 — THE 32 PORTRAITS',
  '04 / 06 — THE FILM RAIL',
  '05 / 06 — THE CONSTELLATION',
  '06 / 06 — THE FINAL CURTAIN',
];

export default function PersistentHUD({
  classNameTitle = 'XII E IPS',
  activeRoom = 1,
  scrollProgress = 0,
  audioUrl = '',
}) {
  const [soundOn, setSoundOn] = useState(false);
  const audioElRef = useRef(null);
  const synthRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (synthRef.current) {
        synthRef.current.osc1.stop();
        synthRef.current.osc2.stop();
        synthRef.current.ctx.close().catch(() => {});
        synthRef.current = null;
      }
    };
  }, []);

  const toggleSound = async () => {
    if (soundOn) {
      if (audioElRef.current) audioElRef.current.pause();
      if (synthRef.current) synthRef.current.master.gain.setTargetAtTime(0.0001, synthRef.current.ctx.currentTime, 0.25);
      setSoundOn(false);
      return;
    }

    if (audioUrl) {
      try {
        if (!audioElRef.current || audioElRef.current.src !== audioUrl) {
          audioElRef.current = new Audio(audioUrl);
          audioElRef.current.loop = true;
          audioElRef.current.volume = 0.32;
        }
        await audioElRef.current.play();
        setSoundOn(true);
        return;
      } catch {
        /* fallback to Web Audio ambient pad */
      }
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!synthRef.current) {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = 0.0001;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc1.frequency.value = 110; // A2 warm ambient pad
        osc2.frequency.value = 164.81; // E3 fifth interval

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(master);
        master.connect(ctx.destination);
        osc1.start();
        osc2.start();
        synthRef.current = { ctx, master, osc1, osc2 };
      }
      if (synthRef.current.ctx.state === 'suspended') {
        await synthRef.current.ctx.resume();
      }
      synthRef.current.master.gain.setTargetAtTime(0.035, synthRef.current.ctx.currentTime, 0.6);
      setSoundOn(true);
    } catch {
      /* ignore blocked audio */
    }
  };

  const roomLabel = ROOM_LABELS[Math.max(0, Math.min(5, activeRoom - 1))];
  const showScrollHint = scrollProgress < 0.035;

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
        {/* Ultra-thin champagne gold progress hairline */}
        <div className="w-full h-[1.5px] bg-white/5">
          <div
            className="h-full bg-gradient-to-r from-[#5C0711] via-[#D6B98C] to-[#F4EFEA] transition-[width] duration-150"
            style={{ width: `${Math.min(100, Math.max(0, scrollProgress * 100)).toFixed(1)}%` }}
          />
        </div>

        <div className="max-w-7xl mx-auto px-4 md:px-8 py-3.5 flex items-center justify-between gap-3">
          {/* Top-Left: Class Logo + Active Room */}
          <div className="pointer-events-auto flex items-center gap-2.5 md:gap-4 pavilion-glass px-3.5 py-2 rounded-full min-w-0">
            <span className="font-display text-xs md:text-sm tracking-[0.22em] md:tracking-[0.28em] text-[#F4EFEA] whitespace-nowrap shrink-0">
              {classNameTitle}
            </span>
            <span className="h-3 w-[1px] bg-[#D6B98C]/30 shrink-0" />
            <span
              className="text-[10px] md:text-[11px] tracking-[0.2em] md:tracking-[0.24em] text-[#D6B98C] uppercase truncate max-w-[125px] sm:max-w-none"
              data-testid="hud-room-indicator"
            >
              {roomLabel}
            </span>
          </div>

          {/* Top-Right: Sound Toggle + Subtle /admin Lock */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? 'Matikan suara latar' : 'Nyalakan suara latar'}
              data-testid="hud-sound-toggle"
              className="pavilion-glass min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-full flex items-center justify-center gap-2 text-[10px] md:text-[11px] tracking-[0.24em] uppercase text-[#F4EFEA] hover:border-[#D6B98C]/60 transition cursor-pointer"
            >
              {soundOn ? (
                <Volume2 className="w-4 h-4 text-[#D6B98C]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#F4EFEA]/60" />
              )}
              <span className="hidden sm:inline">{soundOn ? 'SOUND ON' : 'SOUND OFF'}</span>
            </button>

            <Link
              to="/admin"
              aria-label="Panel Admin"
              title="Panel Admin"
              data-testid="hud-admin-link"
              className="pavilion-glass w-11 h-11 rounded-full grid place-items-center text-[#D6B98C]/70 hover:text-[#D6B98C] hover:border-[#D6B98C]/60 transition"
            >
              <Lock className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Bottom-Center Scroll Hint (Room 1 only, fades on scroll) */}
      <div
        className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-40 pointer-events-none transition-opacity duration-500 ${
          showScrollHint ? 'opacity-90' : 'opacity-0'
        }`}
        aria-hidden={!showScrollHint}
      >
        <div className="flex flex-col items-center gap-2">
          <span className="text-[10px] tracking-[0.42em] uppercase text-[#D6B98C]">
            SCROLL TO ENTER
          </span>
          <span className="w-[1px] h-7 bg-gradient-to-b from-[#D6B98C] to-transparent animate-pulse" />
        </div>
      </div>
    </>
  );
}
