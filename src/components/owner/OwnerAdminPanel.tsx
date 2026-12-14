import React, { useEffect, useState } from 'react';
import {
  Store,
  ClipboardList,
  Package,
  LogOut,
  Volume2,
  Grid,
  Palette,
  Phone,
  MapPin,
  ExternalLink,
  BellRing,
  Download,
  ShieldCheck,
  XCircle,
  Bike,
} from 'lucide-react';
import type {
  Category,
  Coupon,
  Order,
  Product,
  StoreSettings,
} from '../../types/database';
import { LiveOrdersTab } from './LiveOrdersTab';
import { InventoryManagerTab } from './InventoryManagerTab';
import { CategoriesCouponsTab } from './CategoriesCouponsTab';
import { BrandingLocationTab } from './BrandingLocationTab';
import { DeliveryRiderView } from '../delivery/DeliveryRiderView';
import { MadeByFooter } from '../MadeByFooter';
import { InstallAppBanner } from '../InstallAppBanner';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import {
  playNewOrderChime,
  requestNotificationPermission,
} from '../../utils/notifications';
import { deletePaymentProof } from '../../utils/imageCompression';
import { subscribeToWebPush } from '../../utils/pushSubscription';

interface OwnerAdminPanelProps {
  ownerId: string;
  storeSettings: StoreSettings;
  orders: Order[];
  products: Product[];
  categories: Category[];
  coupons: Coupon[];
  incomingAlertOrder: Order | null;
  onDismissAlertOrder: () => void;
  onSignOut: () => void;
  onToggleStoreOpen: (isOpen: boolean) => Promise<void>;
  onSaveSettings: (updates: Partial<StoreSettings>) => Promise<void>;
  onUpdateOrder: (orderId: string, updates: Partial<Order>) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onDeductStock: (productId: string, qtyToDeduct: number) => Promise<void>;
  onAddProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  onBulkAddProducts: (items: Array<Omit<Product, 'id'>>) => Promise<void>;
  onUpdateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onAddCategory: (cat: Omit<Category, 'id'>) => Promise<void>;
  onUpdateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onAddCoupon: (coupon: Omit<Coupon, 'id'>) => Promise<void>;
  onToggleCoupon: (id: string, isActive: boolean) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onBlockCustomer?: (customerId: string) => Promise<void>;
  hasMoreOrders?: boolean;
  loadingOlder?: boolean;
  onLoadOlderOrders?: () => Promise<void>;
}

type AdminTab = 'orders' | 'delivery' | 'inventory' | 'categories' | 'branding';

