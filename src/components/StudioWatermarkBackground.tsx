import React from 'react';

const WATERMARK_CELLS = Array.from({ length: 12 }, (_, idx) => idx);

export const StudioWatermarkBackground: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[15] pointer-events-none select-none overflow-hidden no-print"
    >
      <div className="w-[140vw] h-[140dvh] -ml-[20vw] -mt-[20dvh] grid grid-cols-2 sm:grid-cols-3 gap-12 sm:gap-16 items-center justify-items-center -rotate-[26deg]">
        {WATERMARK_CELLS.map((cell) => (
          <span
            key={cell}
            className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-slate-900/[0.045] whitespace-nowrap"
          >
            Made by Sunil Digital Studio
          </span>
        ))}
      </div>
    </div>
  );
};
