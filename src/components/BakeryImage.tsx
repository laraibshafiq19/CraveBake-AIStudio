import React, { useEffect, useState } from 'react';

interface BakeryImageProps {
  src?: string;
  alt: string;
  className?: string;
}

type ArtworkKind =
  | 'pineapple_cake'
  | 'lotus_cake'
  | 'coffee_cake'
  | 'classic_brownie'
  | 'fudge_brownie'
  | 'double_choc_brownie'
  | 'oreo_brownie'
  | 'lotus_brownie'
  | 'butter_cookies'
  | 'coconut_biscuits'
  | 'nan_khatai'
  | 'peanut_cookies'
  | 'brown_bread'
  | 'garlic_bread'
  | 'sandwich_bread'
  | 'sweet_bun'
  | 'choc_glazed_donut'
  | 'oreo_donut'
  | 'vanilla_cream_donut'
  | 'boston_cream_donut'
  | 'kala_jamun'
  | 'milk_cake'
  | 'jalebi'
  | 'laddu'
  | 'barfi'
  | 'kalakand'
  | 'peda'
  | 'halwa'
  | 'jamun'
  | 'mithai_box'
  | 'cake'
  | 'cupcake'
  | 'pastry'
  | 'cookie'
  | 'bread'
  | 'donut'
  | 'brownie'
  | 'dessert'
  | 'savoury'
  | 'hamper';

function detectArtworkKind(name: string): ArtworkKind {
  const n = (name || '').toLowerCase().trim();

  // Exact 22 bespoke bakery & mithai items
  if (n.includes('pineapple') && n.includes('cake')) return 'pineapple_cake';
  if (n.includes('lotus') && n.includes('cake')) return 'lotus_cake';
  if (n.includes('coffee') && n.includes('cake')) return 'coffee_cake';
  if (n.includes('milk cake')) return 'milk_cake';

  if (n.includes('oreo') && n.includes('brownie')) return 'oreo_brownie';
  if (n.includes('lotus') && n.includes('brownie')) return 'lotus_brownie';
  if (n.includes('double chocolate') && n.includes('brownie')) return 'double_choc_brownie';
  if (n.includes('fudge brownie')) return 'fudge_brownie';
  if (n.includes('classic chocolate brownie')) return 'classic_brownie';

  if (n.includes('butter cookies')) return 'butter_cookies';
  if (n.includes('coconut') && (n.includes('biscuit') || n.includes('cookie'))) return 'coconut_biscuits';
  if (n.includes('nan khatai') || n.includes('nankhatai')) return 'nan_khatai';
  if (n.includes('peanut') && (n.includes('cookie') || n.includes('biscuit'))) return 'peanut_cookies';

  if (n.includes('brown bread')) return 'brown_bread';
  if (n.includes('garlic bread')) return 'garlic_bread';
  if (n.includes('sandwich bread')) return 'sandwich_bread';
  if (n.includes('sweet bun') || n.includes('bun')) return 'sweet_bun';

  if (n.includes('chocolate glazed donut')) return 'choc_glazed_donut';
  if (n.includes('oreo donut')) return 'oreo_donut';
  if (n.includes('vanilla cream donut')) return 'vanilla_cream_donut';
  if (n.includes('boston cream donut')) return 'boston_cream_donut';

  if (n.includes('kala jamun')) return 'kala_jamun';

  // General fallbacks
  if (n.includes('jalebi')) return 'jalebi';
  if (n.includes('laddu') || n.includes('laddoo')) return 'laddu';
  if (n.includes('barfi') || n.includes('katli') || n.includes('soan papdi') || n.includes('dry fruit mithai')) return 'barfi';
  if (n.includes('kalakand')) return 'kalakand';
  if (n.includes('peda') || n.includes('balushahi')) return 'peda';
  if (n.includes('halwa')) return 'halwa';
  if (n.includes('jamun') || n.includes('rasgulla') || n.includes('rasmalai') || n.includes('cham cham') || n.includes('chum chum')) return 'jamun';
  if (n.includes('mithai box') || n.includes('assorted mithai') || n.includes('mix mithai')) return 'mithai_box';
  if (n.includes('cupcake')) return 'cupcake';
  if (n.includes('cake') || n.includes('tres leches')) return 'cake';
  if (n.includes('brownie') || n.includes('blondie')) return 'brownie';
  if (n.includes('donut') || n.includes('doughnut')) return 'donut';
  if (n.includes('biscuit') || n.includes('shortbread') || n.includes('cookie')) return 'cookie';
  if (n.includes('focaccia') || n.includes('brioche') || n.includes('sourdough') || n.includes('bread') || n.includes('loaf')) return 'bread';
  if (n.includes('patty') || n.includes('patties') || n.includes('club') || n.includes('savoury') || n.includes('savory') || n.includes('sandwich')) return 'savoury';
  if (n.includes('tiramisu') || n.includes('cheesecake') || n.includes('mousse') || n.includes('dessert')) return 'dessert';
  if (n.includes('hamper') || n.includes('gift')) return 'hamper';
  if (n.includes('danish') || n.includes('eclair') || n.includes('croissant') || n.includes('pastry')) return 'pastry';
  return 'cake';
}

