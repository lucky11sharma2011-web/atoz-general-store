import React, { useState } from 'react';
import { MapPin, Phone, CheckCircle2, Navigation, Loader2 } from 'lucide-react';
import { detectCurrentLocation } from '../utils/location';

interface OnboardingModalProps {
  initialName?: string | null;
  onSave: (
    phone: string,
    address: string,
    lat?: number,
    lng?: number,
    mapsUrl?: string
  ) => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialName,
  onSave,
}) => {
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | undefined>();
  const [lng, setLng] = useState<number | undefined>();
  const [mapsUrl, setMapsUrl] = useState<string | undefined>();
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDetectLocation = async () => {
    setDetecting(true);
    setError(null);
    try {
      const loc = await detectCurrentLocation();
      setAddress(loc.address);
      setLat(loc.lat);
      setLng(loc.lng);
      setMapsUrl(loc.mapsUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to detect your location.'
      );
    } finally {
      setDetecting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6-9).');
      return;
    }
    if (address.trim().length < 10) {
      setError('Please enter your complete delivery address.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave(cleanedPhone, address.trim(), lat, lng, mapsUrl);
    } catch (err) {
      console.error('Onboarding save failed:', err);
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to save details.';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md glass-modal rounded-3xl p-6 sm:p-7">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-yellow-100 border border-yellow-300 text-yellow-900 text-xs font-extrabold mb-3">
          One-Time Quick Setup
        </span>

        <h2 className="text-xl font-black text-slate-900">
          Welcome{initialName ? `, ${initialName.split(' ')[0]}` : ''}!
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Enter your 10-digit mobile number & delivery address for 15-minute delivery.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              10-Digit Indian Mobile Number
            </label>
            <div className="relative flex items-center">
              <Phone className="w-4 h-4 text-red-600 absolute left-3.5 pointer-events-none" />
              <span className="absolute left-9 text-xs font-bold text-slate-500">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                required
                className="w-full input-clean rounded-xl pl-16 pr-4 py-3 text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700">
                Full Delivery Address
              </label>
              <button
                type="button"
                onClick={() => void handleDetectLocation()}
                disabled={detecting}
                className="text-[11px] font-bold text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
              >
                {detecting ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Navigation className="w-3 h-3" />
                )}
                Detect My Current Location
              </button>
            </div>
            <div className="relative">
              <MapPin className="w-4 h-4 text-red-600 absolute left-3.5 top-3.5 pointer-events-none" />
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Flat / House No., Building, Street, Landmark..."
                required
                className="w-full input-clean rounded-xl pl-10 pr-4 py-3 text-sm resize-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full btn-3d-red rounded-2xl py-3.5 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving Details...' : 'Save & Start Shopping'}
          </button>
        </form>
      </div>
    </div>
  );
};
