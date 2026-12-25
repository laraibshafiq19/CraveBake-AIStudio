import {
  CustomizationCategoryType,
  CustomizationChargeItem,
  ItemCustomization,
} from '../types/bakery';

export interface CustomizationChoice {
  label: string;
  extraPrice: number;
  isDefault?: boolean;
}

export interface CategoryCustomizationPresets {
  categoryType: CustomizationCategoryType;
  portionLabel: string;
  portions: CustomizationChoice[];
  flavorLabel: string;
  flavors: CustomizationChoice[];
  creamLabel?: string;
  creams: CustomizationChoice[];
  designLabel?: string;
  designs: CustomizationChoice[];
  toppingsLabel: string;
  toppings: CustomizationChoice[];
  packagingLabel?: string;
  packagingOptions: CustomizationChoice[];
  dietaryLabel: string;
  dietaryOptions: CustomizationChoice[];
  messageLabel: string;
  messagePlaceholder: string;
  noteLabel: string;
  notePlaceholder: string;
}

export const QUICK_CUSTOMIZATION_CHANGE_SUGGESTIONS: string[] = [
  'Extra Cream / Frosting',
  'Extra Chocolate Drizzle',
  'Less Sugar',
  'No Nuts / Allergy Safe',
  'Gift Box & Ribbon',
  'Warm Serving Pack',
];

export interface CustomizationSelectionInput {
  portionSize?: string;
  flavorOrFilling?: string;
  creamType?: string;
  cakeDesign?: string;
  toppings?: string[];
  requestedChanges?: string[];
  packagingOption?: string;
  sweetnessOrDietary?: string;
  customMessage?: string;
  specialNote?: string;
}

export interface CustomizationDetailRow {
  label: string;
  value: string;
}

export function resolveCustomizationCategoryType(
  category?: string,
  productName?: string
): CustomizationCategoryType {
  const cat = (category || '').toLowerCase();
  const name = (productName || '').toLowerCase();

  if (
    cat.includes('mithai') ||
    cat.includes('sweet') ||
    cat.includes('halwa') ||
    name.includes('halwa') ||
    name.includes('barfi') ||
    name.includes('gulab') ||
    name.includes('rasgulla') ||
    name.includes('laddu')
  ) {
    return 'mithai';
  }
  if ((cat.includes('cake') && !cat.includes('cupcake')) || (name.includes('cake') && !name.includes('cupcake'))) {
    return 'cake';
  }
  if (cat.includes('brownie') || cat.includes('blondie') || name.includes('brownie')) {
    return 'brownie';
  }
  if (cat.includes('donut') || cat.includes('doughnut') || name.includes('donut')) {
    return 'donut';
  }
  if (
    cat.includes('biscuit') ||
    cat.includes('cookie') ||
    cat.includes('khatai') ||
    name.includes('cookie') ||
    name.includes('biscuit') ||
    name.includes('khatai')
  ) {
    return 'biscuit';
  }
  if (
    cat.includes('bread') ||
    cat.includes('bun') ||
    cat.includes('croissant') ||
    cat.includes('savor') ||
    name.includes('bread') ||
    name.includes('bun')
  ) {
    return 'bread';
  }
  return 'other';
}

