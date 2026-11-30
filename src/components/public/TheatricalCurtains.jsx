import React from 'react';

/**
 * Floor-to-ceiling Grand Opera Crimson Velvet Curtains.
 * Uses compositor-only transforms (translate3d / scaleX / opacity)
 * with multi-harmonic cylindrical velvet folds, a soft rolled leading hem,
 * and trailing sheer under-drapes — zero circular glow orbs or radial fog.
 */
export default function TheatricalCurtains({
  leftMainRef,
  rightMainRef,
  leftInnerRef,
  rightInnerRef,
  zIndexClass = 'z-30',
}) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 ${zIndexClass} pointer-events-none overflow-hidden select-none`}
    >
      {/* Trailing Velvet Under-Drape — Left */}
      <div
        ref={leftInnerRef}
        className="velvet-underdrape-left absolute inset-y-0 left-0 w-[52.5%]"
      />

      {/* Trailing Velvet Under-Drape — Right */}
      <div
        ref={rightInnerRef}
        className="velvet-underdrape-right absolute inset-y-0 right-0 w-[52.5%]"
      />

      {/* Main Floor-to-Ceiling Sculpted Velvet Drape — Left */}
      <div
        ref={leftMainRef}
        className="velvet-curtain-left absolute inset-y-0 left-0 w-[50.25%]"
      >
        <div className="velvet-leading-edge-left absolute inset-y-0 right-0 w-12" />
        <div
          className="absolute inset-y-0 right-[1px] w-[1px] opacity-25"
          style={{
            background:
              'linear-gradient(180deg, transparent 8%, rgba(201,169,110,0.45) 35%, rgba(244,239,234,0.55) 50%, rgba(201,169,110,0.45) 65%, transparent 92%)',
          }}
        />
      </div>

      {/* Main Floor-to-Ceiling Sculpted Velvet Drape — Right */}
      <div
        ref={rightMainRef}
        className="velvet-curtain-right absolute inset-y-0 right-0 w-[50.25%]"
      >
        <div className="velvet-leading-edge-right absolute inset-y-0 left-0 w-12" />
        <div
          className="absolute inset-y-0 left-[1px] w-[1px] opacity-25"
          style={{
            background:
              'linear-gradient(180deg, transparent 8%, rgba(201,169,110,0.45) 35%, rgba(244,239,234,0.55) 50%, rgba(201,169,110,0.45) 65%, transparent 92%)',
          }}
        />
      </div>

      {/* Soft Upper Obsidian Shadow Vignette */}
      <div
        className="absolute top-0 inset-x-0 h-28"
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 4, 5, 0.82) 0%, rgba(4, 4, 5, 0.28) 52%, transparent 100%)',
        }}
      />
    </div>
  );
}
