import React, { useEffect, useRef, useState } from 'react';
import { SpaceEngine } from '../../three/SpaceEngine.js';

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
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
      data-webgl-status={webglFailed ? 'fallback' : 'active'}
    >
      {webglFailed ? (
        <div
          className="w-full h-full"
          style={{
            background:
              'radial-gradient(ellipse 65% 50% at 50% 42%, rgba(158, 17, 36, 0.26), rgba(92, 7, 17, 0.12) 52%, #050304 100%)',
          }}
        />
      ) : (
        <canvas ref={canvasRef} className="w-full h-full block" />
      )}
    </div>
  );
}