function getPaletteForItem(name: string, kind: ArtworkKind): { bg: string; plate: string; primary: string; secondary: string; accent: string } {
  const n = name.toLowerCase();
  if (kind === 'pineapple_cake') {
    return { bg: 'from-[#FDF8EC] to-[#F5E7C4]', plate: '#FFFDF8', primary: '#F5C443', secondary: '#FFF7E2', accent: '#C63D2F' };
  }
  if (kind === 'lotus_cake' || kind === 'lotus_brownie') {
    return { bg: 'from-[#FBF2E6] to-[#EED7BA]', plate: '#FFFBF5', primary: '#BA7133', secondary: '#DF9D5B', accent: '#513729' };
  }
  if (kind === 'coffee_cake') {
    return { bg: 'from-[#F5EDE4] to-[#E6D3BF]', plate: '#FFFBF6', primary: '#6F4934', secondary: '#D7B798', accent: '#3D2417' };
  }
  if (kind === 'oreo_brownie' || kind === 'oreo_donut') {
    return { bg: 'from-[#F4F2EF] to-[#E5DFD7]', plate: '#FFFFFF', primary: '#2B211C', secondary: '#F7F4F0', accent: '#7D6658' };
  }
  if (kind === 'kala_jamun') {
    return { bg: 'from-[#FBF3E4] to-[#F1DFBE]', plate: '#FFFDF8', primary: '#3A1E14', secondary: '#592E1D', accent: '#6B9B54' };
  }
  if (kind === 'milk_cake') {
    return { bg: 'from-[#FCF6EA] to-[#F2E2C4]', plate: '#FFFDF9', primary: '#C68842', secondary: '#F3DFB8', accent: '#6B9B54' };
  }
  if (kind === 'garlic_bread') {
    return { bg: 'from-[#FAF4E8] to-[#EFE0C7]', plate: '#FFFDF8', primary: '#D99E4E', secondary: '#F6E2A8', accent: '#4C7C38' };
  }
  if (kind === 'brown_bread') {
    return { bg: 'from-[#F4ECE2] to-[#E5D3BE]', plate: '#FFFBF5', primary: '#7D4E2D', secondary: '#A97850', accent: '#E8D5BA' };
  }
  if (n.includes('red velvet') || n.includes('strawberry') || n.includes('berry') || n.includes('karachi halwa') || n.includes('gajar')) {
    return { bg: 'from-[#FDF3EE] to-[#F4DFD6]', plate: '#FFFBF7', primary: '#B84A39', secondary: '#E7B4A2', accent: '#6B9B54' };
  }
  if (n.includes('chocolate') || n.includes('brownie') || n.includes('eclair') || n.includes('tiramisu') || kind === 'boston_cream_donut') {
    return { bg: 'from-[#F7EFE6] to-[#EADACA]', plate: '#FFFDF9', primary: '#4D3225', secondary: '#8A5B40', accent: '#C58B55' };
  }
  if (n.includes('coconut')) {
    return { bg: 'from-[#FAF7F2] to-[#EFE7DC]', plate: '#FFFFFF', primary: '#E8DFD2', secondary: '#C99E67', accent: '#513729' };
  }
  if (kind === 'jalebi' || kind === 'laddu' || kind === 'peda' || kind === 'barfi' || kind === 'halwa' || kind === 'mithai_box' || kind === 'nan_khatai') {
    return { bg: 'from-[#FDF7EC] to-[#F3E2C4]', plate: '#FFFDF7', primary: '#D88D2B', secondary: '#F2BC57', accent: '#6B9B54' };
  }
  return { bg: 'from-[#F9F2E8] to-[#EDE0CF]', plate: '#FFFDF8', primary: '#C58B55', secondary: '#E5C69E', accent: '#513729' };
}

