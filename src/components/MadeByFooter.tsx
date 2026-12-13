import React from 'react';

export const MadeByFooter: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <footer
      className={`w-full py-4 px-4 text-center text-xs font-semibold text-slate-500 border-t border-slate-200/70 bg-white/60 select-none ${className}`}
    >
      Made by Sunil Digital Studio
    </footer>
  );
};