export const OwnerAdminPanel: React.FC<OwnerAdminPanelProps> = ({
  ownerId,
  storeSettings,
  orders,
  products,
  categories,
  coupons,
  incomingAlertOrder,
  onDismissAlertOrder,
  onSignOut,
  onToggleStoreOpen,
  onSaveSettings,
  onUpdateOrder,
  onDeleteOrder,
  onDeductStock,
  onAddProduct,
  onBulkAddProducts,
  onUpdateProduct,
  onDeleteProduct,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onBlockCustomer,
  hasMoreOrders,
  loadingOlder,
  onLoadOlderOrders,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const { canInstall, triggerInstall } = usePwaInstall();
  const activeOrdersCount = orders.filter((o) => o.status !== 'Delivered').length;

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'A to Z Store Admin';

    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevManifestHref = manifestLink?.getAttribute('href') || '/manifest.webmanifest';
    if (manifestLink) manifestLink.setAttribute('href', '/admin-manifest.webmanifest');

    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prevTheme = themeMeta?.getAttribute('content') || '#F8CB46';
    if (themeMeta) themeMeta.setAttribute('content', '#DC2626');

    void requestNotificationPermission();

    return () => {
      document.title = prevTitle;
      if (manifestLink) manifestLink.setAttribute('href', prevManifestHref);
      if (themeMeta) themeMeta.setAttribute('content', prevTheme);
    };
  }, []);

  const handleAcceptIncoming = async () => {
    if (!incomingAlertOrder) return;
    if (incomingAlertOrder.payment_method === 'UPI') {
      await deletePaymentProof(incomingAlertOrder.payment_screenshot_url);
      await onUpdateOrder(incomingAlertOrder.id, {
        payment_status: 'Verified',
        payment_screenshot_url: null,
        status: 'Packing',
      });
    } else {
      await onUpdateOrder(incomingAlertOrder.id, { status: 'Packing' });
    }
    onDismissAlertOrder();
  };

  const handleRejectIncoming = async () => {
    if (!incomingAlertOrder) return;
    await deletePaymentProof(incomingAlertOrder.payment_screenshot_url);
    await onUpdateOrder(incomingAlertOrder.id, {
      payment_status: 'Rejected',
      payment_screenshot_url: null,
    });
    onDismissAlertOrder();
  };

  return (
    <div className="min-h-dvh pb-16">
      <InstallAppBanner appName="A2Z Admin" isAdmin />

      <header className="sticky top-0 z-30 glass-sticky px-4 py-3.5 mt-2 no-print">
        <div className="max-w-5xl mx-auto space-y-2.5">
          {/* Row 1: A2Z Admin Badge (left) + Master Shop Open/Closed Toggle (right) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl btn-3d-red flex items-center justify-center shrink-0">
                <Store className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-[#F8CB46] text-slate-900 text-[10px] font-black shrink-0">
                    A2Z Admin
                  </span>
                  <h1 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                    {storeSettings.store_name}
                  </h1>
                </div>
                <p className="text-[11px] font-bold text-red-600 truncate">
                  {activeOrdersCount} active{' '}
                  {activeOrdersCount === 1 ? 'order' : 'orders'} •{' '}
                  {storeSettings.is_open ? 'Shop OPEN' : 'Shop CLOSED'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-black px-2 py-1 rounded-lg ${
                  storeSettings.is_open
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-600'
                }`}
              >
                {storeSettings.is_open ? 'OPEN' : 'CLOSED'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={storeSettings.is_open}
                onClick={() => void onToggleStoreOpen(!storeSettings.is_open)}
                className={`w-12 h-7 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  storeSettings.is_open ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-full bg-white shadow-md transition-transform ${
                    storeSettings.is_open ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Row 2: Horizontally Scrollable Action Bar & Admin Tabs */}
          <div className="flex overflow-x-auto no-scrollbar gap-2 pb-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'orders' ? 'btn-3d-red' : 'btn-3d-white'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
              <span>Orders ({activeOrdersCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('delivery')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'delivery' ? 'btn-3d-red' : 'btn-3d-yellow'
              }`}
            >
              <Bike className="w-3.5 h-3.5 shrink-0" />
              <span>Delivery Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'inventory' ? 'btn-3d-red' : 'btn-3d-white'
              }`}
            >
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span>Products</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'categories' ? 'btn-3d-red' : 'btn-3d-white'
              }`}
            >
              <Grid className="w-3.5 h-3.5 shrink-0" />
              <span>Cat &amp; Deals</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('branding')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'branding' ? 'btn-3d-red' : 'btn-3d-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await subscribeToWebPush(ownerId, 'owner');
                setPushStatus(res.message);
              }}
              className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>{pushStatus ? pushStatus : 'Enable Alerts'}</span>
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={() => void triggerInstall()}
                className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-red-600 shrink-0" />
                <span>Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={playNewOrderChime}
              title="Test Ring Chime"
              className="btn-3d-white rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>Chime</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              title="Switch Account / Logout"
              className="btn-3d-white rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>Switch Account</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5">
        {activeTab === 'orders' && (
          <LiveOrdersTab
            orders={orders}
            products={products}
            storeSettings={storeSettings}
            hasMoreOrders={hasMoreOrders}
            loadingOlder={loadingOlder}
            onLoadOlderOrders={onLoadOlderOrders}
            onUpdateOrder={onUpdateOrder}
            onDeleteOrder={onDeleteOrder}
            onDeductStock={onDeductStock}
            onBlockCustomer={onBlockCustomer}
          />
        )}
        {activeTab === 'delivery' && (
          <DeliveryRiderView
            storeSettings={storeSettings}
            orders={orders}
            onUpdateOrder={onUpdateOrder}
            embedded
          />
        )}
        {activeTab === 'inventory' && (
          <InventoryManagerTab
            products={products}
            categories={categories}
            onAddProduct={onAddProduct}
            onBulkAddProducts={onBulkAddProducts}
            onUpdateProduct={onUpdateProduct}
            onDeleteProduct={onDeleteProduct}
          />
        )}
        {activeTab === 'categories' && (
          <CategoriesCouponsTab
            categories={categories}
            coupons={coupons}
            onAddCategory={onAddCategory}
            onUpdateCategory={onUpdateCategory}
            onDeleteCategory={onDeleteCategory}
            onAddCoupon={onAddCoupon}
            onToggleCoupon={onToggleCoupon}
            onDeleteCoupon={onDeleteCoupon}
          />
        )}
        {activeTab === 'branding' && (
          <BrandingLocationTab
            storeSettings={storeSettings}
            onSaveSettings={onSaveSettings}
          />
        )}
      </main>

      {/* Full-Screen Incoming Order Pop-Up Alert */}
      {incomingAlertOrder && (
        <div className="fixed inset-0 z-50 bg-red-600/95 backdrop-blur-md flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-red-600">
                <BellRing className="w-6 h-6 animate-bounce" />
                <h2 className="text-lg font-black">NEW ORDER RECEIVED!</h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#F8CB46] text-slate-900 text-xs font-black">
                ₹{incomingAlertOrder.total_amount}
              </span>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
              <p className="text-sm font-black text-slate-900">
                {incomingAlertOrder.customer_name}
              </p>
              <div className="flex items-center justify-between">
                <a
                  href={`tel:${incomingAlertOrder.customer_phone}`}
                  className="text-red-600 font-extrabold flex items-center gap-1"
                >
                  <Phone className="w-3.5 h-3.5" />
                  +91 {incomingAlertOrder.customer_phone}
                </a>
                <a
                  href={
                    incomingAlertOrder.maps_url ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      incomingAlertOrder.delivery_address
                    )}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 font-bold flex items-center gap-1"
                >
                  Open Maps <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-slate-700 flex items-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                {incomingAlertOrder.delivery_address}
              </p>
            </div>

            {/* UPI Payment Screenshot in Pop-Up */}
            {incomingAlertOrder.payment_method === 'UPI' &&
              incomingAlertOrder.payment_screenshot_url && (
                <div className="rounded-2xl bg-yellow-50 border border-yellow-300 p-3 space-y-2">
                  <p className="text-xs font-extrabold text-red-600">
                    UPI - Verify Payment Screenshot
                  </p>
                  <img
                    src={incomingAlertOrder.payment_screenshot_url}
                    alt="UPI Payment Proof"
                    className="w-full max-h-48 object-contain rounded-xl bg-white border"
                  />
                </div>
              )}

            <div className="max-h-32 overflow-y-auto space-y-1 text-xs border-y border-slate-100 py-2">
              {incomingAlertOrder.items.map((item) => (
                <div key={item.product_id} className="flex justify-between font-semibold">
                  <span>
                    {item.quantity}× {item.name} ({item.unit})
                  </span>
                  <span>₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {incomingAlertOrder.payment_method === 'UPI' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleRejectIncoming()}
                    className="btn-3d-white rounded-2xl px-3.5 py-3 text-xs font-extrabold text-red-600 flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAcceptIncoming()}
                    className="flex-1 btn-3d-red rounded-2xl py-3 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Verify Payment &amp; Accept Order
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onDismissAlertOrder}
                    className="btn-3d-white rounded-2xl px-4 py-3 text-xs font-bold cursor-pointer"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAcceptIncoming()}
                    className="flex-1 btn-3d-red rounded-2xl py-3 text-sm font-black cursor-pointer"
                  >
                    Accept &amp; Start Packing
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <MadeByFooter className="mt-8 no-print" />
    </div>
  );
};
