import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Tag, Grid, Upload } from 'lucide-react';
import type { Category, Coupon } from '../../types/database';
import { uploadCompressedImage } from '../../utils/imageCompression';

interface CategoriesCouponsTabProps {
  categories: Category[];
  coupons: Coupon[];
  onAddCategory: (cat: Omit<Category, 'id'>) => Promise<void>;
  onUpdateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onAddCoupon: (coupon: Omit<Coupon, 'id'>) => Promise<void>;
  onToggleCoupon: (id: string, isActive: boolean) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
}

export const CategoriesCouponsTab: React.FC<CategoriesCouponsTabProps> = ({
  categories,
  coupons,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddCoupon,
  onToggleCoupon,
  onDeleteCoupon,
}) => {
  const [catName, setCatName] = useState('');
  const [catImg, setCatImg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [creatingCat, setCreatingCat] = useState(false);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState('50');
  const [minOrder, setMinOrder] = useState('199');

  const handleCatUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCompressedImage('product-images', 'categories', file);
      setCatImg(url);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || creatingCat) return;
    setCreatingCat(true);
    try {
      await onAddCategory({
        name: catName.trim(),
        image_url:
          catImg.trim() ||
          'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=300&q=80',
        sort_order: categories.length + 1,
      });
      setCatName('');
      setCatImg('');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    await onAddCoupon({
      code: code.trim().toUpperCase(),
      discount_type: discountType,
      discount_value: Number(discountValue) || 25,
      min_order_amount: Number(minOrder) || 0,
      is_active: true,
    });
    setCode('');
  };

  return (
    <div className="space-y-6">
      {/* Categories CRUD */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Grid className="w-4 h-4 text-red-600" />
          Manage Categories
        </h3>

        <form onSubmit={handleCreateCategory} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Category Name"
            required
            className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs"
          />
          <input
            type="url"
            value={catImg}
            onChange={(e) => setCatImg(e.target.value)}
            placeholder="Image URL"
            className="flex-1 input-clean rounded-xl px-3.5 py-2.5 text-xs"
          />
          <label className="btn-3d-white rounded-xl px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-red-600" />
            {uploading ? '...' : 'Photo'}
            <input type="file" accept="image/*" onChange={handleCatUpload} className="hidden" />
          </label>
          <button
            type="submit"
            disabled={creatingCat || uploading}
            className="btn-3d-red rounded-xl px-4 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" /> {creatingCat ? 'Adding...' : 'Add'}
          </button>
        </form>

        <div className="space-y-2">
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={cat.image_url}
                  alt={cat.name}
                  className="w-10 h-10 rounded-xl object-cover bg-white"
                />
                <span className="text-xs font-extrabold text-slate-900 truncate">
                  {cat.name}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() =>
                    void onUpdateCategory(cat.id, { sort_order: cat.sort_order - 1 })
                  }
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === categories.length - 1}
                  onClick={() =>
                    void onUpdateCategory(cat.id, { sort_order: cat.sort_order + 1 })
                  }
                  className="p-1.5 rounded-lg bg-white border border-slate-200 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteCategory(cat.id)}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Coupons CRUD */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Tag className="w-4 h-4 text-red-600" />
          Promo Coupons
        </h3>

        <form onSubmit={handleCreateCoupon} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CODE (e.g. SAVE50)"
            required
            className="input-clean rounded-xl px-3 py-2 text-xs font-bold uppercase"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'flat' | 'percent')}
            className="input-clean rounded-xl px-3 py-2 text-xs"
          >
            <option value="flat">Flat ₹ Off</option>
            <option value="percent">% Off</option>
          </select>
          <input
            type="number"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="Value"
            className="input-clean rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="number"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            placeholder="Min Order ₹"
            className="input-clean rounded-xl px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 btn-3d-yellow rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer"
          >
            Create
          </button>
        </form>

        <div className="space-y-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-3"
            >
              <div>
                <p className="text-xs font-black text-slate-900">{c.code}</p>
                <p className="text-[11px] text-slate-500">
                  {c.discount_type === 'flat'
                    ? `₹${c.discount_value} OFF`
                    : `${c.discount_value}% OFF`}{' '}
                  on min ₹{c.min_order_amount}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onToggleCoupon(c.id, !c.is_active)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold cursor-pointer ${
                    c.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {c.is_active ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteCoupon(c.id)}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
