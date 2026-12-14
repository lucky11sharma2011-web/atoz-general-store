import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Share2,
  Minus,
  Plus,
  CheckCircle2,
  ZoomIn,
  Clock,
  ShoppingCart,
  Scale,
} from 'lucide-react';
import type { CartMap, Product } from '../../types/database';
import {
  LOOSE_WEIGHT_PRESETS,
  calculateLoosePrice,
  formatGrams,
  makeCartKey,
} from '../../utils/cart';

interface ProductDetailPageProps {
  products: Product[];
  cart: CartMap;
  onAdd: (cartKey: string) => void;
  onRemove: (cartKey: string) => void;
  onOpenCart: () => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  products,
  cart,
  onAdd,
  onRemove,
  onOpenCart,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const product = products.find((p) => p.id === id);

  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedGrams, setSelectedGrams] = useState(500);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  if (!product) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-extrabold text-slate-900">Product not found</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-4 btn-3d-yellow rounded-2xl px-5 py-2.5 text-xs font-extrabold cursor-pointer"
        >
          Back to Store
        </button>
      </div>
    );
  }

  const variants =
    !product.is_loose && Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants
      : null;

  const highlightsList: string[] = Array.isArray(product.highlights)
    ? product.highlights.map((h) => String(h ?? '').trim()).filter(Boolean)
    : typeof product.highlights === 'string'
    ? String(product.highlights)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const activePrice = product.is_loose
    ? calculateLoosePrice(product, selectedGrams)
    : variants
    ? variants[selectedVariantIdx]?.price ?? product.price
    : product.price;

  const activeMrp = product.is_loose
    ? activePrice
    : variants
    ? variants[selectedVariantIdx]?.mrp ?? product.mrp
    : product.mrp;

  const activeUnit = product.is_loose
    ? formatGrams(selectedGrams)
    : variants
    ? variants[selectedVariantIdx]?.label ?? product.unit
    : product.unit;

  const discountPct =
    activeMrp > activePrice
      ? Math.round(((activeMrp - activePrice) / activeMrp) * 100)
      : 0;

  const cartKey = product.is_loose
    ? makeCartKey(product.id, selectedGrams)
    : product.id;
  const qty = cart[cartKey] || 0;

  const handleShareWhatsApp = () => {
    const text = `Check out *${product.name}* (${activeUnit}) at ₹${activePrice} on A to Z General Store!\n${window.location.href}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="min-h-dvh pb-28 bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 glass-sticky px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-3d-white rounded-xl p-2 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <span className="text-sm font-extrabold text-slate-900 truncate">
            {product.name}
          </span>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="btn-3d-white rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <div className="card-3d rounded-3xl p-5 relative overflow-hidden bg-white">
          {discountPct > 0 && (
            <span className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold shadow">
              {discountPct}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            title="Toggle zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-full max-h-80 aspect-square mx-auto flex items-center justify-center overflow-hidden rounded-2xl bg-slate-50">
            <img
              src={
                activeImgIdx === 1 && product.image_url_2
                  ? product.image_url_2
                  : product.image_url
              }
              alt={product.name}
              onClick={() => setZoomed((z) => !z)}
              className={`w-full h-full object-contain transition-transform duration-300 cursor-zoom-in ${
                zoomed ? 'scale-150' : 'scale-100'
              }`}
            />
          </div>

          {product.image_url_2 && (
            <div className="flex justify-center gap-2 mt-3">
              {[product.image_url, product.image_url_2].map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 cursor-pointer ${
                    activeImgIdx === idx ? 'border-red-600' : 'border-slate-200'
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card-3d rounded-3xl p-5 space-y-4">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 bg-red-50 px-2.5 py-0.5 rounded-full">
              <Clock className="w-3 h-3" /> 15 Mins Delivery • {product.category}
            </span>
            <h1 className="text-xl font-black text-slate-900 mt-2">
              {product.name}
            </h1>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              {product.is_loose
                ? `Base Rate: ₹${product.price_per_unit ?? product.price} per ${
                    product.weight_rate_unit === '100g' ? '100g' : '1 Kg'
                  } • Selected: ${activeUnit}`
                : `Pack Size: ${activeUnit}`}
            </p>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-black text-slate-900">
              ₹{activePrice}
            </span>
            {activeMrp > activePrice && (
              <span className="text-sm text-slate-400 line-through font-semibold">
                MRP ₹{activeMrp}
              </span>
            )}
            {discountPct > 0 && (
              <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg">
                Save ₹{activeMrp - activePrice}
              </span>
            )}
          </div>

          {product.expiry_date && (
            <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 inline-block px-3 py-1 rounded-xl">
              Best Before / Expiry: {product.expiry_date}
            </p>
          )}

          {/* Loose Weight Selector */}
          {product.is_loose && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-red-600" />
                Select Weight (Auto-Calculates Price)
              </p>
              <div className="flex flex-wrap gap-2">
                {LOOSE_WEIGHT_PRESETS.map((preset) => {
                  const active = selectedGrams === preset.grams;
                  return (
                    <button
                      key={preset.grams}
                      type="button"
                      onClick={() => setSelectedGrams(preset.grams)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                        active
                          ? 'bg-[#F8CB46] border-yellow-500 text-slate-900 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {preset.label} • ₹{calculateLoosePrice(product, preset.grams)}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <label className="text-xs font-bold text-slate-600">
                  Custom Weight (g):
                </label>
                <input
                  type="number"
                  min="25"
                  step="25"
                  value={selectedGrams}
                  onChange={(e) =>
                    setSelectedGrams(Math.max(10, Number(e.target.value) || 100))
                  }
                  className="w-28 input-clean rounded-xl px-3 py-1.5 text-xs font-bold"
                />
                <span className="text-xs font-black text-red-600">
                  = ₹{activePrice}
                </span>
              </div>
            </div>
          )}

          {/* Variant Selector */}
          {variants && (
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                Select Pack Size
              </p>
              <div className="flex flex-wrap gap-2">
                {variants.map((v, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer transition-all ${
                        active
                          ? 'bg-[#F8CB46] border-yellow-500 text-slate-900 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {v.label} • ₹{v.price}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {product.description && (
            <div className="pt-2 border-t border-slate-100">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                Product Description
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {product.description}
              </p>
            </div>
          )}

          {highlightsList.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                Key Highlights
              </h2>
              <ul className="space-y-1.5">
                {highlightsList.map((h) => (
                  <li
                    key={h}
                    className="flex items-center gap-2 text-xs font-medium text-slate-700"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 z-40 glass-sticky border-t border-slate-200 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500 font-semibold">{activeUnit}</p>
            <p className="text-lg font-black text-slate-900">₹{activePrice}</p>
          </div>

          <div className="flex items-center gap-2">
            {qty === 0 ? (
              <button
                type="button"
                disabled={!product.in_stock}
                onClick={() => onAdd(cartKey)}
                className="btn-3d-yellow rounded-2xl px-4 py-3 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <ShoppingCart className="w-4 h-4 text-red-600" />
                {product.in_stock ? 'Add to Cart' : 'Out of Stock'}
              </button>
            ) : (
              <div className="flex items-center gap-1.5 btn-3d-yellow rounded-2xl px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => onRemove(cartKey)}
                  className="w-7 h-7 rounded-xl bg-black/10 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5 text-slate-900" />
                </button>
                <span className="min-w-[18px] text-center text-sm font-black text-slate-900">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => onAdd(cartKey)}
                  className="w-7 h-7 rounded-xl bg-black/10 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-900" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!product.in_stock}
              onClick={() => {
                if (qty === 0) onAdd(cartKey);
                onOpenCart();
                navigate('/');
              }}
              className="btn-3d-red rounded-2xl px-5 py-3 text-xs sm:text-sm font-black cursor-pointer disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