export function getCustomizationPresetsForCategory(
  category?: string,
  productName?: string
): CategoryCustomizationPresets {
  const categoryType = resolveCustomizationCategoryType(category, productName);

  if (categoryType === 'cake') {
    return {
      categoryType: 'cake',
      portionLabel: 'Cake Size',
      portions: [
        { label: 'Standard 1.5 lb', extraPrice: 0, isDefault: true },
        { label: '2 lb Celebration', extraPrice: 900 },
        { label: '3 lb Party Tier', extraPrice: 1800 },
        { label: '4 lb Double-Tier', extraPrice: 2900 },
      ],
      flavorLabel: 'Cake Flavour',
      flavors: [
        { label: 'Classic Signature Sponge', extraPrice: 0, isDefault: true },
        { label: 'Belgian Chocolate Truffle', extraPrice: 350 },
        { label: 'Red Velvet Cream', extraPrice: 300 },
        { label: 'Lotus Biscoff Crunch', extraPrice: 450 },
        { label: 'Nutella Hazelnut Praline', extraPrice: 500 },
        { label: 'Salted Caramel Vanilla', extraPrice: 250 },
      ],
      creamLabel: 'Cream Type',
      creams: [
        { label: 'Fresh Whipped Cream', extraPrice: 0, isDefault: true },
        { label: 'Swiss Meringue Buttercream', extraPrice: 300 },
        { label: 'Belgian Chocolate Ganache', extraPrice: 450 },
        { label: 'Cream Cheese Frosting', extraPrice: 400 },
        { label: 'Smooth Fondant Finish', extraPrice: 750 },
      ],
      designLabel: 'Cake Design',
      designs: [
        { label: 'Classic Bakery Finish', extraPrice: 0, isDefault: true },
        { label: 'Rosette & Floral Piping', extraPrice: 500 },
        { label: 'Chocolate Drip & Gold Leaf', extraPrice: 650 },
        { label: 'Minimalist Pastel Theme', extraPrice: 350 },
        { label: 'Custom Celebration Theme', extraPrice: 850 },
      ],
      toppingsLabel: 'Extra Toppings (Select multiple)',
      toppings: [
        { label: 'Fresh Seasonal Fruits', extraPrice: 350 },
        { label: 'Roasted Almonds & Pistachios', extraPrice: 300 },
        { label: 'Belgian Chocolate Curls', extraPrice: 250 },
        { label: 'Crushed Lotus / Oreo Crumble', extraPrice: 250 },
        { label: 'Edible Gold Flakes & Pearls', extraPrice: 400 },
        { label: 'French Macarons & Truffles', extraPrice: 550 },
      ],
      packagingOptions: [],
      dietaryLabel: 'Dietary & Sugar Preference',
      dietaryOptions: [
        { label: 'Regular Recipe', extraPrice: 0, isDefault: true },
        { label: 'Less Sugar', extraPrice: 0 },
        { label: 'Eggless Sponge', extraPrice: 250 },
      ],
      messageLabel: 'Text / Message on Cake',
      messagePlaceholder: 'e.g., Happy Birthday Ayesha!',
      noteLabel: 'Special Cake Instructions',
      notePlaceholder: 'e.g., Pastel pink piping, write message in gold, deliver chilled',
    };
  }

  if (categoryType === 'mithai') {
    return {
      categoryType: 'mithai',
      portionLabel: 'Box Weight / Size',
      portions: [
        { label: 'Standard Pack (500g)', extraPrice: 0, isDefault: true },
        { label: '1 kg Gift Box', extraPrice: 850 },
        { label: '2 kg Festive Box', extraPrice: 1950 },
      ],
      flavorLabel: 'Recipe & Infusion',
      flavors: [
        { label: 'Traditional Desi Ghee Recipe', extraPrice: 0, isDefault: true },
        { label: 'Kesar & Green Cardamom Rich', extraPrice: 200 },
        { label: 'Extra Khoya & Zafran Finish', extraPrice: 300 },
      ],
      creams: [],
      designs: [],
      toppingsLabel: 'Dry-Fruit & Garnish Toppings (Select multiple)',
      toppings: [
        { label: 'Extra Roasted Pistachios', extraPrice: 250 },
        { label: 'Slivered Almonds & Cashews', extraPrice: 220 },
        { label: 'Pure Silver Leaf (Chandi Warq)', extraPrice: 180 },
        { label: 'Dried Rose Petals', extraPrice: 100 },
      ],
      packagingLabel: 'Gift Box & Packaging',
      packagingOptions: [
        { label: 'Standard Bakery Box', extraPrice: 0, isDefault: true },
        { label: 'Luxury Festive Ribbon Box', extraPrice: 250 },
        { label: 'Acrylic Celebration Hamper', extraPrice: 450 },
      ],
      dietaryLabel: 'Sweetness Preference',
      dietaryOptions: [
        { label: 'Regular Traditional', extraPrice: 0, isDefault: true },
        { label: 'Less Sugar', extraPrice: 0 },
        { label: 'Sugar-Free Option', extraPrice: 200 },
      ],
      messageLabel: 'Gift Card Message',
      messagePlaceholder: 'e.g., Eid Mubarak / Congratulations',
      noteLabel: 'Special Preparation Instructions',
      notePlaceholder: 'e.g., Warm gulab jamun separately, extra syrup, no walnuts',
    };
  }

  if (categoryType === 'brownie') {
    return {
      categoryType: 'brownie',
      portionLabel: 'Pack Size',
      portions: [
        { label: 'Single Piece (Standard)', extraPrice: 0, isDefault: true },
        { label: 'Box of 4 Assorted', extraPrice: 1250 },
        { label: 'Box of 6 Celebration Pack', extraPrice: 1850 },
      ],
      flavorLabel: 'Glaze & Drizzle',
      flavors: [
        { label: 'Classic Crackle Top', extraPrice: 0, isDefault: true },
        { label: 'Warm Belgian Chocolate Ganache', extraPrice: 150 },
        { label: 'Lotus Biscoff Drizzle', extraPrice: 180 },
        { label: 'Nutella Hazelnut Swirl', extraPrice: 200 },
        { label: 'Salted Caramel Drizzle', extraPrice: 140 },
      ],
      creams: [],
      designs: [],
      toppingsLabel: 'Extra Toppings (Select multiple)',
      toppings: [
        { label: 'Toasted Kashmiri Walnuts', extraPrice: 150 },
        { label: 'Crushed Oreo Bits', extraPrice: 120 },
        { label: 'Dark & White Choco Chips', extraPrice: 130 },
        { label: 'Vanilla Ice Cream Cup (Side)', extraPrice: 220 },
      ],
      packagingLabel: 'Box Presentation',
      packagingOptions: [
        { label: 'Standard Box', extraPrice: 0, isDefault: true },
        { label: 'Ribbon Gift Box', extraPrice: 150 },
      ],
      dietaryLabel: 'Preparation Style',
      dietaryOptions: [
        { label: 'Regular Room Temp', extraPrice: 0, isDefault: true },
        { label: 'Warm & Gooey Pack', extraPrice: 0 },
        { label: 'Eggless Bake', extraPrice: 120 },
      ],
      messageLabel: 'Gift Note / Sticker Text',
      messagePlaceholder: 'e.g., Enjoy your sweet treat!',
      noteLabel: 'Special Instructions',
      notePlaceholder: 'e.g., Cut into bite-sized squares, pack sauce separately',
    };
  }

  if (categoryType === 'donut') {
    return {
      categoryType: 'donut',
      portionLabel: 'Box Size',
      portions: [
        { label: 'Single Donut (Standard)', extraPrice: 0, isDefault: true },
        { label: 'Box of 4', extraPrice: 950 },
        { label: 'Party Box of 6', extraPrice: 1500 },
        { label: 'Dozen Box (12)', extraPrice: 2900 },
      ],
      flavorLabel: 'Glaze & Dip',
      flavors: [
        { label: 'Classic Signature Glaze', extraPrice: 0, isDefault: true },
        { label: 'Belgian Dark Chocolate Dip', extraPrice: 100 },
        { label: 'Lotus Biscoff Glaze', extraPrice: 140 },
        { label: 'Strawberry Pink Icing', extraPrice: 80 },
      ],
      creamLabel: 'Center Cream Filling',
      creams: [
        { label: 'No Extra Filling (Ring)', extraPrice: 0, isDefault: true },
        { label: 'Vanilla Bean Custard Fill', extraPrice: 120 },
        { label: 'Belgian Chocolate Cream Fill', extraPrice: 150 },
        { label: 'Nutella Core Filling', extraPrice: 180 },
      ],
      designs: [],
      toppingsLabel: 'Extra Toppings (Select multiple)',
      toppings: [
        { label: 'Rainbow Sprinkles', extraPrice: 60 },
        { label: 'Crushed Oreo Crumble', extraPrice: 100 },
        { label: 'Roasted Almond & Hazelnut Crunch', extraPrice: 140 },
        { label: 'White Chocolate Drizzle', extraPrice: 90 },
      ],
      packagingLabel: 'Box Style',
      packagingOptions: [
        { label: 'Standard Bakery Box', extraPrice: 0, isDefault: true },
        { label: 'Gift Box with Ribbon', extraPrice: 150 },
      ],
      dietaryLabel: 'Sweetness Preference',
      dietaryOptions: [
        { label: 'Regular Glaze', extraPrice: 0, isDefault: true },
        { label: 'Light Glaze (Less Sugar)', extraPrice: 0 },
      ],
      messageLabel: 'Box Card Message',
      messagePlaceholder: 'e.g., Happy Friday Team!',
      noteLabel: 'Special Instructions',
      notePlaceholder: 'e.g., Keep Oreo and Lotus in separate sleeves',
    };
  }

  if (categoryType === 'biscuit') {
    return {
      categoryType: 'biscuit',
      portionLabel: 'Tin / Pack Weight',
      portions: [
        { label: 'Standard Pack', extraPrice: 0, isDefault: true },
        { label: '750g Family Tin', extraPrice: 650 },
        { label: '1 kg Keepsake Gift Tin', extraPrice: 1100 },
      ],
      flavorLabel: 'Bake Style',
      flavors: [
        { label: 'Classic Signature Bake', extraPrice: 0, isDefault: true },
        { label: 'Pure Desi Ghee Rich', extraPrice: 220 },
        { label: 'Belgian Choco-Dipped Half', extraPrice: 240 },
        { label: 'Extra Cardamom & Roasted Nuts', extraPrice: 180 },
      ],
      creams: [],
      designs: [],
      toppingsLabel: 'Extra Crunch & Garnish (Select multiple)',
      toppings: [
        { label: 'Roasted Almond Flakes', extraPrice: 120 },
        { label: 'Pistachio Crumb', extraPrice: 160 },
        { label: 'Dark Chocolate Chunks', extraPrice: 140 },
      ],
      packagingLabel: 'Packaging',
      packagingOptions: [
        { label: 'Standard Airtight Pack', extraPrice: 0, isDefault: true },
        { label: 'Ribbon Gift Wrap', extraPrice: 150 },
      ],
      dietaryLabel: 'Dietary Preference',
      dietaryOptions: [
        { label: 'Regular Recipe', extraPrice: 0, isDefault: true },
        { label: 'Less Sugar', extraPrice: 0 },
        { label: 'Eggless Bake', extraPrice: 100 },
      ],
      messageLabel: 'Gift Note',
      messagePlaceholder: 'e.g., Warm wishes for tea time',
      noteLabel: 'Special Instructions',
      notePlaceholder: 'e.g., Extra crisp bake, double-seal for travel',
    };
  }

  if (categoryType === 'bread') {
    return {
      categoryType: 'bread',
      portionLabel: 'Pack Size',
      portions: [
        { label: 'Standard Loaf / Pack', extraPrice: 0, isDefault: true },
        { label: 'Family Double Pack', extraPrice: 320 },
      ],
      flavorLabel: 'Crust & Butter Finish',
      flavors: [
        { label: 'Classic Fresh Crust', extraPrice: 0, isDefault: true },
        { label: 'Garlic & Herb Butter Brush', extraPrice: 120 },
        { label: 'Sesame & Flaxseed Crust', extraPrice: 90 },
        { label: 'Extra Cultured Butter Wash', extraPrice: 80 },
      ],
      creams: [],
      designLabel: 'Slicing Preference',
      designs: [
        { label: 'Standard Bakery Style', extraPrice: 0, isDefault: true },
        { label: 'Thick Toast Slices', extraPrice: 0 },
        { label: 'Thin Sandwich Slices', extraPrice: 0 },
        { label: 'Unsliced Whole Loaf', extraPrice: 0 },
      ],
      toppingsLabel: 'Side Spreads & Dips (Select multiple)',
      toppings: [
        { label: 'Garlic Herb Butter Tub', extraPrice: 160 },
        { label: 'Whipped Cream Cheese Dip', extraPrice: 220 },
        { label: 'Honey Cinnamon Butter Cup', extraPrice: 140 },
      ],
      packagingOptions: [],
      dietaryLabel: 'Preparation Style',
      dietaryOptions: [
        { label: 'Regular Fresh Baked', extraPrice: 0, isDefault: true },
        { label: 'Warm & Toasted', extraPrice: 40 },
        { label: 'Less Salt', extraPrice: 0 },
      ],
      messageLabel: 'Order Tag / Label',
      messagePlaceholder: 'e.g., Slice thick for French toast',
      noteLabel: 'Special Baking Instructions',
      notePlaceholder: 'e.g., Light crust, pack warm in foil',
    };
  }

  return {
    categoryType: 'other',
    portionLabel: 'Size / Pack',
    portions: [
      { label: 'Standard Pack', extraPrice: 0, isDefault: true },
      { label: 'Box of 6', extraPrice: 650 },
      { label: 'Box of 12 (Party Pack)', extraPrice: 1350 },
    ],
    flavorLabel: 'Flavour / Drizzle',
    flavors: [
      { label: 'Classic Signature', extraPrice: 0, isDefault: true },
      { label: 'Belgian Chocolate Drizzle', extraPrice: 150 },
      { label: 'Vanilla Bean Glaze', extraPrice: 100 },
      { label: 'Salted Caramel Topping', extraPrice: 140 },
    ],
    creamLabel: 'Frosting / Cream',
    creams: [
      { label: 'Standard Finish', extraPrice: 0, isDefault: true },
      { label: 'Fresh Whipped Cream', extraPrice: 120 },
      { label: 'Cream Cheese Swirl', extraPrice: 180 },
    ],
    designs: [],
    toppingsLabel: 'Extra Toppings (Select multiple)',
    toppings: [
      { label: 'Roasted Pistachios & Almonds', extraPrice: 180 },
      { label: 'Chocolate Chips & Curls', extraPrice: 130 },
      { label: 'Fresh Berry Garnish', extraPrice: 220 },
    ],
    packagingLabel: 'Packaging',
    packagingOptions: [
      { label: 'Standard Box', extraPrice: 0, isDefault: true },
      { label: 'Gift Box Ribbon', extraPrice: 150 },
    ],
    dietaryLabel: 'Dietary Preference',
    dietaryOptions: [
      { label: 'Regular Recipe', extraPrice: 0, isDefault: true },
      { label: 'Less Sugar', extraPrice: 0 },
      { label: 'Eggless', extraPrice: 150 },
    ],
    messageLabel: 'Custom Message / Gift Card',
    messagePlaceholder: 'e.g., Happy Anniversary gift note',
    noteLabel: 'Special Preparation Note',
    notePlaceholder: 'e.g., Extra warm / no nuts / pack separately',
  };
}