const ProductArtSvg: React.FC<{ kind: ArtworkKind; name: string }> = ({ kind, name }) => {
  const pal = getPaletteForItem(name, kind);

  switch (kind) {
    case 'pineapple_cake':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="86" rx="48" ry="9" fill="#513729" opacity="0.12" />
          <ellipse cx="70" cy="83" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <rect x="34" y="42" width="72" height="36" rx="6" fill="#FFF4D6" stroke="#EAD3A1" strokeWidth="1.5" />
          <rect x="34" y="38" width="72" height="12" rx="6" fill="#FFFDF7" />
          <path d="M36 47 Q45 55 54 47 T72 47 T90 47 T104 47" fill="none" stroke="#F5C443" strokeWidth="3" strokeLinecap="round" />
          <circle cx="54" cy="36" r="8" fill="#F5C443" stroke="#D99B1F" strokeWidth="1.2" />
          <circle cx="54" cy="36" r="3" fill="#C63D2F" />
          <circle cx="72" cy="34" r="9" fill="#F7D05A" stroke="#D99B1F" strokeWidth="1.2" />
          <circle cx="72" cy="34" r="3.2" fill="#C63D2F" />
          <circle cx="90" cy="36" r="8" fill="#F5C443" stroke="#D99B1F" strokeWidth="1.2" />
          <circle cx="90" cy="36" r="3" fill="#C63D2F" />
        </svg>
      );
    case 'lotus_cake':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <rect x="34" y="44" width="72" height="35" rx="6" fill="#E3A96D" />
          <rect x="34" y="38" width="72" height="13" rx="6" fill="#BA7133" />
          <path d="M38 48 Q46 62 52 50 T68 58 T84 49 T102 55" fill="none" stroke="#BA7133" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="52" y="25" width="14" height="19" rx="2" transform="rotate(-12 52 25)" fill="#A85D24" stroke="#7E4215" strokeWidth="1.2" />
          <rect x="74" y="24" width="14" height="19" rx="2" transform="rotate(14 74 24)" fill="#B96A2C" stroke="#7E4215" strokeWidth="1.2" />
          <circle cx="70" cy="39" r="3" fill="#FFF7EB" />
        </svg>
      );
    case 'coffee_cake':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <rect x="34" y="44" width="72" height="35" rx="6" fill="#8C6248" />
          <rect x="34" y="39" width="72" height="12" rx="6" fill="#D7B798" />
          <rect x="34" y="58" width="72" height="6" fill="#5A3927" />
          <ellipse cx="56" cy="35" rx="4.5" ry="3" fill="#3D2417" />
          <ellipse cx="70" cy="33" rx="5" ry="3.2" fill="#3D2417" />
          <ellipse cx="84" cy="35" rx="4.5" ry="3" fill="#3D2417" />
          <path d="M68 31 Q70 33 72 35" stroke="#D7B798" strokeWidth="1" />
        </svg>
      );
    case 'classic_brownie':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <polygon points="22,74 116,66 124,84 30,90" fill="#F2E2C9" stroke="#DFC8A6" strokeWidth="1.2" />
          <polygon points="40,48 72,34 104,48 72,62" fill="#633C29" />
          <polygon points="40,48 72,62 72,76 40,62" fill="#46281A" />
          <polygon points="104,48 72,62 72,76 104,62" fill="#361E13" />
          <path d="M54 45 L72 52 L88 44" fill="none" stroke="#8F6148" strokeWidth="1.4" opacity="0.7" />
        </svg>
      );
    case 'fudge_brownie':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="36,56 70,42 104,56 70,70" fill="#4B2B1D" />
          <polygon points="36,56 70,70 70,80 36,66" fill="#381E14" />
          <polygon points="104,56 70,70 70,80 104,66" fill="#2A150D" />
          <polygon points="42,40 70,28 98,40 70,52" fill="#2D180F" />
          <path d="M48 42 Q60 47 70 44 Q82 40 92 44" fill="none" stroke="#7A4B33" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'double_choc_brownie':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="36,52 70,38 104,52 70,66" fill="#5A3525" />
          <polygon points="36,52 70,66 70,79 36,65" fill="#422519" />
          <polygon points="104,52 70,66 70,79 104,65" fill="#311B11" />
          <rect x="54" y="45" width="7" height="6" rx="1.2" fill="#24120A" />
          <rect x="70" y="48" width="8" height="6" rx="1.2" fill="#8A573C" />
          <rect x="81" y="43" width="6" height="5" rx="1.2" fill="#24120A" />
          <rect x="62" y="54" width="6" height="5" rx="1.2" fill="#24120A" />
        </svg>
      );
    case 'oreo_brownie':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="36,52 70,38 104,52 70,66" fill="#472B1E" />
          <polygon points="36,52 70,66 70,79 36,65" fill="#331E14" />
          <polygon points="104,52 70,66 70,79 104,65" fill="#26150E" />
          <path d="M44 51 Q70 43 96 51" fill="none" stroke="#F7F4F0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="58" cy="43" r="8" fill="#221915" />
          <circle cx="58" cy="43" r="4" fill="#F7F4F0" />
          <circle cx="80" cy="44" r="8" fill="#221915" />
          <circle cx="80" cy="44" r="4" fill="#F7F4F0" />
        </svg>
      );
    case 'lotus_brownie':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="36,52 70,38 104,52 70,66" fill="#5B3826" />
          <polygon points="36,52 70,66 70,79 36,65" fill="#422618" />
          <polygon points="104,52 70,66 70,79 104,65" fill="#301A10" />
          <path d="M46 50 Q70 42 94 52" fill="none" stroke="#D98D45" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="61" y="34" width="18" height="12" rx="2" transform="rotate(-10 61 34)" fill="#BA7133" stroke="#854918" strokeWidth="1.2" />
        </svg>
      );
    case 'butter_cookies':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <circle cx="52" cy="61" r="19" fill="#E6B97A" stroke="#C58E49" strokeWidth="1.8" />
          <circle cx="52" cy="61" r="11" fill="none" stroke="#F9E3B9" strokeWidth="2.5" strokeDasharray="3 3" />
          <circle cx="84" cy="59" r="19" fill="#ECC78D" stroke="#C58E49" strokeWidth="1.8" />
          <circle cx="84" cy="59" r="11" fill="none" stroke="#FFF1D0" strokeWidth="2.5" strokeDasharray="3 3" />
          <circle cx="68" cy="44" r="17" fill="#F2D19B" stroke="#C58E49" strokeWidth="1.8" />
          <circle cx="68" cy="44" r="9" fill="none" stroke="#FFF6DF" strokeWidth="2" strokeDasharray="2.5 2.5" />
        </svg>
      );
    case 'coconut_biscuits':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <circle cx="50" cy="62" r="18" fill="#E7CFA3" stroke="#C7A66D" strokeWidth="1.5" />
          <circle cx="86" cy="62" r="18" fill="#EFE0BE" stroke="#C7A66D" strokeWidth="1.5" />
          <circle cx="68" cy="46" r="18" fill="#F7ECD3" stroke="#C7A66D" strokeWidth="1.5" />
          <path d="M60 40 L65 42 M72 44 L77 42 M63 50 L68 52 M44 58 L49 60 M82 59 L88 58 M90 66 L94 64" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'nan_khatai':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="48" cy="65" rx="18" ry="12" fill="#E8BA73" stroke="#C78C3C" strokeWidth="1.4" />
          <ellipse cx="92" cy="65" rx="18" ry="12" fill="#E8BA73" stroke="#C78C3C" strokeWidth="1.4" />
          <ellipse cx="70" cy="52" rx="20" ry="14" fill="#F2CB88" stroke="#C78C3C" strokeWidth="1.5" />
          <ellipse cx="70" cy="46" rx="5" ry="2.6" fill="#FAF0DA" stroke="#B68049" strokeWidth="0.9" />
          <circle cx="48" cy="60" r="2.2" fill="#D47420" />
          <circle cx="92" cy="60" r="2.2" fill="#D47420" />
          <path d="M62 52 L67 56 M76 52 L73 56" stroke="#B68049" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'peanut_cookies':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <circle cx="52" cy="61" r="18" fill="#D59A5A" stroke="#A66B31" strokeWidth="1.5" />
          <circle cx="86" cy="61" r="18" fill="#DEAA6D" stroke="#A66B31" strokeWidth="1.5" />
          <circle cx="69" cy="45" r="18" fill="#E5B67C" stroke="#A66B31" strokeWidth="1.5" />
          <path d="M60 41 L78 41 M60 46 L78 46 M65 36 L65 54 M73 36 L73 54" stroke="#A66B31" strokeWidth="1.4" opacity="0.6" />
          <ellipse cx="52" cy="58" rx="4" ry="2.5" fill="#F2D7A8" />
          <ellipse cx="86" cy="58" rx="4" ry="2.5" fill="#F2D7A8" />
        </svg>
      );
    case 'brown_bread':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <rect x="20" y="76" width="100" height="8" rx="3" fill="#8C592B" />
          <path d="M30 76 L30 44 C30 28, 88 28, 88 44 L88 76 Z" fill="#7D4E2D" stroke="#543118" strokeWidth="1.5" />
          <path d="M74 76 L74 48 C74 34, 110 34, 110 48 L110 76 Z" fill="#B68459" stroke="#6B4223" strokeWidth="1.5" />
          <circle cx="48" cy="40" r="1.8" fill="#E8D5BA" />
          <circle cx="62" cy="37" r="1.8" fill="#E8D5BA" />
          <circle cx="56" cy="45" r="1.8" fill="#E8D5BA" />
        </svg>
      );
    case 'garlic_bread':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <rect x="22" y="76" width="96" height="8" rx="3" fill="#7D5029" />
          <ellipse cx="52" cy="59" rx="22" ry="14" transform="rotate(-14 52 59)" fill="#D99E4E" stroke="#9C6625" strokeWidth="1.5" />
          <ellipse cx="52" cy="59" rx="17" ry="10" transform="rotate(-14 52 59)" fill="#F6E2A8" />
          <ellipse cx="88" cy="60" rx="22" ry="14" transform="rotate(10 88 60)" fill="#D99E4E" stroke="#9C6625" strokeWidth="1.5" />
          <ellipse cx="88" cy="60" rx="17" ry="10" transform="rotate(10 88 60)" fill="#F6E2A8" />
          <circle cx="47" cy="56" r="2" fill="#4C7C38" />
          <circle cx="57" cy="61" r="2" fill="#4C7C38" />
          <circle cx="84" cy="58" r="2" fill="#4C7C38" />
          <circle cx="94" cy="62" r="2" fill="#4C7C38" />
        </svg>
      );
    case 'sandwich_bread':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <rect x="20" y="77" width="100" height="8" rx="3" fill="#9C6432" />
          <rect x="30" y="34" width="54" height="43" rx="6" fill="#D59A57" stroke="#8C592B" strokeWidth="1.5" />
          <rect x="74" y="39" width="36" height="38" rx="5" fill="#FFF6E5" stroke="#C58B55" strokeWidth="1.5" />
          <line x1="83" y1="39" x2="83" y2="77" stroke="#EADCCB" strokeWidth="1.5" />
          <line x1="94" y1="39" x2="94" y2="77" stroke="#EADCCB" strokeWidth="1.5" />
        </svg>
      );
    case 'sweet_bun':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="83" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <path d="M32 68 C32 38, 108 38, 108 68 C108 75, 94 78, 70 78 C46 78, 32 75, 32 68 Z" fill="#D68E45" stroke="#8C5421" strokeWidth="1.5" />
          <path d="M46 47 Q66 40 88 46" fill="none" stroke="#F8D79E" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          <circle cx="58" cy="52" r="1.8" fill="#FFF9EE" />
          <circle cx="71" cy="49" r="1.8" fill="#FFF9EE" />
          <circle cx="82" cy="54" r="1.8" fill="#FFF9EE" />
        </svg>
      );
    case 'choc_glazed_donut':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="70" cy="58" rx="34" ry="21" fill="#D69F66" />
          <ellipse cx="70" cy="53" rx="32" ry="17" fill="#3D2216" />
          <ellipse cx="70" cy="54" rx="10" ry="6" fill="#F9F2E8" />
          <path d="M48 47 Q64 41 82 45" fill="none" stroke="#7A4C36" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'oreo_donut':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="70" cy="58" rx="34" ry="21" fill="#D69F66" />
          <ellipse cx="70" cy="53" rx="32" ry="17" fill="#FAF6F0" stroke="#DDD2C2" strokeWidth="1" />
          <ellipse cx="70" cy="54" rx="10" ry="6" fill="#EDE4D8" />
          <circle cx="50" cy="49" r="2.5" fill="#231915" />
          <circle cx="62" cy="43" r="2.2" fill="#231915" />
          <circle cx="82" cy="45" r="2.6" fill="#231915" />
          <circle cx="90" cy="53" r="2.4" fill="#231915" />
          <circle cx="56" cy="60" r="2.2" fill="#231915" />
          <circle cx="84" cy="61" r="2.3" fill="#231915" />
        </svg>
      );
    case 'vanilla_cream_donut':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="70" cy="57" rx="33" ry="20" fill="#DEAA6E" stroke="#B67B3E" strokeWidth="1.3" />
          <ellipse cx="70" cy="46" rx="22" ry="9" fill="#FFFDF8" opacity="0.85" />
          <circle cx="92" cy="56" r="8" fill="#FFF4C8" stroke="#E5CE89" strokeWidth="1.2" />
        </svg>
      );
    case 'boston_cream_donut':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="70" cy="59" rx="34" ry="20" fill="#D69C5E" />
          <ellipse cx="70" cy="57" rx="33" ry="7" fill="#FBE18D" />
          <path d="M36 55 C36 37, 104 37, 104 55 C94 58, 46 58, 36 55 Z" fill="#3C2216" />
          <path d="M48 45 Q66 40 86 45" fill="none" stroke="#6E4431" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'kala_jamun':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <path d="M26 60 Q70 86 114 60 L104 79 Q70 90 36 79 Z" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="70" cy="60" rx="44" ry="9" fill="#F5DFBA" stroke="#DFCDB8" strokeWidth="1" />
          <ellipse cx="52" cy="55" rx="13" ry="11" fill="#33180F" />
          <ellipse cx="88" cy="55" rx="13" ry="11" fill="#33180F" />
          <ellipse cx="70" cy="46" rx="14" ry="12" fill="#462216" stroke="#28110A" strokeWidth="1.2" />
          <circle cx="70" cy="39" r="2.2" fill="#6B9B54" />
          <circle cx="65" cy="42" r="1.8" fill="#6B9B54" />
          <circle cx="75" cy="42" r="1.8" fill="#FFFDF7" />
        </svg>
      );
    case 'milk_cake':
      return (
        <svg viewBox="0 0 140 105" className="w-32 h-24 max-w-[78%] max-h-[68%]" aria-hidden="true">
          <ellipse cx="70" cy="84" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <rect x="34" y="54" width="34" height="22" rx="3" fill="#F3DFB8" stroke="#C68842" strokeWidth="1.3" />
          <rect x="34" y="61" width="34" height="9" fill="#C68842" opacity="0.85" />
          <rect x="72" y="54" width="34" height="22" rx="3" fill="#F3DFB8" stroke="#C68842" strokeWidth="1.3" />
          <rect x="72" y="61" width="34" height="9" fill="#C68842" opacity="0.85" />
          <rect x="53" y="34" width="34" height="21" rx="3" fill="#F8E9CA" stroke="#C68842" strokeWidth="1.3" />
          <rect x="53" y="40" width="34" height="9" fill="#BA7B36" opacity="0.85" />
          <circle cx="66" cy="37" r="1.8" fill="#6B9B54" />
          <circle cx="74" cy="38" r="1.8" fill="#6B9B54" />
        </svg>
      );
    case 'jalebi':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="44" ry="10" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <path d="M45 50 C45 36, 66 36, 66 49 C66 60, 38 60, 38 45 C38 28, 76 28, 76 47 C76 64, 34 65, 34 45" fill="none" stroke="#D97706" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M66 49 C66 35, 86 35, 86 48 C86 58, 61 59, 61 46 C61 32, 92 33, 92 48" fill="none" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
    case 'laddu':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="44" ry="10" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <circle cx="44" cy="56" r="13" fill={pal.primary} />
          <circle cx="76" cy="56" r="13" fill={pal.primary} />
          <circle cx="60" cy="42" r="14" fill={pal.secondary} stroke={pal.primary} strokeWidth="1.5" />
        </svg>
      );
    case 'barfi':
    case 'kalakand':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="44" ry="10" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="34,54 52,44 70,54 52,64" fill={pal.secondary} stroke={pal.primary} strokeWidth="1.5" />
          <polygon points="56,56 74,46 92,56 74,66" fill={pal.primary} stroke="#B97B27" strokeWidth="1.2" />
          <polygon points="44,41 62,31 80,41 62,51" fill={pal.plate} stroke={pal.primary} strokeWidth="1.5" />
        </svg>
      );
    case 'jamun':
    case 'peda':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <path d="M24 54 Q60 76 96 54 L88 70 Q60 80 32 70 Z" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="60" cy="54" rx="36" ry="8" fill="#F8E7C8" stroke="#DFCDB8" strokeWidth="1" />
          <ellipse cx="45" cy="49" rx="11" ry="9" fill={pal.primary} />
          <ellipse cx="75" cy="49" rx="11" ry="9" fill={pal.primary} />
          <ellipse cx="60" cy="42" rx="12" ry="10" fill={pal.secondary} stroke={pal.primary} strokeWidth="1.5" />
        </svg>
      );
    case 'halwa':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <path d="M26 52 Q60 78 94 52 L84 71 Q60 80 36 71 Z" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <path d="M30 52 Q60 32 90 52 Q60 64 30 52 Z" fill={pal.primary} />
        </svg>
      );
    case 'mithai_box':
    case 'hamper':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <rect x="24" y="34" width="72" height="40" rx="6" fill="#513729" />
          <rect x="28" y="38" width="64" height="32" rx="4" fill="#FFF8EF" />
          <circle cx="42" cy="48" r="6" fill="#D88D2B" />
          <circle cx="60" cy="48" r="6" fill="#8C4828" />
          <circle cx="78" cy="48" r="6" fill="#E8C5B8" />
        </svg>
      );
    case 'cupcake':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <path d="M40 50 L80 50 L74 74 L46 74 Z" fill="#C58B55" stroke="#513729" strokeWidth="1.5" />
          <path d="M36 50 C34 38, 48 34, 60 34 C72 34, 86 38, 84 50 Z" fill={pal.secondary} />
          <path d="M42 39 C44 27, 56 24, 60 22 C66 25, 76 30, 78 39 Z" fill={pal.primary} />
        </svg>
      );
    case 'brownie':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="73" rx="44" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="30,52 60,40 90,52 60,64" fill="#6D4532" />
          <polygon points="30,52 60,64 60,72 30,60" fill="#4A2D1F" />
          <polygon points="90,52 60,64 60,72 90,60" fill="#3B2216" />
        </svg>
      );
    case 'donut':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="42" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <ellipse cx="60" cy="50" rx="28" ry="18" fill="#D69F66" />
          <ellipse cx="60" cy="47" rx="26" ry="14" fill={pal.primary} />
          <ellipse cx="60" cy="48" rx="8" ry="5" fill="#F9F2E8" />
        </svg>
      );
    case 'cookie':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="73" rx="42" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <circle cx="48" cy="52" r="17" fill="#D9A871" stroke="#B68049" strokeWidth="1.5" />
          <circle cx="72" cy="54" r="16" fill="#E6BC89" stroke="#B68049" strokeWidth="1.5" />
        </svg>
      );
    case 'bread':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="46" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <path d="M24 58 C24 34, 96 34, 96 58 L92 66 L28 66 Z" fill="#D29557" stroke="#8C592B" strokeWidth="1.5" />
        </svg>
      );
    case 'pastry':
    case 'savoury':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="72" rx="44" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="28,60 60,32 92,60" fill="#DDA15E" stroke="#9C6631" strokeWidth="1.5" />
          <polygon points="36,58 60,38 84,58" fill={pal.secondary} />
        </svg>
      );
    case 'dessert':
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="73" rx="44" ry="9" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <polygon points="34,64 86,64 82,42 38,42" fill="#F3D9B1" stroke="#C58B55" strokeWidth="1.5" />
        </svg>
      );
    case 'cake':
    default:
      return (
        <svg viewBox="0 0 120 90" className="w-24 h-20 max-w-[75%] max-h-[65%]" aria-hidden="true">
          <ellipse cx="60" cy="74" rx="44" ry="8" fill={pal.plate} stroke="#DFCDB8" strokeWidth="1.5" />
          <rect x="32" y="46" width="56" height="24" rx="5" fill={pal.primary} />
          <rect x="32" y="42" width="56" height="10" rx="5" fill={pal.secondary} />
        </svg>
      );
  }
};

