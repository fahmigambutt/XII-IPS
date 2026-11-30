import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import PersistentHUD from '../components/public/PersistentHUD.jsx';
import ThreeBackdrop from '../components/public/ThreeBackdrop.jsx';
import Room1Opening from '../components/public/Room1Opening.jsx';
import Room2Teacher from '../components/public/Room2Teacher.jsx';
import Room3StudentsRack from '../components/public/Room3StudentsRack.jsx';
import Room4MemoriesRail from '../components/public/Room4MemoriesRail.jsx';
import Room5Anonymous from '../components/public/Room5Anonymous.jsx';
import Room6Closing from '../components/public/Room6Closing.jsx';
import { ROOM_WINDOWS, clamp01 } from '../data/timelineConfig.js';
import {
  loadPavilionData,
  readLocalSnapshot,
  submitAnonymousMessage,
} from '../services/storageService.js';

const TOTAL_SCROLL_VH = 1450;

export default function ShowcasePage() {
  const [data, setData] = useState(() => readLocalSnapshot());

  const spaceEngineRef = useRef(null);
  const lenisRef = useRef(null);
  const progressBarRef = useRef(null);
  const scrollHintRef = useRef(null);
  const subscribersRef = useRef(new Set());

  const subscribeTimeline = useCallback((fn) => {
    subscribersRef.current.add(fn);
    return () => {
      subscribersRef.current.delete(fn);
    };
  }, []);

  const dispatchTimeline = useCallback((progress, velocity = 0) => {
    const p = clamp01(progress);

    if (progressBarRef.current) {
      progressBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
    }
    if (scrollHintRef.current) {
      const hintOpacity = p < 0.018 ? 0.9 * (1 - p / 0.018) : 0;
      scrollHintRef.current.style.opacity = hintOpacity.toFixed(3);
    }
    if (spaceEngineRef.current) {
      spaceEngineRef.current.setScroll(p, velocity);
    }
    subscribersRef.current.forEach((fn) => fn(p));
  }, []);

  useEffect(() => {
    let alive = true;
    loadPavilionData({ includeHidden: false }).then(({ data: loaded }) => {
      if (!alive) return;
      setData(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  const readWindowProgress = useCallback(() => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = new Lenis({
      lerp: prefersReduced ? 1 : 0.085,
      smoothWheel: !prefersReduced,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.35,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const loop = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    lenis.on('scroll', (e) => {
      dispatchTimeline(readWindowProgress(), e.velocity || 0);
    });

    const onNativeScroll = () => {
      dispatchTimeline(readWindowProgress(), lenis.velocity || 0);
    };
    const onResize = () => {
      dispatchTimeline(readWindowProgress(), 0);
    };

    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    // Initial paint sync so Room 1 renders immediately and Rooms 2..6 stay hidden
    dispatchTimeline(readWindowProgress(), 0);

    window.__PAVILION__ = {
      scrollToProgress: (p, immediate = false) => {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const targetY = clamp01(p) * maxScroll;
        lenis.scrollTo(targetY, {
          immediate,
          duration: immediate ? 0 : 1.2,
          easing: (t) => 1 - Math.pow(1 - t, 4),
        });
        if (immediate) {
          window.scrollTo(0, targetY);
          dispatchTimeline(clamp01(p), 0);
        }
      },
      windows: ROOM_WINDOWS,
      getEngine: () => spaceEngineRef.current,
    };
    document.documentElement.dataset.ready = 'true';

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('resize', onResize);
      delete window.__PAVILION__;
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [dispatchTimeline, readWindowProgress]);

  const scrollToProgress = useCallback(
    (targetP) => {
      const clamped = clamp01(targetP);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const targetY = clamped * maxScroll;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(targetY, {
          duration: 1.2,
          easing: (t) => 1 - Math.pow(1 - t, 4),
        });
      } else {
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    },
    [],
  );

  const handleAddMessage = useCallback(async (payload) => {
    const created = await submitAnonymousMessage(payload);
    setData((prev) => ({
      ...prev,
      messages: [created, ...(prev.messages || []).filter((m) => m.id !== created.id)],
    }));
  }, []);

  const handleReplay = useCallback(() => {
    scrollToProgress(0);
  }, [scrollToProgress]);

  return (
    <div className="relative w-full bg-[#040405] text-[#F4EFEA]">
      <ThreeBackdrop engineRef={spaceEngineRef} />

      <PersistentHUD
        classNameTitle={data.meta?.className || 'XII E IPS'}
        audioUrl={data.meta?.audioUrl || ''}
        progressBarRef={progressBarRef}
        scrollHintRef={scrollHintRef}
      />

      {/* Master Isolated 3D Spatial Viewport Stage — zero vertical section overlap ever */}
      <main
        className="fixed inset-0 z-10 w-full h-[100dvh] overflow-hidden pointer-events-none"
        style={{ perspective: '1400px', transformStyle: 'preserve-3d' }}
      >
        <Room1Opening meta={data.meta} subscribeTimeline={subscribeTimeline} />
        <Room2Teacher teacher={data.teacher} subscribeTimeline={subscribeTimeline} />
        <Room3StudentsRack
          students={data.students}
          subscribeTimeline={subscribeTimeline}
          scrollToProgress={scrollToProgress}
        />
        <Room4MemoriesRail
          memories={data.memories}
          subscribeTimeline={subscribeTimeline}
          scrollToProgress={scrollToProgress}
        />
        <Room5Anonymous
          messages={data.messages}
          students={data.students}
          teacherName={data.teacher?.name}
          onAddMessage={handleAddMessage}
          subscribeTimeline={subscribeTimeline}
        />
        <Room6Closing
          closing={data.closing}
          onReplay={handleReplay}
          subscribeTimeline={subscribeTimeline}
        />
      </main>

      {/* Physical Native Scroll Runway */}
      <div
        aria-hidden="true"
        style={{ height: `${TOTAL_SCROLL_VH}vh` }}
        className="w-full pointer-events-none select-none"
      />
    </div>
  );
}
