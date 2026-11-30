import React, { useEffect, useRef, useState } from 'react';
import { SpaceEngine } from '../../three/SpaceEngine.js';

/**
 * Deterministic minimalist CSS micro-stars used only when WebGL is unavailable,
 * preserving the crisp white, muted silver, and sparse #C9A96E champagne-gold aesthetic.
 */
const FALLBACK_STARS = Array.from({ length: 56 }, (_, i) => {
  const x = ((i * 37 + 13) % 97) + 1.5;
  const y = ((i * 53 + 29) % 95) + 2.5;
  const isGold = i % 13 === 0;
  const isSilver = !isGold && i % 3 === 1;
  const color = isGold ? '#C9A96E' : isSilver ? '#A6ADBA' : '#F8F9FB';
  const size = i % 6 === 0 ? 2 : 1.25;
  const opacity = isGold ? 0.78 : isSilver ? 0.62 : 0.86;
  return { id: i, x, y, color, size, opacity };
});

export default function ThreeBackdrop({ engineRef }) {
  const canvasRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let engine = null;
    try {
      engine = new SpaceEngine(canvas);
      if (engineRef) engineRef.current = engine;
    } catch {
      setWebglFailed(true);
    }

    return () => {
      if (engineRef) engineRef.current = null;
      engine?.dispose();
    };
  }, [engineRef]);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#040405]"
      aria-hidden="true"
      data-webgl-status={webglFailed ? 'fallback' : 'active'}
    >
      {webglFailed ? (
        <div
          className="relative w-full h-full"
          style={{
            background: 'linear-gradient(180deg, #040405 0%, #0A0A0C 50%, #040405 100%)',
          }}
        >
          {FALLBACK_STARS.map((s) => (
            <span
              key={s.id}
              style={{
                position: 'absolute',
                left: `${s.x}%`,
                top: `${s.y}%`,
                width: `${s.size}px`,
                height: `${s.size}px`,
                backgroundColor: s.color,
                opacity: s.opacity,
                borderRadius: '9999px',
              }}
            />
          ))}
        </div>
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  );
}
