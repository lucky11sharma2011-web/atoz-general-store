import React from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, Bike, CheckCircle2, Clock, ShieldCheck, ChevronRight } from 'lucide-react';
import type { Order, OrderStatus } from '../../types/database';

interface LiveOrderTrackerProps {
  order: Order;
}

const STEPS: { status: OrderStatus; label: string; icon: React.ReactNode }[] = [
  { status: 'Placed', label: 'Placed', icon: <Clock className="w-3.5 h-3.5" /> },
  { status: 'Packing', label: 'Packing', icon: <PackageCheck className="w-3.5 h-3.5" /> },
  { status: 'Out for Delivery', label: 'On the Way', icon: <Bike className="w-3.5 h-3.5" /> },
  { status: 'Delivered', label: 'Delivered', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
];

export const LiveOrderTracker: React.FC<LiveOrderTrackerProps> = ({ order }) => {
  const currentIdx = STEPS.findIndex((s) => s.status === order.status);

  return (
    <Link
      to={`/orders/${order.id}`}
      className="block card-3d rounded-2xl p-3.5 border-yellow-400 bg-yellow-50/95 space-y-2.5 hover:border-red-400"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
          <span className="text-xs font-extrabold text-slate-900">
            Live Order • {order.status}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
        </div>
        <div className="flex items-center gap-1.5">
          {order.payment_method === 'UPI' && order.payment_status && (
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                order.payment_status === 'Verified'
                  ? 'bg-emerald-100 text-emerald-800'
                  : order.payment_status === 'Rejected'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              UPI: {order.payment_status}
            </span>
          )}
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#F8CB46] text-slate-900">
            ₹{order.total_amount} • {order.payment_method}
          </span>
        </div>
      </div>

      {/* Prepaid UPI 4-Digit Delivery OTP */}
      {order.payment_method === 'UPI' && order.delivery_otp && (
        <div className="rounded-xl bg-white border border-yellow-300 px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Share Delivery OTP with Rider:</span>
          </div>
          <span className="text-sm font-black tracking-widest text-red-600 bg-red-50 px-2.5 py-0.5 rounded-lg border border-red-200">
            {order.delivery_otp}
          </span>
        </div>
      )}

      <div className="grid grid-cols-4 gap-1.5">
        {STEPS.map((step, idx) => {
          const isCompleted = idx <= currentIdx;
          const isCurrent = idx === currentIdx;
          return (
            <div key={step.status} className="flex flex-col items-center">
              <div
                className={`w-full h-1.5 rounded-full mb-1.5 transition-colors ${
                  isCompleted ? 'bg-red-600' : 'bg-yellow-200'
                }`}
              />
              <div
                className={`flex items-center gap-1 text-[10px] font-bold ${
                  isCurrent
                    ? 'text-red-600'
                    : isCompleted
                    ? 'text-slate-800'
                    : 'text-slate-400'
                }`}
              >
                {step.icon}
                <span className="truncate">{step.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Link>
  );
};
