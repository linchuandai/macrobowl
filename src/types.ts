export type BrandId =
  | 'chipotle'
  | 'sweetgreen'
  | 'justsalad'
  | 'cava'
  | 'chopt'
  | 'subway'
  | 'dig';

export type DietaryTag = 'gf' | 'v' | 'vg' | 'df';
export type ItemTag = DietaryTag | 'spicy';

export type SelectionMode = 'single' | 'multi';
export type PortionMultiplier = 0.5 | 1 | 1.5 | 2;

export type NutrientKey =
  | 'cal'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'satFat'
  | 'cholesterol'
  | 'sodium'
  | 'fiber'
  | 'sugar';

export type NutritionTotals = Record<NutrientKey, number>;

export type MealSelection = Record<string, PortionMultiplier>;

export interface Ingredient {
  readonly id: string;
  readonly name: string;
  readonly serving: string;
  readonly cal: number;
  readonly protein: number;
  readonly carbs: number;
  readonly fat: number;
  readonly satFat: number;
  readonly cholesterol: number;
  readonly sodium: number;
  readonly fiber: number;
  readonly sugar: number;
  readonly tags: readonly ItemTag[];
}

export interface IndexedIngredient extends Ingredient {
  readonly categoryId: string;
  readonly categoryName: string;
}

export type ItemMap = Record<string, IndexedIngredient>;

export interface Category {
  readonly id: string;
  readonly name: string;
  readonly hint?: string;
  readonly selectionMode?: SelectionMode;
  readonly items: readonly Ingredient[];
}

export interface MealFormat {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly autoItems: MealSelection;
  readonly hiddenCategories?: readonly string[];
}

export interface Preset {
  readonly id: string;
  readonly name: string;
  readonly tag?: string;
  readonly desc: string;
  readonly format: string;
  readonly items: MealSelection;
}

export interface DataSource {
  readonly name: string;
  readonly url: string;
  readonly allergensUrl?: string;
  readonly type: string;
  readonly updated?: string;
  readonly note?: string;
}

export interface BrandData {
  readonly id: BrandId;
  readonly name: string;
  readonly color: string;
  readonly subtitle: string;
  readonly source: DataSource;
  readonly disclaimer: string;
  readonly formats: readonly MealFormat[];
  readonly presets: readonly Preset[];
  readonly categories: readonly Category[];
}

export interface DraftMeal {
  format: string;
  items: MealSelection;
}

export type DraftMap = Partial<Record<BrandId, DraftMeal>>;

export interface MacroSplits {
  readonly p: number;
  readonly c: number;
  readonly f: number;
}

export interface MealLine {
  readonly item: IndexedIngredient;
  readonly mult: PortionMultiplier;
  readonly scaled: NutritionTotals;
}

export interface ComputedMeal {
  readonly totals: NutritionTotals;
  readonly lines: MealLine[];
}

export interface MacroSwap {
  readonly key: string;
  readonly kind: 'portion' | 'replace';
  readonly fromId: string;
  readonly toId: string;
  readonly toMult: PortionMultiplier;
  readonly title: string;
  readonly reason: string;
  readonly dCal: number;
  readonly dPro: number;
  readonly dSod: number;
  readonly score: number;
}

export type PanelTab = 'breakdown' | 'label' | 'impact' | 'swaps';
export type ImpactMetric = 'cal' | 'protein' | 'carbs' | 'fat' | 'sodium';
export type SortOption = 'default' | 'cal-asc' | 'protein-desc' | 'eff-desc' | 'sodium-asc' | 'fiber-desc';
export type ThemeMode = 'light' | 'dark';

export interface AppState {
  brandId: BrandId;
  drafts: DraftMap;
  search: string;
  sortBy: SortOption;
  showHiddenCats: boolean;
  dietFilters: Set<DietaryTag>;
  panelTab: PanelTab;
  impactMetric: ImpactMetric;
  theme: ThemeMode;
}
