import React, { useState } from 'react';
import {
  Bike,
  Phone,
  MapPin,
  CheckCircle2,
  LogOut,
  Navigation,
  ShieldCheck,
  MessageCircle,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import type { Order, StoreSettings } from '../../types/database';

interface DeliveryRiderViewProps {
  storeSettings: StoreSettings;
  orders: Order[];
  onUpdateOrder: (orderId: string, updates: Partial<Order>) => Promise<void>;
  onSignOut?: () => void;
  embedded?: boolean;
}

export const DeliveryRiderView: React.FC<DeliveryRiderViewProps> = ({
  storeSettings,
  orders,
  onUpdateOrder,
  onSignOut,
  embedded = false,
}) => {
  const activeDeliveries = orders.filter(
    (o) => o.status === 'Packing' || o.status === 'Out for Delivery'
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string>>({});

  const selectedOrder =
    activeDeliveries.find((o) => o.id === selectedOrderId) || null;

  const handleDeliver = async (order: Order) => {
    if (order.payment_method === 'UPI' && order.delivery_otp) {
      const entered = (otpInputs[order.id] || '').trim();
      if (entered !== order.delivery_otp) {
        setOtpErrors((prev) => ({
          ...prev,
          [order.id]: 'Incorrect 4-digit OTP. Ask customer for their WhatsApp/App OTP.',
        }));
        return;
      }
      setOtpErrors((prev) => ({ ...prev, [order.id]: '' }));
      await onUpdateOrder(order.id, { status: 'Delivered', otp_verified: true });
    } else {
      await onUpdateOrder(order.id, { status: 'Delivered' });
    }
    setSelectedOrderId(null);
  };

  const getGoogleMapsNavUrl = (order: Order) => {
    if (order.customer_lat && order.customer_lng) {
      return `https://www.google.com/maps/dir/?api=1&destination=${order.customer_lat},${order.customer_lng}`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
      order.delivery_address
    )}`;
  };

  const getEmbedMapUrl = (order: Order) => {
    if (order.customer_lat && order.customer_lng) {
      const lat = order.customer_lat;
      const lng = order.customer_lng;
      const d = 0.005;
      return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d}%2C${lat - d}%2C${lng + d}%2C${lat + d}&layer=mapnik&marker=${lat}%2C${lng}`;
    }
    return `https://maps.google.com/maps?q=${encodeURIComponent(
      order.delivery_address
    )}&output=embed`;
  };

  const getWhatsAppUrl = (order: Order) => {
    const phone = order.customer_phone.replace(/\D/g, '');
    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    const msg = `Hi ${order.customer_name}, I am on the way with your ${storeSettings.store_name} order (#${order.id
      .slice(-6)
      .toUpperCase()}).`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className={embedded ? 'space-y-4' : 'min-h-dvh pb-12'}>
      {!embedded && (
        <header className="sticky top-0 z-30 glass-sticky px-4 py-3.5">
          <div className="max-w-xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl btn-3d-yellow flex items-center justify-center">
                <Bike className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h1 className="text-sm font-black text-slate-900">
                  {storeSettings.store_name} — Delivery Mode
                </h1>
                <p className="text-[11px] font-bold text-red-600">
                  {activeDeliveries.length} active deliveries
                </p>
              </div>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="btn-3d-white rounded-xl p-2 cursor-pointer"
                title="Logout"
              >
                <LogOut className="w-4 h-4 text-red-600" />
              </button>
            )}
          </div>
        </header>
      )}

      <main className={embedded ? 'space-y-4' : 'max-w-xl mx-auto px-4 pt-5 space-y-4'}>
        {selectedOrder ? (
          /* Dedicated Delivery Detail View with Embedded Customer Map */
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedOrderId(null)}
              className="btn-3d-white rounded-xl px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Active Deliveries
            </button>

            <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F8CB46] text-slate-900 text-[10px] font-extrabold">
                    {selectedOrder.status}
                  </span>
                  <h2 className="text-lg font-black text-slate-900 mt-1">
                    {selectedOrder.customer_name}
                  </h2>
                  <p className="text-xs font-bold text-slate-500">
                    #{selectedOrder.id.slice(-6).toUpperCase()} •{' '}
                    {selectedOrder.payment_method === 'UPI'
                      ? `UPI (${selectedOrder.payment_status || 'Verified'})`
                      : 'Cash on Delivery (COD)'}
                  </p>
                </div>
                <span className="text-xl font-black text-red-600">
                  ₹{selectedOrder.total_amount}
                </span>
              </div>

              {/* Call & WhatsApp Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${selectedOrder.customer_phone}`}
                  className="btn-3d-white rounded-2xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4 text-red-600" />
                  Call Customer
                </a>
                <a
                  href={getWhatsAppUrl(selectedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-3d-yellow rounded-2xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-700" />
                  WhatsApp
                </a>
              </div>

              {/* Complete Delivery Address */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{selectedOrder.delivery_address}</span>
              </div>

              {/* Embedded Interactive Customer Map */}
              <div className="space-y-2">
                <div className="w-full h-56 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                  <iframe
                    title="Customer Delivery Map"
                    src={getEmbedMapUrl(selectedOrder)}
                    className="w-full h-full border-0"
                    loading="lazy"
                  />
                </div>
                <a
                  href={getGoogleMapsNavUrl(selectedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full btn-3d-yellow rounded-2xl py-3 px-4 text-xs font-extrabold flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4 text-red-600" />
                  Start Turn-by-Turn Navigation in Google Maps
                </a>
              </div>

              {/* Itemized Order List (including loose weights) */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Items in Bag ({selectedOrder.items.length})
                </p>
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center justify-between text-xs text-slate-800"
                  >
                    <span>
                      <span className="font-black text-red-600">
                        {item.quantity}×
                      </span>{' '}
                      {item.name}{' '}
                      <span className="font-bold text-slate-500">
                        ({item.unit})
                      </span>
                    </span>
                    <span className="font-bold">
                      ₹{item.price * item.quantity}
                    </span>
                  </div>
                ))}
              </div>

              {/* Bottom Action Bar: 4-Digit Prepaid OTP + Mark Order Delivered */}
              {selectedOrder.payment_method === 'UPI' &&
                selectedOrder.delivery_otp && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                    <label className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-900">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                      Prepaid UPI — Enter Customer&apos;s 4-Digit OTP
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      inputMode="numeric"
                      value={otpInputs[selectedOrder.id] || ''}
                      onChange={(e) =>
                        setOtpInputs((prev) => ({
                          ...prev,
                          [selectedOrder.id]: e.target.value.replace(/\D/g, ''),
                        }))
                      }
                      placeholder="4-digit OTP"
                      className="w-full input-clean rounded-xl px-3.5 py-2 text-sm font-black tracking-widest"
                    />
                    {otpErrors[selectedOrder.id] && (
                      <p className="text-[11px] font-bold text-red-600">
                        {otpErrors[selectedOrder.id]}
                      </p>
                    )}
                  </div>
                )}

              <button
                type="button"
                onClick={() => void handleDeliver(selectedOrder)}
                className="w-full btn-3d-red rounded-2xl py-3.5 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {selectedOrder.payment_method === 'COD'
                  ? `Mark Order Delivered (Collect ₹${selectedOrder.total_amount})`
                  : 'Verify OTP & Mark Order Delivered'}
              </button>
            </div>
          </div>
        ) : activeDeliveries.length === 0 ? (
          <div className="card-3d rounded-3xl p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-extrabold text-slate-900">
              All deliveries completed!
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Orders in &quot;Packing&quot; or &quot;Out for Delivery&quot; will appear here.
            </p>
          </div>
        ) : (
          /* Clickable Active Delivery Cards */
          activeDeliveries.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => setSelectedOrderId(order.id)}
              className="w-full text-left card-3d rounded-3xl p-4 space-y-2.5 cursor-pointer hover:border-red-400"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-black text-slate-900">
                      {order.customer_name}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#F8CB46] text-slate-900 text-[10px] font-extrabold">
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-500">
                    {order.items.length} items • {order.payment_method}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 text-sm font-black">
                    ₹{order.total_amount}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-700 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="line-clamp-2">{order.delivery_address}</span>
              </div>
            </button>
          ))
        )}
      </main>
    </div>
  );
};
