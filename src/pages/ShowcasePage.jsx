import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import PersistentHUD from '../components/public/PersistentHUD.jsx';
import ThreeBackdrop from '../components/public/ThreeBackdrop.jsx';
import Room1Opening from '../components/public/Room1Opening.jsx';
import Room2Teacher from '../components/public/Room2Teacher.jsx';
import Room3StudentsRack from '../components/public/Room3StudentsRack.jsx';
import Room4MemoriesRail from '../components/public/Room4MemoriesRail.jsx';
import Room5Anonymous from '../components/public/Room5Anonymous.jsx';
import Room6Closing from '../components/public/Room6Closing.jsx';
import {
  loadPavilionData,
  readLocalSnapshot,
  submitAnonymousMessage,
} from '../services/storageService.js';

gsap.registerPlugin(ScrollTrigger);

export default function ShowcasePage() {
  const [data, setData] = useState(() => readLocalSnapshot());
  const [activeRoom, setActiveRoom] = useState(1);
  const [scrollProgress, setScrollProgress] = useState(0);

  const spaceEngineRef = useRef(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    let alive = true;
    loadPavilionData({ includeHidden: false }).then(({ data: loaded }) => {
      if (!alive) return;
      setData(loaded);
      requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = new Lenis({
      duration: prefersReduced ? 0.01 : 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: !prefersReduced,
      touchMultiplier: 1.5,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      const prog = Number(e.progress) || 0;
      setScrollProgress(prog);
      if (spaceEngineRef.current) {
        spaceEngineRef.current.setScroll(prog, e.velocity);
      }
    });

    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 180);

    window.__PAVILION__ = {
      scrollTo: (y) => lenis.scrollTo(y, { immediate: false }),
      getEngine: () => spaceEngineRef.current,
    };
    document.documentElement.dataset.ready = 'true';

    return () => {
      clearTimeout(refreshTimer);
      delete window.__PAVILION__;
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
      ScrollTrigger.getAll().forEach((st) => st.kill());
    };
  }, []);

  const scrollToY = useCallback((targetY) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.1 });
    } else {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  const handleEnterRoom = useCallback((roomNum) => {
    setActiveRoom(roomNum);
  }, []);

  const handleAddMessage = useCallback(async (payload) => {
    const created = await submitAnonymousMessage(payload);
    setData((prev) => ({
      ...prev,
      messages: [created, ...(prev.messages || []).filter((m) => m.id !== created.id)],
    }));
  }, []);

  const handleReplay = useCallback(() => {
    scrollToY(0);
  }, [scrollToY]);

  return (
    <div className="relative min-h-screen w-full bg-[#050304] text-[#F4EFEA] touch-pan-y">
      <ThreeBackdrop engineRef={spaceEngineRef} />

      <PersistentHUD
        classNameTitle={data.meta?.className || 'XII E IPS'}
        activeRoom={activeRoom}
        scrollProgress={scrollProgress}
        audioUrl={data.meta?.audioUrl || ''}
      />

      <main className="relative z-10">
        <Room1Opening meta={data.meta} onEnterRoom={handleEnterRoom} />
        <Room2Teacher teacher={data.teacher} onEnterRoom={handleEnterRoom} />
        <Room3StudentsRack
          students={data.students}
          scrollToY={scrollToY}
          onEnterRoom={handleEnterRoom}
        />
        <Room4MemoriesRail
          memories={data.memories}
          scrollToY={scrollToY}
          onEnterRoom={handleEnterRoom}
        />
        <Room5Anonymous
          messages={data.messages}
          students={data.students}
          teacherName={data.teacher?.name}
          onAddMessage={handleAddMessage}
          onEnterRoom={handleEnterRoom}
        />
        <Room6Closing
          closing={data.closing}
          classNameTitle={data.meta?.className || 'XII E IPS'}
          onReplay={handleReplay}
          onEnterRoom={handleEnterRoom}
        />
      </main>
    </div>
  );
}
