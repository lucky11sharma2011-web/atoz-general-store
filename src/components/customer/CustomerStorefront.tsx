import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Search,
  LogOut,
  ShoppingCart,
  ChevronRight,
  Zap,
  RotateCcw,
  Navigation,
  AlertTriangle,
  Sunrise,
  Loader2,
  Clock,
  Mic,
  Download,
  Gift,
  Languages,
  Send,
  Receipt,
  X,
  ArrowRight,
  User,
  Home,
  Grid,
} from 'lucide-react';
import { MadeByFooter } from '../MadeByFooter';
import type {
  CartMap,
  Category,
  Coupon,
  DeliverySlot,
  Language,
  Order,
  OrderItem,
  OutOfStockPref,
  PaymentMethod,
  Product,
  Profile,
  SavedAddress,
  StoreSettings,
} from '../../types/database';
import { ProductCard } from './ProductCard';
import { CheckoutDrawer } from './CheckoutDrawer';
import { LiveOrderTracker } from './LiveOrderTracker';
import { InstallAppBanner } from '../InstallAppBanner';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { calculateDistanceKm } from '../../utils/location';
import { buildCartOrderItems } from '../../utils/cart';

interface CustomerStorefrontProps {
  profile: Profile;
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  storeSettings: StoreSettings;
  orders: Order[];
  cart: CartMap;
  onAdd: (productId: string) => void;
  onRemove: (productId: string) => void;
  onAddMany: (items: OrderItem[]) => void;
  onDetectLocation: () => Promise<void>;
  onSelectSavedAddress: (addr: SavedAddress) => void;
  onSubmitProductRequest: (query: string) => Promise<void>;
  onSignOut: () => void;
  onPlaceOrder: (
    items: OrderItem[],
    payload: {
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
    }
  ) => Promise<string>;
  checkoutOpen: boolean;
  setCheckoutOpen: (open: boolean) => void;
}

const LABELS: Record<
  Language,
  {
    searchPlaceholder: string;
    dealOfHour: string;
    shopByCategory: string;
    rationCombos: string;
    allProducts: string;
    viewCart: string;
  }
> = {
  en: {
    searchPlaceholder: 'Search "tamatar", "doodh", "atta", "chips"...',
    dealOfHour: 'Deal of the Hour',
    shopByCategory: 'Shop by Category',
    rationCombos: 'Monthly Ration Combos',
    allProducts: 'All Products',
    viewCart: 'View Cart',
  },
  hi: {
    searchPlaceholder: 'खोजें "टमाटर", "दूध", "आटा", "चिप्स"...',
    dealOfHour: 'घंटे का महा-ऑफर',
    shopByCategory: 'श्रेणी के अनुसार खरीदें',
    rationCombos: 'महीने का राशन कॉम्बो',
    allProducts: 'सभी उत्पाद',
    viewCart: 'कार्ट देखें',
  },
};

