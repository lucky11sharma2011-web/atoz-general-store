import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  storeName: string;
  logoUrl?: string | null;
  tagline?: string | null;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  storeName,
  logoUrl,
  tagline,
}) => {
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 950);
    const removeTimer = setTimeout(() => setGone(true), 1300);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#F8CB46] via-[#FACC15] to-amber-300 transition-all duration-350 ease-out ${
        fading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div className="relative flex flex-col items-center text-center">
        <div className="relative mb-5">
          <span className="absolute -inset-3 rounded-[2rem] bg-white/40 animate-ping" />
          <div className="relative w-24 h-24 rounded-3xl bg-white p-1.5 shadow-2xl border-2 border-red-500/80 animate-splash-logo flex items-center justify-center overflow-hidden">
            <img
              src={logoUrl || '/icon-192.svg'}
              alt={storeName}
              className="w-full h-full object-cover rounded-2xl"
            />
          </div>
        </div>

        <div className="animate-splash-text space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            {storeName || 'A to Z General Store'}
          </h1>
          <span className="inline-block px-3.5 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold shadow-md">
            {tagline || '15 Min Delivery in Polpol'}
          </span>
        </div>
      </div>
    </div>
  );
};
