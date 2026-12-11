import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, ScanBarcode, CheckCircle2, PackageCheck } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import type { Order, Product } from '../../types/database';

interface BarcodeDispatchModalProps {
  order: Order;
  products: Product[];
  onClose: () => void;
  onDeductStock: (productId: string, qtyToDeduct: number) => Promise<void>;
  onConfirmDispatch: (orderId: string) => Promise<void>;
}

export const BarcodeDispatchModal: React.FC<BarcodeDispatchModalProps> = ({
  order,
  products,
  onClose,
  onDeductStock,
  onConfirmDispatch,
}) => {
  const [scannedCounts, setScannedCounts] = useState<Record<string, number>>({});
  const [manualBarcode, setManualBarcode] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(true);
  const [dispatching, setDispatching] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const handleScanCode = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;

    const matchedItem = order.items.find((item) => {
      const prod = products.find((p) => p.id === item.product_id);
      const itemBarcode = item.barcode || prod?.barcode;
      return itemBarcode === clean || item.product_id === clean;
    });

    if (!matchedItem) {
      setFeedback(`Barcode "${clean}" does not match any item in this order.`);
      return;
    }

    const currentScanned = scannedCounts[matchedItem.product_id] || 0;
    if (currentScanned >= matchedItem.quantity) {
      setFeedback(`All ${matchedItem.quantity}× ${matchedItem.name} already scanned!`);
      return;
    }

    setScannedCounts((prev) => ({
      ...prev,
      [matchedItem.product_id]: currentScanned + 1,
    }));
    setFeedback(`Scanned 1× ${matchedItem.name}! Stock deducted.`);
    await onDeductStock(matchedItem.product_id, 1);
  };

  useEffect(() => {
    if (!cameraActive) return;
    const qr = new Html5Qrcode('dispatch-barcode-reader');
    scannerRef.current = qr;

    qr.start(
      { facingMode: 'environment' },
      { fps: 8, qrbox: { width: 220, height: 120 } },
      (decoded) => {
        void handleScanCode(decoded);
      },
      () => undefined
    ).catch(() => {
      setCameraActive(false);
    });

    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, [cameraActive]);

  const { allScanned, scannedSubtotal } = useMemo(() => {
    let complete = true;
    let total = 0;
    for (const item of order.items) {
      const count = scannedCounts[item.product_id] || 0;
      if (count < item.quantity) complete = false;
      total += count * item.price;
    }
    return { allScanned: complete, scannedSubtotal: total };
  }, [order.items, scannedCounts]);

  const handleDispatch = async () => {
    setDispatching(true);
    try {
      await onConfirmDispatch(order.id);
      onClose();
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-modal rounded-3xl p-5 space-y-4 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-red-600" />
            <h3 className="text-sm font-black text-slate-900">
              Scan Barcodes to Pack &amp; Dispatch
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {cameraActive && (
          <div
            id="dispatch-barcode-reader"
            className="w-full rounded-2xl overflow-hidden bg-black"
          />
        )}

        {/* Manual Barcode Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleScanCode(manualBarcode);
            setManualBarcode('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={manualBarcode}
            onChange={(e) => setManualBarcode(e.target.value)}
            placeholder="Enter barcode manually (e.g. 8901234560011)"
            className="flex-1 input-clean rounded-xl px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="btn-3d-yellow rounded-xl px-3.5 py-2 text-xs font-extrabold cursor-pointer"
          >
            Scan
          </button>
        </form>

        {feedback && (
          <p className="text-xs font-bold text-slate-800 bg-yellow-100 px-3 py-2 rounded-xl">
            {feedback}
          </p>
        )}

        {/* Checklist */}
        <div className="space-y-2">
          {order.items.map((item) => {
            const count = scannedCounts[item.product_id] || 0;
            const done = count >= item.quantity;
            const prod = products.find((p) => p.id === item.product_id);
            const code = item.barcode || prod?.barcode || item.product_id;

            return (
              <div
                key={item.product_id}
                className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
                  done ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {item.name}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Barcode: {code} • ₹{item.price}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-black text-slate-900">
                    {count}/{item.quantity}
                  </span>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleScanCode(code)}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold cursor-pointer"
                    >
                      +1
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-xs font-black text-slate-900 pt-2 border-t border-slate-200">
          <span>Scanned Subtotal</span>
          <span>
            ₹{scannedSubtotal} / ₹{order.subtotal}
          </span>
        </div>

        <button
          type="button"
          disabled={!allScanned || dispatching}
          onClick={() => void handleDispatch()}
          className="w-full btn-3d-red rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <PackageCheck className="w-4 h-4" />
          {dispatching ? 'Dispatching...' : 'Confirm Packed & Out for Delivery'}
        </button>
      </div>
    </div>
  );
};