export const CustomerStorefront: React.FC<CustomerStorefrontProps> = ({
  profile,
  categories,
  products,
  coupons,
  storeSettings,
  orders,
  cart,
  onAdd,
  onRemove,
  onAddMany,
  onDetectLocation,
  onSelectSavedAddress,
  onSubmitProductRequest,
  onSignOut,
  onPlaceOrder,
  checkoutOpen,
  setCheckoutOpen,
}) => {
  const [lang, setLang] = useState<Language>('en');
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const catalogRef = React.useRef<HTMLElement | null>(null);
  const categorySectionRef = React.useRef<HTMLElement | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [countdownText, setCountdownText] = useState('02h : 15m : 00s');
  const [requestSent, setRequestSent] = useState(false);

  const { canInstall, triggerInstall } = usePwaInstall();
  const t = LABELS[lang];

  const flashDeals = useMemo(
    () => products.filter((p) => p.is_flash_deal && p.in_stock),
    [products]
  );

  const rationCombos = useMemo(
    () => products.filter((p) => p.is_ration_combo && p.in_stock),
    [products]
  );

  useEffect(() => {
    const targetEnd = flashDeals[0]?.flash_deal_ends_at
      ? new Date(flashDeals[0].flash_deal_ends_at).getTime()
      : Date.now() + 2 * 60 * 60 * 1000;

    const updateTimer = () => {
      const diff = Math.max(0, targetEnd - Date.now());
      const hrs = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
      const mins = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
      const secs = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
      setCountdownText(`${hrs}h : ${mins}m : ${secs}s`);
    };

    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [flashDeals]);

  const distanceKm = useMemo(() => {
    if (profile.lat == null || profile.lng == null) return null;
    return calculateDistanceKm(
      profile.lat,
      profile.lng,
      storeSettings.store_lat,
      storeSettings.store_lng
    );
  }, [profile.lat, profile.lng, storeSettings.store_lat, storeSettings.store_lng]);

  const isOutsideRadius =
    distanceKm !== null && distanceKm > storeSettings.delivery_radius_km;

  const handleGpsClick = async () => {
    setDetectingGps(true);
    setGpsError(null);
    try {
      await onDetectLocation();
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'GPS failed');
    } finally {
      setDetectingGps(false);
    }
  };

  const handleVoiceSearch = () => {
    setVoiceError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Voice search is not supported in this browser. Please type to search.');
      setTimeout(() => setVoiceError(null), 4000);
      return;
    }

    try {
      const recognition = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        setSearchQuery(transcript);
        catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      recognition.onerror = () => {
        setListening(false);
        setVoiceError('Microphone access denied or unavailable.');
        setTimeout(() => setVoiceError(null), 3500);
      };
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError('Could not start voice search.');
    }
  };

  const activeOrder = useMemo(
    () =>
      orders.find(
        (o) =>
          (o.user_id === profile.id || o.customer_id === profile.id) &&
          o.status !== 'Delivered'
      ) || null,
    [orders, profile.id]
  );

  const pastOrder = useMemo(
    () =>
      orders.find(
        (o) =>
          (o.user_id === profile.id || o.customer_id === profile.id) &&
          o.status === 'Delivered'
      ) || null,
    [orders, profile.id]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      // Never hide search results behind a category tab when user is searching
      const matchesCat =
        q !== '' || selectedCategory === 'All' || p.category === selectedCategory;
      const matchesKeywords = Array.isArray(p.keywords)
        ? p.keywords.some((kw) => String(kw || '').toLowerCase().includes(q))
        : typeof p.keywords === 'string'
        ? String(p.keywords).toLowerCase().includes(q)
        : false;
      const matchesQuery =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.unit || '').toLowerCase().includes(q) ||
        (p.description ? String(p.description).toLowerCase().includes(q) : false) ||
        matchesKeywords;
      return matchesCat && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const { items: cartItems, totalCount, totalAmount } = useMemo(
    () => buildCartOrderItems(cart, products),
    [cart, products]
  );

  const handleRequestMissingItem = async () => {
    if (!searchQuery.trim()) return;
    await onSubmitProductRequest(searchQuery.trim());
    setRequestSent(true);
    setTimeout(() => setRequestSent(false), 3000);
  };

  return (
    <div className="min-h-dvh pb-36 md:pb-24 overflow-x-hidden">
      {/* Scrolling Ribbon Marquee */}
      {(storeSettings.ribbon_marquee || storeSettings.ticker_notice) && (
        <div className="bg-red-600 text-white text-[11px] font-extrabold py-1.5 overflow-hidden">
          <div className="animate-marquee px-4">
            {storeSettings.ribbon_marquee || storeSettings.ticker_notice}
          </div>
        </div>
      )}

      {/* First-Visit Download App Banner */}
      <InstallAppBanner appName={storeSettings.store_name} />

      {/* Sticky Blinkit-Style Header */}
      <header className="sticky top-0 z-30 glass-sticky px-3 sm:px-4 pt-2.5 pb-3 mt-1">
        <div className="max-w-5xl mx-auto space-y-2.5">
          {/* Row 1: Logo + Store Name (left) & Compact Action Buttons (right) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <img
                src={storeSettings.logo_url || '/icon-192.svg'}
                alt={storeSettings.store_name}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-yellow-400 bg-[#F8CB46] shrink-0 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <span className="block text-xs sm:text-base font-black text-slate-900 truncate max-w-[140px] sm:max-w-xs">
                  {storeSettings.store_name}
                </span>

                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-600 mt-0.5 min-w-0">
                  <MapPin className="w-3 h-3 text-red-600 shrink-0" />
                  <span className="truncate font-medium">
                    {profile.address ||
                      storeSettings.delivery_tagline ||
                      storeSettings.delivery_time ||
                      '15 Min Delivery in Polpol'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleGpsClick()}
                    disabled={detectingGps}
                    className="text-[10px] font-extrabold text-red-600 hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                  >
                    {detectingGps ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3" />
                    )}
                    GPS
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canInstall && (
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  className="hidden sm:flex btn-3d-yellow rounded-xl px-2.5 py-2 text-[11px] font-extrabold items-center gap-1 cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-red-600" />
                  <span>Install</span>
                </button>
              )}

              <Link
                to="/orders"
                className="relative btn-3d-white rounded-xl px-2 py-1.5 text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                title="My Orders"
              >
                <Receipt className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Orders</span>
                {activeOrder && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ring-2 ring-emerald-200" />
                )}
              </Link>

              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
                className="btn-3d-white rounded-xl px-2 py-1.5 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                title="Switch Language"
              >
                <Languages className="w-3.5 h-3.5 text-red-600" />
                <span>{lang === 'en' ? 'हिंदी' : 'EN'}</span>
              </button>

              <Link
                to="/profile"
                className="btn-3d-white rounded-xl p-1 flex items-center shrink-0"
                title="My Profile & Saved Addresses"
              >
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name || 'Profile'}
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-red-600 m-0.5" />
                )}
              </Link>

              <button
                type="button"
                onClick={onSignOut}
                title="Logout"
                className="btn-3d-white rounded-xl p-1.5 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-red-600" />
              </button>
            </div>
          </div>

          {/* Row 2: Full-width Rounded Live Search Bar + Clear X + Mic + Right-Arrow Search Button (→) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchInputRef.current?.blur();
              catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="relative flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                enterKeyHint="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full input-clean rounded-2xl pl-10 pr-9 py-2.5 text-sm font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleVoiceSearch}
              title="Voice Search"
              className={`p-2.5 rounded-full cursor-pointer ${
                listening ? 'btn-3d-red animate-pulse' : 'btn-3d-yellow'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="submit"
              aria-label="Search products"
              className="p-2.5 rounded-full btn-3d-red cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          {listening && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white text-[11px] font-extrabold animate-pulse">
              <Mic className="w-3 h-3" />
              Listening... Speak product name
            </div>
          )}
          {voiceError && (
            <p className="text-[11px] font-bold text-red-600">{voiceError}</p>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
        {gpsError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-semibold">
            {gpsError}
          </div>
        )}

        {isOutsideRadius && (
          <div className="rounded-2xl bg-red-600 text-white p-3.5 flex items-center gap-3 shadow-md">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div className="text-xs">
              <p className="font-extrabold">
                Sorry, we only deliver within {storeSettings.delivery_radius_km} km of{' '}
                {storeSettings.allowed_area_name}
              </p>
              <p className="opacity-90">
                Your GPS is {distanceKm?.toFixed(1)} km away. Instant checkout is disabled.
              </p>
            </div>
          </div>
        )}

        {!storeSettings.is_open && (
          <div className="card-3d rounded-2xl p-3.5 bg-yellow-50 border-yellow-300 flex items-center gap-3">
            <Sunrise className="w-5 h-5 text-yellow-700 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-slate-900">
                Shop is Currently Closed — Pre-Order for Morning!
              </p>
              <p className="text-[11px] text-slate-600">
                Place your order now for{' '}
                <span className="font-bold">Tomorrow Morning (7:00 AM – 8:00 AM)</span>.
              </p>
            </div>
          </div>
        )}

        {activeOrder && <LiveOrderTracker order={activeOrder} />}

        {/* Promo Banner */}
        <section className="rounded-3xl overflow-hidden card-3d bg-gradient-to-r from-[#F8CB46] via-yellow-300 to-amber-200 border-yellow-400">
          <div className="grid grid-cols-1 sm:grid-cols-3 items-center">
            <div className="sm:col-span-2 p-5 sm:p-6 space-y-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                {storeSettings.delivery_time} • {storeSettings.allowed_area_name}
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                {storeSettings.banner_title ===
                  'Fresh Essentials in 15 Mins — Daltonganj!' &&
                storeSettings.allowed_area_name &&
                storeSettings.allowed_area_name !== 'Daltonganj'
                  ? `Fresh Essentials in 15 Mins — ${storeSettings.allowed_area_name}!`
                  : storeSettings.banner_title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-800 font-medium">
                {storeSettings.banner_subtitle}
              </p>
            </div>
            {storeSettings.banner_image_url && (
              <div className="h-32 sm:h-40 w-full overflow-hidden">
                <img
                  src={storeSettings.banner_image_url}
                  alt={storeSettings.banner_title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </section>

        {/* Flash Deal Strip */}
        {flashDeals.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-red-600 fill-red-600" />
                <h2 className="text-sm font-black text-slate-900">{t.dealOfHour}</h2>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 text-[11px] font-extrabold">
                <Clock className="w-3 h-3" />
                {countdownText}
              </div>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {flashDeals.map((deal) => (
                <div key={deal.id} className="min-w-[165px] max-w-[165px] shrink-0">
                  <ProductCard
                    product={deal}
                    cart={cart}
                    onAdd={onAdd}
                    onRemove={onRemove}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Monthly Ration Combos */}
        {rationCombos.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-red-600" />
              {t.rationCombos}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {rationCombos.map((combo) => (
                <ProductCard
                  key={combo.id}
                  product={combo}
                  cart={cart}
                  onAdd={onAdd}
                  onRemove={onRemove}
                />
              ))}
            </div>
          </section>
        )}

        {/* One-Tap Order Again */}
        {pastOrder && Array.isArray(pastOrder.items) && pastOrder.items.length > 0 && (
          <section className="card-3d rounded-2xl p-3.5 bg-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                Order Again from Last Basket
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {pastOrder.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddMany(pastOrder.items)}
              className="btn-3d-yellow rounded-xl px-3.5 py-2 text-xs font-extrabold shrink-0 cursor-pointer"
            >
              + Reorder
            </button>
          </section>
        )}

        {/* Category Grid */}
        <section ref={categorySectionRef} className="space-y-2.5 scroll-mt-28">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900">{t.shopByCategory}</h2>
            {selectedCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="text-xs font-extrabold text-red-600 cursor-pointer"
              >
                Show All
              </button>
            )}
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar scroll-smooth pb-1">
            {['All', ...categories.map((c) => c.name)].map((catName) => {
              const active = selectedCategory === catName;
              return (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setSelectedCategory(catName)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                    active ? 'btn-3d-red' : 'btn-3d-white'
                  }`}
                >
                  {catName}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(active ? 'All' : cat.name)}
                  className={`card-3d rounded-2xl p-2 flex flex-col items-center text-center gap-1.5 cursor-pointer ${
                    active
                      ? 'border-red-600 bg-yellow-50 ring-2 ring-[#F8CB46]'
                      : 'bg-white'
                  }`}
                >
                  <img
                    src={cat.image_url}
                    alt={cat.name}
                    className="w-12 h-12 rounded-xl object-cover bg-slate-100"
                  />
                  <span className="text-[11px] font-extrabold text-slate-800 leading-tight line-clamp-2">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Product Catalog Grid + "Request This Item" when 0 results */}
        <section ref={catalogRef} className="space-y-3 scroll-mt-36">
          <h2 className="text-sm font-black text-slate-900">
            {selectedCategory === 'All' ? t.allProducts : selectedCategory} (
            {filteredProducts.length})
          </h2>

          {filteredProducts.length === 0 ? (
            <div className="card-3d rounded-3xl p-8 text-center space-y-3">
              <p className="text-sm font-extrabold text-slate-900">
                No products found for &quot;{searchQuery}&quot;
              </p>
              <p className="text-xs text-slate-500">
                Want us to stock it in {storeSettings.allowed_area_name}?
              </p>
              <button
                type="button"
                onClick={() => void handleRequestMissingItem()}
                className="btn-3d-yellow rounded-2xl px-5 py-2.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-red-600" />
                {requestSent ? 'Request Sent to Store!' : 'Request This Item'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  cart={cart}
                  onAdd={onAdd}
                  onRemove={onRemove}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <MadeByFooter className="mt-8 pb-20 md:pb-6" />

      {/* Floating Cart Pill */}
      {totalCount > 0 && (
        <div className="fixed bottom-[4.5rem] md:bottom-4 left-0 right-0 z-40 px-3 sm:px-4 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="pointer-events-auto w-full max-w-md btn-3d-red rounded-2xl px-4 py-3 flex items-center justify-between cursor-pointer shadow-lg"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4 text-white" />
              </div>
              <div className="text-left">
                <p className="text-xs font-extrabold text-white">
                  {totalCount} {totalCount === 1 ? 'Item' : 'Items'} • ₹{totalAmount}
                </p>
                <p className="text-[10px] font-semibold text-yellow-200">
                  Tap to review &amp; checkout
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-extrabold text-white">
              <span>{t.viewCart}</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      )}

      {/* Thumb-Friendly 4-Tab Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-0.5 text-red-600 font-extrabold text-[10px] cursor-pointer"
          >
            <Home className="w-5 h-5" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() =>
              categorySectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              })
            }
            className="flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-red-600 font-bold text-[10px] cursor-pointer"
          >
            <Grid className="w-5 h-5" />
            <span>Categories</span>
          </button>
          <Link
            to="/orders"
            className="relative flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-red-600 font-bold text-[10px]"
          >
            <div className="relative">
              <Receipt className="w-5 h-5" />
              {activeOrder && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse ring-2 ring-white" />
              )}
            </div>
            <span>My Orders</span>
          </Link>
          <Link
            to="/profile"
            className="flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-red-600 font-bold text-[10px]"
          >
            <User className="w-5 h-5" />
            <span>Profile</span>
          </Link>
        </div>
      </nav>

      <CheckoutDrawer
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cartItems}
        allProducts={products}
        coupons={coupons}
        storeSettings={storeSettings}
        savedAddress={profile.address || ''}
        savedAddresses={profile.saved_addresses || []}
        isOutsideRadius={isOutsideRadius}
        distanceKm={distanceKm}
        onDetectLocation={handleGpsClick}
        onSelectSavedAddress={onSelectSavedAddress}
        onAdd={onAdd}
        onRemove={onRemove}
        onPlaceOrder={async (payload) => {
          const orderId = await onPlaceOrder(cartItems, payload);
          if (orderId) {
            navigate(`/order-success/${orderId}`);
          }
        }}
      />
    </div>
  );
};
