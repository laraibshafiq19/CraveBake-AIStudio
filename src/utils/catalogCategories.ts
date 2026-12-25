import { Category, Product } from '../types/bakery';

export const ALL_PRODUCTS_TAB = 'All Products';

export const CORE_PRODUCT_CATEGORIES = [
  'Cakes',
  'Brownies',
  'Biscuits',
  'Breads',
  'Donuts',
  'Sweets / Mithai',
] as const;

export const STOREFRONT_CATEGORY_TABS = [
  ALL_PRODUCTS_TAB,
  ...CORE_PRODUCT_CATEGORIES,
] as const;

const CATEGORY_ALIAS_MAP: Record<string, string> = {
  // Cakes
  cake: 'Cakes',
  cakes: 'Cakes',
  'custom cake': 'Cakes',
  'custom cakes': 'Cakes',
  'celebration cakes': 'Cakes',
  'birthday cakes': 'Cakes',
  'wedding cakes': 'Cakes',
  'layer cakes': 'Cakes',
  cat_cakes: 'Cakes',
  cat_custom_cakes: 'Cakes',

  // Brownies
  brownie: 'Brownies',
  brownies: 'Brownies',
  blondie: 'Brownies',
  blondies: 'Brownies',
  cat_brownies: 'Brownies',

  // Biscuits
  biscuit: 'Biscuits',
  biscuits: 'Biscuits',
  cookie: 'Biscuits',
  cookies: 'Biscuits',
  'cookies & biscuits': 'Biscuits',
  'cookies and biscuits': 'Biscuits',
  'biscuits & cookies': 'Biscuits',
  shortbread: 'Biscuits',
  nankhatai: 'Biscuits',
  'nan khatai': 'Biscuits',
  cat_biscuits: 'Biscuits',
  cat_cookies: 'Biscuits',
  cat_cookies_biscuits: 'Biscuits',

  // Breads
  bread: 'Breads',
  breads: 'Breads',
  sourdough: 'Breads',
  loaf: 'Breads',
  loaves: 'Breads',
  brioche: 'Breads',
  focaccia: 'Breads',
  bun: 'Breads',
  buns: 'Breads',
  cat_bread: 'Breads',
  cat_breads: 'Breads',

  // Donuts
  donut: 'Donuts',
  donuts: 'Donuts',
  doughnut: 'Donuts',
  doughnuts: 'Donuts',
  cat_donuts: 'Donuts',

  // Sweets / Mithai
  'sweets / mithai': 'Sweets / Mithai',
  'sweets/mithai': 'Sweets / Mithai',
  'sweets & mithai': 'Sweets / Mithai',
  sweets: 'Sweets / Mithai',
  mithai: 'Sweets / Mithai',
  'traditional sweets': 'Sweets / Mithai',
  'pakistani sweets': 'Sweets / Mithai',
  halwa: 'Sweets / Mithai',
  barfi: 'Sweets / Mithai',
  laddu: 'Sweets / Mithai',
  cat_mithai: 'Sweets / Mithai',
  cat_sweets_mithai: 'Sweets / Mithai',
};

export function resolveProductCategoryRaw(
  product: Product & { categoryId?: string },
  categories: Category[] = []
): string {
  const raw = (product.category || product.categoryId || '').trim();
  if (!raw) return '';
  const byId = categories.find((c) => c.id === raw);
  if (byId?.name) return byId.name.trim();
  if (product.categoryId) {
    const byExplicitId = categories.find((c) => c.id === product.categoryId);
    if (byExplicitId?.name) return byExplicitId.name.trim();
  }
  return raw;
}

export function normalizeToStorefrontCategory(rawCategory: string): string {
  const cleaned = rawCategory.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const key = cleaned.toLowerCase();
  if (CATEGORY_ALIAS_MAP[key]) {
    return CATEGORY_ALIAS_MAP[key];
  }
  if (key.includes('brownie') || key.includes('blondie')) return 'Brownies';
  if (
    key.includes('mithai') ||
    key.includes('milk cake') ||
    key.includes('barfi') ||
    key.includes('halwa') ||
    key.includes('laddu') ||
    key.includes('jamun') ||
    key.includes('rasgulla')
  ) {
    return 'Sweets / Mithai';
  }
  if (key.includes('cake')) return 'Cakes';
  if (
    key.includes('cookie') ||
    key.includes('biscuit') ||
    key.includes('nankhatai') ||
    key.includes('nan khatai')
  ) {
    return 'Biscuits';
  }
  if (key.includes('bread') || key.includes('loaf') || key.includes('sourdough') || key.includes('bun')) {
    return 'Breads';
  }
  if (key.includes('donut') || key.includes('doughnut')) return 'Donuts';
  return cleaned;
}

export function matchesStorefrontCategory(
  product: Product & { categoryId?: string },
  selectedCategory: string,
  categories: Category[] = []
): boolean {
  if (!selectedCategory || selectedCategory === ALL_PRODUCTS_TAB || selectedCategory === 'All') {
    return true;
  }

  const rawCategory = resolveProductCategoryRaw(product, categories);
  if (!rawCategory) return false;

  const targetNormalized = normalizeToStorefrontCategory(selectedCategory);
  const productNormalized = normalizeToStorefrontCategory(rawCategory);

  if (rawCategory.toLowerCase() === selectedCategory.trim().toLowerCase()) {
    return true;
  }
  if (productNormalized === targetNormalized) {
    return true;
  }

  return false;
}

export interface StorefrontCategoryOption {
  name: string;
  count: number;
}

export function buildStorefrontCategoryList(
  activeProducts: Product[],
  firestoreCategories: Category[] = []
): StorefrontCategoryOption[] {
  const orderedNames: string[] = [...STOREFRONT_CATEGORY_TABS];
  const seenLower = new Set(orderedNames.map((n) => n.toLowerCase()));

  // Include any additional active custom Admin categories not covered by core 12 tabs
  for (const cat of firestoreCategories) {
    if (!cat.active || !cat.name) continue;
    const normalized = normalizeToStorefrontCategory(cat.name);
    if (!seenLower.has(normalized.toLowerCase())) {
      seenLower.add(normalized.toLowerCase());
      orderedNames.push(normalized);
    }
  }

  // Also include any active product category that wasn't listed yet
  for (const prod of activeProducts) {
    const raw = resolveProductCategoryRaw(prod, firestoreCategories);
    if (!raw) continue;
    const normalized = normalizeToStorefrontCategory(raw);
    if (normalized && !seenLower.has(normalized.toLowerCase())) {
      seenLower.add(normalized.toLowerCase());
      orderedNames.push(normalized);
    }
  }

  return orderedNames.map((name) => ({
    name,
    count:
      name === ALL_PRODUCTS_TAB
        ? activeProducts.length
        : activeProducts.filter((p) => matchesStorefrontCategory(p, name, firestoreCategories)).length,
  }));
}
