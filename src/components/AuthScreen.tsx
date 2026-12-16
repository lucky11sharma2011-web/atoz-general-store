import React, { useState } from 'react';
import { ShieldCheck, AlertCircle, Zap, Download } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { usePwaInstall } from '../hooks/usePwaInstall';
import type { UserRole } from '../types/database';
import { MadeByFooter } from './MadeByFooter';

interface AuthScreenProps {
  title?: string;
  subtitle?: string;
  targetRole?: UserRole;
  logoUrl?: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  title = 'A to Z General Store',
  subtitle = 'Fresh groceries, dairy, snacks & essentials delivered in 15 mins (Polpol, Daltonganj).',
  targetRole = 'customer',
  logoUrl,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { canInstall, triggerInstall } = usePwaInstall();

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('Supabase environment variables are missing. Please configure .env.');
      return;
    }

    setLoading(true);
    setError(null);
    const redirectTarget =
      targetRole === 'owner'
        ? `${window.location.origin}/admin`
        : targetRole === 'rider'
        ? `${window.location.origin}/delivery`
        : `${window.location.origin}/`;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTarget,
      },
    });

    if (oauthError) {
      setError(oauthError.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md glass-modal rounded-3xl p-7 sm:p-8 relative overflow-hidden">
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-2xl btn-3d-yellow flex items-center justify-center mb-4 overflow-hidden">
            {logoUrl && logoUrl !== '/icon-192.svg' ? (
              <img
                src={logoUrl}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <Zap className="w-8 h-8 text-red-600 fill-red-600" />
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 text-xs font-extrabold mb-3">
            15 Mins Superfast Local Delivery
          </span>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-xs">{subtitle}</p>

          {!isSupabaseConfigured && (
            <div className="mt-5 w-full rounded-2xl bg-red-50 border border-red-200 p-3.5 text-left flex gap-2.5 items-start">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-800 leading-relaxed">
                <span className="font-bold">Supabase Not Configured:</span> Add{' '}
                <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>{' '}
                in your environment.
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 w-full rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="mt-6 w-full btn-3d-white rounded-2xl py-3.5 px-5 flex items-center justify-center gap-3 font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.77 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.44c-.28 1.48-1.12 2.73-2.38 3.57l3.69 2.86c2.16-1.99 3.74-4.92 3.74-8.67z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#34A853"
                d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.69-2.86c-1.08.72-2.45 1.16-4.24 1.16-2.86 0-5.29-2.31-6.16-4.91H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            {loading
              ? 'Connecting to Google...'
              : targetRole === 'owner'
              ? 'Admin Sign In — Continue with Google'
              : targetRole === 'rider'
              ? 'A to Z Delivery Partner — Sign In with Google'
              : 'Continue with Google'}
          </button>

          {targetRole === 'rider' && canInstall && (
            <button
              type="button"
              onClick={() => void triggerInstall()}
              className="mt-3 w-full btn-3d-yellow rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer"
            >
              <Download className="w-4 h-4 text-red-600" />
              Install Delivery App
            </button>
          )}

          <div className="mt-6 flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-red-600" />
            <span>Secured by Supabase Auth &amp; Row Level Security</span>
          </div>
        </div>
      </div>
      <MadeByFooter className="mt-6 bg-transparent border-none" />
    </div>
  );
};
