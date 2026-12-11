import React, { useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface InstallAppBannerProps {
  appName: string;
  isAdmin?: boolean;
}

export const InstallAppBanner: React.FC<InstallAppBannerProps> = ({
  appName,
  isAdmin = false,
}) => {
  const { canInstall, hasNativePrompt, isIOS, isStandalone, triggerInstall } =
    usePwaInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isStandalone || dismissed || !canInstall) return null;

  const handleInstall = async () => {
    const res = await triggerInstall();
    if (res === 'ios') {
      setShowIosGuide(true);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-2.5 no-print">
      <div
        className={`rounded-2xl p-3 flex items-center justify-between gap-3 border shadow-md ${
          isAdmin
            ? 'bg-red-600 text-white border-red-700'
            : 'bg-[#F8CB46] text-slate-900 border-yellow-500'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isAdmin ? 'bg-white/20 text-white' : 'bg-red-600 text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">
              Download {appName} App
            </p>
            {isIOS && !hasNativePrompt ? (
              <p className="text-[11px] opacity-90 flex items-center gap-1 flex-wrap">
                Tap <Share className="w-3 h-3 inline" /> Share &rarr;{' '}
                <span className="font-bold">Add to Home Screen</span>
              </p>
            ) : (
              <p className="text-[11px] opacity-90 truncate">
                1-tap home screen launch &amp; instant order alerts
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleInstall()}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
              isAdmin
                ? 'bg-yellow-400 text-slate-900 hover:bg-yellow-300'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install prompt"
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div className="mt-2 rounded-xl bg-white border border-slate-200 p-3 text-xs text-slate-700 shadow">
          On iPhone/iPad Safari: tap the <strong>Share</strong> icon at the bottom of your screen, then scroll down and select <strong>Add to Home Screen</strong>.
        </div>
      )}
    </div>
  );
};
