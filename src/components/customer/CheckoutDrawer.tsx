import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  MapPin,
  Banknote,
  Smartphone,
  ShoppingBag,
  Minus,
  Plus,
  Tag,
  MessageSquarePlus,
  AlertTriangle,
  Sunrise,
  ExternalLink,
  Navigation,
  Copy,
  Check,
  Upload,
  Gift,
  Recycle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type {
  Coupon,
  DeliverySlot,
  OrderItem,
  OutOfStockPref,
  PaymentMethod,
  Product,
  SavedAddress,
  StoreSettings,
} from '../../types/database';
import { uploadCompressedImage } from '../../utils/imageCompression';

interface CheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: OrderItem[];
  allProducts: Product[];
  coupons: Coupon[];
  storeSettings: StoreSettings;
  savedAddress: string;
  savedAddresses: SavedAddress[];
  isOutsideRadius: boolean;
  distanceKm: number | null;
  onDetectLocation: () => Promise<void>;
  onSelectSavedAddress: (addr: SavedAddress) => void;
  onAdd: (productId: string) => void;
  onRemove: (productId: string) => void;
  onPlaceOrder: (payload: {
    address: string;
    paymentMethod: PaymentMethod;
    paymentScreenshotUrl: string | null;
    subtotal: number;
    deliveryFee: number;
    discountAmount: number;
    couponCode: string | null;
    totalAmount: number;
    customNote: string;
    outOfStockPref: OutOfStockPref;
    deliverySlot: DeliverySlot;
    emptyJarReturn: boolean;
    idempotencyKey: string;
  }) => Promise<void>;
}

