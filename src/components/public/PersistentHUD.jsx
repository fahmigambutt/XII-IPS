import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Volume2, VolumeX } from 'lucide-react';

export default function PersistentHUD({
  classNameTitle = 'XII E IPS',
  audioUrl = '',
  progressBarRef,
  scrollHintRef,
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
      if (synthRef.current) {
        synthRef.current.master.gain.setTargetAtTime(
          0.0001,
          synthRef.current.ctx.currentTime,
          0.25,
        );
      }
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
        osc1.frequency.value = 110;
        osc2.frequency.value = 164.81;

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
      synthRef.current.master.gain.setTargetAtTime(
        0.035,
        synthRef.current.ctx.currentTime,
        0.6,
      );
      setSoundOn(true);
    } catch {
      /* ignore blocked audio */
    }
  };

  return (
    <>
      <header
        className="fixed top-0 inset-x-0 z-40 pointer-events-none"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* Ultra-thin champagne-gold scroll progress filament */}
        <div className="w-full h-[1.5px] bg-white/[0.04] overflow-hidden">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#5C0711] via-[#D6B98C] to-[#F4EFEA] will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>

        <div className="max-w-7xl mx-auto px-5 md:px-10 py-3.5 flex items-center justify-between gap-4">
          {/* Top-Left: Pure Floating Wordmark (Zero Border, Zero Pill Box) */}
          <div
            data-testid="hud-brand-crest"
            className="pointer-events-auto min-h-[44px] flex items-center gap-2.5 select-none"
          >
            <span className="w-1.5 h-1.5 rotate-45 bg-[#D6B98C] shadow-[0_0_10px_rgba(214,185,140,0.85)]" />
            <span className="type-monument text-xs md:text-[0.82rem] tracking-[0.34em] text-[#F4EFEA] whitespace-nowrap drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
              {classNameTitle}
            </span>
          </div>

          {/* Top-Right: Pure Floating Borderless Sound & Admin Controls */}
          <div className="pointer-events-auto flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label="Suara latar"
              data-testid="hud-sound-toggle"
              className="ghost-action min-h-[44px] min-w-[44px] px-2 py-2 justify-center text-[0.68rem] tracking-[0.3em] uppercase cursor-pointer"
            >
              {soundOn ? (
                <>
                  <Volume2 className="w-4 h-4 text-[#D6B98C] sm:hidden" />
                  <span className="hidden sm:inline-flex items-end gap-[2.5px] h-3" aria-hidden="true">
                    <span className="w-[1.5px] h-full bg-[#D6B98C] origin-bottom eq-bar-1" />
                    <span className="w-[1.5px] h-full bg-[#D6B98C] origin-bottom eq-bar-2" />
                    <span className="w-[1.5px] h-full bg-[#D6B98C] origin-bottom eq-bar-3" />
                  </span>
                </>
              ) : (
                <VolumeX className="w-4 h-4 text-[#D6B98C]/75" />
              )}
              <span className="hidden sm:inline text-[#F4EFEA]/90">
                {soundOn ? 'SOUND ON' : 'SOUND OFF'}
              </span>
            </button>

            <Link
              to="/admin"
              aria-label="Panel Admin"
              title="Panel Admin"
              data-testid="hud-admin-link"
              className="ghost-action min-h-[44px] min-w-[44px] justify-center px-2 py-2 text-[#D6B98C]/80"
            >
              <Lock className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Bottom-Center Scroll Prompt (Pure Floating Typography + Thread) */}
      <div
        ref={scrollHintRef}
        className="fixed bottom-7 left-1/2 -translate-x-1/2 z-40 pointer-events-none will-change-[opacity]"
        style={{
          opacity: 0.9,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        aria-hidden="true"
      >
        <div className="flex flex-col items-center gap-2.5">
          <span className="text-[0.63rem] tracking-[0.46em] uppercase text-[#D6B98C]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
            SCROLL TO ENTER
          </span>
          <span className="scroll-thread-line w-[1px] h-8 bg-gradient-to-b from-[#D6B98C] to-transparent origin-top" />
        </div>
      </div>
    </>
  );
}
