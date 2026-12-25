import React, { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { useAuth } from '../context/AuthContext';
import { BAKERY_IMAGE_GALLERY } from '../data/sampleData';
import { uploadImageToFirebaseStorage } from '../lib/firebase';
import { Product } from '../types/bakery';
import { formatPKRDecimal, formatReadableError } from '../utils/formatters';
import { BakeryImage } from '../components/BakeryImage';
import {
  CORE_PRODUCT_CATEGORIES,
  matchesStorefrontCategory,
} from '../utils/catalogCategories';

export const ProductsPage: React.FC = () => {
  const { products, categories, saveProduct, deleteProduct, syncMissingCatalogToFirestore } =
    useBakeryData();
  const { isPreviewMode } = useAuth();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Cakes');
  const [description, setDescription] = useState('');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [costPrice, setCostPrice] = useState('0');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [imageUrl, setImageUrl] = useState('');
  const [active, setActive] = useState(true);

  const availableCategories = useMemo(() => {
    const names = new Set([
      ...CORE_PRODUCT_CATEGORIES,
      ...categories.map((c) => c.name),
      ...products.map((p) => p.category),
    ]);
    return Array.from(names).filter(Boolean);
  }, [categories, products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        catFilter === 'All' || matchesStorefrontCategory(p, catFilter, categories);
      const matchQ =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, search, catFilter, categories]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSku(`CB-${Math.floor(100 + Math.random() * 900)}`);
    setCategory(availableCategories[0] || 'Cakes');
    setDescription('');
    setSellingPrice('1200');
    setCostPrice('550');
    setStockQuantity('15');
    setLowStockThreshold('5');
    setImageUrl('');
    setActive(true);
    setUploadError(null);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setDescription(p.description || '');
    setSellingPrice(String(p.sellingPrice));
    setCostPrice(String(p.costPrice));
    setStockQuantity(String(p.stockQuantity));
    setLowStockThreshold(String(p.lowStockThreshold));
    setImageUrl(p.imageUrl || '');
    setActive(p.active);
    setUploadError(null);
    setModalError(null);
    setModalOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (isPreviewMode) {
      const reader = new FileReader();
      reader.onload = () => setImageUrl(String(reader.result || '').slice(0, 999));
      reader.readAsDataURL(file);
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageToFirebaseStorage(file, 'products');
      setImageUrl(url);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Storage upload failed (${err.message}). You can paste an image URL, pick a studio preset, or clear image to use item artwork.`
          : 'Storage upload failed.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const { addedCategories, addedProducts } = await syncMissingCatalogToFirestore();
      if (isPreviewMode) {
        setSyncMessage('Preview Mode already includes all 48 bakery & mithai items.');
      } else if (addedCategories === 0 && addedProducts === 0) {
        setSyncMessage('All bakery categories and 22 mithai items are already synced in Firestore.');
      } else {
        setSyncMessage(
          `Synced ${addedCategories} missing categor${addedCategories === 1 ? 'y' : 'ies'} and ${addedProducts} missing product${addedProducts === 1 ? '' : 's'} to Firestore.`
        );
      }
    } catch (err) {
      setSyncMessage(
        err instanceof Error ? `Sync failed: ${err.message}` : 'Unable to sync catalog.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await saveProduct(
        {
          name,
          sku,
          category,
          description: description.trim(),
          sellingPrice: Number(sellingPrice),
          costPrice: Number(costPrice),
          stockQuantity: Number(stockQuantity),
          lowStockThreshold: Number(lowStockThreshold),
          imageUrl: imageUrl.trim(),
          active,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save product.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteProduct(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete product.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or SKU..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-sm text-[#513729] focus:outline-none focus:border-[#C58B55]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs font-medium text-[#513729]"
          >
            <option value="All">All Categories ({products.length})</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncCatalog}
            className="px-3.5 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] text-xs font-medium hover:border-[#C58B55] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C58B55] ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Mithai & Full Catalog'}
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs text-[#513729] flex items-center justify-between gap-3">
          <span>{syncMessage}</span>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            className="text-[#513729]/60 hover:text-[#513729] cursor-pointer"
            aria-label="Dismiss sync notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-center justify-between gap-3"
        >
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="text-[#DC2626]/70 hover:text-[#DC2626] cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">SKU</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Cost (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Selling (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#513729]/60">
                    No bakery products found. Click Add Product to create your first item.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const isLow = p.stockQuantity <= p.lowStockThreshold;
                  return (
                    <tr key={p.id} className="hover:bg-[#FFF8EF]/50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <BakeryImage
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-11 h-11 rounded-xl shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="font-medium text-[#513729] block">{p.name}</span>
                            {p.description && (
                              <span className="text-[11px] text-[#513729]/60 line-clamp-1">
                                {p.description}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#513729]/80">{p.sku}</td>
                      <td className="py-3 px-4 text-[#513729]/80">{p.category}</td>
                      <td className="py-3 px-4 text-right font-mono-num text-[#513729]/75">
                        {formatPKRDecimal(p.costPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                        {formatPKRDecimal(p.sellingPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        <span className={isLow ? 'text-[#D97706] font-semibold' : 'text-[#513729]'}>
                          {p.stockQuantity}
                        </span>
                        <span className="text-[#513729]/50"> / min {p.lowStockThreshold}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={p.active ? 'text-[#16A34A] font-medium' : 'text-[#513729]/50'}>
                          {p.active ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                          aria-label="Edit product"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Bakery Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#513729]/60 cursor-pointer"
                aria-label="Close product modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#513729] mb-1">Product Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">SKU</label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm text-[#513729]"
                  >
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#513729] mb-1">
                    Short Description (shown on Storefront & Product Details)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Freshly prepared ingredients, weight/pack size, flavor notes..."
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-xs text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Selling Price (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Cost Price (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Low Stock Threshold</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#513729] mb-1">
                  Product Image (Firebase Storage, Studio Preset, or Item Artwork)
                </label>
                <div className="flex items-center gap-3">
                  <BakeryImage
                    src={imageUrl}
                    alt={name || 'Preview'}
                    className="w-16 h-16 rounded-xl shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] font-medium cursor-pointer hover:bg-[#EADCCB]/40">
                        <Upload className="w-3.5 h-3.5" />
                        {uploading ? 'Uploading to Storage...' : 'Upload Image'}
                        <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
                      </label>
                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => setImageUrl('')}
                          className="px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-[#513729]/75 hover:bg-[#FFF8EF] cursor-pointer"
                        >
                          Use Item Artwork
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="Image URL (leave empty for automatic product artwork)"
                      className="w-full px-3 py-1.5 rounded-lg border border-[#EADCCB] text-xs text-[#513729]"
                    />
                  </div>
                </div>
                {uploadError && <p className="text-[#D97706] mt-1">{uploadError}</p>}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {Object.entries(BAKERY_IMAGE_GALLERY).map(([key, path]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setImageUrl(path)}
                      className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer ${
                        imageUrl === path
                          ? 'border-[#513729] bg-[#513729] text-white'
                          : 'border-[#EADCCB] text-[#513729]/80'
                      }`}
                    >
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                <span className="text-[#513729] font-medium">Available for sale on POS & Online Storefront</span>
              </label>

              {modalError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]"
                >
                  {modalError}
                </div>
              )}

              <div className="pt-3 border-t border-[#EADCCB] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#EADCCB] text-[#513729] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="px-5 py-2 rounded-xl bg-[#513729] text-white font-medium hover:bg-[#3f2a1f] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : editing ? 'Update Product' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
