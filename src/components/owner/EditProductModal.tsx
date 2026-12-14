import React, { useState } from 'react';
import { X, Upload, Save, Trash2 } from 'lucide-react';
import type { Category, Product } from '../../types/database';
import { uploadCompressedImage } from '../../utils/imageCompression';

interface EditProductModalProps {
  product: Product;
  categories: Category[];
  onClose: () => void;
  onSave: (id: string, updates: Partial<Product>) => Promise<void>;
}

function toCommaString(val: unknown): string {
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item ?? '').trim())
      .filter(Boolean)
      .join(', ');
  }
  if (typeof val === 'string') return val;
  return '';
}

class EditModalErrorBoundary extends React.Component<
  { onClose: () => void; children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { onClose: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unable to open product editor.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-modal rounded-3xl p-5 space-y-3 text-center">
            <h3 className="text-sm font-black text-red-600">Could Not Open Editor</h3>
            <p className="text-xs text-slate-600">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={this.props.onClose}
              className="w-full btn-3d-yellow rounded-xl py-2.5 text-xs font-extrabold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const EditProductModalInner: React.FC<EditProductModalProps> = ({
  product,
  categories,
  onClose,
  onSave,
}) => {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const [name, setName] = useState(product.name || '');
  const [category, setCategory] = useState(
    product.category || safeCategories[0]?.name || ''
  );
  const [unit, setUnit] = useState(product.unit || '');
  const [price, setPrice] = useState(String(product.price ?? 0));
  const [mrp, setMrp] = useState(String(product.mrp ?? product.price ?? 0));
  const [costPrice, setCostPrice] = useState(String(product.cost_price ?? 0));
  const [stockQty, setStockQty] = useState(String(product.stock_qty ?? 0));
  const [expiryDate, setExpiryDate] = useState(
    product.expiry_date ? String(product.expiry_date).slice(0, 10) : ''
  );
  const [barcode, setBarcode] = useState(product.barcode || '');
  const [description, setDescription] = useState(product.description || '');
  const [highlights, setHighlights] = useState(toCommaString(product.highlights));
  const [keywords, setKeywords] = useState(toCommaString(product.keywords));
  const [isLoose, setIsLoose] = useState(Boolean(product.is_loose));
  const [pricePerUnit, setPricePerUnit] = useState(
    String(product.price_per_unit ?? product.price ?? 0)
  );
  const [weightRateUnit, setWeightRateUnit] = useState<'kg' | '100g'>(
    product.weight_rate_unit === '100g' ? '100g' : 'kg'
  );
  const [isFlashDeal, setIsFlashDeal] = useState(Boolean(product.is_flash_deal));
  const [isRationCombo, setIsRationCombo] = useState(Boolean(product.is_ration_combo));
  const [imageUrl1, setImageUrl1] = useState(product.image_url || '');
  const [imageUrl2, setImageUrl2] = useState(product.image_url_2 || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImageSlotUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 1 | 2
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadCompressedImage('product-images', 'products', file);
      if (slot === 1) setImageUrl1(url);
      else setImageUrl2(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = isLoose ? Number(pricePerUnit) : Number(price);
    const numMrp = Number(mrp) || numPrice;
    const numCost = Number(costPrice) || 0;
    const numStock = Math.max(0, Number(stockQty) || 0);

    if (!name.trim()) {
      setError('Product name is required.');
      return;
    }
    if (Number.isNaN(numPrice) || numPrice <= 0) {
      setError('Price / Base rate must be greater than 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(product.id, {
        name: name.trim(),
        category,
        unit: isLoose
          ? `Per ${weightRateUnit === 'kg' ? '1 Kg' : '100g'}`
          : unit.trim() || product.unit,
        price: numPrice,
        mrp: Math.max(numPrice, numMrp),
        cost_price: numCost,
        stock_qty: numStock,
        in_stock: numStock > 0,
        expiry_date: expiryDate || null,
        barcode: barcode.trim() || null,
        description: description.trim(),
        highlights: highlights
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        keywords: keywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_loose: isLoose,
        price_per_unit: isLoose ? numPrice : null,
        weight_rate_unit: isLoose ? weightRateUnit : null,
        is_flash_deal: isFlashDeal,
        is_ration_combo: isRationCombo,
        image_url: imageUrl1.trim() || product.image_url,
        image_url_2: imageUrl2.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg glass-modal rounded-3xl p-5 space-y-3.5 max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <h3 className="text-base font-black text-slate-900">Edit Product</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold text-slate-600">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full input-clean rounded-xl px-3 py-2 text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full input-clean rounded-xl px-3 py-2 text-xs font-bold"
            >
              {safeCategories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {isLoose ? (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Base Rate (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={pricePerUnit}
                  onChange={(e) => setPricePerUnit(e.target.value)}
                  className="w-full input-clean rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Rate Unit
                </label>
                <select
                  value={weightRateUnit}
                  onChange={(e) =>
                    setWeightRateUnit(e.target.value as 'kg' | '100g')
                  }
                  className="w-full input-clean rounded-xl px-3 py-2 text-xs font-bold"
                >
                  <option value="kg">Per 1 Kg</option>
                  <option value="100g">Per 100g</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Packet Unit
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full input-clean rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">
                    Price ₹
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full input-clean rounded-xl px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">
                    MRP ₹
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={mrp}
                    onChange={(e) => setMrp(e.target.value)}
                    className="w-full input-clean rounded-xl px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Cost ₹
              </label>
              <input
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="w-full input-clean rounded-xl px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Stock Qty
              </label>
              <input
                type="number"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="w-full input-clean rounded-xl px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600">Barcode</label>
            <input
              type="text"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className="w-full input-clean rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600">
              Optional Expiry Date
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full input-clean rounded-xl px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600">
            Hinglish Keywords (comma separated)
          </label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="chini, atta, tel, namak, dal"
            className="w-full input-clean rounded-xl px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600">
            Highlights (comma separated)
          </label>
          <input
            type="text"
            value={highlights}
            onChange={(e) => setHighlights(e.target.value)}
            className="w-full input-clean rounded-xl px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full input-clean rounded-xl px-3 py-2 text-xs resize-none"
          />
        </div>

        {/* Max 2 Auto-Compressed Images */}
        <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200 p-3">
          <p className="text-[11px] font-extrabold text-slate-800">
            Product Images (Max 2 • Auto-compressed to WebP)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <img
                src={imageUrl1}
                alt="Primary"
                className="w-full h-20 object-cover rounded-xl bg-white border"
              />
              <label className="btn-3d-white rounded-xl py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                <Upload className="w-3 h-3 text-red-600" />
                {uploading ? '...' : 'Image 1'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageSlotUpload(e, 1)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              {imageUrl2 ? (
                <div className="relative">
                  <img
                    src={imageUrl2}
                    alt="Secondary"
                    className="w-full h-20 object-cover rounded-xl bg-white border"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl2('')}
                    className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white cursor-pointer"
                    title="Remove Image 2"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="w-full h-20 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400">
                  Optional Image 2
                </div>
              )}
              <label className="btn-3d-white rounded-xl py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                <Upload className="w-3 h-3 text-red-600" />
                {uploading ? '...' : 'Image 2'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageSlotUpload(e, 2)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs font-bold text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isLoose}
              onChange={(e) => setIsLoose(e.target.checked)}
              className="accent-red-600"
            />
            Loose Weight Item
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isFlashDeal}
              onChange={(e) => setIsFlashDeal(e.target.checked)}
              className="accent-red-600"
            />
            Flash Deal
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isRationCombo}
              onChange={(e) => setIsRationCombo(e.target.checked)}
              className="accent-red-600"
            />
            Ration Combo
          </label>
        </div>

        {error && (
          <p className="text-xs font-bold text-red-600 bg-red-50 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full btn-3d-red rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving Changes...' : 'Save Product Changes'}
        </button>
      </form>
    </div>
  );
};

export const EditProductModal: React.FC<EditProductModalProps> = (props) => (
  <EditModalErrorBoundary onClose={props.onClose}>
    <EditProductModalInner {...props} />
  </EditModalErrorBoundary>
);
