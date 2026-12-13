import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Zap, Scale } from 'lucide-react';
import type { CartMap, Product } from '../../types/database';
import {
  LOOSE_WEIGHT_PRESETS,
  calculateLoosePrice,
  formatGrams,
  makeCartKey,
} from '../../utils/cart';

interface ProductCardProps {
  product: Product;
  cart: CartMap;
  onAdd: (cartKey: string) => void;
  onRemove: (cartKey: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  cart,
  onAdd,
  onRemove,
}) => {
  const defaultGrams = product.weight_rate_unit === '100g' ? 100 : 500;
  const [selectedGrams, setSelectedGrams] = useState<number>(defaultGrams);
  const [customMode, setCustomMode] = useState(false);

  const cartKey = product.is_loose
    ? makeCartKey(product.id, selectedGrams)
    : product.id;
  const quantity = cart[cartKey] || 0;

  const isBulkActive =
    !product.is_loose &&
    Boolean(product.bulk_min_qty && product.bulk_price) &&
    quantity >= (product.bulk_min_qty || 999);

  const displayPrice = product.is_loose
    ? calculateLoosePrice(product, selectedGrams)
    : isBulkActive
    ? product.bulk_price!
    : product.price;

  const discountPercent =
    !product.is_loose && product.mrp > displayPrice
      ? Math.round(((product.mrp - displayPrice) / product.mrp) * 100)
      : 0;

  return (
    <div
      className={`card-3d rounded-2xl p-3 flex flex-col justify-between relative overflow-hidden ${
        product.in_stock ? '' : 'opacity-55 grayscale-[40%]'
      }`}
    >
      {discountPercent > 0 && product.in_stock && (
        <div className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold shadow-sm">
          {discountPercent}% OFF
        </div>
      )}

      {product.is_loose && product.in_stock && (
        <div className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-[#F8CB46] text-slate-900 text-[10px] font-extrabold shadow-sm flex items-center gap-0.5">
          <Scale className="w-2.5 h-2.5 text-red-600" />
          Loose
        </div>
      )}

      {product.is_flash_deal && product.in_stock && (
        <div className="absolute top-2.5 right-2.5 z-10 p-1 rounded-full bg-[#F8CB46] text-red-600 shadow-sm">
          <Zap className="w-3 h-3 fill-red-600" />
        </div>
      )}

      {!product.in_stock && (
        <div className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-full bg-slate-800 text-white text-[10px] font-bold">
          Out of Stock
        </div>
      )}

      <Link to={`/product/${product.id}`} className="block group">
        <div className="w-full aspect-square rounded-xl bg-slate-50 border border-slate-100 overflow-hidden mb-2.5 flex items-center justify-center p-1.5">
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-contain rounded-lg transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-[1.03]"
          />
        </div>

        <span className="text-[11px] font-bold text-slate-500">
          {product.is_loose
            ? `₹${product.price_per_unit ?? product.price} / ${
                product.weight_rate_unit === '100g' ? '100g' : '1 Kg'
              }`
            : product.unit}
        </span>
        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug line-clamp-2 mt-0.5 group-hover:text-red-600 transition-colors">
          {product.name}
        </h3>
        {!product.is_loose && product.bulk_min_qty && product.bulk_price && (
          <p className="text-[10px] font-bold text-emerald-700 mt-0.5">
            Buy {product.bulk_min_qty}+ @ ₹{product.bulk_price}
          </p>
        )}
      </Link>

      {/* Loose Weight Selector */}
      {product.is_loose && product.in_stock && (
        <div className="mt-2 space-y-1.5">
          <select
            value={customMode ? 'custom' : String(selectedGrams)}
            onChange={(e) => {
              if (e.target.value === 'custom') {
                setCustomMode(true);
              } else {
                setCustomMode(false);
                setSelectedGrams(Number(e.target.value));
              }
            }}
            className="w-full input-clean rounded-lg px-2 py-1 text-[11px] font-bold"
          >
            {LOOSE_WEIGHT_PRESETS.map((p) => (
              <option key={p.grams} value={p.grams}>
                {p.label} — ₹{calculateLoosePrice(product, p.grams)}
              </option>
            ))}
            <option value="custom">Custom Weight (g)</option>
          </select>

          {customMode && (
            <div className="flex items-center gap-1">
              <input
                type="number"
                min="25"
                step="25"
                value={selectedGrams}
                onChange={(e) =>
                  setSelectedGrams(Math.max(10, Number(e.target.value) || 100))
                }
                placeholder="Grams"
                className="w-full input-clean rounded-lg px-2 py-1 text-[11px] font-bold"
              />
              <span className="text-[10px] font-bold text-slate-500">
                ({formatGrams(selectedGrams)})
              </span>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="text-sm font-black text-slate-900">
            ₹{displayPrice}
          </span>
          {!product.is_loose && product.mrp > displayPrice && (
            <span className="text-[11px] text-slate-400 line-through font-medium">
              ₹{product.mrp}
            </span>
          )}
        </div>

        {quantity === 0 ? (
          <button
            type="button"
            disabled={!product.in_stock}
            onClick={() => onAdd(cartKey)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              product.in_stock
                ? 'btn-3d-yellow'
                : 'bg-slate-200 text-slate-500 border border-slate-300'
            }`}
          >
            + ADD
          </button>
        ) : (
          <div className="min-h-[38px] flex items-center gap-1 btn-3d-red rounded-xl px-1.5 py-1">
            <button
              type="button"
              onClick={() => onRemove(cartKey)}
              aria-label={`Decrease ${product.name}`}
              className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5 text-white stroke-[2.5]" />
            </button>
            <span className="min-w-[18px] text-center text-xs font-extrabold text-white">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => onAdd(cartKey)}
              aria-label={`Increase ${product.name}`}
              className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-white stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
