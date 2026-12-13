import React, { lazy, Suspense, useState } from 'react';
import {
  Phone,
  MapPin,
  PackageCheck,
  Bike,
  CheckCircle2,
  Clock,
  Printer,
  MessageCircle,
  Trash2,
  ExternalLink,
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  ScanBarcode,
  ShieldCheck,
  XCircle,
  Download,
  Ban,
  Banknote,
  ZoomIn,
} from 'lucide-react';
import type { Order, OrderStatus, Product, StoreSettings } from '../../types/database';
import { deletePaymentProof } from '../../utils/imageCompression';

const BarcodeDispatchModal = lazy(() =>
  import('./BarcodeDispatchModal').then((m) => ({ default: m.BarcodeDispatchModal }))
);

interface LiveOrdersTabProps {
  orders: Order[];
  products: Product[];
  storeSettings: StoreSettings;
  hasMoreOrders?: boolean;
  loadingOlder?: boolean;
  onLoadOlderOrders?: () => Promise<void>;
  onUpdateOrder: (orderId: string, updates: Partial<Order>) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onDeductStock: (productId: string, qtyToDeduct: number) => Promise<void>;
  onBlockCustomer?: (customerId: string) => Promise<void>;
}

export const LiveOrdersTab: React.FC<LiveOrdersTabProps> = ({
  orders,
  products,
  storeSettings,
  hasMoreOrders,
  loadingOlder,
  onLoadOlderOrders,
  onUpdateOrder,
  onDeleteOrder,
  onDeductStock,
  onBlockCustomer,
}) => {
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);
  const [zoomProofUrl, setZoomProofUrl] = useState<string | null>(null);
  const [dispatchOrder, setDispatchOrder] = useState<Order | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpErrors, setOtpErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3500);
  };

  const runOrderAction = async (fn: () => Promise<void>, successMsg: string) => {
    try {
      await fn();
      showToast(successMsg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Action failed. Please try again.';
      showToast(msg, true);
    }
  };

  const todayStr = new Date().toDateString();
  const todayOrders = orders.filter(
    (o) => new Date(o.created_at).toDateString() === todayStr
  );
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total_amount, 0);
  const todayProfit = todayOrders.reduce(
    (sum, o) => sum + (o.order_profit ?? Math.round(o.subtotal * 0.18)),
    0
  );

  // Repeat order count per customer
  const customerOrderCounts = orders.reduce<Record<string, number>>((acc, o) => {
    const key = o.customer_phone || o.customer_name;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const handlePrintSlip = (order: Order) => {
    setPrintingOrder(order);
    setTimeout(() => window.print(), 120);
  };

  const handleSendWhatsAppBill = (order: Order) => {
    const itemsList = order.items
      .map((i) => `• ${i.quantity}x ${i.name} (${i.unit}) = ₹${i.price * i.quantity}`)
      .join('\n');
    const msg = `*${storeSettings.store_name}* — Order Receipt\nOrder ID: #${order.id
      .slice(-6)
      .toUpperCase()}\nCustomer: ${order.customer_name}\n\n${itemsList}\n\n*Total: ₹${
      order.total_amount
    }* (${order.payment_method})\nStatus: ${order.status}\nThank you!`;
    const phone = order.customer_phone.replace(/\D/g, '');
    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSendWhatsAppOtp = (order: Order) => {
    const phone = order.customer_phone.replace(/\D/g, '');
    const waPhone = phone.length === 10 ? `91${phone}` : phone;
    const msg = `*${storeSettings.store_name}* (${storeSettings.allowed_area_name})\nOrder ID: #${order.id
      .slice(-6)
      .toUpperCase()}\nTotal Paid: ₹${order.total_amount}\n\nYour 4-Digit Delivery Verification OTP is: *${
      order.delivery_otp
    }*\nPlease share this OTP with our delivery rider upon receiving your order.`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleMarkDelivered = async (order: Order) => {
    if (order.payment_method === 'UPI' && order.delivery_otp) {
      const entered = (otpInputs[order.id] || '').trim();
      if (entered !== order.delivery_otp) {
        setOtpErrors((prev) => ({
          ...prev,
          [order.id]: 'Invalid 4-digit OTP. Ask customer for their WhatsApp/App OTP.',
        }));
        return;
      }
      setOtpErrors((prev) => ({ ...prev, [order.id]: '' }));
      await runOrderAction(
        () => onUpdateOrder(order.id, { status: 'Delivered', otp_verified: true }),
        'OTP verified & order marked Delivered!'
      );
    } else {
      await runOrderAction(
        () => onUpdateOrder(order.id, { status: 'Delivered' }),
        'Order marked Delivered!'
      );
    }
  };

  const handleDeleteClick = async (orderId: string) => {
    if (!window.confirm('Delete this order permanently?')) return;
    await runOrderAction(() => onDeleteOrder(orderId), 'Order deleted successfully.');
  };

  const handleExportCsv = () => {
    const headers = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'Payment',
      'Payment Status',
      'Total',
      'Profit',
      'Status',
    ];
    const rows = orders.map((o) => [
      o.id,
      new Date(o.created_at).toISOString(),
      `"${o.customer_name}"`,
      o.customer_phone,
      o.payment_method,
      o.payment_status || 'N/A',
      o.total_amount,
      o.order_profit ?? 0,
      o.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atoz-sales-${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Daily Summary & Profit Cards + CSV Export */}
      <div className="grid grid-cols-3 gap-2.5 no-print">
        <div className="card-3d rounded-2xl p-3 bg-white flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-yellow-100 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-yellow-700" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">Orders</p>
            <p className="text-lg font-black text-slate-900">{todayOrders.length}</p>
          </div>
        </div>

        <div className="card-3d rounded-2xl p-3 bg-white flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
            <IndianRupee className="w-4 h-4 text-red-600" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">Revenue</p>
            <p className="text-lg font-black text-slate-900">₹{todayRevenue}</p>
          </div>
        </div>

        <div className="card-3d rounded-2xl p-3 bg-white flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500">Net Profit</p>
            <p className="text-lg font-black text-emerald-700">₹{todayProfit}</p>
          </div>
        </div>
      </div>

      <div className="flex justify-end no-print">
        <button
          type="button"
          onClick={handleExportCsv}
          className="btn-3d-white rounded-xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-red-600" />
          Export Monthly Sales CSV
        </button>
      </div>

      {toast && (
        <div
          className={`no-print rounded-2xl px-4 py-2.5 text-xs font-extrabold border ${
            toast.isError
              ? 'bg-red-50 border-red-300 text-red-700'
              : 'bg-emerald-50 border-emerald-300 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="card-3d rounded-3xl p-10 text-center no-print">
          <Clock className="w-8 h-8 text-red-600 mx-auto mb-2" />
          <p className="text-sm font-extrabold text-slate-900">No orders yet</p>
          <p className="text-xs text-slate-500 mt-1">
            New customer orders will trigger a full-screen pop-up alert here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5 no-print">
          {orders.map((order) => {
            const isDelivered = order.status === 'Delivered';
            const repeatCount =
              customerOrderCounts[order.customer_phone || order.customer_name] || 1;
            const mapsHref =
              order.maps_url ||
              (order.customer_lat && order.customer_lng
                ? `https://www.google.com/maps?q=${order.customer_lat},${order.customer_lng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    order.delivery_address
                  )}`);

            return (
              <div
                key={order.id}
                className={`card-3d rounded-3xl p-4 sm:p-5 space-y-3.5 ${
                  isDelivered ? 'opacity-75' : 'border-yellow-400'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-slate-900">
                        {order.customer_name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {repeatCount} {repeatCount === 1 ? 'order' : 'orders'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#F8CB46] text-slate-900'
                        }`}
                      >
                        {order.status}
                      </span>
                      {order.payment_method === 'UPI' && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            order.payment_status === 'Verified'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.payment_status === 'Rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          UPI - {order.payment_status || 'Verify Payment'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      #{order.id.slice(-6).toUpperCase()} •{' '}
                      {new Date(order.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      • {order.payment_method}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-black text-red-600">
                      ₹{order.total_amount}
                    </p>
                    {order.order_profit !== undefined && (
                      <p className="text-[10px] font-bold text-emerald-700">
                        Profit: ₹{order.order_profit}
                      </p>
                    )}
                  </div>
                </div>

                {/* Payment Screenshot Verification Box */}
                {order.payment_method === 'UPI' && order.payment_screenshot_url && (
                  <div className="rounded-2xl bg-yellow-50 border border-yellow-200 p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setZoomProofUrl(order.payment_screenshot_url!)}
                        className="relative group cursor-pointer shrink-0"
                      >
                        <img
                          src={order.payment_screenshot_url}
                          alt="UPI Screenshot"
                          className="w-12 h-12 rounded-xl object-cover border border-slate-300"
                        />
                        <ZoomIn className="w-4 h-4 text-white absolute inset-0 m-auto drop-shadow" />
                      </button>
                      <div className="text-xs">
                        <p className="font-extrabold text-slate-900">
                          UPI Payment Proof
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Status: {order.payment_status || 'Pending Verification'}
                        </p>
                      </div>
                    </div>

                    {order.payment_status !== 'Verified' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void runOrderAction(async () => {
                              await deletePaymentProof(order.payment_screenshot_url);
                              await onUpdateOrder(order.id, {
                                payment_status: 'Verified',
                                payment_screenshot_url: null,
                                status: 'Packing',
                              });
                            }, 'Payment verified & order moved to Packing!')
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verify &amp; Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runOrderAction(async () => {
                              await deletePaymentProof(order.payment_screenshot_url);
                              await onUpdateOrder(order.id, {
                                payment_status: 'Rejected',
                                payment_screenshot_url: null,
                              });
                            }, 'Payment marked as Rejected.')
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-red-100 text-red-700 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Contact & Address */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <a
                      href={`tel:${order.customer_phone}`}
                      className="inline-flex items-center gap-1.5 text-red-600 font-extrabold hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      +91 {order.customer_phone}
                    </a>

                    <div className="flex items-center gap-3">
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                      >
                        Open Maps <ExternalLink className="w-3 h-3" />
                      </a>
                      {order.customer_id && onBlockCustomer && (
                        <button
                          type="button"
                          onClick={() => void onBlockCustomer(order.customer_id!)}
                          className="text-[11px] font-bold text-slate-500 hover:text-red-600 flex items-center gap-0.5 cursor-pointer"
                        >
                          <Ban className="w-3 h-3" /> Block
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-1.5 text-slate-700">
                    <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <span>{order.delivery_address}</span>
                  </div>

                  {order.custom_note && (
                    <p className="text-[11px] font-bold text-amber-800 bg-yellow-100 px-2.5 py-1 rounded-lg">
                      Note: {order.custom_note}
                    </p>
                  )}
                  {order.empty_jar_return && (
                    <p className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-lg">
                      Customer has empty jar/bottle to return
                    </p>
                  )}
                </div>

                {/* Items */}
                <div className="space-y-1">
                  {order.items.map((item) => (
                    <div
                      key={`${order.id}-${item.product_id}`}
                      className="flex items-center justify-between text-xs text-slate-800"
                    >
                      <span>
                        <span className="font-extrabold text-red-600">
                          {item.quantity}×
                        </span>{' '}
                        {item.name}{' '}
                        <span className="text-slate-400">({item.unit})</span>
                      </span>
                      <span className="font-bold">
                        ₹{item.price * item.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Prepaid UPI WhatsApp OTP & Verification */}
                {order.payment_method === 'UPI' && order.delivery_otp && !isDelivered && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-extrabold text-emerald-900">
                        Prepaid Delivery OTP: {order.delivery_otp}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSendWhatsAppOtp(order)}
                        className="btn-3d-yellow rounded-xl px-3 py-1.5 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        Send Delivery OTP on WhatsApp
                      </button>
                    </div>
                    {order.status === 'Out for Delivery' && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={4}
                          inputMode="numeric"
                          value={otpInputs[order.id] || ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [order.id]: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          placeholder="Enter 4-digit OTP"
                          className="input-clean rounded-xl px-3 py-2 text-xs font-bold w-40"
                        />
                        {otpErrors[order.id] && (
                          <span className="text-[11px] font-bold text-red-600">
                            {otpErrors[order.id]}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {order.status === 'Placed' && (
                    <button
                      type="button"
                      onClick={() =>
                        void runOrderAction(
                          () => onUpdateOrder(order.id, { status: 'Packing' }),
                          'Order accepted & packing!'
                        )
                      }
                      className="flex-1 min-w-[140px] btn-3d-red rounded-2xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      Accept &amp; Pack
                    </button>
                  )}

                  {(order.status === 'Placed' || order.status === 'Packing') && (
                    <button
                      type="button"
                      onClick={() => setDispatchOrder(order)}
                      className="flex-1 min-w-[170px] btn-3d-yellow rounded-2xl py-2.5 px-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ScanBarcode className="w-4 h-4 text-red-600" />
                      Scan Barcodes to Dispatch
                    </button>
                  )}

                  {order.status === 'Packing' && (
                    <button
                      type="button"
                      onClick={() =>
                        void runOrderAction(
                          () =>
                            onUpdateOrder(order.id, {
                              status: 'Out for Delivery',
                            }),
                          'Order marked Out for Delivery!'
                        )
                      }
                      className="btn-3d-red rounded-2xl py-2.5 px-3 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bike className="w-4 h-4" />
                      Out for Delivery
                    </button>
                  )}

                  {order.status === 'Out for Delivery' && (
                    <button
                      type="button"
                      onClick={() => void handleMarkDelivered(order)}
                      className="flex-1 min-w-[150px] btn-3d-red rounded-2xl py-2.5 px-4 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {order.payment_method === 'COD'
                        ? 'Mark Delivered (Cash Collected)'
                        : 'Verify OTP & Mark Delivered'}
                    </button>
                  )}

                  {order.payment_method === 'COD' &&
                    isDelivered &&
                    !order.rider_cash_settled && (
                      <button
                        type="button"
                        onClick={() =>
                          void runOrderAction(
                            () =>
                              onUpdateOrder(order.id, { rider_cash_settled: true }),
                            'Rider COD cash marked as settled!'
                          )
                        }
                        className="btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Banknote className="w-3.5 h-3.5 text-emerald-700" />
                        Mark Cash Settled
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => handlePrintSlip(order)}
                    className="btn-3d-white rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Slip
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendWhatsAppBill(order)}
                    className="btn-3d-white rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 flex items-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Bill
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteClick(order.id)}
                    title="Delete Order"
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Payment Screenshot Zoom Modal */}
      {zoomProofUrl && (
        <div
          onClick={() => setZoomProofUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={zoomProofUrl}
            alt="Full Payment Proof"
            className="max-w-full max-h-[90dvh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Barcode Scan-to-Dispatch Modal */}
      {dispatchOrder && (
        <Suspense fallback={null}>
          <BarcodeDispatchModal
            order={dispatchOrder}
            products={products}
            onClose={() => setDispatchOrder(null)}
            onDeductStock={onDeductStock}
            onConfirmDispatch={async (orderId) => {
              await onUpdateOrder(orderId, { status: 'Out for Delivery' as OrderStatus });
            }}
          />
        </Suspense>
      )}

      {hasMoreOrders && onLoadOlderOrders && (
        <div className="flex justify-center pt-2 no-print">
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

      {/* Thermal Packing Slip */}
      {printingOrder && (
        <div className="hidden print-only p-4 max-w-[300px] mx-auto text-black font-mono text-xs">
          <div className="text-center border-b border-dashed border-black pb-2 mb-2">
            <p className="font-bold text-sm">{storeSettings.store_name}</p>
            <p>PACKING SLIP</p>
            <p>#{printingOrder.id.slice(-6).toUpperCase()}</p>
          </div>
          <div className="mb-2 space-y-0.5">
            <p>Customer: {printingOrder.customer_name}</p>
            <p>Phone: +91 {printingOrder.customer_phone}</p>
            <p>Addr: {printingOrder.delivery_address}</p>
            <p>Pay: {printingOrder.payment_method}</p>
          </div>
          <div className="border-t border-b border-dashed border-black py-2 my-2 space-y-1">
            {printingOrder.items.map((item) => (
              <div key={item.product_id} className="flex justify-between">
                <span>
                  {item.quantity}x {item.name}
                </span>
                <span>₹{item.price * item.quantity}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between font-bold text-sm">
            <span>TOTAL</span>
            <span>₹{printingOrder.total_amount}</span>
          </div>
        </div>
      )}
    </div>
  );
};