export const CheckoutDrawer: React.FC<CheckoutDrawerProps> = ({
  isOpen,
  onClose,
  items,
  allProducts,
  coupons,
  storeSettings,
  savedAddress,
  savedAddresses,
  isOutsideRadius,
  distanceKm,
  onDetectLocation,
  onSelectSavedAddress,
  onAdd,
  onRemove,
  onPlaceOrder,
}) => {
  const [address, setAddress] = useState(savedAddress);

  useEffect(() => {
    if (savedAddress) setAddress(savedAddress);
  }, [savedAddress]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState<string>('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [outOfStockPref, setOutOfStockPref] = useState<OutOfStockPref>('Call me');
  const [emptyJarReturn, setEmptyJarReturn] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    if (isOpen) {
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
  }, [isOpen]);

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );

  const freeThreshold = storeSettings.min_order_free_delivery || 199;
  const amountForFree = Math.max(0, freeThreshold - subtotal);
  const freeProgress = Math.min(100, Math.round((subtotal / freeThreshold) * 100));
  const deliveryFee = amountForFree === 0 ? 0 : storeSettings.delivery_fee;

  const giftThreshold = storeSettings.free_gift_above || 499;
  const amountForGift = Math.max(0, giftThreshold - subtotal);
  const giftProgress = Math.min(100, Math.round((subtotal / giftThreshold) * 100));

  const discountAmount = useMemo(() => {
    if (!appliedCoupon || !appliedCoupon.is_active) return 0;
    if (subtotal < appliedCoupon.min_order_amount) return 0;
    if (appliedCoupon.discount_type === 'flat') {
      return Math.min(subtotal, appliedCoupon.discount_value);
    }
    return Math.round((subtotal * appliedCoupon.discount_value) / 100);
  }, [appliedCoupon, subtotal]);

  const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);

  const suggestions = useMemo(() => {
    const inCartIds = new Set(items.map((i) => i.product_id));
    return allProducts.filter((p) => p.in_stock && !inCartIds.has(p.id)).slice(0, 3);
  }, [allProducts, items]);

  if (!isOpen) return null;

  const deliverySlot: DeliverySlot = storeSettings.is_open
    ? 'Instant'
    : 'Tomorrow Morning (7:00 AM – 8:00 AM)';

  const upiUri = storeSettings.shop_upi_id
    ? `upi://pay?pa=${encodeURIComponent(storeSettings.shop_upi_id)}&pn=${encodeURIComponent(
        storeSettings.store_name
      )}&am=${totalAmount.toFixed(2)}&cu=INR`
    : '';

  const handleCopyUpi = () => {
    if (!storeSettings.shop_upi_id) return;
    void navigator.clipboard.writeText(storeSettings.shop_upi_id);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingProof(true);
    setError(null);
    try {
      const url = await uploadCompressedImage('payment-proofs', 'proofs', file);
      setPaymentScreenshotUrl(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to upload payment screenshot.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.is_active);
    if (!found) {
      setAppliedCoupon(null);
      setCouponMsg('Invalid or expired coupon code.');
      return;
    }
    if (subtotal < found.min_order_amount) {
      setAppliedCoupon(null);
      setCouponMsg(`Minimum order ₹${found.min_order_amount} required for ${found.code}.`);
      return;
    }
    setAppliedCoupon(found);
    setCouponMsg(`Coupon ${found.code} applied!`);
  };

  const handleConfirm = async () => {
    if (submittingRef.current || placing) return;
    if (isOutsideRadius) {
      setError(
        `Sorry, we only deliver within ${storeSettings.delivery_radius_km} km of ${storeSettings.allowed_area_name}.`
      );
      return;
    }
    if (address.trim().length < 8) {
      setError('Please enter a complete delivery address.');
      return;
    }
    if (paymentMethod === 'UPI' && !paymentScreenshotUrl) {
      setError('Please upload your UPI payment screenshot before placing the order.');
      return;
    }

    submittingRef.current = true;
    setError(null);
    setPlacing(true);
    try {
      await onPlaceOrder({
        address: address.trim(),
        paymentMethod,
        paymentScreenshotUrl: paymentMethod === 'UPI' ? paymentScreenshotUrl : null,
        subtotal,
        deliveryFee,
        discountAmount,
        couponCode: appliedCoupon?.code ?? null,
        totalAmount,
        customNote: customNote.trim(),
        outOfStockPref,
        deliverySlot,
        emptyJarReturn,
        idempotencyKey: idempotencyKeyRef.current,
      });
      setPaymentScreenshotUrl('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      submittingRef.current = false;
      setPlacing(false);
    }
  };

  const canSubmit =
    !placing &&
    !uploadingProof &&
    !isOutsideRadius &&
    items.length > 0 &&
    (paymentMethod === 'COD' || Boolean(paymentScreenshotUrl));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm">
      <div className="w-full max-w-lg glass-modal rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F8CB46] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 text-red-600" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Your Basket</h2>
              <p className="text-[11px] font-bold text-red-600">
                {storeSettings.is_open
                  ? `Delivery in ${storeSettings.delivery_time}`
                  : 'Scheduled: Tomorrow Morning (7–8 AM)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full btn-3d-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {!storeSettings.is_open && (
            <div className="rounded-2xl bg-yellow-50 border border-yellow-300 p-3 flex items-start gap-2.5">
              <Sunrise className="w-4 h-4 text-yellow-700 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-800">
                <p className="font-extrabold">Shop is currently closed</p>
                <p className="text-[11px] text-slate-600">
                  Order now for <span className="font-bold">Tomorrow Morning (7:00 AM – 8:00 AM)</span> delivery!
                </p>
              </div>
            </div>
          )}

          {isOutsideRadius && (
            <div className="rounded-2xl bg-red-50 border border-red-300 p-3 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-800">
                <p className="font-extrabold">
                  Outside Delivery Area ({distanceKm?.toFixed(1)} km away)
                </p>
                <p className="text-[11px]">
                  Sorry, we only deliver within {storeSettings.delivery_radius_km} km of{' '}
                  {storeSettings.allowed_area_name}.
                </p>
              </div>
            </div>
          )}

          {/* Free Delivery & Free Gift Unlock Progress Bars */}
          <div className="rounded-2xl bg-yellow-50 border border-yellow-200 p-3 space-y-2.5">
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
                <span>
                  {amountForFree === 0
                    ? 'FREE Delivery Unlocked!'
                    : `Add ₹${amountForFree} more for FREE delivery`}
                </span>
                <span className="text-red-600">{freeProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-yellow-200 overflow-hidden">
                <div
                  className="h-full bg-red-600 rounded-full transition-all"
                  style={{ width: `${freeProgress}%` }}
                />
              </div>
            </div>

            {storeSettings.free_gift_above && storeSettings.free_gift_title && (
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                  <span className="flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5 text-red-600" />
                    {amountForGift === 0
                      ? `Unlocked: ${storeSettings.free_gift_title}!`
                      : `Add ₹${amountForGift} for ${storeSettings.free_gift_title}`}
                  </span>
                  <span className="text-emerald-700">{giftProgress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-yellow-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${giftProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Cart Items */}
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.product_id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 p-2.5"
              >
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-11 h-11 rounded-xl object-cover shrink-0 bg-slate-100"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {item.unit} • ₹{item.price}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 bg-red-600 rounded-xl px-1.5 py-1 text-white">
                  <button
                    type="button"
                    onClick={() => onRemove(item.product_id)}
                    className="w-5 h-5 rounded-md hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-xs font-extrabold min-w-[14px] text-center">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdd(item.product_id)}
                    className="w-5 h-5 rounded-md hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <span className="text-xs font-extrabold text-slate-900 min-w-[42px] text-right">
                  ₹{item.price * item.quantity}
                </span>
              </div>
            ))}
          </div>

          {/* Frequently Bought Together */}
          {suggestions.length > 0 && (
            <div>
              <p className="text-xs font-extrabold text-slate-800 mb-2">
                Frequently Bought Together
              </p>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {suggestions.map((s) => (
                  <div
                    key={s.id}
                    className="min-w-[130px] rounded-2xl bg-white border border-slate-200 p-2 flex flex-col justify-between shrink-0"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={s.image_url}
                        alt={s.name}
                        className="w-9 h-9 rounded-lg object-cover bg-slate-100"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-900 truncate">
                          {s.name}
                        </p>
                        <p className="text-[10px] text-slate-500">₹{s.price}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAdd(s.id)}
                      className="mt-2 w-full py-1 rounded-lg bg-yellow-100 hover:bg-yellow-200 text-slate-900 text-[10px] font-extrabold cursor-pointer"
                    >
                      + Add ₹{s.price}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Promo Coupon */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-red-600 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (ATOZ50 / WELCOME10)"
                  className="w-full input-clean rounded-xl pl-8 pr-3 py-2 text-xs font-semibold uppercase"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="btn-3d-yellow rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponMsg && (
              <p
                className={`text-[11px] font-bold ${
                  appliedCoupon ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {couponMsg}
              </p>
            )}
          </div>

          {/* Custom Note, OOS Pref, Empty Bottle Return */}
          <div className="space-y-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <MessageSquarePlus className="w-3.5 h-3.5 text-red-600" />
                Didn&apos;t find something? Type here
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g., 1 small pack of dhaniya, soft bread..."
                className="w-full input-clean rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">
                If an item is out of stock:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['Call me', 'Replace with similar item'] as OutOfStockPref[]).map(
                  (pref) => (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => setOutOfStockPref(pref)}
                      className={`py-2 px-3 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        outOfStockPref === pref
                          ? 'bg-[#F8CB46] border-yellow-500 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {pref}
                    </button>
                  )
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900 cursor-pointer">
              <input
                type="checkbox"
                checked={emptyJarReturn}
                onChange={(e) => setEmptyJarReturn(e.target.checked)}
                className="accent-emerald-600"
              />
              <Recycle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>I have an empty water jar / milk bottle to return</span>
            </label>
          </div>

          {/* Multiple Saved Addresses + GPS */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-red-600" />
                Delivery Address
              </label>
              <button
                type="button"
                onClick={() => void onDetectLocation()}
                className="text-[11px] font-bold text-red-600 flex items-center gap-1 cursor-pointer"
              >
                <Navigation className="w-3 h-3" />
                Detect GPS
              </button>
              <Link
                to="/profile"
                onClick={onClose}
                className="text-[11px] font-bold text-slate-600 hover:text-red-600 underline"
              >
                Pin on Map / Manage
              </Link>
            </div>

            {savedAddresses.length > 0 && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {savedAddresses.map((sa) => (
                  <button
                    key={sa.label}
                    type="button"
                    onClick={() => {
                      setAddress(sa.address);
                      onSelectSavedAddress(sa);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                      address === sa.address
                        ? 'bg-[#F8CB46] border-yellow-500 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {sa.label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full input-clean rounded-xl px-3.5 py-2 text-xs resize-none"
            />
          </div>

          {/* Payment Method + Direct UPI QR + Deep Link + Mandatory Screenshot */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Payment Method</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI')}
                className={`rounded-2xl p-3 flex items-center gap-2.5 border text-left cursor-pointer ${
                  paymentMethod === 'UPI'
                    ? 'bg-yellow-50 border-yellow-500 text-slate-900 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Smartphone className="w-4 h-4 text-red-600 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold">Online UPI Payment</p>
                  <p className="text-[10px] text-slate-500">QR / GPay / PhonePe</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`rounded-2xl p-3 flex items-center gap-2.5 border text-left cursor-pointer ${
                  paymentMethod === 'COD'
                    ? 'bg-yellow-50 border-yellow-500 text-slate-900 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <Banknote className="w-4 h-4 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold">Cash on Delivery</p>
                  <p className="text-[10px] text-slate-500">Pay at doorstep</p>
                </div>
              </button>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="mt-3 rounded-2xl bg-white border border-slate-200 p-3.5 space-y-3">
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-xl bg-white border border-slate-200 shrink-0">
                    {storeSettings.shop_upi_qr_url ? (
                      <img
                        src={storeSettings.shop_upi_qr_url}
                        alt="Shop UPI QR"
                        className="w-24 h-24 object-contain"
                      />
                    ) : (
                      <QRCodeSVG value={upiUri || 'upi://pay'} size={92} />
                    )}
                  </div>
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-xs font-black text-slate-900">
                      Pay Exact Amount: ₹{totalAmount}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-600 truncate">
                        {storeSettings.shop_upi_id}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    {upiUri && (
                      <a
                        href={upiUri}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F8CB46] text-slate-900 text-[11px] font-extrabold"
                      >
                        Pay via UPI App (GPay / PhonePe / Paytm)
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Mandatory Payment Screenshot Upload */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-extrabold text-red-600">
                    * Upload Payment Screenshot to Confirm Order:
                  </p>
                  <div className="flex items-center gap-3">
                    <label className="btn-3d-white rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-red-600" />
                      {uploadingProof
                        ? 'Uploading...'
                        : paymentScreenshotUrl
                        ? 'Change Screenshot'
                        : 'Upload Screenshot'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadProof}
                        className="hidden"
                      />
                    </label>
                    {paymentScreenshotUrl && (
                      <img
                        src={paymentScreenshotUrl}
                        alt="Payment Proof"
                        className="w-10 h-10 rounded-lg object-cover border border-emerald-400"
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bill Summary */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <div className="flex justify-between text-slate-600">
              <span>Items Subtotal</span>
              <span>₹{subtotal}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Coupon Discount</span>
                <span>-₹{discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between font-black text-slate-900 pt-1 border-t border-slate-200">
              <span>Grand Total</span>
              <span>₹{totalAmount}</span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="pt-3 pb-[env(safe-area-inset-bottom)] border-t border-slate-200 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-500 font-semibold">Total Payable</p>
            <p className="text-lg font-black text-slate-900">₹{totalAmount}</p>
          </div>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleConfirm()}
            className="flex-1 btn-3d-red rounded-2xl py-3.5 px-5 font-extrabold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {placing
              ? 'Placing Order...'
              : storeSettings.is_open
              ? `Confirm & Place Order • ₹${totalAmount}`
              : `Schedule 7–8 AM • ₹${totalAmount}`}
          </button>
        </div>
      </div>
    </div>
  );
};
