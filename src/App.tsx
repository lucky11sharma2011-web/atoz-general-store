import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { DEFAULT_COUPONS, DEFAULT_STORE_SETTINGS } from './data/demoData';
import { deleteStorageImage } from './utils/imageCompression';
import type {
  CartMap,
  Category,
  Coupon,
  DeliverySlot,
  Order,
  OrderItem,
  OrderStatus,
  OutOfStockPref,
  PaymentMethod,
  Product,
  Profile,
  SavedAddress,
  StoreSettings,
} from './types/database';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { CustomerStorefront } from './components/customer/CustomerStorefront';
import { StudioWatermarkBackground } from './components/StudioWatermarkBackground';
import { SplashScreen } from './components/SplashScreen';
import { detectCurrentLocation } from './utils/location';
import {
  playNewOrderChime,
  requestNotificationPermission,
  sendPushNotification,
} from './utils/notifications';
import { triggerSendPush } from './utils/pushSubscription';
import { readFreshCache, writeFreshCache } from './utils/storeCache';

const ProductDetailPage = lazy(() =>
  import('./components/customer/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  }))
);
const CustomerOrdersPage = lazy(() =>
  import('./components/customer/CustomerOrdersPage').then((m) => ({
    default: m.CustomerOrdersPage,
  }))
);
const OrderSuccessPage = lazy(() =>
  import('./components/customer/OrderSuccessPage').then((m) => ({
    default: m.OrderSuccessPage,
  }))
);
const CustomerProfilePage = lazy(() =>
  import('./components/customer/CustomerProfilePage').then((m) => ({
    default: m.CustomerProfilePage,
  }))
);
const OwnerAdminPanel = lazy(() =>
  import('./components/owner/OwnerAdminPanel').then((m) => ({
    default: m.OwnerAdminPanel,
  }))
);
const DeliveryRiderView = lazy(() =>
  import('./components/delivery/DeliveryRiderView').then((m) => ({
    default: m.DeliveryRiderView,
  }))
);

const PROFILE_CACHE_KEY = 'atoz_cached_profile';
const CART_CACHE_KEY = 'atoz_cached_cart';
const SETTINGS_CACHE_KEY = 'atoz_cache_settings';
const CATEGORIES_CACHE_KEY = 'atoz_cache_categories';
const PRODUCTS_CACHE_KEY = 'atoz_cache_products';
const ORDERS_PAGE_SIZE = 30;
const HARDCODED_OWNER_EMAILS = ['sunildigitalstudio91@gmail.com'];

function readCachedProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

function readCachedCart(): CartMap {
  try {
    const raw = localStorage.getItem(CART_CACHE_KEY);
    return raw ? (JSON.parse(raw) as CartMap) : {};
  } catch {
    return {};
  }
}

/**
 * Retries a Supabase write operation, automatically stripping any column
 * that PostgREST reports as missing from the live schema cache (PGRST204).
 */
async function runSchemaResilientWrite<T = unknown>(
  payload: Record<string, unknown>,
  exec: (cleanPayload: Record<string, unknown>) => PromiseLike<{
    data: T | null;
    error: { message: string } | null;
  }>
): Promise<T | null> {
  const working = { ...payload };
  for (let attempt = 0; attempt < 25; attempt++) {
    const { data, error } = await exec(working);
    if (!error) return data;

    const match = error.message.match(/Could not find the '([^']+)' column/);
    if (match?.[1] && match[1] in working) {
      delete working[match[1]];
      continue;
    }
    throw new Error(error.message);
  }
  throw new Error('Failed after stripping missing schema columns.');
}

