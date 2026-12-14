import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Upload,
  Pencil,
  X,
  ScanBarcode,
  Layers,
  AlertTriangle,
  CalendarClock,
  Copy,
} from 'lucide-react';
import type { Html5Qrcode } from 'html5-qrcode';
import type { Category, Product } from '../../types/database';
import { uploadCompressedImage } from '../../utils/imageCompression';
import { EditProductModal } from './EditProductModal';

interface InventoryManagerTabProps {
  products: Product[];
  categories: Category[];
  onAddProduct: (product: Omit<Product, 'id'>) => Promise<void>;
  onBulkAddProducts: (items: Array<Omit<Product, 'id'>>) => Promise<void>;
  onUpdateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

export const InventoryManagerTab: React.FC<InventoryManagerTabProps> = ({
  products,
  categories,
  onAddProduct,
  onBulkAddProducts,
  onUpdateProduct,
  onDeleteProduct,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Vegetables & Fruits');
  const [unit, setUnit] = useState('');
  const [mrp, setMrp] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stockQty, setStockQty] = useState('20');
  const [expiryDate, setExpiryDate] = useState('');
  const [bulkMinQty, setBulkMinQty] = useState('');
  const [bulkPrice, setBulkPrice] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [highlightsInput, setHighlightsInput] = useState('');
  const [isFlashDeal, setIsFlashDeal] = useState(false);
  const [isRationCombo, setIsRationCombo] = useState(false);
  const [isLoose, setIsLoose] = useState(false);
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [weightRateUnit, setWeightRateUnit] = useState<'kg' | '100g'>('kg');
  const [imageUrl, setImageUrl] = useState('');
  const [imageUrl2, setImageUrl2] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCatFilter, setSelectedCatFilter] = useState<string>('All');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [listToast, setListToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = (text: string, isError = false) => {
    setListToast({ text, isError });
    setTimeout(() => setListToast(null), 3500);
  };

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState(
    'Tata Salt, Household, 1 kg, 28, 26, 30\nParle-G Gold, Snacks & Drinks, 250 g, 30, 28, 40'
  );

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (!scannerOpen) return;
    let cancelled = false;

    void import('html5-qrcode').then(({ Html5Qrcode }) => {
      if (cancelled) return;
      const qr = new Html5Qrcode('barcode-reader');
      scannerRef.current = qr;

      qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 140 } },
        (decodedText) => {
          setBarcode(decodedText);
          const existing = products.find((p) => p.barcode === decodedText);
          if (existing) {
            setScanMsg(`Matched "${existing.name}" — Stock incremented by +5!`);
            void onUpdateProduct(existing.id, {
              stock_qty: existing.stock_qty + 5,
              in_stock: true,
            });
          } else {
            setScanMsg(`Scanned barcode ${decodedText}. Fill product details below.`);
          }
          setScannerOpen(false);
        },
        () => undefined
      ).catch((err: unknown) => {
        setScanMsg(
          err instanceof Error ? err.message : 'Camera access denied or unavailable.'
        );
      });
    });

    return () => {
      cancelled = true;
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, [scannerOpen, products, onUpdateProduct]);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 1 | 2
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setFormError(null);
    try {
      const url = await uploadCompressedImage('product-images', 'products', file);
      if (slot === 1) setImageUrl(url);
      else setImageUrl2(url);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Upload failed. Paste an image URL instead.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = isLoose ? Number(pricePerUnit) : Number(price);
    const numMrp = Number(mrp) || numPrice;
    const numCost = Number(costPrice) || 0;
    const numStock = Math.max(0, Number(stockQty) || 0);

    if (!name.trim() || (!isLoose && !unit.trim())) {
      setFormError('Product name and unit/weight are required.');
      return;
    }
    if (Number.isNaN(numPrice) || numPrice <= 0 || Number.isNaN(numMrp) || numMrp < numPrice) {
      setFormError('Ensure MRP ≥ Selling Price / Rate > 0.');
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await onAddProduct({
        name: name.trim(),
        category,
        unit: isLoose ? `Per ${weightRateUnit === 'kg' ? '1 Kg' : '100g'}` : unit.trim(),
        price: numPrice,
        mrp: numMrp,
        cost_price: numCost,
        stock_qty: numStock,
        in_stock: numStock > 0,
        is_loose: isLoose,
        price_per_unit: isLoose ? numPrice : null,
        weight_rate_unit: isLoose ? weightRateUnit : null,
        expiry_date: expiryDate || null,
        bulk_min_qty: bulkMinQty ? Number(bulkMinQty) : null,
        bulk_price: bulkPrice ? Number(bulkPrice) : null,
        keywords: keywordsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        barcode: barcode.trim() || null,
        description: description.trim(),
        highlights: highlightsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        is_flash_deal: isFlashDeal,
        flash_deal_ends_at: isFlashDeal
          ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
          : null,
        is_ration_combo: isRationCombo,
        image_url:
          imageUrl.trim() ||
          'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=500&q=80',
        image_url_2: imageUrl2.trim() || null,
      });
      setName('');
      setUnit('');
      setMrp('');
      setPrice('');
      setCostPrice('');
      setStockQty('20');
      setExpiryDate('');
      setBulkMinQty('');
      setBulkPrice('');
      setKeywordsInput('');
      setBarcode('');
      setDescription('');
      setHighlightsInput('');
      setIsFlashDeal(false);
      setIsRationCombo(false);
      setIsLoose(false);
      setPricePerUnit('');
      setImageUrl('');
      setImageUrl2('');
      showToast('Product added & synced live!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add product.';
      setFormError(msg);
      showToast(msg, true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSubmit = async () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Array<Omit<Product, 'id'>> = [];

    for (const line of lines) {
      const [pName, pCat, pUnit, pMrp, pPrice, pStock] = line
        .split(',')
        .map((s) => s.trim());
      if (!pName || !pUnit || !pPrice) continue;
      const numPrice = Number(pPrice);
      const numMrp = Number(pMrp) || numPrice;
      const numStock = Number(pStock) || 15;
      parsed.push({
        name: pName,
        category: pCat || categories[0]?.name || 'Household',
        unit: pUnit,
        mrp: numMrp,
        price: numPrice,
        stock_qty: numStock,
        in_stock: numStock > 0,
        image_url:
          'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=500&q=80',
      });
    }

    if (parsed.length > 0) {
      await onBulkAddProducts(parsed);
      setBulkOpen(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCatFilter === 'All' || p.category === selectedCatFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.includes(q));
      return matchesCat && matchesSearch;
    });
  }, [products, search, selectedCatFilter]);

  const isExpiringSoon = (exp?: string | null) => {
    if (!exp) return false;
    const diffDays = (new Date(exp).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays <= 7;
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setScannerOpen((s) => !s)}
          className="btn-3d-yellow rounded-2xl py-3 px-4 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <ScanBarcode className="w-4 h-4 text-red-600" />
          {scannerOpen ? 'Close Scanner' : 'Scan Barcode'}
        </button>

        <button
          type="button"
          onClick={() => setBulkOpen((b) => !b)}
          className="btn-3d-white rounded-2xl py-3 px-4 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Layers className="w-4 h-4 text-red-600" />
          Bulk Add Products
        </button>
      </div>

      {scanMsg && (
        <div className="rounded-2xl bg-yellow-50 border border-yellow-300 px-3.5 py-2.5 text-xs font-bold text-slate-800">
          {scanMsg}
        </div>
      )}

      {scannerOpen && (
        <div className="card-3d rounded-3xl p-4 space-y-2">
          <p className="text-xs font-extrabold text-slate-900">
            Point camera at product barcode
          </p>
          <div id="barcode-reader" className="w-full rounded-2xl overflow-hidden" />
        </div>
      )}

      {bulkOpen && (
        <div className="card-3d rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-900">
              Bulk Add (Name, Category, Unit, MRP, Price, Stock)
            </h3>
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="p-1 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            className="w-full input-clean rounded-xl p-3 text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => void handleBulkSubmit()}
            className="btn-3d-red rounded-xl px-4 py-2.5 text-xs font-extrabold cursor-pointer"
          >
            Import All Lines
          </button>
        </div>
      )}

      <form
        onSubmit={handleAddSubmit}
        className="card-3d rounded-3xl p-4 sm:p-5 space-y-3"
      >
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-red-600" />
          Add New Product
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Product Name"
            required
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          />

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs font-medium"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder={
              isLoose
                ? 'Loose Item (auto-set per Kg / 100g)'
                : 'Unit / Weight (e.g., 500 g, 1 L)'
            }
            disabled={isLoose}
            required={!isLoose}
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs disabled:opacity-60"
          />

          {isLoose ? (
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                min="1"
                step="0.01"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
                placeholder="Base Rate ₹"
                required
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
              <select
                value={weightRateUnit}
                onChange={(e) => setWeightRateUnit(e.target.value as 'kg' | '100g')}
                className="input-clean rounded-xl px-2 py-2.5 text-xs font-bold"
              >
                <option value="kg">Per 1 Kg</option>
                <option value="100g">Per 100g</option>
              </select>
              <input
                type="number"
                min="0"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                placeholder="Stock"
                required
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              <input
                type="number"
                min="1"
                step="0.01"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                placeholder="MRP ₹"
                required
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Sell ₹"
                required
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="Cost ₹"
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
              <input
                type="number"
                min="0"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                placeholder="Qty"
                required
                className="input-clean rounded-xl px-2 py-2.5 text-xs"
              />
            </div>
          )}

          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="Barcode (optional or scan above)"
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs"
          />

          <input
            type="text"
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
            placeholder="Hinglish Keywords (e.g., tamatar, doodh)"
            className="input-clean rounded-xl px-3.5 py-2.5 text-xs"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="2"
              value={bulkMinQty}
              onChange={(e) => setBulkMinQty(e.target.value)}
              placeholder="Bulk Min Qty"
              className="input-clean rounded-xl px-3 py-2.5 text-xs"
            />
            <input
              type="number"
              min="1"
              value={bulkPrice}
              onChange={(e) => setBulkPrice(e.target.value)}
              placeholder="Bulk Price ₹"
              className="input-clean rounded-xl px-3 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
              Optional Expiry Date
            </label>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              title="Optional Expiry Date"
              className="w-full input-clean rounded-xl px-3.5 py-2 text-xs"
            />
          </div>
        </div>

        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Full Product Description..."
          className="w-full input-clean rounded-xl px-3.5 py-2 text-xs resize-none"
        />

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Primary Image URL (or upload max 2 WebP photos)"
            className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs"
          />
          <label className="btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
            <Upload className="w-3.5 h-3.5 text-red-600" />
            <span>{uploading ? '...' : imageUrl ? 'Photo 1 ✓' : 'Photo 1'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileUpload(e, 1)}
              className="hidden"
            />
          </label>
          <label className="btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
            <Upload className="w-3.5 h-3.5 text-red-600" />
            <span>{uploading ? '...' : imageUrl2 ? 'Photo 2 ✓' : 'Photo 2'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileUpload(e, 2)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isFlashDeal}
              onChange={(e) => setIsFlashDeal(e.target.checked)}
              className="rounded accent-red-600"
            />
            Deal of the Hour
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isRationCombo}
              onChange={(e) => setIsRationCombo(e.target.checked)}
              className="rounded accent-red-600"
            />
            Monthly Ration Combo
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-extrabold text-red-600 cursor-pointer">
            <input
              type="checkbox"
              checked={isLoose}
              onChange={(e) => setIsLoose(e.target.checked)}
              className="rounded accent-red-600"
            />
            Loose / Weight-Based Item (Sold by Weight)
          </label>
        </div>

        {formError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
            {formError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || uploading}
          className="w-full btn-3d-red rounded-2xl py-3 text-xs font-extrabold cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Adding Product...' : 'Add Product to Catalog'}
        </button>
      </form>

      {/* Inventory List with Category-Wise Filter Pills */}
      <div className="space-y-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {['All', ...categories.map((c) => c.name)].map((catName) => {
            const active = selectedCatFilter === catName;
            return (
              <button
                key={catName}
                type="button"
                onClick={() => setSelectedCatFilter(catName)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                  active ? 'btn-3d-red' : 'btn-3d-white'
                }`}
              >
                {catName}
              </button>
            );
          })}
        </div>

        {listToast && (
          <div
            className={`rounded-2xl px-4 py-2 text-xs font-extrabold border ${
              listToast.isError
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-emerald-50 border-emerald-300 text-emerald-800'
            }`}
          >
            {listToast.text}
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or barcode..."
            className="w-full input-clean rounded-2xl pl-10 pr-4 py-2.5 text-xs font-medium"
          />
        </div>

        <div className="space-y-2.5">
          {filteredProducts.map((product) => {
            const lowStock = product.in_stock && product.stock_qty < 3;
            const expiringSoon = isExpiringSoon(product.expiry_date);

            return (
              <div
                key={product.id}
                className="card-3d rounded-2xl p-3 flex items-center gap-3"
              >
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 bg-slate-100"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {product.name}
                    </p>
                    {lowStock && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 text-[10px] font-extrabold">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Low ({product.stock_qty})
                      </span>
                    )}
                    {expiringSoon && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                        <CalendarClock className="w-2.5 h-2.5" />
                        Exp: {product.expiry_date}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {product.category} • {product.unit} • Stock: {product.stock_qty}
                    {product.cost_price ? ` • Cost: ₹${product.cost_price}` : ''}
                  </p>

                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs font-black text-red-600">
                      ₹{product.price}
                    </span>
                    <span className="text-[11px] text-slate-400 line-through">
                      ₹{product.mrp}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(product)}
                    title="Edit Product"
                    className="p-2 rounded-xl bg-yellow-100 hover:bg-yellow-200 text-slate-900 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const { id: _, created_at: __, updated_at: ___, ...rest } = product;
                      void onAddProduct({
                        ...rest,
                        name: `${product.name} (Copy)`,
                      });
                    }}
                    title="1-Click Duplicate Product"
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void onUpdateProduct(product.id, {
                        in_stock: !product.in_stock,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold border cursor-pointer ${
                      product.in_stock
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {product.in_stock ? 'In Stock' : 'Out'}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete "${product.name}" permanently?`)) return;
                      try {
                        await onDeleteProduct(product.id);
                        showToast(`Deleted "${product.name}".`);
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : 'Failed to delete product.',
                          true
                        );
                      }
                    }}
                    title="Delete Product"
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          categories={categories}
          onClose={() => setEditingProduct(null)}
          onSave={onUpdateProduct}
        />
      )}
    </div>
  );
};
