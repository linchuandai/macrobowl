import type {
  BrandData,
  ComputedMeal,
  DietaryTag,
  Ingredient,
  ItemMap,
  MacroSplits,
  MacroSwap,
  MealFormat,
  MealLine,
  MealSelection,
  NutrientKey,
  NutritionTotals,
  PortionMultiplier,
} from './types';

export const NUTRIENT_KEYS: readonly NutrientKey[] = [
  'cal',
  'protein',
  'carbs',
  'fat',
  'satFat',
  'cholesterol',
  'sodium',
  'fiber',
  'sugar',
];

export const DAILY_REFERENCE = {
  cal: 2000,
  protein: 150,
  carbs: 220,
  fat: 65,
  sodium: 2300,
} as const;

export type FdaDvKey = 'fat' | 'satFat' | 'cholesterol' | 'sodium' | 'carbs' | 'fiber' | 'protein';

export const FDA_DV: Readonly<Record<FdaDvKey, number>> = {
  fat: 78,
  satFat: 20,
  cholesterol: 300,
  sodium: 2300,
  carbs: 275,
  fiber: 28,
  protein: 50,
};

export interface DietaryMetaEntry {
  readonly label: string;
  readonly name: string;
}

export const DIETARY_META: Readonly<Record<DietaryTag, DietaryMetaEntry>> = {
  gf: { label: 'GF', name: 'Gluten-Free' },
  v: { label: 'V', name: 'Vegetarian' },
  vg: { label: 'VG', name: 'Vegan' },
  df: { label: 'DF', name: 'Dairy-Free' },
};

export const PORTION_MULTIPLIERS: readonly PortionMultiplier[] = [0.5, 1, 1.5, 2];

export function isPortionMultiplier(value: number): value is PortionMultiplier {
  return value === 0.5 || value === 1 || value === 1.5 || value === 2;
}

export function emptyTotals(): NutritionTotals {
  return {
    cal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    satFat: 0,
    cholesterol: 0,
    sodium: 0,
    fiber: 0,
    sugar: 0,
  };
}

export function buildItemMap(brand: BrandData): ItemMap {
  const map: ItemMap = {};
  for (const cat of brand.categories) {
    for (const item of cat.items) {
      map[item.id] = { ...item, categoryId: cat.id, categoryName: cat.name };
    }
  }
  return map;
}

export function computeTotals(itemMap: ItemMap, selection: MealSelection): ComputedMeal {
  const totals = emptyTotals();
  const lines: MealLine[] = [];

  for (const [id, mult] of Object.entries(selection)) {
    if (!mult || mult <= 0) continue;
    const item = itemMap[id];
    if (!item) continue;

    const scaled = emptyTotals();
    for (const k of NUTRIENT_KEYS) {
      const val = (item[k] ?? 0) * mult;
      scaled[k] = val;
      totals[k] += val;
    }

    lines.push({ item, mult, scaled });
  }

  return { totals, lines };
}

export function macroSplits(totals: NutritionTotals): MacroSplits {
  const pCal = Math.max(0, totals.protein * 4);
  const cCal = Math.max(0, totals.carbs * 4);
  const fCal = Math.max(0, totals.fat * 9);
  const sum = pCal + cCal + fCal;
  if (sum <= 0) return { p: 0, c: 0, f: 0 };

  const p = Math.round((pCal / sum) * 100);
  const c = Math.round((cCal / sum) * 100);
  const f = Math.max(0, 100 - p - c);
  return { p, c, f };
}

export function formatNum(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  if (decimals === 0) return Math.round(n).toLocaleString('en-US');
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(n * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals);
}

export function formatPortion(mult: PortionMultiplier): string {
  switch (mult) {
    case 0.5:
      return 'Light (0.5×)';
    case 1:
      return 'Regular';
    case 1.5:
      return 'Extra (1.5×)';
    case 2:
      return 'Double (2×)';
  }
}

export function pctDV(value: number, key: FdaDvKey): number {
  return Math.round((value / FDA_DV[key]) * 100);
}

export function proteinEfficiency(totals: NutritionTotals): number {
  if (!totals.cal || totals.cal <= 0) return 0;
  return (totals.protein / totals.cal) * 100;
}

export function isHighProtein(item: Ingredient): boolean {
  return item.protein >= 18 || (item.cal > 0 && item.protein / item.cal >= 0.1);
}

