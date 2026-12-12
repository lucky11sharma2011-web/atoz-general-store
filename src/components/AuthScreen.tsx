import React, { useState } from 'react';
import { ShieldCheck, Store, User, AlertCircle, Zap, Bike } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { UserRole } from '../types/database';

interface AuthScreenProps {
  onEnterDemo: (role: UserRole) => void;
  title?: string;
  subtitle?: string;
  targetRole?: UserRole;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onEnterDemo,
  title = 'A to Z General Store',
  subtitle = 'Fresh groceries, dairy, snacks & essentials delivered in 15 mins.',
  targetRole = 'customer',
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('Supabase keys are not configured in .env yet. Use Demo Mode below to preview.');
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
          <div className="w-16 h-16 rounded-2xl btn-3d-yellow flex items-center justify-center mb-4">
            <Zap className="w-8 h-8 text-red-600 fill-red-600" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 text-xs font-extrabold mb-3">
            15 Mins Superfast Local Delivery
          </span>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-xs">{subtitle}</p>

          {!isSupabaseConfigured && (
            <div className="mt-5 w-full rounded-2xl bg-yellow-50 border border-yellow-300 p-3.5 text-left flex gap-2.5 items-start">
              <AlertCircle className="w-4 h-4 text-yellow-700 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <span className="font-bold text-slate-900">Preview Mode Active:</span>{' '}
                Add <code className="bg-yellow-200/60 px-1 rounded">VITE_SUPABASE_URL</code> and{' '}
                <code className="bg-yellow-200/60 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="bg-yellow-200/60 px-1 rounded">.env</code> for live Google Auth & Realtime DB.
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
              : 'Continue with Google'}
          </button>

          <div className="w-full flex items-center gap-3 my-6">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
              Instant Demo Preview
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {targetRole === 'owner' ? (
            <button
              type="button"
              onClick={() => onEnterDemo('owner')}
              className="w-full btn-3d-red rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer"
            >
              <Store className="w-4 h-4" />
              Enter Admin Demo
            </button>
          ) : targetRole === 'rider' ? (
            <button
              type="button"
              onClick={() => onEnterDemo('rider')}
              className="w-full btn-3d-yellow rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer"
            >
              <Bike className="w-4 h-4" />
              Enter Rider Demo
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onEnterDemo('customer')}
              className="w-full btn-3d-yellow rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 text-sm font-extrabold cursor-pointer"
            >
              <User className="w-4 h-4" />
              Explore Customer Storefront (Demo)
            </button>
          )}

          <div className="mt-6 flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-red-600" />
            <span>Secured by Supabase Auth & Row Level Security</span>
          </div>
        </div>
      </div>
    </div>
  );
};
