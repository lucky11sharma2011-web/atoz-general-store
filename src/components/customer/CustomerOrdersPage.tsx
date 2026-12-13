import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  PackageCheck,
  Bike,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
  ChevronRight,
  Receipt,
  BellRing,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import type { Order, OrderItem, OrderStatus, Profile, StoreSettings } from '../../types/database';
import { subscribeToWebPush } from '../../utils/pushSubscription';
import { supabase } from '../../lib/supabase';
import { MadeByFooter } from '../MadeByFooter';

interface CustomerOrdersPageProps {
  profile: Profile;
  orders: Order[];
  storeSettings: StoreSettings;
  hasMoreOrders?: boolean;
  loadingOlder?: boolean;
  onLoadOlderOrders?: () => Promise<void>;
  onReorderItems?: (items: OrderItem[]) => void;
}

const TIMELINE_STEPS: { status: OrderStatus; label: string; icon: React.ReactNode }[] = [
  { status: 'Placed', label: 'Order Placed', icon: <Clock className="w-4 h-4" /> },
  { status: 'Packing', label: 'Packing Bag', icon: <PackageCheck className="w-4 h-4" /> },
  { status: 'Out for Delivery', label: 'Out for Delivery', icon: <Bike className="w-4 h-4" /> },
  { status: 'Delivered', label: 'Delivered', icon: <CheckCircle2 className="w-4 h-4" /> },
];

