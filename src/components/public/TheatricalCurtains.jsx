import React from 'react';

/**
 * Floor-to-ceiling Grand Opera Crimson Velvet Curtains.
 * Uses compositor-only transforms (translate3d / scaleX / opacity)
 * with multi-harmonic cylindrical velvet folds, a soft rolled leading hem,
 * and trailing sheer under-drapes — zero rigid horizontal valance bars,
 * zero harsh borders, and zero narrow center-seam artifacts.
 */
export default function TheatricalCurtains({
  leftMainRef,
  rightMainRef,
  leftInnerRef,
  rightInnerRef,
  glowRef,
  zIndexClass = 'z-30',
}) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 ${zIndexClass} pointer-events-none overflow-hidden select-none`}
    >
      {/* Wide Diffused Stage Footlight Bloom */}
      {glowRef && (
        <div
          ref={glowRef}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[88vw] max-w-[920px] h-[80vh] rounded-full will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse 55% 50% at 50% 52%, rgba(214, 185, 140, 0.16) 0%, rgba(158, 17, 36, 0.22) 36%, rgba(92, 7, 17, 0.07) 58%, transparent 78%)',
          }}
        />
      )}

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
              'linear-gradient(180deg, transparent 8%, rgba(214,185,140,0.45) 35%, rgba(244,239,234,0.55) 50%, rgba(214,185,140,0.45) 65%, transparent 92%)',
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
              'linear-gradient(180deg, transparent 8%, rgba(214,185,140,0.45) 35%, rgba(244,239,234,0.55) 50%, rgba(214,185,140,0.45) 65%, transparent 92%)',
          }}
        />
      </div>

      {/* Soft Upper Proscenium Shadow Vignette (no hard horizontal line) */}
      <div
        className="absolute top-0 inset-x-0 h-28"
        style={{
          background:
            'linear-gradient(180deg, rgba(3, 0, 1, 0.78) 0%, rgba(3, 0, 1, 0.28) 52%, transparent 100%)',
        }}
      />
    </div>
  );
}