export function calculateCustomizationPricing(
  category: string | undefined,
  selection: CustomizationSelectionInput,
  productName?: string
): {
  categoryType: CustomizationCategoryType;
  totalExtraPrice: number;
  chargeBreakdown: CustomizationChargeItem[];
} {
  const presets = getCustomizationPresetsForCategory(category, productName);
  const chargeBreakdown: CustomizationChargeItem[] = [];

  const pushMatch = (
    choices: CustomizationChoice[],
    selectedLabel: string | undefined,
    prefix: string
  ) => {
    if (!selectedLabel) return;
    const found = choices.find((c) => c.label === selectedLabel);
    if (found && found.extraPrice > 0) {
      chargeBreakdown.push({
        label: `${prefix}: ${found.label}`,
        amount: Math.round(found.extraPrice),
      });
    }
  };

  pushMatch(presets.portions, selection.portionSize, presets.portionLabel);
  pushMatch(presets.flavors, selection.flavorOrFilling, presets.flavorLabel);
  pushMatch(presets.creams, selection.creamType, presets.creamLabel || 'Cream');
  pushMatch(presets.designs, selection.cakeDesign, presets.designLabel || 'Design');
  pushMatch(presets.packagingOptions, selection.packagingOption, presets.packagingLabel || 'Box');
  pushMatch(presets.dietaryOptions, selection.sweetnessOrDietary, presets.dietaryLabel);

  const selectedToppings = Array.isArray(selection.toppings) ? selection.toppings : [];
  for (const toppingLabel of selectedToppings) {
    const found = presets.toppings.find((t) => t.label === toppingLabel);
    if (found && found.extraPrice > 0) {
      chargeBreakdown.push({
        label: `Topping: ${found.label}`,
        amount: Math.round(found.extraPrice),
      });
    }
  }

  const totalExtraPrice = chargeBreakdown.reduce((sum, item) => sum + item.amount, 0);

  return {
    categoryType: presets.categoryType,
    totalExtraPrice,
    chargeBreakdown,
  };
}

