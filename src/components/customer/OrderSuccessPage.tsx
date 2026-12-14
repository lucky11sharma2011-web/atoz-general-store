import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Bike, ArrowRight, ShoppingBag } from 'lucide-react';
import type { Order, StoreSettings } from '../../types/database';

interface OrderSuccessPageProps {
  orders: Order[];
  storeSettings?: StoreSettings;
}

const CONFETTI_COLORS = [
  'bg-[#F8CB46]',
  'bg-red-500',
  'bg-emerald-500',
  'bg-amber-400',
  'bg-red-600',
  'bg-emerald-400',
];

export const OrderSuccessPage: React.FC<OrderSuccessPageProps> = ({
  orders,
  storeSettings,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const order = orders.find((o) => o.id === id);
  const areaName = storeSettings?.allowed_area_name || 'Polpol';

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Confetti Celebration */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {Array.from({ length: 18 }).map((_, idx) => (
          <span
            key={idx}
            className={`confetti-piece absolute top-0 w-2.5 h-2.5 rounded-sm ${
              CONFETTI_COLORS[idx % CONFETTI_COLORS.length]
            }`}
            style={{
              left: `${(idx * 5.5 + 3) % 96}%`,
              animationDelay: `${(idx % 6) * 0.28}s`,
            }}
          />
        ))}
      </div>

      <div className="w-full max-w-md glass-modal rounded-3xl p-6 sm:p-8 text-center space-y-5 relative z-10">
        {/* Pulsing Checkmark */}
        <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
          <div className="w-20 h-20 rounded-full bg-emerald-500 flex items-center justify-center shadow-xl border-4 border-[#F8CB46]">
            <CheckCircle2 className="w-11 h-11 text-white" />
          </div>
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#F8CB46] text-slate-900 text-xs font-black">
            ORDER CONFIRMED!
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
            {storeSettings?.store_name || 'A to Z General Store'} — Sab Kuch Milega, 15 Minute Mein Ghar Pahuchega!
          </h1>
          <p className="text-xs text-slate-600 font-medium">
            Thank you for shopping with us in {areaName}. Our team is packing your basket now!
          </p>
        </div>

        {order && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 font-bold">Order ID</span>
              <span className="font-black text-slate-900">
                #{order.id.slice(-6).toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-bold">Total Amount</span>
              <span className="font-black text-red-600 text-sm">
                ₹{order.total_amount}
                {order.payment_method ? ` (${order.payment_method})` : ''}
              </span>
            </div>
            {order.payment_method === 'UPI' && order.delivery_otp && (
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="font-bold text-emerald-800 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" />
                  4-Digit Delivery OTP
                </span>
                <span className="text-base font-black tracking-widest text-red-600 bg-white px-2.5 py-0.5 rounded-lg border border-emerald-300">
                  {order.delivery_otp}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate(order ? `/orders/${order.id}` : '/orders')}
            className="w-full btn-3d-red rounded-2xl py-3.5 text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <Bike className="w-4 h-4" />
            Track Live Order
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full btn-3d-yellow rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-red-600" />
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
};