export function App() {
  const cachedProfile = readCachedProfile();
  const cachedSettings = readFreshCache<StoreSettings>(SETTINGS_CACHE_KEY);
  const cachedCategories = readFreshCache<Category[]>(CATEGORIES_CACHE_KEY);
  const cachedProducts = readFreshCache<Product[]>(PRODUCTS_CACHE_KEY);

  const [loading, setLoading] = useState(isSupabaseConfigured && !cachedProfile);
  const [profileLoading, setProfileLoading] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(cachedProfile);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    cachedSettings.data || DEFAULT_STORE_SETTINGS
  );
  const [categories, setCategories] = useState<Category[]>(
    cachedCategories.data || []
  );
  const [products, setProducts] = useState<Product[]>(
    cachedProducts.data || []
  );
  const [coupons, setCoupons] = useState<Coupon[]>(DEFAULT_COUPONS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [hasMoreOrders, setHasMoreOrders] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [cart, setCart] = useState<CartMap>(readCachedCart);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [incomingAlertOrder, setIncomingAlertOrder] = useState<Order | null>(null);

  // Sync profile & cart to localStorage for permanent auto-login & hydration
  useEffect(() => {
    try {
      if (profile) {
        localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
      } else {
        localStorage.removeItem(PROFILE_CACHE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_CACHE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  // Fetch public store_settings on mount (even before login) so logo/name appear immediately
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let mounted = true;
    void client
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (mounted && data) {
          const s = data as StoreSettings;
          setStoreSettings(s);
          writeFreshCache(SETTINGS_CACHE_KEY, s);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Dynamically sync browser favicon, apple-touch-icon & PWA manifest with store_settings.logo_url
  useEffect(() => {
    const iconHref = storeSettings.logo_url || '/icon-192.svg';
    const isSvg = iconHref.toLowerCase().includes('.svg');
    const iconType = isSvg ? 'image/svg+xml' : 'image/webp';

    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) {
      favicon.href = iconHref;
      favicon.type = iconType;
    }

    const appleIcon = document.querySelector<HTMLLinkElement>(
      'link[rel="apple-touch-icon"]'
    );
    if (appleIcon) {
      appleIcon.href = iconHref;
    }

    if (window.location.pathname.startsWith('/admin')) return;

    const manifestLink =
      document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!manifestLink) return;

    const storeName = storeSettings.store_name || 'A to Z General Store';
    const dynamicManifest = {
      name: storeName,
      short_name: storeName.length > 15 ? 'A to Z Store' : storeName,
      description: '15-Min Hyperlocal Grocery Delivery',
      start_url: '/',
      display: 'standalone',
      background_color: '#F8FAFC',
      theme_color: '#F8CB46',
      icons: [
        {
          src: iconHref,
          sizes: '192x192',
          type: iconType,
          purpose: 'any maskable',
        },
        {
          src: iconHref,
          sizes: '512x512',
          type: iconType,
          purpose: 'any maskable',
        },
      ],
    };

    const blob = new Blob([JSON.stringify(dynamicManifest)], {
      type: 'application/manifest+json',
    });
    const blobUrl = URL.createObjectURL(blob);
    manifestLink.setAttribute('href', blobUrl);

    return () => {
      URL.revokeObjectURL(blobUrl);
    };
  }, [storeSettings.logo_url, storeSettings.store_name]);

  // Load Supabase session & profile
  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let mounted = true;

    const loadUserAndData = async () => {
      const {
        data: { session },
      } = await client.auth.getSession();

      if (!mounted) return;

      if (!session?.user) {
        setProfile(null);
        setProfileLoading(false);
        setLoading(false);
        return;
      }

      setProfileLoading(true);
      const user = session.user;
      const userEmail = (user.email || '').toLowerCase().trim();

      const [{ data: existingProfile }, { data: inviteRow }, { data: riderInviteRow }] =
        await Promise.all([
          client
            .from('profiles')
            .select('id, email, full_name, phone, address, lat, lng, role')
            .eq('id', user.id)
            .maybeSingle(),
          userEmail
            ? client
                .from('admin_invites')
                .select('email')
                .eq('email', userEmail)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          userEmail
            ? client
                .from('rider_invites')
                .select('email, rider_name, rider_phone')
                .eq('email', userEmail)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

      if (!mounted) return;

      const isOwnerFallback =
        HARDCODED_OWNER_EMAILS.includes(userEmail) || Boolean(inviteRow);
      const isRiderFallback = Boolean(riderInviteRow);

      const avatarUrl =
        (user.user_metadata?.avatar_url as string | undefined) ||
        (user.user_metadata?.picture as string | undefined) ||
        null;

      if (existingProfile) {
        const currentRole = (existingProfile as Profile).role || 'customer';
        const resolvedRole = isOwnerFallback
          ? 'owner'
          : currentRole === 'owner'
          ? 'owner'
          : isRiderFallback
          ? 'rider'
          : currentRole;

        const freshProfile: Profile = {
          ...(existingProfile as Profile),
          avatar_url: avatarUrl ?? (existingProfile as Profile).avatar_url ?? null,
          role: resolvedRole,
        };
        try {
          localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(freshProfile));
        } catch {
          // ignore storage quota errors
        }
        setProfile(freshProfile);
      } else {
        const newProfile: Profile = {
          id: user.id,
          email: user.email || '',
          full_name:
            (user.user_metadata?.full_name as string | undefined) ||
            (user.user_metadata?.name as string | undefined) ||
            null,
          avatar_url: avatarUrl,
          phone: null,
          address: null,
          role: isOwnerFallback ? 'owner' : isRiderFallback ? 'rider' : 'customer',
        };
        await client.from('profiles').upsert(
          {
            id: newProfile.id,
            email: newProfile.email,
            full_name: newProfile.full_name,
            phone: null,
            address: null,
            lat: null,
            lng: null,
            role: newProfile.role,
          },
          { onConflict: 'id' }
        );
        try {
          localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(newProfile));
        } catch {
          // ignore storage quota errors
        }
        setProfile(newProfile);
      }

      setProfileLoading(false);
      setLoading(false);
    };

    void loadUserAndData();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setProfile(null);
        setProfileLoading(false);
        setLoading(false);
      } else {
        void loadUserAndData();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Fetch initial Supabase data (respecting 5-min TTL cache & .limit(30) pagination)
  const profileId = profile?.id;
  const profileRole = profile?.role;

  useEffect(() => {
    const client = supabase;
    if (!client || !profileId || !profileRole) return;

    const fetchInitial = async () => {
      const ordersQuery =
        profileRole === 'customer'
          ? client
              .from('orders')
              .select('*')
              .eq('user_id', profileId)
              .order('created_at', { ascending: false })
              .limit(ORDERS_PAGE_SIZE)
          : client
              .from('orders')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(ORDERS_PAGE_SIZE);

      const [settingsRes, catsRes, productsRes, couponsRes, ordersRes] =
        await Promise.all([
          client
            .from('store_settings')
            .select('*')
            .eq('id', 1)
            .maybeSingle(),
          client
            .from('categories')
            .select('*')
            .order('sort_order', { ascending: true }),
          client
            .from('products')
            .select('*')
            .order('created_at', { ascending: false }),
          client
            .from('coupons')
            .select('*')
            .order('created_at', { ascending: false }),
          ordersQuery,
        ]);

      if (settingsRes.data) {
        const s = settingsRes.data as StoreSettings;
        setStoreSettings(s);
        writeFreshCache(SETTINGS_CACHE_KEY, s);
      }
      if (catsRes.data) {
        const c = catsRes.data as Category[];
        setCategories(c);
        writeFreshCache(CATEGORIES_CACHE_KEY, c);
      }
      if (productsRes.data) {
        const p = productsRes.data as Product[];
        setProducts(p);
        writeFreshCache(PRODUCTS_CACHE_KEY, p);
      }
      if (couponsRes.data) setCoupons(couponsRes.data as Coupon[]);

      if (!ordersRes.error && ordersRes.data) {
        const list = ordersRes.data as Order[];
        setOrders(list);
        setHasMoreOrders(list.length >= ORDERS_PAGE_SIZE);
      } else if (profileRole === 'customer') {
        const fallbackOrders = await client
          .from('orders')
          .select('*')
          .eq('customer_id', profileId)
          .order('created_at', { ascending: false })
          .limit(ORDERS_PAGE_SIZE);
        if (fallbackOrders.data) {
          const list = fallbackOrders.data as Order[];
          setOrders(list);
          setHasMoreOrders(list.length >= ORDERS_PAGE_SIZE);
        }
      }
    };

    void fetchInitial();
  }, [profileId, profileRole]);

  // Role-based Realtime:
  // - Customers only connect if they have an active undelivered order or are on /orders
  // - Owners/Riders use 1 multiplexed channel (`store-live-channel`)
  // - Automatically disconnects after 2 minutes when tab is hidden
  const hasActiveCustomerOrder = useMemo(
    () =>
      orders.some(
        (o) =>
          (o.user_id === profileId || o.customer_id === profileId) &&
          o.status !== 'Delivered'
      ),
    [orders, profileId]
  );

  useEffect(() => {
    const client = supabase;
    if (!client || !profileId || !profileRole) return;

    const isOrdersRoute =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/orders');
    const listenOrders =
      profileRole === 'owner' ||
      profileRole === 'rider' ||
      hasActiveCustomerOrder ||
      isOrdersRoute;

    let activeChannel: ReturnType<typeof client.channel> | null = null;
    let hiddenTimer: ReturnType<typeof setTimeout> | null = null;

    const connectChannel = () => {
      if (activeChannel) return;
      let ch = client
        .channel('store-live-channel')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'store_settings' },
          (payload) => {
            if (payload.new) {
              const s = payload.new as StoreSettings;
              setStoreSettings(s);
              writeFreshCache(SETTINGS_CACHE_KEY, s);
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'categories' },
          (payload) => {
            if (payload.eventType === 'INSERT' && payload.new) {
              const incoming = payload.new as Category;
              setCategories((prev) => {
                const next = [...prev.filter((c) => c.id !== incoming.id), incoming].sort(
                  (a, b) => a.sort_order - b.sort_order
                );
                writeFreshCache(CATEGORIES_CACHE_KEY, next);
                return next;
              });
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const updated = payload.new as Category;
              setCategories((prev) => {
                const next = prev
                  .map((c) => (c.id === updated.id ? updated : c))
                  .sort((a, b) => a.sort_order - b.sort_order);
                writeFreshCache(CATEGORIES_CACHE_KEY, next);
                return next;
              });
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const delId = (payload.old as { id: string }).id;
              setCategories((prev) => {
                const next = prev.filter((c) => c.id !== delId);
                writeFreshCache(CATEGORIES_CACHE_KEY, next);
                return next;
              });
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'products' },
          (payload) => {
            if (payload.eventType === 'INSERT' && payload.new) {
              const incoming = payload.new as Product;
              setProducts((prev) => {
                const next = [incoming, ...prev.filter((p) => p.id !== incoming.id)];
                writeFreshCache(PRODUCTS_CACHE_KEY, next);
                return next;
              });
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const updated = payload.new as Product;
              setProducts((prev) => {
                const next = prev.map((p) => (p.id === updated.id ? updated : p));
                writeFreshCache(PRODUCTS_CACHE_KEY, next);
                return next;
              });
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const delId = (payload.old as { id: string }).id;
              setProducts((prev) => {
                const next = prev.filter((p) => p.id !== delId);
                writeFreshCache(PRODUCTS_CACHE_KEY, next);
                return next;
              });
            }
          }
        );

      if (listenOrders) {
        ch = ch.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          (payload) => {
            if (payload.eventType === 'INSERT' && payload.new) {
              const incoming = payload.new as Order;
              setOrders((prev) => {
                const map = new Map<string, Order>();
                map.set(incoming.id, incoming);
                for (const o of prev) {
                  if (!map.has(o.id)) map.set(o.id, o);
                }
                return Array.from(map.values());
              });
              if (profileRole === 'owner') {
                playNewOrderChime();
                setIncomingAlertOrder(incoming);
                void sendPushNotification(
                  `New Order ₹${incoming.total_amount}`,
                  `${incoming.customer_name} • ${(incoming.items || []).length} items`,
                  '/admin-icon.svg'
                );
              }
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const updated = payload.new as Order;
              setOrders((prev) =>
                prev.map((o) => (o.id === updated.id ? updated : o))
              );
              if (
                profileRole === 'customer' &&
                (updated.user_id === profileId || updated.customer_id === profileId)
              ) {
                void sendPushNotification(
                  `Order ${updated.status}`,
                  `Your A to Z General Store order is now ${updated.status}.`
                );
              }
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const delId = (payload.old as { id: string }).id;
              setOrders((prev) => prev.filter((o) => o.id !== delId));
            }
          }
        );
      }

      ch.subscribe();
      activeChannel = ch;
    };

    const disconnectChannel = () => {
      if (activeChannel) {
        void client.removeChannel(activeChannel);
        activeChannel = null;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenTimer = setTimeout(() => {
          disconnectChannel();
        }, 2 * 60 * 1000);
      } else {
        if (hiddenTimer) {
          clearTimeout(hiddenTimer);
          hiddenTimer = null;
        }
        connectChannel();
      }
    };

    connectChannel();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (hiddenTimer) clearTimeout(hiddenTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      disconnectChannel();
    };
  }, [profileId, profileRole, hasActiveCustomerOrder]);

  const handleLoadOlderOrders = async () => {
    const client = supabase;
    if (!client || !profileId || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const from = orders.length;
      const to = from + ORDERS_PAGE_SIZE - 1;
      const query =
        profileRole === 'customer'
          ? client
              .from('orders')
              .select('*')
              .eq('user_id', profileId)
              .order('created_at', { ascending: false })
              .range(from, to)
          : client
              .from('orders')
              .select('*')
              .order('created_at', { ascending: false })
              .range(from, to);

      const { data, error } = await query;
      if (!error && data) {
        const older = data as Order[];
        setOrders((prev) => {
          const map = new Map(prev.map((o) => [o.id, o]));
          for (const o of older) map.set(o.id, o);
          return Array.from(map.values());
        });
        setHasMoreOrders(older.length >= ORDERS_PAGE_SIZE);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleGoogleSignInForAdmin = async () => {
    if (!supabase) return;
    localStorage.removeItem(PROFILE_CACHE_KEY);
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/admin` },
    });
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(PROFILE_CACHE_KEY);
    setOrders([]);
    setProfile(null);
  };

  const handleAddToCart = (productId: string) => {
    setCart((prev) => ({ ...prev, [productId]: (prev[productId] || 0) + 1 }));
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart((prev) => {
      const nextQty = (prev[productId] || 0) - 1;
      if (nextQty <= 0) {
        const { [productId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const handleAddManyToCart = (items: OrderItem[]) => {
    setCart((prev) => {
      const next = { ...prev };
      for (const item of items) {
        next[item.product_id] = (next[item.product_id] || 0) + item.quantity;
      }
      return next;
    });
    setCheckoutOpen(true);
  };

  const handleSaveOnboarding = async (
    phone: string,
    address: string,
    lat?: number,
    lng?: number,
    mapsUrl?: string
  ) => {
    if (!profile) throw new Error('Please sign in before placing an order.');
    const nextLat = lat ?? profile.lat ?? null;
    const nextLng = lng ?? profile.lng ?? null;

    if (supabase) {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          phone,
          address,
          lat: nextLat,
          lng: nextLng,
          role: profile.role,
        },
        { onConflict: 'id' }
      );
      if (error) {
        console.error('Supabase profile upsert error:', error);
        throw new Error(error.message || 'Failed to save profile.');
      }
    }

    const updatedProfile: Profile = {
      ...profile,
      phone,
      address,
      lat: nextLat,
      lng: nextLng,
      maps_url: mapsUrl ?? profile.maps_url ?? null,
    };
    try {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(updatedProfile));
    } catch {
      // ignore storage quota errors
    }
    setProfile(updatedProfile);
  };

  const handleDetectLocation = async () => {
    if (!profile) throw new Error('Please sign in before placing an order.');
    const loc = await detectCurrentLocation();
    if (supabase) {
      await supabase.from('profiles').upsert(
        {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          phone: profile.phone,
          address: loc.address,
          lat: loc.lat,
          lng: loc.lng,
          role: profile.role,
        },
        { onConflict: 'id' }
      );
    }
    setProfile({
      ...profile,
      address: loc.address,
      lat: loc.lat,
      lng: loc.lng,
      maps_url: loc.mapsUrl,
    });
  };

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    if (!profile) throw new Error('Please sign in.');
    setProfile({
      ...profile,
      address: addr.address,
      lat: addr.lat ?? profile.lat,
      lng: addr.lng ?? profile.lng,
      maps_url: addr.maps_url ?? profile.maps_url,
    });
  };

  const handleSaveProfile = async (updates: Partial<Profile>) => {
    if (!profile) throw new Error('Please sign in.');
    const nextProfile: Profile = { ...profile, ...updates };

    if (supabase) {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: nextProfile.id,
          email: nextProfile.email,
          full_name: nextProfile.full_name,
          phone: nextProfile.phone,
          address: nextProfile.address,
          lat: nextProfile.lat ?? null,
          lng: nextProfile.lng ?? null,
          role: nextProfile.role,
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    }

    try {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(nextProfile));
    } catch {
      // ignore
    }
    setProfile(nextProfile);
  };

  const handleSubmitProductRequest = async (query: string) => {
    if (!profile) throw new Error('Please sign in before placing an order.');
    if (supabase) {
      await supabase.from('product_requests').insert({
        customer_id: profile.id,
        customer_name: profile.full_name || profile.email,
        query,
      });
    }
  };

  const handlePlaceOrder = async (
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
  ) => {
    if (!profile) throw new Error('Please sign in before placing an order.');
    if (profile.is_blocked) {
      throw new Error('Your account is currently restricted. Please contact the store.');
    }

    const duplicate = orders.find(
      (o) => o.idempotency_key && o.idempotency_key === payload.idempotencyKey
    );
    if (duplicate) return duplicate.id;

    void requestNotificationPermission();

    const isPrepaidUpi = payload.paymentMethod === 'UPI';
    const generatedOtp = isPrepaidUpi
      ? String(Math.floor(1000 + Math.random() * 9000))
      : null;

    const totalCost = items.reduce(
      (sum, i) => sum + (i.cost_price ?? Math.round(i.price * 0.8)) * i.quantity,
      0
    );
    const orderProfit = Math.max(0, payload.subtotal - totalCost - payload.discountAmount);

    const newOrderPayload = {
      user_id: profile.id,
      customer_id: profile.id,
      idempotency_key: payload.idempotencyKey,
      customer_name: profile.full_name || profile.email.split('@')[0],
      customer_phone: profile.phone || '9876543210',
      delivery_address: payload.address,
      customer_lat: profile.lat ?? null,
      customer_lng: profile.lng ?? null,
      maps_url: profile.maps_url ?? null,
      items,
      subtotal: payload.subtotal,
      delivery_fee: payload.deliveryFee,
      discount_amount: payload.discountAmount,
      coupon_code: payload.couponCode,
      total_amount: payload.totalAmount,
      order_profit: orderProfit,
      payment_method: payload.paymentMethod,
      payment_status: isPrepaidUpi
        ? ('Pending Verification' as const)
        : ('Not Required' as const),
      payment_screenshot_url: payload.paymentScreenshotUrl,
      delivery_otp: generatedOtp,
      otp_verified: false,
      empty_jar_return: payload.emptyJarReturn,
      rider_cash_settled: false,
      status: 'Placed' as OrderStatus,
      custom_note: payload.customNote,
      out_of_stock_pref: payload.outOfStockPref,
      delivery_slot: payload.deliverySlot,
    };

    let createdOrderId = `ord-${Date.now()}`;

    if (supabase) {
      const client = supabase;
      const inserted = await runSchemaResilientWrite<{ id: string }>(
        newOrderPayload as unknown as Record<string, unknown>,
        (clean) => client.from('orders').insert(clean).select('id').single()
      );
      if (inserted?.id) createdOrderId = inserted.id;
    }
    const localOrder: Order = {
      ...newOrderPayload,
      id: createdOrderId,
      created_at: new Date().toISOString(),
    };
    setOrders((prev) =>
      prev.some((o) => o.id === createdOrderId)
        ? prev.map((o) => (o.id === createdOrderId ? localOrder : o))
        : [localOrder, ...prev]
    );

    void triggerSendPush({
      type: 'NEW_ORDER',
      orderId: createdOrderId,
      customerName: newOrderPayload.customer_name,
      totalAmount: newOrderPayload.total_amount,
    });
    setCart({});
    return createdOrderId;
  };

  const handleSaveSettings = async (updates: Partial<StoreSettings>) => {
    const merged: StoreSettings = { ...storeSettings, ...updates, id: 1 };
    if (supabase) {
      const client = supabase;
      const payload: Record<string, unknown> = {
        id: 1,
        is_open: merged.is_open,
        store_name: merged.store_name,
        logo_url: merged.logo_url,
        delivery_time: merged.delivery_time,
        delivery_tagline: merged.delivery_tagline ?? null,
        ribbon_marquee: merged.ribbon_marquee ?? null,
        banner_title: merged.banner_title,
        banner_subtitle: merged.banner_subtitle,
        banner_image_url: merged.banner_image_url,
        shop_upi_id: merged.shop_upi_id,
        shop_upi_qr_url: merged.shop_upi_qr_url ?? null,
        ticker_notice: merged.ticker_notice ?? null,
        free_gift_above: merged.free_gift_above ?? 499,
        free_gift_title: merged.free_gift_title ?? null,
        min_order_free_delivery: merged.min_order_free_delivery,
        delivery_fee: merged.delivery_fee,
        store_lat: merged.store_lat,
        store_lng: merged.store_lng,
        delivery_radius_km: merged.delivery_radius_km,
        allowed_area_name: merged.allowed_area_name,
        updated_at: new Date().toISOString(),
      };

      await runSchemaResilientWrite(payload, (clean) =>
        client.from('store_settings').upsert(clean, { onConflict: 'id' })
      );
    }
    setStoreSettings(merged);
    writeFreshCache(SETTINGS_CACHE_KEY, merged);
  };

  const handleUpdateOrder = async (orderId: string, updates: Partial<Order>) => {
    const existingOrder = orders.find((o) => o.id === orderId);
    if (supabase) {
      const client = supabase;
      await runSchemaResilientWrite(
        { ...updates, updated_at: new Date().toISOString() },
        (clean) => client.from('orders').update(clean).eq('id', orderId)
      );
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o))
    );
    if (updates.status && existingOrder?.customer_id) {
      void triggerSendPush({
        type: 'ORDER_STATUS',
        orderId,
        customerId: existingOrder.customer_id,
        status: updates.status,
      });
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (supabase) {
      const { error } = await supabase.from('orders').delete().eq('id', orderId);
      if (error) {
        window.alert(`Failed to delete order: ${error.message}`);
        throw new Error(error.message);
      }
    }
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const handleDeductStock = async (productId: string, qtyToDeduct: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const nextQty = Math.max(0, product.stock_qty - qtyToDeduct);
    await handleUpdateProduct(productId, {
      stock_qty: nextQty,
      in_stock: nextQty > 0,
    });
  };

  const handleBlockCustomer = async (customerId: string) => {
    if (supabase) {
      await supabase
        .from('profiles')
        .update({ is_blocked: true })
        .eq('id', customerId);
    }
  };

  const handleAddProduct = async (product: Omit<Product, 'id'>) => {
    const sanitized: Omit<Product, 'id'> = {
      ...product,
      expiry_date: product.expiry_date ? product.expiry_date : null,
      barcode: product.barcode?.trim() ? product.barcode.trim() : null,
      image_url_2: product.image_url_2?.trim() ? product.image_url_2.trim() : null,
    };
    if (supabase) {
      const client = supabase;
      const inserted = await runSchemaResilientWrite<Product>(
        sanitized as unknown as Record<string, unknown>,
        (clean) => client.from('products').insert(clean).select('*').single()
      );
      if (inserted) {
        setProducts((prev) => {
          const next = [inserted, ...prev.filter((p) => p.id !== inserted.id)];
          writeFreshCache(PRODUCTS_CACHE_KEY, next);
          return next;
        });
      }
    } else {
      setProducts((prev) => {
        const next = [{ ...sanitized, id: `prod-${Date.now()}` }, ...prev];
        writeFreshCache(PRODUCTS_CACHE_KEY, next);
        return next;
      });
    }
  };

  const handleBulkAddProducts = async (items: Array<Omit<Product, 'id'>>) => {
    if (supabase) {
      const { data, error } = await supabase.from('products').insert(items).select('*');
      if (error) throw error;
      if (data) {
        const created = data as Product[];
        setProducts((prev) => {
          const next = [...created, ...prev];
          writeFreshCache(PRODUCTS_CACHE_KEY, next);
          return next;
        });
      }
    } else {
      const created = items.map((item, idx) => ({
        ...item,
        id: `prod-bulk-${Date.now()}-${idx}`,
      }));
      setProducts((prev) => {
        const next = [...created, ...prev];
        writeFreshCache(PRODUCTS_CACHE_KEY, next);
        return next;
      });
    }
  };

  const handleUpdateProduct = async (id: string, updates: Partial<Product>) => {
    const sanitizedUpdates: Partial<Product> = {
      ...updates,
      ...(updates.expiry_date !== undefined
        ? { expiry_date: updates.expiry_date ? updates.expiry_date : null }
        : {}),
      ...(updates.barcode !== undefined
        ? { barcode: updates.barcode?.trim() ? updates.barcode.trim() : null }
        : {}),
      ...(updates.image_url_2 !== undefined
        ? { image_url_2: updates.image_url_2?.trim() ? updates.image_url_2.trim() : null }
        : {}),
    };
    if (supabase) {
      const client = supabase;
      await runSchemaResilientWrite(
        { ...sanitizedUpdates, updated_at: new Date().toISOString() },
        (clean) => client.from('products').update(clean).eq('id', id)
      );
    }
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...sanitizedUpdates } : p));
      writeFreshCache(PRODUCTS_CACHE_KEY, next);
      return next;
    });
  };

  const handleDeleteProduct = async (id: string) => {
    const target = products.find((p) => p.id === id);
    if (supabase) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      if (target?.image_url) {
        await deleteStorageImage('product-images', target.image_url);
      }
      if (target?.image_url_2) {
        await deleteStorageImage('product-images', target.image_url_2);
      }
    }
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== id);
      writeFreshCache(PRODUCTS_CACHE_KEY, next);
      return next;
    });
  };

  const handleAddCategory = async (cat: Omit<Category, 'id'>) => {
    if (supabase) {
      const { data, error } = await supabase
        .from('categories')
        .insert(cat)
        .select('id,name,image_url,sort_order')
        .single();
      if (error) throw error;
      if (data) {
        const inserted = data as Category;
        setCategories((prev) => {
          const next = [...prev.filter((c) => c.id !== inserted.id), inserted].sort(
            (a, b) => a.sort_order - b.sort_order
          );
          writeFreshCache(CATEGORIES_CACHE_KEY, next);
          return next;
        });
      }
    } else {
      setCategories((prev) => {
        const next = [...prev, { ...cat, id: `cat-${Date.now()}` }].sort(
          (a, b) => a.sort_order - b.sort_order
        );
        writeFreshCache(CATEGORIES_CACHE_KEY, next);
        return next;
      });
    }
  };

  const handleUpdateCategory = async (id: string, updates: Partial<Category>) => {
    if (supabase) {
      const { error } = await supabase.from('categories').update(updates).eq('id', id);
      if (error) throw error;
    }
    setCategories((prev) => {
      const next = prev
        .map((c) => (c.id === id ? { ...c, ...updates } : c))
        .sort((a, b) => a.sort_order - b.sort_order);
      writeFreshCache(CATEGORIES_CACHE_KEY, next);
      return next;
    });
  };

  const handleDeleteCategory = async (id: string) => {
    if (supabase) {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
    }
    setCategories((prev) => {
      const next = prev.filter((c) => c.id !== id);
      writeFreshCache(CATEGORIES_CACHE_KEY, next);
      return next;
    });
  };

  const handleAddCoupon = async (coupon: Omit<Coupon, 'id'>) => {
    if (supabase) {
      const { error } = await supabase.from('coupons').insert(coupon);
      if (error) throw error;
    } else {
      setCoupons((prev) => [{ ...coupon, id: `coup-${Date.now()}` }, ...prev]);
    }
  };

  const handleToggleCoupon = async (id: string, isActive: boolean) => {
    if (supabase) {
      const { error } = await supabase
        .from('coupons')
        .update({ is_active: isActive })
        .eq('id', id);
      if (error) throw error;
    }
    setCoupons((prev) =>
      prev.map((c) => (c.id === id ? { ...c, is_active: isActive } : c))
    );
  };

  const handleDeleteCoupon = async (id: string) => {
    if (supabase) {
      const { error } = await supabase.from('coupons').delete().eq('id', id);
      if (error) throw error;
    }
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  };

  const needsOnboarding =
    !profileLoading &&
    Boolean(profile) &&
    profile?.role === 'customer' &&
    (!profile.phone || !profile.address);

  if (loading) {
    return (
      <>
        <div className="store-bg" />
        <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
          <p className="text-xs font-bold text-slate-600">
            Loading A to Z General Store...
          </p>
        </div>
      </>
    );
  }

  return (
    <BrowserRouter>
      <div className="store-bg" />
      <StudioWatermarkBackground />
      <SplashScreen
        storeName={storeSettings.store_name}
        logoUrl={storeSettings.logo_url}
        tagline={storeSettings.delivery_tagline || storeSettings.delivery_time}
      />
      <Suspense
        fallback={
          <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
            <p className="text-xs font-bold text-slate-600">Loading...</p>
          </div>
        }
      >
        <Routes>
        <Route
          path="/"
          element={
            !profile ? (
              <AuthScreen logoUrl={storeSettings.logo_url} />
            ) : (
              <>
                <CustomerStorefront
                  profile={profile}
                  categories={categories}
                  products={products}
                  coupons={coupons}
                  storeSettings={storeSettings}
                  orders={orders}
                  cart={cart}
                  onAdd={handleAddToCart}
                  onRemove={handleRemoveFromCart}
                  onAddMany={handleAddManyToCart}
                  onDetectLocation={handleDetectLocation}
                  onSelectSavedAddress={handleSelectSavedAddress}
                  onSubmitProductRequest={handleSubmitProductRequest}
                  onSignOut={() => void handleSignOut()}
                  onPlaceOrder={handlePlaceOrder}
                  checkoutOpen={checkoutOpen}
                  setCheckoutOpen={setCheckoutOpen}
                />
                {needsOnboarding && (
                  <OnboardingModal
                    initialName={profile.full_name}
                    onSave={handleSaveOnboarding}
                  />
                )}
              </>
            )
          }
        />

        <Route
          path="/product/:id"
          element={
            <ProductDetailPage
              products={products}
              cart={cart}
              onAdd={handleAddToCart}
              onRemove={handleRemoveFromCart}
              onOpenCart={() => setCheckoutOpen(true)}
            />
          }
        />

        <Route
          path="/orders"
          element={
            !profile ? (
              <Navigate to="/" replace />
            ) : (
              <CustomerOrdersPage
                profile={profile}
                orders={orders}
                storeSettings={storeSettings}
                hasMoreOrders={hasMoreOrders}
                loadingOlder={loadingOlder}
                onLoadOlderOrders={handleLoadOlderOrders}
                onReorderItems={(items) => {
                  handleAddManyToCart(items);
                  setCheckoutOpen(true);
                }}
              />
            )
          }
        />

        <Route
          path="/orders/:id"
          element={
            !profile ? (
              <Navigate to="/" replace />
            ) : (
              <CustomerOrdersPage
                profile={profile}
                orders={orders}
                storeSettings={storeSettings}
                hasMoreOrders={hasMoreOrders}
                loadingOlder={loadingOlder}
                onLoadOlderOrders={handleLoadOlderOrders}
                onReorderItems={(items) => {
                  handleAddManyToCart(items);
                  setCheckoutOpen(true);
                }}
              />
            )
          }
        />

        <Route
          path="/order-success/:id"
          element={<OrderSuccessPage orders={orders} storeSettings={storeSettings} />}
        />

        <Route
          path="/profile"
          element={
            !profile ? (
              <Navigate to="/" replace />
            ) : (
              <CustomerProfilePage
                profile={profile}
                storeSettings={storeSettings}
                onSaveProfile={handleSaveProfile}
              />
            )
          }
        />

        <Route
          path="/admin"
          element={
            profileLoading ? (
              <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
                <p className="text-xs font-bold text-slate-600">
                  Verifying Admin Access...
                </p>
              </div>
            ) : !profile ? (
              <AuthScreen
                title="A to Z Store Admin"
                subtitle="Sign in with your Shop Owner Google account to manage orders & inventory."
                targetRole="owner"
                logoUrl={storeSettings.logo_url}
              />
            ) : profile.role !== 'owner' ? (
              <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center">
                <div className="w-full max-w-sm glass-modal rounded-3xl p-6 space-y-4">
                  <p className="text-lg font-black text-red-600">
                    Owner Access Required
                  </p>
                  <p className="text-xs text-slate-600">
                    Signed in as <span className="font-bold">{profile.email}</span> (role:{' '}
                    {profile.role}). Sign in with your Owner Google account below.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignInForAdmin()}
                    className="w-full btn-3d-white rounded-2xl py-3 px-4 flex items-center justify-center gap-2.5 text-xs font-extrabold cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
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
                    Continue with Google
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full btn-3d-red rounded-2xl py-2.5 px-4 text-xs font-extrabold cursor-pointer"
                  >
                    Switch Account / Logout
                  </button>
                </div>
              </div>
            ) : (
              <OwnerAdminPanel
                ownerId={profile.id}
                storeSettings={storeSettings}
                orders={orders}
                products={products}
                categories={categories}
                coupons={coupons}
                hasMoreOrders={hasMoreOrders}
                loadingOlder={loadingOlder}
                onLoadOlderOrders={handleLoadOlderOrders}
                incomingAlertOrder={incomingAlertOrder}
                onDismissAlertOrder={() => setIncomingAlertOrder(null)}
                onSignOut={() => void handleSignOut()}
                onToggleStoreOpen={(isOpen) =>
                  handleSaveSettings({ is_open: isOpen })
                }
                onSaveSettings={handleSaveSettings}
                onUpdateOrder={handleUpdateOrder}
                onDeleteOrder={handleDeleteOrder}
                onDeductStock={handleDeductStock}
                onAddProduct={handleAddProduct}
                onBulkAddProducts={handleBulkAddProducts}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onAddCategory={handleAddCategory}
                onUpdateCategory={handleUpdateCategory}
                onDeleteCategory={handleDeleteCategory}
                onAddCoupon={handleAddCoupon}
                onToggleCoupon={handleToggleCoupon}
                onDeleteCoupon={handleDeleteCoupon}
                onBlockCustomer={handleBlockCustomer}
              />
            )
          }
        />

        <Route
          path="/delivery"
          element={
            profileLoading ? (
              <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-red-600 animate-spin" />
                <p className="text-xs font-bold text-slate-600">
                  Verifying Delivery Partner Access...
                </p>
              </div>
            ) : !profile ? (
              <AuthScreen
                title="A to Z Delivery Partner"
                subtitle="Sign in with your assigned Delivery Partner or Owner Google account."
                targetRole="rider"
              />
            ) : profile.role !== 'rider' && profile.role !== 'owner' ? (
              <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center">
                <div className="w-full max-w-sm glass-modal rounded-3xl p-6 space-y-4">
                  <p className="text-lg font-black text-red-600">
                    Access Denied
                  </p>
                  <p className="text-xs text-slate-600 font-medium">
                    Access Denied — Ask Admin to assign your Gmail (
                    <span className="font-bold">{profile.email}</span>) as a Delivery Partner.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full btn-3d-red rounded-2xl py-2.5 px-4 text-xs font-extrabold cursor-pointer"
                  >
                    Switch Google Account
                  </button>
                </div>
              </div>
            ) : (
              <DeliveryRiderView
                storeSettings={storeSettings}
                orders={orders}
                onUpdateOrder={handleUpdateOrder}
                onSignOut={() => void handleSignOut()}
              />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