function getKnownPhotoForProduct(name: string): string | null {
  const n = (name || '').toLowerCase().trim();
  if (n.includes('sohan halwa') || n.includes('soan halwa') || n.includes('halwa')) {
    return '/src/assets/images/sohan_halwa_1796316153322.jpg';
  }
  if (n.includes('barfi')) {
    return '/src/assets/images/pakistani_barfi_1796316137990.jpg';
  }
  if (n.includes('laddu') || n.includes('laddoo')) {
    return '/src/assets/images/mithai_motichoor_laddu_1796312154435.jpg';
  }
  if (n.includes('gulab jamun')) {
    return '/src/assets/images/mithai_gulab_jamun_1796309773782.jpg';
  }
  if (n.includes('rasgulla')) {
    return '/src/assets/images/mithai_rasgulla_1796309774588.jpg';
  }
  if (n.includes('mix mithai') || n.includes('assorted mithai') || n.includes('mithai box')) {
    return '/src/assets/images/mithai_mix_box_1796309775697.jpg';
  }
  if (n.includes('peanut') && (n.includes('cookie') || n.includes('biscuit'))) {
    return '/src/assets/images/peanut_cookies_1796315564082.jpg';
  }
  if (n.includes('garlic bread')) {
    return '/src/assets/images/garlic_bread_1796315581828.jpg';
  }
  if (n.includes('sweet bun') || n.includes('bun')) {
    return '/src/assets/images/sweet_buns_1796315597619.jpg';
  }
  if (n.includes('oreo') && n.includes('donut')) {
    return '/src/assets/images/oreo_donut_1796316169703.jpg';
  }
  if (n.includes('boston cream')) {
    return '/src/assets/images/boston_cream_donut_1796316187849.jpg';
  }
  if (n.includes('chocolate glazed donut')) {
    return '/src/assets/images/choc_glazed_donut_1796316204319.jpg';
  }
  if (n.includes('double chocolate') && n.includes('brownie')) {
    return '/src/assets/images/double_choc_brownie_1796316223726.jpg';
  }
  if (n.includes('black forest')) {
    return '/src/assets/images/cake_black_forest_1796312151833.jpg';
  }
  if (n.includes('chocolate fudge') && n.includes('cake')) {
    return '/src/assets/images/bakery_chocolate_cake_1796004712141.jpg';
  }
  if (n.includes('red velvet') && n.includes('cake')) {
    return '/src/assets/images/cake_red_velvet_1796312153281.jpg';
  }
  if (n.includes('white bread')) {
    return '/src/assets/images/bread_white_loaf_1796312154476.jpg';
  }
  if (n.includes('zeera')) {
    return '/src/assets/images/biscuit_zeera_1796312152656.jpg';
  }
  if (n.includes('strawberry donut')) {
    return '/src/assets/images/donut_strawberry_1796312154290.jpg';
  }
  return null;
}

export const BakeryImage: React.FC<BakeryImageProps> = ({ src, alt, className = '' }) => {
  const knownPhoto = getKnownPhotoForProduct(alt);
  const preferredSrc =
    !src ||
    src.includes('/soan_halwa_') ||
    (!src.startsWith('/src/assets/images/') && Boolean(knownPhoto))
      ? (knownPhoto || src)
      : src;

  const [imgSrc, setImgSrc] = useState<string | undefined>(preferredSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setImgSrc(preferredSrc);
    setFailed(false);
  }, [preferredSrc]);

  if (!imgSrc || failed) {
    const kind = detectArtworkKind(alt);
    const pal = getPaletteForItem(alt, kind);
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${pal.bg} text-[#513729]/80 select-none overflow-hidden px-3 ${className}`}
        aria-label={alt}
      >
        <ProductArtSvg kind={kind} name={alt} />
        <span className="mt-1 text-[11px] font-medium text-[#513729]/70 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (knownPhoto && imgSrc !== knownPhoto) {
          setImgSrc(knownPhoto);
        } else {
          setFailed(true);
        }
      }}
      className={`object-cover ${className}`}
    />
  );
};