function isNonDefaultLabel(value: string | undefined, defaultPrefixes: string[]): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !defaultPrefixes.some((p) => lower === p || lower.startsWith(p));
}

export function sanitizeCustomization(raw?: ItemCustomization): ItemCustomization | undefined {
  if (!raw) return undefined;

  const portionSize = (raw.portionSize || '').trim().slice(0, 80);
  const flavorOrFilling = (raw.flavorOrFilling || '').trim().slice(0, 80);
  const creamType = (raw.creamType || '').trim().slice(0, 80);
  const cakeDesign = (raw.cakeDesign || '').trim().slice(0, 80);
  const packagingOption = (raw.packagingOption || '').trim().slice(0, 80);
  const sweetnessOrDietary = (raw.sweetnessOrDietary || '').trim().slice(0, 80);
  const customMessage = (raw.customMessage || '').trim().slice(0, 120);
  const specialNote = (raw.specialNote || '').trim().slice(0, 240);

  const toppings = Array.isArray(raw.toppings)
    ? Array.from(
        new Set(
          raw.toppings
            .map((t) => (typeof t === 'string' ? t.trim().slice(0, 60) : ''))
            .filter(Boolean)
        )
      ).slice(0, 10)
    : [];

  const requestedChanges: string[] = [];
  if (Array.isArray(raw.requestedChanges)) {
    const seen = new Set<string>();
    for (const entry of raw.requestedChanges) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim().slice(0, 120);
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      requestedChanges.push(trimmed);
      if (requestedChanges.length >= 12) break;
    }
  }

  const chargeBreakdown: CustomizationChargeItem[] = Array.isArray(raw.chargeBreakdown)
    ? raw.chargeBreakdown
        .filter(
          (entry): entry is CustomizationChargeItem =>
            Boolean(
              entry &&
                typeof entry.label === 'string' &&
                entry.label.trim() &&
                typeof entry.amount === 'number' &&
                entry.amount > 0
            )
        )
        .slice(0, 15)
        .map((entry) => ({
          label: entry.label.trim().slice(0, 80),
          amount: Math.max(0, Math.round(Number(entry.amount) || 0)),
        }))
    : [];

  const extraPrice = Math.max(0, Math.round(Number(raw.extraPrice) || 0));

  const hasContent =
    isNonDefaultLabel(portionSize, ['standard', 'single ']) ||
    isNonDefaultLabel(flavorOrFilling, ['classic', 'traditional']) ||
    isNonDefaultLabel(creamType, ['fresh whipped', 'standard', 'no extra filling']) ||
    isNonDefaultLabel(cakeDesign, ['classic bakery', 'standard']) ||
    isNonDefaultLabel(packagingOption, ['standard']) ||
    isNonDefaultLabel(sweetnessOrDietary, ['regular']) ||
    toppings.length > 0 ||
    requestedChanges.length > 0 ||
    Boolean(customMessage) ||
    Boolean(specialNote) ||
    extraPrice > 0;

  if (!hasContent) return undefined;

  return {
    ...(raw.categoryType ? { categoryType: raw.categoryType } : {}),
    ...(portionSize ? { portionSize } : {}),
    ...(flavorOrFilling ? { flavorOrFilling } : {}),
    ...(creamType ? { creamType } : {}),
    ...(cakeDesign ? { cakeDesign } : {}),
    ...(toppings.length > 0 ? { toppings } : {}),
    ...(requestedChanges.length > 0 ? { requestedChanges } : {}),
    ...(packagingOption ? { packagingOption } : {}),
    ...(sweetnessOrDietary ? { sweetnessOrDietary } : {}),
    ...(customMessage ? { customMessage } : {}),
    ...(specialNote ? { specialNote } : {}),
    ...(extraPrice > 0 ? { extraPrice } : {}),
    ...(chargeBreakdown.length > 0 ? { chargeBreakdown } : {}),
  };
}

