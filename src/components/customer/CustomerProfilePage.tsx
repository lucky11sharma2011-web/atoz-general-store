import React, { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  Navigation,
  Loader2,
  Save,
  AlertTriangle,
} from 'lucide-react';
import type { Profile, SavedAddress, StoreSettings } from '../../types/database';
import {
  calculateDistanceKm,
  detectCurrentLocation,
  reverseGeocodeCoords,
} from '../../utils/location';

const InteractiveMapPicker = lazy(() =>
  import('../InteractiveMapPicker').then((m) => ({ default: m.InteractiveMapPicker }))
);

interface CustomerProfilePageProps {
  profile: Profile;
  storeSettings: StoreSettings;
  onSaveProfile: (updates: Partial<Profile>) => Promise<void>;
}

export const CustomerProfilePage: React.FC<CustomerProfilePageProps> = ({
  profile,
  storeSettings,
  onSaveProfile,
}) => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(profile.phone || '');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState<string | null>(null);

  const [addresses, setAddresses] = useState<SavedAddress[]>(
    profile.saved_addresses && profile.saved_addresses.length > 0
      ? profile.saved_addresses
      : profile.address
      ? [
          {
            label: 'Home',
            address: profile.address,
            lat: profile.lat ?? storeSettings.store_lat,
            lng: profile.lng ?? storeSettings.store_lng,
            maps_url: profile.maps_url ?? null,
          },
        ]
      : []
  );

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work/Shop' | 'Other'>('Home');
  const [addrText, setAddrText] = useState('');
  const [addrLat, setAddrLat] = useState(profile.lat ?? storeSettings.store_lat ?? 24.0408);
  const [addrLng, setAddrLng] = useState(profile.lng ?? storeSettings.store_lng ?? 84.0715);
  const [detecting, setDetecting] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPhone(true);
    setPhoneMsg(null);
    try {
      await onSaveProfile({ phone: phone.replace(/\D/g, '') });
      setPhoneMsg('Phone number updated!');
    } catch (err) {
      setPhoneMsg(err instanceof Error ? err.message : 'Failed to update phone.');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleAutoDetect = async () => {
    setDetecting(true);
    setGpsNotice(null);
    try {
      const loc = await detectCurrentLocation();
      setAddrLat(loc.lat);
      setAddrLng(loc.lng);
      setAddrText(loc.address);
      setGpsNotice('Location detected! Drag pin on map if needed.');
    } catch (err) {
      setGpsNotice(
        err instanceof Error
          ? `${err.message} Tap/drag pin on map below to set exact house location.`
          : 'Tap/drag pin on map below to set location.'
      );
    } finally {
      setDetecting(false);
    }
  };

  const handleMapPinChange = async (lat: number, lng: number) => {
    setAddrLat(lat);
    setAddrLng(lng);
    const rev = await reverseGeocodeCoords(lat, lng);
    setAddrText(rev);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addrText.trim().length < 6) return;

    const newEntry: SavedAddress = {
      label: addrLabel,
      address: addrText.trim(),
      lat: addrLat,
      lng: addrLng,
      maps_url: `https://www.google.com/maps?q=${addrLat},${addrLng}`,
    };

    const nextList =
      editingIdx !== null
        ? addresses.map((a, i) => (i === editingIdx ? newEntry : a))
        : [...addresses, newEntry];

    setAddresses(nextList);
    await onSaveProfile({
      saved_addresses: nextList,
      address: newEntry.address,
      lat: newEntry.lat,
      lng: newEntry.lng,
      maps_url: newEntry.maps_url,
    });

    setShowAddForm(false);
    setEditingIdx(null);
    setAddrText('');
  };

  const handleSetDefault = async (addr: SavedAddress) => {
    await onSaveProfile({
      address: addr.address,
      lat: addr.lat ?? null,
      lng: addr.lng ?? null,
      maps_url: addr.maps_url ?? null,
    });
  };

  const handleDeleteAddr = async (idx: number) => {
    const nextList = addresses.filter((_, i) => i !== idx);
    setAddresses(nextList);
    const nextDefault = nextList[0];
    await onSaveProfile({
      saved_addresses: nextList,
      address: nextDefault?.address ?? profile.address,
      lat: nextDefault?.lat ?? profile.lat,
      lng: nextDefault?.lng ?? profile.lng,
    });
  };

  const pinDistance = calculateDistanceKm(
    addrLat,
    addrLng,
    storeSettings.store_lat,
    storeSettings.store_lng
  );
  const pinOutside = pinDistance > storeSettings.delivery_radius_km;

  return (
    <div className="min-h-dvh pb-16 bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 glass-sticky px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn-3d-white rounded-xl p-2 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-black text-slate-900">
            My Profile &amp; Addresses
          </h1>
          <div className="w-9" />
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 space-y-5">
        {/* Google Profile Info */}
        <section className="card-3d rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-4">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'User'}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#F8CB46] shadow"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-[#F8CB46] flex items-center justify-center">
                <User className="w-7 h-7 text-red-600" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-black text-slate-900 truncate">
                {profile.full_name || 'Customer'}
              </h2>
              <p className="text-xs text-slate-500 truncate">{profile.email}</p>
            </div>
          </div>

          <form onSubmit={handleSavePhone} className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              Mobile Number
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-red-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile number"
                  className="w-full input-clean rounded-xl pl-9 pr-3 py-2.5 text-xs font-bold"
                />
              </div>
              <button
                type="submit"
                disabled={savingPhone}
                className="btn-3d-yellow rounded-xl px-4 py-2.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingPhone ? '...' : 'Save'}
              </button>
            </div>
            {phoneMsg && (
              <p className="text-xs font-bold text-emerald-700">{phoneMsg}</p>
            )}
          </form>
        </section>

        {/* Multiple Saved Addresses */}
        <section className="card-3d rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-red-600" />
              Saved Delivery Addresses
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditingIdx(null);
                setAddrLabel('Home');
                setAddrText('');
                setShowAddForm((s) => !s);
              }}
              className="btn-3d-red rounded-xl px-3 py-1.5 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Address
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSaveAddress}
              className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3"
            >
              <div className="flex gap-2">
                {(['Home', 'Work/Shop', 'Other'] as const).map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setAddrLabel(lbl)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                      addrLabel === lbl
                        ? 'bg-[#F8CB46] border-yellow-500 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">
                  Pin Location ({pinDistance.toFixed(1)} km from shop)
                </span>
                <button
                  type="button"
                  onClick={() => void handleAutoDetect()}
                  disabled={detecting}
                  className="btn-3d-yellow rounded-xl px-3 py-1.5 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  {detecting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Navigation className="w-3 h-3 text-red-600" />
                  )}
                  Auto-Detect Location
                </button>
              </div>

              {gpsNotice && (
                <p className="text-[11px] font-bold text-slate-700 bg-yellow-100 px-2.5 py-1 rounded-lg">
                  {gpsNotice}
                </p>
              )}

              {pinOutside && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-bold text-red-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Outside {storeSettings.delivery_radius_km} km delivery zone of{' '}
                  {storeSettings.allowed_area_name}.
                </div>
              )}

              <Suspense
                fallback={
                  <div className="h-52 rounded-2xl bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                    Loading map...
                  </div>
                }
              >
                <InteractiveMapPicker
                  lat={addrLat}
                  lng={addrLng}
                  heightClass="h-52"
                  onChange={(lat, lng) => void handleMapPinChange(lat, lng)}
                />
              </Suspense>

              <textarea
                rows={2}
                required
                value={addrText}
                onChange={(e) => setAddrText(e.target.value)}
                placeholder="House / Flat No., Street, Landmark..."
                className="w-full input-clean rounded-xl px-3 py-2 text-xs resize-none"
              />

              <button
                type="submit"
                className="w-full btn-3d-red rounded-xl py-2.5 text-xs font-extrabold cursor-pointer"
              >
                {editingIdx !== null ? 'Update Address' : 'Save Address'}
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {addresses.map((addr, idx) => {
              const isDefault = profile.address === addr.address;
              return (
                <div
                  key={`${addr.label}-${idx}`}
                  className={`rounded-2xl p-3.5 border flex items-start justify-between gap-3 ${
                    isDefault
                      ? 'bg-yellow-50 border-yellow-400'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold">
                        {addr.label}
                      </span>
                      {isDefault && (
                        <span className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 font-medium">
                      {addr.address}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefault(addr)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-extrabold cursor-pointer"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIdx(idx);
                        setAddrLabel(
                          (addr.label as 'Home' | 'Work/Shop' | 'Other') || 'Home'
                        );
                        setAddrText(addr.address);
                        setAddrLat(addr.lat ?? storeSettings.store_lat);
                        setAddrLng(addr.lng ?? storeSettings.store_lng);
                        setShowAddForm(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-yellow-100 text-[10px] font-extrabold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddr(idx)}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