export const CustomerOrdersPage: React.FC<CustomerOrdersPageProps> = ({
  profile,
  orders,
  storeSettings,
  hasMoreOrders,
  loadingOlder,
  onLoadOlderOrders,
  onReorderItems,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [fetchedOrders, setFetchedOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let mounted = true;
    const loadMyOrders = async () => {
      const res = await client
        .from('orders')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30);

      if (!mounted) return;
      if (!res.error && res.data) {
        setFetchedOrders(res.data as Order[]);
        return;
      }

      // Fallback if table uses customer_id instead of user_id
      const fallback = await client
        .from('orders')
        .select('*')
        .eq('customer_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(30);

      if (mounted && !fallback.error && fallback.data) {
        setFetchedOrders(fallback.data as Order[]);
      }
    };

    void loadMyOrders();
    return () => {
      mounted = false;
    };
  }, [profile.id]);

  // Deduplicate by order.id across live parent state & direct query
  const myOrders = useMemo(() => {
    const map = new Map<string, Order>();
    const fromParent = orders.filter(
      (o) => o.user_id === profile.id || o.customer_id === profile.id
    );
    for (const o of fetchedOrders || []) {
      map.set(o.id, o);
    }
    for (const o of fromParent) {
      map.set(o.id, o);
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [orders, fetchedOrders, profile.id]);

  const selectedOrder = id ? myOrders.find((o) => o.id === id) : null;
  const storePhone = storeSettings.store_phone || '9811223344';

  if (selectedOrder) {
    const currentIdx = Math.max(
      0,
      TIMELINE_STEPS.findIndex((s) => s.status === selectedOrder.status)
    );
    const items = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
    const subtotal = selectedOrder.subtotal ?? selectedOrder.total_amount ?? 0;
    const deliveryFee = selectedOrder.delivery_fee ?? 0;
    const discountAmount = selectedOrder.discount_amount ?? 0;

    return (
      <div className="min-h-dvh pb-16 bg-[#F8FAFC]">
        <header className="sticky top-0 z-30 glass-sticky px-4 py-3">
          <div className="max-w-2xl mx-auto flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="btn-3d-white rounded-xl p-2 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="text-center">
              <h1 className="text-sm font-black text-slate-900">
                Order #A2Z-{selectedOrder.id.slice(-4).toUpperCase()}
              </h1>
              <p className="text-[11px] font-bold text-slate-500">
                {new Date(selectedOrder.created_at).toLocaleString()}
              </p>
            </div>
            <a
              href={`tel:${storePhone}`}
              className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1"
            >
              <Phone className="w-3.5 h-3.5 text-red-600" />
              Call
            </a>
          </div>
        </header>

        <main className="max-w-2xl mx-auto px-4 pt-5 space-y-4">
          <div className="rounded-2xl bg-yellow-50 border border-yellow-300 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <BellRing className="w-4 h-4 text-red-600 shrink-0" />
              <span>
                {pushMsg ||
                  'Get live lock-screen alerts when your order is packed & out!'}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await subscribeToWebPush(profile.id, profile.role);
                setPushMsg(res.message);
              }}
              className="btn-3d-yellow rounded-xl px-3 py-1.5 text-[11px] font-extrabold shrink-0 cursor-pointer"
            >
              Enable Alerts
            </button>
          </div>

          {/* Real-time Visual Status Timeline */}
          <div className="card-3d rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">
                Live Order Status
              </h2>
              <span className="px-3 py-1 rounded-full bg-[#F8CB46] text-slate-900 text-xs font-extrabold">
                {selectedOrder.status}
              </span>
            </div>

            <div className="space-y-3">
              {TIMELINE_STEPS.map((step, idx) => {
                const done = idx <= currentIdx;
                const current = idx === currentIdx;
                return (
                  <div key={step.status} className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        done
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {step.icon}
                    </div>
                    <div className="flex-1">
                      <p
                        className={`text-xs font-extrabold ${
                          current
                            ? 'text-red-600'
                            : done
                            ? 'text-slate-900'
                            : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </p>
                    </div>
                    {done && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </div>
                );
              })}
            </div>

            {selectedOrder.payment_method === 'UPI' &&
              selectedOrder.delivery_otp && (
                <div className="rounded-2xl bg-gradient-to-r from-[#F8CB46]/30 to-red-50 border-2 border-red-500 p-3.5 flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-red-700">
                      <ShieldCheck className="w-4 h-4 text-red-600 shrink-0" />
                      <span>Prepaid 4-Digit Delivery OTP</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-700">
                      Share this 4-digit OTP with the delivery rider at your doorstep
                    </p>
                  </div>
                  <span className="text-lg font-black tracking-widest text-red-600 bg-white px-3.5 py-1.5 rounded-xl border-2 border-red-300 shrink-0 shadow-sm">
                    {selectedOrder.delivery_otp}
                  </span>
                </div>
              )}
          </div>

          {/* Complete Itemized Bill Breakdown */}
          <div className="card-3d rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-red-600" />
              Itemized Bill Breakdown
            </h2>

            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={`${item.product_id}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-100 p-2.5"
                >
                  <img
                    src={item.image_url || '/icon-192.svg'}
                    alt={item.name}
                    className="w-11 h-11 rounded-xl object-cover bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.unit} × {item.quantity} • ₹{item.price} each
                    </p>
                  </div>
                  <span className="text-xs font-black text-slate-900">
                    ₹{item.price * item.quantity}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs">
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
                  <span>
                    Coupon Discount{' '}
                    {selectedOrder.coupon_code
                      ? `(${selectedOrder.coupon_code})`
                      : ''}
                  </span>
                  <span>-₹{discountAmount}</span>
                </div>
              )}
              <div className="flex justify-between font-black text-slate-900 text-sm pt-2 border-t border-slate-200">
                <span>Grand Total</span>
                <span>₹{selectedOrder.total_amount}</span>
              </div>
            </div>
          </div>

          {/* Payment & Delivery Address */}
          <div className="card-3d rounded-3xl p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-500">Payment Method</span>
              <span className="font-extrabold text-slate-900">
                {selectedOrder.payment_method === 'UPI'
                  ? `Online UPI (${selectedOrder.payment_status || 'Pending'})`
                  : 'Cash on Delivery (COD)'}
              </span>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-slate-100 text-slate-700">
              <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{selectedOrder.delivery_address}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-2">
              <a
                href={`tel:${storePhone}`}
                className="btn-3d-yellow rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-red-600" />
                Call Store / Rider
              </a>
              <a
                href={`https://wa.me/91${storePhone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                  `Hi ${storeSettings.store_name}, I need help with Order #${selectedOrder.id
                    .slice(-6)
                    .toUpperCase()}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="btn-3d-white rounded-2xl py-3 text-xs font-extrabold text-emerald-700 flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Support
              </a>
            </div>
          </div>
        </main>
        <MadeByFooter className="mt-8" />
      </div>
    );
  }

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
          <h1 className="text-base font-black text-slate-900">My Orders</h1>
          <div className="w-9" />
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 space-y-3.5">
        {myOrders.length === 0 ? (
          <div className="card-3d rounded-3xl p-10 text-center space-y-3">
            <p className="text-sm font-extrabold text-slate-900">
              You haven&apos;t placed any orders yet
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-3d-yellow rounded-2xl px-5 py-2.5 text-xs font-extrabold cursor-pointer"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          myOrders.map((order) => (
            <div
              key={order.id}
              className="w-full card-3d rounded-3xl p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      order.status === 'Delivered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : String(order.status) === 'Cancelled'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-[#F8CB46] text-slate-900'
                    }`}
                  >
                    {order.status}
                  </span>
                  <p className="text-xs font-black text-slate-900 mt-1.5">
                    #A2Z-{order.id.slice(-4).toUpperCase()} •{' '}
                    {(order.items || []).length} items
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(order.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-sm font-black text-red-600">
                    ₹{order.total_amount}
                  </span>
                  <p className="text-[10px] font-bold text-slate-500">
                    {order.payment_method === 'UPI' ? 'Prepaid UPI' : 'COD'}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-600 truncate">
                {(order.items || [])
                  .map((i) => `${i.quantity}× ${i.name}`)
                  .join(', ')}
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate(`/orders/${order.id}`)}
                  className="btn-3d-white rounded-xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>View Full Details</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                </button>
                {onReorderItems && (order.items || []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onReorderItems(order.items);
                      navigate('/');
                    }}
                    className="btn-3d-yellow rounded-xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                    <span>Reorder Items</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        {hasMoreOrders && onLoadOlderOrders && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={() => void onLoadOlderOrders()}
              className="btn-3d-white rounded-2xl px-5 py-2.5 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {loadingOlder ? 'Loading...' : 'Load Older Orders'}
            </button>
          </div>
        )}
      </main>
      <MadeByFooter className="mt-8" />
    </div>
  );
};
