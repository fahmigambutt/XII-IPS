import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_THEME_AUDIO_URL } from '../../data/classData.js';
import { clamp01, easeOutCubic, rangeProgress } from '../../data/timelineConfig.js';

/**
 * Computes target musical volume [0.05 .. 0.76] from normalized scroll progress:
 * starts whisper-soft behind the closed curtain and crescendos smoothly as the
 * Crimson Velvet Curtains part (0.000 -> 0.052), softening gently at the final curtain call.
 */
function computeCurtainVolume(progress) {
  const p = clamp01(progress);
  const openCurve = easeOutCubic(rangeProgress(p, 0.0, 0.052));
  const baseVol = 0.055 + openCurve * 0.705;
  if (p > 0.955) {
    const endSoften = rangeProgress(p, 0.955, 1.0);
    return baseVol * (1 - endSoften * 0.35);
  }
  return baseVol;
}

export default function PersistentHUD({
  classNameTitle = 'XII E IPS',
  audioUrl = '',
  progressBarRef,
  scrollHintRef,
  subscribeTimeline,
}) {
  const resolvedSrc =
    audioUrl === 'none' ? '' : String(audioUrl || '').trim() || DEFAULT_THEME_AUDIO_URL;

  const [soundOn, setSoundOn] = useState(false);
  const audioElRef = useRef(null);
  const userMutedRef = useRef(false);
  const progressRef = useRef(0);
  const fadeStartAtRef = useRef(0);
  const fadeRafRef = useRef(0);

  const syncVolumeNow = useCallback(() => {
    const audio = audioElRef.current;
    if (!audio || audio.paused) return;

    const spatialVol = computeCurtainVolume(progressRef.current);
    const elapsedMs = Math.max(0, performance.now() - fadeStartAtRef.current);
    const timeRamp = 0.06 + 0.94 * easeOutCubic(clamp01(elapsedMs / 2400));
    const finalVol = Math.max(0.02, Math.min(1, spatialVol * timeRamp));
    audio.volume = finalVol;
  }, []);

  const startFadeTicker = useCallback(() => {
    if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
    const tick = () => {
      const audio = audioElRef.current;
      if (!audio || audio.paused) {
        fadeRafRef.current = 0;
        return;
      }
      syncVolumeNow();
      if (performance.now() - fadeStartAtRef.current < 2600) {
        fadeRafRef.current = requestAnimationFrame(tick);
      } else {
        fadeRafRef.current = 0;
      }
    };
    fadeRafRef.current = requestAnimationFrame(tick);
  }, [syncVolumeNow]);

  const tryStartPlayback = useCallback(() => {
    if (userMutedRef.current || !resolvedSrc) return;
    const audio = audioElRef.current;
    if (!audio) return;

    if (!audio.paused) {
      syncVolumeNow();
      return;
    }

    fadeStartAtRef.current = performance.now();
    audio.volume = 0.03;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setSoundOn(true);
          startFadeTicker();
        })
        .catch(() => {
          /* Browser awaits first user touch / click / key / wheel activation */
        });
    }
  }, [resolvedSrc, startFadeTicker, syncVolumeNow]);

  // Reload <audio> cleanly if admin changes the song URL
  useEffect(() => {
    const audio = audioElRef.current;
    if (!audio) return undefined;
    if (!resolvedSrc) {
      audio.pause();
      setSoundOn(false);
      return undefined;
    }
    audio.load();
    if (!userMutedRef.current) {
      tryStartPlayback();
    }
    return () => {
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
    };
  }, [resolvedSrc, tryStartPlayback]);

  // Unlock and crescendo automatically upon opening or first scroll/touch/pointer/key gesture
  useEffect(() => {
    if (!resolvedSrc) return undefined;

    const onUserActivation = () => {
      if (userMutedRef.current) return;
      const audio = audioElRef.current;
      if (!audio || !audio.paused) return;
      tryStartPlayback();
    };

    const events = ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'wheel', 'scroll'];
    events.forEach((evt) =>
      window.addEventListener(evt, onUserActivation, { capture: true, passive: true }),
    );

    return () => {
      events.forEach((evt) =>
        window.removeEventListener(evt, onUserActivation, { capture: true }),
      );
    };
  }, [resolvedSrc, tryStartPlayback]);

  // Adjust volume dynamically as the user opens the curtain and scrolls through rooms
  useEffect(() => {
    if (!subscribeTimeline) return undefined;
    return subscribeTimeline((p) => {
      progressRef.current = p;
      const audio = audioElRef.current;
      if (!audio) return;
      if (audio.paused && !userMutedRef.current && p > 0.001) {
        tryStartPlayback();
      } else if (!audio.paused) {
        syncVolumeNow();
      }
    });
  }, [subscribeTimeline, syncVolumeNow, tryStartPlayback]);

  useEffect(() => {
    return () => {
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
    };
  }, []);

  const toggleSound = async () => {
    const audio = audioElRef.current;
    if (!audio || !resolvedSrc) return;

    if (soundOn && !audio.paused) {
      userMutedRef.current = true;
      audio.pause();
      setSoundOn(false);
      return;
    }

    userMutedRef.current = false;
    fadeStartAtRef.current = performance.now();
    audio.volume = 0.04;
    try {
      await audio.play();
      setSoundOn(true);
      startFadeTicker();
    } catch {
      setSoundOn(false);
    }
  };

  return (
    <>
      {resolvedSrc && (
        <audio
          ref={audioElRef}
          src={resolvedSrc}
          loop
          preload="auto"
          playsInline
          onPlay={() => setSoundOn(true)}
          onPause={() => setSoundOn(false)}
          className="hidden"
        />
      )}

      <header
        className="fixed top-0 inset-x-0 z-40 pointer-events-none"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* Ultra-thin champagne-gold scroll progress filament */}
        <div className="w-full h-[1.5px] bg-white/[0.04] overflow-hidden">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#6E5B3A] via-[#DFC292] to-[#F4EFEA] will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>

        <div className="max-w-7xl mx-auto px-5 md:px-10 py-3.5 flex items-center justify-between gap-4">
          {/* Top-Left: Pure Floating Wordmark (Zero Border, Zero Pill Box) */}
          <div
            data-testid="hud-brand-crest"
            className="pointer-events-auto min-h-[44px] flex items-center gap-2.5 select-none"
          >
            <span className="w-1.5 h-1.5 rotate-45 bg-[#DFC292]" />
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
                  <Volume2 className="w-4 h-4 text-[#DFC292] sm:hidden" />
                  <span className="hidden sm:inline-flex items-end gap-[2.5px] h-3" aria-hidden="true">
                    <span className="w-[1.5px] h-full bg-[#DFC292] origin-bottom eq-bar-1" />
                    <span className="w-[1.5px] h-full bg-[#DFC292] origin-bottom eq-bar-2" />
                    <span className="w-[1.5px] h-full bg-[#DFC292] origin-bottom eq-bar-3" />
                  </span>
                </>
              ) : (
                <VolumeX className="w-4 h-4 text-[#DFC292]/75" />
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
              className="ghost-action min-h-[44px] min-w-[44px] justify-center px-2 py-2 text-[#DFC292]/80"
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
          <span className="text-[0.63rem] tracking-[0.46em] uppercase text-[#DFC292]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
            SCROLL TO ENTER
          </span>
          <span className="scroll-thread-line w-[1px] h-8 bg-gradient-to-b from-[#DFC292] to-transparent origin-top" />
        </div>
      </div>
    </>
  );
}