export function getCustomizationSignature(raw?: ItemCustomization): string {
  const clean = sanitizeCustomization(raw);
  if (!clean) return 'default';
  const sortedToppings = clean.toppings ? [...clean.toppings].sort().join(',') : '';
  const sortedChanges = clean.requestedChanges
    ? [...clean.requestedChanges].map((c) => c.toLowerCase()).sort().join(',')
    : '';
  return [
    clean.categoryType || '',
    clean.portionSize || '',
    clean.flavorOrFilling || '',
    clean.creamType || '',
    clean.cakeDesign || '',
    sortedToppings,
    sortedChanges,
    clean.packagingOption || '',
    clean.sweetnessOrDietary || '',
    clean.customMessage || '',
    clean.specialNote || '',
    String(clean.extraPrice || 0),
  ]
    .join('|')
    .toLowerCase();
}

export function getCustomizationDetailsList(raw?: ItemCustomization): CustomizationDetailRow[] {
  const clean = sanitizeCustomization(raw);
  if (!clean) return [];

  const isCake = clean.categoryType === 'cake';
  const rows: CustomizationDetailRow[] = [];

  if (clean.portionSize && (isCake || isNonDefaultLabel(clean.portionSize, ['standard', 'single ']))) {
    rows.push({ label: isCake ? 'Cake Size' : 'Size / Pack', value: clean.portionSize });
  }
  if (
    clean.flavorOrFilling &&
    (isCake || isNonDefaultLabel(clean.flavorOrFilling, ['classic', 'traditional']))
  ) {
    rows.push({ label: isCake ? 'Flavour' : 'Flavour / Recipe', value: clean.flavorOrFilling });
  }
  if (
    clean.creamType &&
    (isCake || isNonDefaultLabel(clean.creamType, ['fresh whipped', 'standard', 'no extra filling']))
  ) {
    rows.push({ label: isCake ? 'Cream Type' : 'Cream / Filling', value: clean.creamType });
  }
  if (
    clean.cakeDesign &&
    (isCake || isNonDefaultLabel(clean.cakeDesign, ['classic bakery', 'standard']))
  ) {
    rows.push({
      label: clean.categoryType === 'bread' ? 'Slicing' : 'Cake Design',
      value: clean.cakeDesign,
    });
  }
  if (clean.toppings && clean.toppings.length > 0) {
    rows.push({ label: 'Toppings', value: clean.toppings.join(', ') });
  }
  if (clean.requestedChanges && clean.requestedChanges.length > 0) {
    rows.push({ label: 'Added Changes', value: clean.requestedChanges.join(' • ') });
  }
  if (clean.packagingOption && isNonDefaultLabel(clean.packagingOption, ['standard'])) {
    rows.push({ label: 'Packaging', value: clean.packagingOption });
  }
  if (clean.sweetnessOrDietary && isNonDefaultLabel(clean.sweetnessOrDietary, ['regular'])) {
    rows.push({ label: 'Dietary / Style', value: clean.sweetnessOrDietary });
  }
  if (clean.customMessage) {
    rows.push({
      label: isCake ? 'Text on Cake' : 'Gift Message',
      value: `"${clean.customMessage}"`,
    });
  }
  if (clean.specialNote) {
    rows.push({ label: 'Instructions', value: clean.specialNote });
  }

  return rows;
}

export function formatCustomizationTags(raw?: ItemCustomization): string[] {
  const details = getCustomizationDetailsList(raw);
  return details.map((d) =>
    d.label === 'Text on Cake' || d.label === 'Gift Message' || d.label === 'Instructions'
      ? `${d.label}: ${d.value}`
      : `${d.label}: ${d.value}`
  );
}
