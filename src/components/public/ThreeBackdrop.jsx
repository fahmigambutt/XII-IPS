import React, { useEffect, useRef, useState } from 'react';
import { SpaceEngine } from '../../three/SpaceEngine.js';

/**
 * Deterministic Royal Maroon & Champagne-Gold fallback starfield
 * used only when a device lacks WebGL support.
 */
const FALLBACK_STARS = Array.from({ length: 68 }, (_, i) => {
  const x = ((i * 37 + 13) % 97) + 1.5;
  const y = ((i * 53 + 29) % 95) + 2.5;
  const isGold = i % 3 === 0;
  const isRose = !isGold && i % 5 === 0;
  const color = isGold ? '#DFC292' : isRose ? '#F2CFD6' : '#FAF6F2';
  const size = i % 6 === 0 ? 2.2 : 1.3;
  const opacity = isGold ? 0.85 : 0.72;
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
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#060204]"
      aria-hidden="true"
      data-webgl-status={webglFailed ? 'fallback' : 'active'}
    >
      {webglFailed ? (
        <div
          className="relative w-full h-full"
          style={{
            background:
              'linear-gradient(145deg, #060204 0%, #26040C 38%, #090205 68%, #380611 100%)',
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
