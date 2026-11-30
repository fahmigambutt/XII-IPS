import React, { useEffect, useRef } from 'react';
import TheatricalCurtains from './TheatricalCurtains.jsx';
import {
  ROOM_WINDOWS,
  easeInOutCubic,
  easeOutCubic,
  rangeProgress,
} from '../../data/timelineConfig.js';

export default function Room6Closing({ closing, onReplay, subscribeTimeline }) {
  const sectionRef = useRef(null);
  const epilogueWrapRef = useRef(null);
  const curtainWrapRef = useRef(null);
  const leftMainRef = useRef(null);
  const rightMainRef = useRef(null);
  const leftInnerRef = useRef(null);
  const rightInnerRef = useRef(null);
  const replayPromptRef = useRef(null);

  const lines = closing?.epilogueLines?.length
    ? closing.epilogueLines
    : [
        'Waktu tidak pernah benar-benar menghentikan langkah kita.',
        'Ia hanya menyimpan tawa, nama, dan tatapan di balik tirai ingatan.',
        'Tiga puluh dua cerita pernah duduk di bawah atap yang sama,',
        'sebelum masing-masing melangkah menuju langitnya sendiri.',
      ];

  useEffect(() => {
    if (!subscribeTimeline) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const win = ROOM_WINDOWS.room6;

    return subscribeTimeline((p) => {
      const section = sectionRef.current;
      if (!section) return;

      // Completely hidden before Room 6 starts — zero shadow leakage into Room 5
      if (p < win.start) {
        if (section.style.visibility !== 'hidden') {
          section.style.visibility = 'hidden';
          section.style.opacity = '0';
          section.style.pointerEvents = 'none';
          section.dataset.interactive = 'false';
        }
        return;
      }

      const stageIn = easeOutCubic(rangeProgress(p, win.start, win.start + 0.018));
      section.style.visibility = 'visible';
      section.style.opacity = stageIn.toFixed(4);
      section.style.pointerEvents = 'none';

      // Phase 1: Epilogue lines rise smoothly (0.912 -> 0.948) and gently dim as curtains close
      if (epilogueWrapRef.current) {
        const epilogueFadeOut = rangeProgress(p, win.curtainStart, win.curtainEnd - 0.01);
        epilogueWrapRef.current.style.opacity = (1 - epilogueFadeOut).toFixed(3);

        const nodes = epilogueWrapRef.current.querySelectorAll('[data-epilogue-line]');
        const count = Math.max(1, nodes.length);
        nodes.forEach((node, idx) => {
          const lineStart = win.start + 0.004 + idx * (0.026 / count);
          const lineEnd = lineStart + 0.018;
          const t = easeOutCubic(rangeProgress(p, lineStart, lineEnd));
          node.style.opacity = t.toFixed(3);
          node.style.transform = prefersReduced
            ? 'none'
            : `translate3d(0, ${((1 - t) * 20).toFixed(1)}px, 0)`;
        });
      }

      // Phase 2: Grand Opera Crimson Velvet Curtains sweep closed (0.954 -> 0.988)
      const cInner = easeInOutCubic(rangeProgress(p, win.curtainStart - 0.004, win.curtainEnd - 0.004));
      const cMain = easeInOutCubic(rangeProgress(p, win.curtainStart, win.curtainEnd));

      if (curtainWrapRef.current) {
        curtainWrapRef.current.style.visibility = cInner <= 0.001 ? 'hidden' : 'visible';
      }
      if (leftInnerRef.current) {
        leftInnerRef.current.style.transform = `translate3d(${(-(1 - cInner) * 105).toFixed(2)}%, 0, 0) scaleX(${(0.9 + cInner * 0.1).toFixed(3)})`;
        leftInnerRef.current.style.opacity = (cInner * 0.95).toFixed(3);
      }
      if (rightInnerRef.current) {
        rightInnerRef.current.style.transform = `translate3d(${((1 - cInner) * 105).toFixed(2)}%, 0, 0) scaleX(${(0.9 + cInner * 0.1).toFixed(3)})`;
        rightInnerRef.current.style.opacity = (cInner * 0.95).toFixed(3);
      }
      if (leftMainRef.current) {
        leftMainRef.current.style.transform = `translate3d(${(-(1 - cMain) * 103).toFixed(2)}%, 0, 0) scaleX(${(0.86 + cMain * 0.14).toFixed(3)})`;
      }
      if (rightMainRef.current) {
        rightMainRef.current.style.transform = `translate3d(${((1 - cMain) * 103).toFixed(2)}%, 0, 0) scaleX(${(0.86 + cMain * 0.14).toFixed(3)})`;
      }

      // Phase 3: Borderless Minimalist Replay Prompt (0.985 -> 0.998)
      const rIn = easeOutCubic(rangeProgress(p, 0.984, 0.997));
      section.dataset.interactive = rIn > 0.5 ? 'true' : 'false';
      if (replayPromptRef.current) {
        replayPromptRef.current.style.opacity = rIn.toFixed(3);
        replayPromptRef.current.style.transform = prefersReduced
          ? 'translate3d(-50%, 0, 0)'
          : `translate3d(-50%, ${((1 - rIn) * 12).toFixed(1)}px, 0)`;
      }
    });
  }, [subscribeTimeline, lines.length]);

  return (
    <section
      ref={sectionRef}
      aria-label="Penutup dan Epilog XII E IPS"
      data-interactive="false"
      style={{ visibility: 'hidden', opacity: 0, pointerEvents: 'none' }}
      className="stage-room absolute inset-0 w-full h-full overflow-hidden flex items-center justify-center select-none will-change-[opacity]"
    >
      {/* Phase 1: Pure Floating Poetic Epilogue in Deep Space */}
      <div
        ref={epilogueRefCallback => {
          epilogueWrapRef.current = epilogueRefCallback;
        }}
        className="relative z-10 max-w-3xl mx-auto px-6 text-center flex flex-col items-center gap-4"
      >
        {lines.map((line, i) => (
          <p
            key={i}
            data-epilogue-line
            className="type-poetic italic text-[#F4EFEA]/92 will-change-[transform,opacity]"
            style={{ fontSize: 'clamp(1.2rem, 1rem + 1.05vw, 1.95rem)' }}
          >
            {line}
          </p>
        ))}

        <div data-epilogue-line className="pavilion-hairline w-40 sm:w-56 my-3" />

        <div data-epilogue-line className="flex flex-col items-center gap-1.5 will-change-[transform,opacity]">
          <p className="type-monument text-xs sm:text-sm tracking-[0.38em] text-[#D6B98C] uppercase">
            {closing?.credits || 'XII E IPS — CLASS OF 2027'}
          </p>
          <p className="type-poetic italic text-base sm:text-lg text-[#D6B98C]/80">
            “{closing?.closingQuote || 'Every ending is a quiet beginning'}”
          </p>
        </div>
      </div>

      {/* Phase 2: Closing Multi-Layered Opera Velvet Curtains */}
      <div
        ref={curtainWrapRef}
        style={{ visibility: 'hidden' }}
        className="absolute inset-0 z-20 pointer-events-none"
      >
        <TheatricalCurtains
          leftMainRef={leftMainRef}
          rightMainRef={rightMainRef}
          leftInnerRef={leftInnerRef}
          rightInnerRef={rightInnerRef}
          zIndexClass="z-20"
        />
      </div>

      {/* Phase 3: Borderless Minimalist Replay Prompt (Mirrors "SCROLL TO ENTER") */}
      <div
        ref={replayPromptRef}
        style={{
          opacity: 0,
          pointerEvents: 'none',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        className="absolute bottom-7 left-1/2 z-30 will-change-[transform,opacity]"
      >
        <button
          type="button"
          onClick={onReplay}
          data-testid="replay-from-start"
          className="stage-hit ghost-action min-h-[48px] px-6 py-2 flex-col gap-2.5 cursor-pointer"
        >
          <span className="scroll-thread-line w-[1px] h-8 bg-gradient-to-t from-[#D6B98C] to-transparent origin-bottom" />
          <span className="text-[0.63rem] tracking-[0.46em] uppercase text-[#D6B98C]/90 whitespace-nowrap">
            PUTAR ULANG DARI AWAL
          </span>
        </button>
      </div>
    </section>
  );
}
