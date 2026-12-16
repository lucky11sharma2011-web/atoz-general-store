import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Save, Printer, Navigation, Upload, QrCode, MessageCircle, ShieldPlus, Trash2, Bike } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { StoreSettings } from '../../types/database';
import { detectCurrentLocation } from '../../utils/location';
import { uploadCompressedImage, deleteStorageImage } from '../../utils/imageCompression';
import { supabase } from '../../lib/supabase';

const InteractiveMapPicker = lazy(() =>
  import('../InteractiveMapPicker').then((m) => ({ default: m.InteractiveMapPicker }))
);

interface BrandingLocationTabProps {
  storeSettings: StoreSettings;
  onSaveSettings: (updates: Partial<StoreSettings>) => Promise<void>;
}

export const BrandingLocationTab: React.FC<BrandingLocationTabProps> = ({
  storeSettings,
  onSaveSettings,
}) => {
  const [form, setForm] = useState<StoreSettings>(storeSettings);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showPoster, setShowPoster] = useState(false);

  useEffect(() => {
    setForm(storeSettings);
  }, [storeSettings]);
  const [offerText, setOfferText] = useState(
    'Weekend Dhamaka Offer at A to Z General Store! Get 10% OFF with code WELCOME10. Order now for 15-min delivery in Daltonganj!'
  );
  const [adminEmail, setAdminEmail] = useState('');
  const [adminList, setAdminList] = useState<string[]>([]);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  const [riderEmail, setRiderEmail] = useState('');
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [riderList, setRiderList] = useState<
    Array<{ email: string; name?: string | null; phone?: string | null }>
  >([]);
  const [riderMsg, setRiderMsg] = useState<string | null>(null);
  const [riderBusy, setRiderBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from('admin_invites')
      .select('email')
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) setAdminList(data.map((r) => (r as { email: string }).email));
      });

    void Promise.all([
      supabase.from('rider_invites').select('email, rider_name, rider_phone'),
      supabase
        .from('profiles')
        .select('email, full_name, phone')
        .eq('role', 'rider'),
    ]).then(([invitesRes, profilesRes]) => {
      const merged = new Map<
        string,
        { email: string; name?: string | null; phone?: string | null }
      >();
      for (const row of (invitesRes.data || []) as Array<{
        email: string;
        rider_name?: string | null;
        rider_phone?: string | null;
      }>) {
        merged.set(row.email.toLowerCase(), {
          email: row.email.toLowerCase(),
          name: row.rider_name,
          phone: row.rider_phone,
        });
      }
      for (const row of (profilesRes.data || []) as Array<{
        email: string;
        full_name?: string | null;
        phone?: string | null;
      }>) {
        const key = row.email.toLowerCase();
        const prev = merged.get(key);
        merged.set(key, {
          email: key,
          name: prev?.name || row.full_name,
          phone: prev?.phone || row.phone,
        });
      }
      setRiderList(Array.from(merged.values()));
    });
  }, []);

  const handleManageRider = async (
    email: string,
    name: string,
    phone: string,
    makeRider: boolean
  ) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setRiderMsg('Please enter a valid Gmail address.');
      return;
    }
    setRiderBusy(true);
    setRiderMsg(null);
    try {
      if (supabase) {
        const { error } = await supabase.rpc('manage_rider_role', {
          target_email: clean,
          r_name: name.trim(),
          r_phone: phone.replace(/\D/g, ''),
          make_rider: makeRider,
        });
        if (error) throw error;
      }
      if (makeRider) {
        setRiderList((prev) => {
          const filtered = prev.filter((r) => r.email !== clean);
          return [
            ...filtered,
            { email: clean, name: name.trim(), phone: phone.replace(/\D/g, '') },
          ];
        });
        setRiderEmail('');
        setRiderName('');
        setRiderPhone('');
        setRiderMsg(`Assigned Delivery Rider: ${clean}`);
      } else {
        setRiderList((prev) => prev.filter((r) => r.email !== clean));
        setRiderMsg(`Removed Delivery Rider: ${clean}`);
      }
    } catch (err) {
      setRiderMsg(
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to update rider role.'
      );
    } finally {
      setRiderBusy(false);
    }
  };

  const handleManageAdmin = async (email: string, makeAdmin: boolean) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setAdminMsg('Please enter a valid Gmail address.');
      return;
    }
    setAdminBusy(true);
    setAdminMsg(null);
    try {
      if (supabase) {
        const { error } = await supabase.rpc('manage_admin_role', {
          target_email: clean,
          make_admin: makeAdmin,
        });
        if (error) throw error;
      }
      if (makeAdmin) {
        setAdminList((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
        setAdminEmail('');
        setAdminMsg(`Granted Admin Access to ${clean}`);
      } else {
        setAdminList((prev) => prev.filter((e) => e !== clean));
        setAdminMsg(`Revoked Admin Access for ${clean}`);
      }
    } catch (err) {
      setAdminMsg(
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to update admin role.'
      );
    } finally {
      setAdminBusy(false);
    }
  };

  const uploadBrandingFile = async (
    file: File,
    field: 'logo_url' | 'shop_upi_qr_url' | 'banner_image_url'
  ) => {
    const folder = field === 'banner_image_url' ? 'branding/banner' : `branding/${field}`;
    const url = await uploadCompressedImage('product-images', folder, file);
    const prevDraftUrl = form[field];
    const savedUrl = storeSettings[field];
    if (prevDraftUrl && prevDraftUrl !== savedUrl && prevDraftUrl !== url) {
      await deleteStorageImage('product-images', prevDraftUrl);
    }
    setForm((prev) => ({ ...prev, [field]: url }));
  };

  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const handleDetectShopGps = async () => {
    setGpsStatus('Detecting GPS...');
    try {
      const loc = await detectCurrentLocation();
      setForm((prev) => ({ ...prev, store_lat: loc.lat, store_lng: loc.lng }));
      setGpsStatus('Shop GPS updated! Drag pin to fine-tune.');
    } catch (err) {
      setGpsStatus(
        err instanceof Error
          ? `${err.message} Tap/drag pin on map instead.`
          : 'Tap/drag pin on map to set shop location.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(false);
    setSaveError(null);
    try {
      const oldBannerUrl = storeSettings.banner_image_url;
      const oldLogoUrl = storeSettings.logo_url;
      const oldQrUrl = storeSettings.shop_upi_qr_url;
      await onSaveSettings(form);
      if (oldBannerUrl && form.banner_image_url && oldBannerUrl !== form.banner_image_url) {
        await deleteStorageImage('product-images', oldBannerUrl);
      }
      if (oldLogoUrl && form.logo_url && oldLogoUrl !== form.logo_url) {
        await deleteStorageImage('product-images', oldLogoUrl);
      }
      if (oldQrUrl && form.shop_upi_qr_url && oldQrUrl !== form.shop_upi_qr_url) {
        await deleteStorageImage('product-images', oldQrUrl);
      }
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 3000);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to save store settings.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const storeUrl = window.location.origin;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="card-3d rounded-3xl p-4 sm:p-5 space-y-4 no-print"
      >
        <h3 className="text-sm font-black text-slate-900">
          Store Branding, UPI QR &amp; Daltonganj Delivery Zone
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Store Name
            </label>
            <input
              type="text"
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Delivery Time Badge
            </label>
            <input
              type="text"
              value={form.delivery_time}
              onChange={(e) => setForm({ ...form, delivery_time: e.target.value })}
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Store Logo URL / Upload
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.logo_url}
                onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs"
              />
              <label className="btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-red-600" />
                Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBrandingFile(f, 'logo_url');
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Home Page Delivery Tagline
            </label>
            <input
              type="text"
              value={form.delivery_tagline || ''}
              onChange={(e) => setForm({ ...form, delivery_tagline: e.target.value })}
              placeholder="15 Min Delivery in Polpol"
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs font-bold"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Scrolling Ribbon Marquee Text
            </label>
            <input
              type="text"
              value={form.ribbon_marquee || ''}
              onChange={(e) => setForm({ ...form, ribbon_marquee: e.target.value })}
              placeholder="⚡ 15 Min Delivery in Polpol • Free Delivery above ₹199!"
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Home Promo Banner Title
            </label>
            <input
              type="text"
              value={form.banner_title || ''}
              onChange={(e) => setForm({ ...form, banner_title: e.target.value })}
              placeholder="Fresh Essentials in 15 Mins — Polpol!"
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Home Promo Banner Subtitle
            </label>
            <input
              type="text"
              value={form.banner_subtitle || ''}
              onChange={(e) => setForm({ ...form, banner_subtitle: e.target.value })}
              placeholder="Free delivery above ₹199 • Best local prices & Ration Combos."
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Home Promo Banner Image (auto-deletes previous image on save)
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                value={form.banner_image_url || ''}
                onChange={(e) => setForm({ ...form, banner_image_url: e.target.value })}
                placeholder="https://... or upload banner image"
                className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs"
              />
              <label className="btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-red-600" />
                Banner
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBrandingFile(f, 'banner_image_url');
                  }}
                  className="hidden"
                />
              </label>
              {form.banner_image_url && (
                <img
                  src={form.banner_image_url}
                  alt="Banner Preview"
                  className="w-12 h-9 rounded-lg object-cover border shrink-0"
                />
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Live Store Ticker Notice Bar
            </label>
            <input
              type="text"
              value={form.ticker_notice || ''}
              onChange={(e) => setForm({ ...form, ticker_notice: e.target.value })}
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Shop UPI ID
            </label>
            <input
              type="text"
              value={form.shop_upi_id}
              onChange={(e) => setForm({ ...form, shop_upi_id: e.target.value })}
              placeholder="merchant@upi"
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Upload Shop UPI QR Code Image
            </label>
            <div className="flex gap-2 items-center">
              <label className="flex-1 btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-red-600" />
                {form.shop_upi_qr_url ? 'Change UPI QR' : 'Upload UPI QR'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBrandingFile(f, 'shop_upi_qr_url');
                  }}
                  className="hidden"
                />
              </label>
              {form.shop_upi_qr_url && (
                <img
                  src={form.shop_upi_qr_url}
                  alt="UPI QR"
                  className="w-9 h-9 rounded-lg object-cover border"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Free Delivery Min (₹)
              </label>
              <input
                type="number"
                value={form.min_order_free_delivery}
                onChange={(e) =>
                  setForm({
                    ...form,
                    min_order_free_delivery: Number(e.target.value) || 0,
                  })
                }
                className="w-full input-clean rounded-xl px-3 py-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Delivery Fee (₹)
              </label>
              <input
                type="number"
                value={form.delivery_fee}
                onChange={(e) =>
                  setForm({ ...form, delivery_fee: Number(e.target.value) || 0 })
                }
                className="w-full input-clean rounded-xl px-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Free Gift Above (₹)
              </label>
              <input
                type="number"
                value={form.free_gift_above || 499}
                onChange={(e) =>
                  setForm({
                    ...form,
                    free_gift_above: Number(e.target.value) || 0,
                  })
                }
                className="w-full input-clean rounded-xl px-3 py-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Free Gift Title
              </label>
              <input
                type="text"
                value={form.free_gift_title || ''}
                onChange={(e) =>
                  setForm({ ...form, free_gift_title: e.target.value })
                }
                className="w-full input-clean rounded-xl px-3 py-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Allowed Area Name
            </label>
            <input
              type="text"
              value={form.allowed_area_name}
              onChange={(e) =>
                setForm({ ...form, allowed_area_name: e.target.value })
              }
              className="w-full input-clean rounded-xl px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Delivery Radius: <span className="text-red-600">{form.delivery_radius_km} km</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min="0.5"
                max="20"
                step="0.5"
                value={form.delivery_radius_km}
                onChange={(e) =>
                  setForm({
                    ...form,
                    delivery_radius_km: Number(e.target.value) || 1,
                  })
                }
                className="flex-1 accent-red-600"
              />
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={form.delivery_radius_km}
                onChange={(e) =>
                  setForm({
                    ...form,
                    delivery_radius_km: Number(e.target.value) || 1,
                  })
                }
                className="w-16 input-clean rounded-xl px-2 py-2 text-xs font-bold"
              />
            </div>
          </div>

          <div className="sm:col-span-2 space-y-2.5 rounded-2xl bg-slate-50 border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-slate-800">
                  Shop Pin: {(form.store_lat || 24.0408).toFixed(4)},{' '}
                  {(form.store_lng || 84.0715).toFixed(4)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Click or drag the pin on the map to set shop location &amp; preview {form.delivery_radius_km} km radius
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDetectShopGps()}
                className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Detect My Shop GPS
              </button>
            </div>

            {gpsStatus && (
              <p className="text-[11px] font-bold text-slate-700 bg-yellow-100 px-2.5 py-1 rounded-lg">
                {gpsStatus}
              </p>
            )}

            <Suspense
              fallback={
                <div className="h-64 rounded-2xl bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                  Loading map...
                </div>
              }
            >
              <InteractiveMapPicker
                lat={form.store_lat || 24.0408}
                lng={form.store_lng || 84.0715}
                radiusKm={form.delivery_radius_km}
                heightClass="h-64"
                onChange={(lat, lng) =>
                  setForm((prev) => ({ ...prev, store_lat: lat, store_lng: lng }))
                }
              />
            </Suspense>
          </div>
        </div>

        {saveError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-bold text-red-700">
            {saveError}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full btn-3d-red rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Settings...' : savedMsg ? 'Saved Successfully!' : 'Save Store Settings'}
        </button>
      </form>

      {/* Manage Admins by Gmail */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-3 no-print">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <ShieldPlus className="w-4 h-4 text-red-600" />
          Manage Admins by Gmail
        </h3>
        <p className="text-[11px] text-slate-500">
          Grant or revoke Shop Owner / Admin access for any co-admin Gmail account.
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="co-admin@gmail.com"
            className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          />
          <button
            type="button"
            disabled={adminBusy}
            onClick={() => void handleManageAdmin(adminEmail, true)}
            className="btn-3d-red rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            Grant Admin Access
          </button>
        </div>

        {adminMsg && (
          <p className="text-xs font-bold text-slate-800 bg-yellow-50 border border-yellow-200 px-3 py-2 rounded-xl">
            {adminMsg}
          </p>
        )}

        {adminList.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {adminList.map((email) => (
              <div
                key={email}
                className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
              >
                <span className="font-bold text-slate-800 truncate">{email}</span>
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => void handleManageAdmin(email, false)}
                  className="text-red-600 font-extrabold flex items-center gap-1 cursor-pointer hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manage Delivery Riders */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-3 no-print">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Bike className="w-4 h-4 text-red-600" />
          Manage Delivery Riders
        </h3>
        <p className="text-[11px] text-slate-500">
          Assign delivery partners by Gmail so they can sign in at /delivery.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="email"
            value={riderEmail}
            onChange={(e) => setRiderEmail(e.target.value)}
            placeholder="rider@gmail.com"
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          />
          <input
            type="text"
            value={riderName}
            onChange={(e) => setRiderName(e.target.value)}
            placeholder="Rider Name"
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          />
          <input
            type="tel"
            maxLength={10}
            value={riderPhone}
            onChange={(e) => setRiderPhone(e.target.value.replace(/\D/g, ''))}
            placeholder="10-Digit Mobile"
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          />
        </div>

        <button
          type="button"
          disabled={riderBusy}
          onClick={() =>
            void handleManageRider(riderEmail, riderName, riderPhone, true)
          }
          className="w-full sm:w-auto btn-3d-yellow rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
        >
          Assign Delivery Boy
        </button>

        {riderMsg && (
          <p className="text-xs font-bold text-slate-800 bg-yellow-50 border border-yellow-200 px-3 py-2 rounded-xl">
            {riderMsg}
          </p>
        )}

        {riderList.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {riderList.map((r) => (
              <div
                key={r.email}
                className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {r.name || 'Delivery Partner'}{' '}
                    {r.phone ? `• +91 ${r.phone}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{r.email}</p>
                </div>
                <button
                  type="button"
                  disabled={riderBusy}
                  onClick={() => void handleManageRider(r.email, '', '', false)}
                  className="text-red-600 font-extrabold flex items-center gap-1 cursor-pointer hover:underline shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Rider
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1-Click WhatsApp Offer Broadcast Card */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-3 no-print">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-emerald-600" />
          1-Click WhatsApp Offer Broadcast
        </h3>
        <textarea
          rows={2}
          value={offerText}
          onChange={(e) => setOfferText(e.target.value)}
          className="w-full input-clean rounded-xl px-3.5 py-2 text-xs resize-none"
        />
        <button
          type="button"
          onClick={() =>
            window.open(
              `https://wa.me/?text=${encodeURIComponent(`${offerText}\n${storeUrl}`)}`,
              '_blank'
            )
          }
          className="btn-3d-yellow rounded-xl px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 text-emerald-700" />
          Broadcast on WhatsApp
        </button>
      </div>

      {/* Printable A4 Shop QR Standee Poster */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between no-print">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-red-600" />
              A4 Shop QR Standee Poster
            </h3>
            <p className="text-[11px] text-slate-500">
              Print and display at your counter for instant scanning
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowPoster((s) => !s)}
              className="btn-3d-white rounded-xl px-3 py-2 text-xs font-bold cursor-pointer"
            >
              {showPoster ? 'Hide Preview' : 'Preview Poster'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPoster(true);
                setTimeout(() => window.print(), 150);
              }}
              className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4
            </button>
          </div>
        </div>

        {showPoster && (
          <div className="rounded-3xl border-4 border-[#F8CB46] bg-white p-8 text-center space-y-5 max-w-md mx-auto">
            <img
              src={form.logo_url || '/icon-192.svg'}
              alt={form.store_name}
              className="w-20 h-20 rounded-2xl mx-auto object-cover border-2 border-yellow-400"
            />
            <div>
              <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold">
                {form.delivery_time} EXPRESS DELIVERY
              </span>
              <h2 className="text-2xl font-black text-slate-900 mt-3">
                {form.store_name}
              </h2>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                Scan to order groceries &amp; daily essentials in {form.allowed_area_name}!
              </p>
            </div>
            <div className="inline-block p-4 rounded-3xl bg-[#F8CB46] shadow-md">
              <div className="bg-white p-3 rounded-2xl">
                <QRCodeSVG value={storeUrl} size={180} />
              </div>
            </div>
            <p className="text-xs font-bold text-slate-500">{storeUrl}</p>
          </div>
        )}
      </div>
    </div>
  );
};
