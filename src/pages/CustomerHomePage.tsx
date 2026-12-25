import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  CakeSlice,
  Check,
  Clock,
  Croissant,
  MapPin,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { useCart } from '../context/CartContext';
import { Product } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { CustomerProductModal } from '../components/CustomerProductModal';
import { formatPKR } from '../utils/formatters';
import { SIGN_IN_DISCOUNT_PERCENT } from '../utils/orderPricing';
import {
  ALL_PRODUCTS_TAB,
  buildStorefrontCategoryList,
  matchesStorefrontCategory,
} from '../utils/catalogCategories';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

interface CustomerCatalogViewProps {
  isGuest?: boolean;
}

export const CustomerCatalogView: React.FC<CustomerCatalogViewProps> = ({ isGuest = false }) => {
  const { profile } = useAuth();
  const { storefrontProducts, storefrontCategories, settings } = useBakeryData();
  const { addItem, itemCount, subtotal } = useCart();

  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_PRODUCTS_TAB);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const categoryList = useMemo(
    () => buildStorefrontCategoryList(storefrontProducts, storefrontCategories),
    [storefrontProducts, storefrontCategories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = storefrontProducts.filter((product) => {
      const matchesCategory = matchesStorefrontCategory(
        product,
        selectedCategory,
        storefrontCategories
      );
      const matchesSearch =
        !q ||
        (product.name || '').toLowerCase().includes(q) ||
        (product.category || '').toLowerCase().includes(q) ||
        (product.sku || '').toLowerCase().includes(q) ||
        (product.description || '').toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });

    if (sortBy === 'price-asc') {
      return [...matched].sort((a, b) => a.sellingPrice - b.sellingPrice);
    }
    if (sortBy === 'price-desc') {
      return [...matched].sort((a, b) => b.sellingPrice - a.sellingPrice);
    }
    if (sortBy === 'name-asc') {
      return [...matched].sort((a, b) => a.name.localeCompare(b.name));
    }
    return matched;
  }, [storefrontProducts, storefrontCategories, selectedCategory, searchQuery, sortBy]);

  const handleQuickAdd = (product: Product) => {
    if (product.stockQuantity <= 0) return;
    addItem(product, 1);
    setJustAddedId(product.id);
    setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1400);
  };

  return (
    <div className="space-y-8">
      {/* 1. Clean Full-Width Storefront Hero (no right-side category boxes) */}
      <section className="relative overflow-hidden bg-[#513729] text-[#FFF8EF] rounded-2xl px-6 py-8 sm:px-10 sm:py-11 border border-[#3e291e]">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#EADCCB]">
            <Croissant className="w-4 h-4 text-[#C58B55]" />
            <span>
              {isGuest
                ? `${settings.bakeryName || 'CRAVEBAKE'} · Sign in for ${SIGN_IN_DISCOUNT_PERCENT}% Member Discount`
                : `Welcome back, ${profile?.displayName || 'Valued Guest'} · ${SIGN_IN_DISCOUNT_PERCENT}% Sign-In Discount Active`}
            </span>
          </div>

          <h2 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.15]">
            Freshly Baked Cakes, Cupcakes, Pastries, Cookies & Bread
          </h2>

          <p className="text-sm sm:text-base text-[#EADCCB]/90 leading-relaxed max-w-2xl">
            Crafted every morning in {settings.address || 'Gulberg III, Lahore'} with Belgian chocolate,
            cultured butter, stone-milled flour, and traditional desi ghee mithai.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#bakery-catalog"
              className="px-5 py-2.5 rounded-xl bg-[#C58B55] text-white text-xs sm:text-sm font-semibold hover:bg-[#b57a44] transition-colors inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Explore Full Menu
            </a>
            <Link
              to="/customize"
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[#FFF8EF] text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#C58B55]" />
              Customize Order
            </Link>
            <Link
              to="/cart"
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[#FFF8EF] text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-[#C58B55]" />
              {itemCount > 0 ? `Cart (${itemCount}) · ${formatPKR(subtotal)}` : 'Cart (0)'}
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Browse by Category Section Below Hero */}
      <section id="bakery-catalog" className="space-y-5">
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#513729]">
                Browse Bakery & Mithai Categories
              </h3>
              <p className="text-xs text-[#513729]/70 mt-0.5">
                Showing {filteredProducts.length} of {storefrontProducts.length} fresh items
                {selectedCategory !== ALL_PRODUCTS_TAB ? ` in ${selectedCategory}` : ''}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search cakes, mithai, bread..."
                  aria-label="Search bakery products"
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729] placeholder:text-[#513729]/45 focus:outline-none focus:border-[#C58B55] focus:bg-white"
                />
              </div>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#513729]/55 absolute left-3 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products by"
                  className="w-full sm:w-auto pl-8 pr-4 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs font-medium text-[#513729] focus:outline-none focus:border-[#C58B55] cursor-pointer"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name-asc">Name: A to Z</option>
                </select>
              </div>
            </div>
          </div>

          {/* Interactive Category Cards Grid */}
          <div
            role="tablist"
            aria-label="Bakery product categories"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-1"
          >
            {categoryList.map((cat) => {
              const isActive = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isActive
                      ? 'bg-[#513729] border-[#513729] text-[#FFF8EF] shadow-sm'
                      : 'bg-[#FFF8EF]/70 border-[#EADCCB] text-[#513729] hover:border-[#C58B55] hover:bg-[#FFF8EF]'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{cat.name}</span>
                  <span
                    className={`font-mono-num text-[11px] font-semibold shrink-0 ${
                      isActive ? 'text-[#C58B55]' : 'text-[#513729]/60'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-12 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-[#513729]">No Bakery Items Found</p>
            <p className="text-xs text-[#513729]/70">
              Try clearing your search filter or choosing another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(ALL_PRODUCTS_TAB);
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((item) => {
              const outOfStock = item.stockQuantity <= 0;
              const isJustAdded = justAddedId === item.id;
              return (
                <article
                  key={item.id}
                  className="group bg-white border border-[#EADCCB]/90 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:border-[#C58B55]/80 hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(item)}
                    className="relative block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C58B55] bg-[#FAF3E8] overflow-hidden"
                  >
                    <BakeryImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full aspect-[4/3] transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                        <span className="uppercase tracking-wider text-[#C58B55] font-semibold truncate">
                          {item.category}
                        </span>
                        <span
                          className={
                            outOfStock
                              ? 'text-[#DC2626] font-medium shrink-0'
                              : 'text-[#513729]/55 shrink-0'
                          }
                        >
                          {outOfStock ? 'Sold Out' : 'Fresh Today'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="text-left block w-full cursor-pointer mt-1.5 focus-visible:outline-none"
                      >
                        <h3 className="font-display text-lg font-semibold text-[#513729] group-hover:text-[#C58B55] transition-colors leading-snug line-clamp-2">
                          {item.name}
                        </h3>
                      </button>

                      {item.description && (
                        <p className="text-xs text-[#513729]/70 mt-1.5 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3.5 border-t border-[#EADCCB]/80 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono-num text-lg font-bold text-[#513729] block leading-tight">
                          {formatPKR(item.sellingPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C58B55] hover:text-[#513729] transition-colors cursor-pointer mt-0.5"
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          Customize &amp; details
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => handleQuickAdd(item)}
                        className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer disabled:opacity-45 shrink-0 whitespace-nowrap shadow-xs ${
                          isJustAdded
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-[#513729] text-white hover:bg-[#3e291e] active:scale-[0.98]'
                        }`}
                      >
                        {isJustAdded ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        )}
                        {outOfStock ? 'Sold Out' : isJustAdded ? 'Added' : 'Add to Cart'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Visit & Custom Cake Inquiry */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] flex items-center justify-center text-[#C58B55] shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display text-sm font-semibold text-[#513729]">Bakery Flagship</h4>
            <p className="text-xs text-[#513729]/75 mt-1 leading-relaxed">
              {settings.address}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] flex items-center justify-center text-[#C58B55] shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display text-sm font-semibold text-[#513729]">Opening Hours</h4>
            <p className="text-xs text-[#513729]/75 mt-1 leading-relaxed">
              Monday – Sunday · 8:00 AM to 11:00 PM
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] flex items-center justify-center text-[#C58B55] shrink-0">
            <CakeSlice className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display text-sm font-semibold text-[#513729]">Custom Cake Orders</h4>
            <p className="text-xs text-[#513729]/75 mt-1 leading-relaxed">
              Call <span className="font-mono-num font-medium">{settings.phone}</span> for bespoke birthday & wedding cakes.
            </p>
          </div>
        </div>
      </section>

      <CustomerProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
};

export const CustomerHomePage: React.FC = () => {
  return <CustomerCatalogView />;
};
