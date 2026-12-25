import React, { useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { useAuth } from '../context/AuthContext';
import { Category } from '../types/bakery';
import { matchesStorefrontCategory } from '../utils/catalogCategories';
import { formatReadableError } from '../utils/formatters';

export const CategoriesPage: React.FC = () => {
  const { categories, products, saveCategory, deleteCategory, syncMissingCatalogToFirestore } =
    useBakeryData();
  const { isPreviewMode } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setDisplayOrder(String(categories.length + 1));
    setActive(true);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Category) => {
    setEditing(c);
    setName(c.name);
    setDescription(c.description || '');
    setDisplayOrder(String(c.displayOrder));
    setActive(c.active);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await saveCategory({ name, description, displayOrder: Number(displayOrder), active }, editing?.id);
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteCategory(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete category.'));
    }
  };

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const { addedCategories, addedProducts } = await syncMissingCatalogToFirestore();
      if (isPreviewMode) {
        setSyncMessage('Preview Mode already includes all 11 bakery & mithai categories.');
      } else if (addedCategories === 0 && addedProducts === 0) {
        setSyncMessage('All bakery categories and mithai items are already synced.');
      } else {
        setSyncMessage(
          `Synced ${addedCategories} missing categor${addedCategories === 1 ? 'y' : 'ies'} and ${addedProducts} missing product${addedProducts === 1 ? '' : 's'}.`
        );
      }
    } catch (err) {
      setSyncMessage(formatReadableError(err, 'Unable to sync categories.'));
    } finally {
      setSyncing(false);
    }
  };

  const sorted = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#EADCCB] rounded-2xl p-4">
        <p className="text-xs text-[#513729]/75">
          Organize POS & catalog menu sections ({categories.length} categories).
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncCatalog}
            className="px-3.5 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] text-xs font-medium hover:border-[#C58B55] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C58B55] ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Missing Categories'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Category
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {sorted.map((c) => {
          const count = products.filter((p) =>
            matchesStorefrontCategory(p, c.name, categories)
          ).length;
          return (
            <div key={c.id} className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono-num text-xs text-[#C58B55] font-semibold">#{c.displayOrder}</span>
                  <span className={`text-xs font-medium ${c.active ? 'text-[#16A34A]' : 'text-[#513729]/45'}`}>
                    {c.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#513729]">{c.name}</h3>
                <p className="text-xs text-[#513729]/70 mt-1 line-clamp-2">{c.description || 'Bakery product category'}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#EADCCB] flex items-center justify-between text-xs">
                <span className="font-mono-num text-[#513729]/70">{count} product(s)</span>
                <div className="space-x-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                    aria-label="Edit category"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                    aria-label="Delete category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Category' : 'Add Category'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-[#513729] mb-1">Category Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm text-[#513729]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm text-[#513729]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Display Order</label>
                <input
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm text-[#513729]"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                <span className="font-medium text-[#513729]">Visible in POS filters</span>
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
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#EADCCB] text-[#513729] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#513729] text-white font-medium cursor-pointer">
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