export function buildOrderSummaryText(
  brand: BrandData,
  formatObj: MealFormat,
  lines: readonly MealLine[],
  totals: NutritionTotals,
): string {
  const header = `${brand.name} — ${formatObj.name}`;
  const divider = '─'.repeat(Math.min(44, Math.max(24, header.length)));
  const itemsText = lines.length
    ? lines
        .map((l) => {
          const qty = l.mult !== 1 ? ` [${formatPortion(l.mult)}]` : '';
          return `• ${l.item.name}${qty} — ${formatNum(l.scaled.cal)} cal (${formatNum(l.scaled.protein)}g P)`;
        })
        .join('\n')
    : '(No ingredients selected)';

  const splits = macroSplits(totals);
  const totalLine =
    `TOTAL: ${formatNum(totals.cal)} cal\n` +
    `Protein: ${formatNum(totals.protein)}g (${splits.p}%) | Carbs: ${formatNum(totals.carbs)}g (${splits.c}%) | Fat: ${formatNum(totals.fat)}g (${splits.f}%)\n` +
    `Fiber: ${formatNum(totals.fiber)}g | Sugar: ${formatNum(totals.sugar)}g | Sodium: ${formatNum(totals.sodium)}mg | Sat Fat: ${formatNum(totals.satFat, 1)}g`;

  return `${header}\n${divider}\n${itemsText}\n${divider}\n${totalLine}`;
}

interface ScoredSwapCandidate {
  readonly alt: Ingredient;
  readonly dCal: number;
  readonly dPro: number;
  readonly dSod: number;
  readonly reason: string;
  readonly score: number;
}

export function suggestSwaps(
  brand: BrandData,
  itemMap: ItemMap,
  selection: MealSelection,
): MacroSwap[] {
  const swaps: MacroSwap[] = [];

  for (const [id, mult] of Object.entries(selection)) {
    if (!mult || mult <= 0) continue;
    const item = itemMap[id];
    if (!item) continue;
    const cat = brand.categories.find((c) => c.id === item.categoryId);
    if (!cat) continue;

    const curCal = item.cal * mult;
    const curPro = item.protein * mult;
    const curSod = item.sodium * mult;
    const isDressingLike =
      /dressing|sauce|vinaigrette|condiment|dip/i.test(cat.name) ||
      /dressing|sauce|vinaigrette|aioli|mayo/i.test(item.name);

    if (mult >= 1 && curCal >= 95 && isDressingLike) {
      const nextMult: PortionMultiplier = mult === 2 ? 1 : 0.5;
      const dCal = Math.round(item.cal * nextMult - curCal);
      const dSod = Math.round(item.sodium * nextMult - curSod);
      swaps.push({
        key: `cut:${id}:${nextMult}`,
        kind: 'portion',
        fromId: id,
        toId: id,
        toMult: nextMult,
        title: `Use ${formatPortion(nextMult)} ${item.name}`,
        reason: 'Lighter dressing/sauce',
        dCal,
        dPro: Math.round(item.protein * nextMult - curPro),
        dSod,
        score: Math.abs(dCal) + (dSod < -100 ? 40 : 0),
      });
    }

    const candidates = cat.items.filter((alt) => alt.id !== id && !(selection[alt.id] ?? 0));
    let bestCalSwap: ScoredSwapCandidate | null = null;
    let bestProSwap: ScoredSwapCandidate | null = null;
    let bestSodSwap: ScoredSwapCandidate | null = null;

    for (const alt of candidates) {
      const dCal = Math.round(alt.cal * mult - curCal);
      const dPro = Math.round(alt.protein * mult - curPro);
      const dSod = Math.round(alt.sodium * mult - curSod);

      if (dPro >= 4 && dCal <= 20) {
        const score = dPro * 14 - dCal + 60;
        if (!bestProSwap || score > bestProSwap.score) {
          bestProSwap = { alt, dCal, dPro, dSod, reason: 'More protein, leaner ratio', score };
        }
      }
      if (dCal <= -50 && dPro >= -3) {
        const score = -dCal + dPro * 8;
        if (!bestCalSwap || score > bestCalSwap.score) {
          bestCalSwap = { alt, dCal, dPro, dSod, reason: 'Fewer calories', score };
        }
      }
      if (dSod <= -220 && dCal <= 25 && dPro >= -2) {
        const score = Math.abs(dSod) * 0.45 - Math.max(0, dCal);
        if (!bestSodSwap || score > bestSodSwap.score) {
          bestSodSwap = { alt, dCal, dPro, dSod, reason: 'Lower sodium', score };
        }
      }
    }

    const pick = bestProSwap ?? bestCalSwap ?? bestSodSwap;
    if (pick) {
      swaps.push({
        key: `swap:${id}:${pick.alt.id}`,
        kind: 'replace',
        fromId: id,
        toId: pick.alt.id,
        toMult: mult,
        title: `${item.name} → ${pick.alt.name}`,
        reason: pick.reason,
        dCal: pick.dCal,
        dPro: pick.dPro,
        dSod: pick.dSod,
        score: pick.score,
      });
    }
  }

  return swaps.sort((a, b) => b.score - a.score).slice(0, 6);
}

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
