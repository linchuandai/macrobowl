import './styles.css';
import { BRANDS, BRAND_ORDER, ITEM_MAPS, isBrandId } from './data';
import { ICONS } from './icons';
import type {
  AppState,
  BrandData,
  DietaryTag,
  DraftMap,
  DraftMeal,
  ImpactMetric,
  Ingredient,
  MacroSwap,
  MealFormat,
  MealLine,
  NutritionTotals,
  PanelTab,
  PortionMultiplier,
  SortOption,
  ThemeMode,
} from './types';
import {
  DAILY_REFERENCE,
  DIETARY_META,
  PORTION_MULTIPLIERS,
  buildOrderSummaryText,
  computeTotals,
  escapeHtml,
  formatNum,
  formatPortion,
  isHighProtein,
  isPortionMultiplier,
  loadJSON,
  macroSplits,
  pctDV,
  proteinEfficiency,
  saveJSON,
  suggestSwaps,
} from './utils';

const STORAGE_KEYS = {
  drafts: 'macrobowl_drafts_v2',
  activeBrand: 'macrobowl_brand_v1',
  theme: 'macrobowl_theme_v1',
} as const;

function getEl<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element #${id}`);
  }
  return el as T;
}

function getSvgCircle(id: string): SVGCircleElement {
  const el = document.getElementById(id);
  if (!(el instanceof SVGCircleElement)) {
    throw new Error(`Missing required SVG circle #${id}`);
  }
  return el;
}

function defaultDrafts(): DraftMap {
  const out: DraftMap = {};
  for (const id of BRAND_ORDER) {
    const firstFormat = BRANDS[id].formats[0];
    if (firstFormat) {
      out[id] = { format: firstFormat.id, items: {} };
    }
  }
  return out;
}

function loadInitialBrand() {
  const saved = loadJSON<unknown>(STORAGE_KEYS.activeBrand, 'chipotle');
  return isBrandId(saved) ? saved : 'chipotle';
}

function loadInitialTheme(): ThemeMode {
  const saved = loadJSON<unknown>(STORAGE_KEYS.theme, 'light');
  return saved === 'dark' ? 'dark' : 'light';
}

const state: AppState = {
  brandId: loadInitialBrand(),
  drafts: { ...defaultDrafts(), ...loadJSON<DraftMap>(STORAGE_KEYS.drafts, {}) },
  search: '',
  sortBy: 'default',
  showHiddenCats: false,
  dietFilters: new Set<DietaryTag>(),
  panelTab: 'breakdown',
  impactMetric: 'cal',
  theme: loadInitialTheme(),
};

const els = {
  logoMark: getEl('logoMark'),
  iconTheme: getEl('iconTheme'),
  iconSearch: getEl('iconSearch'),
  restaurantTabs: getEl('restaurantTabs'),
  heroTitle: getEl('heroTitle'),
  heroSourceWrap: getEl('heroSourceWrap'),
  heroSubtitle: getEl('heroSubtitle'),
  formatStrip: getEl('formatStrip'),
  presetsList: getEl('presetsList'),
  ingredientSearch: getEl<HTMLInputElement>('ingredientSearch'),
  ingredientSort: getEl<HTMLSelectElement>('ingredientSort'),
  dietaryFilters: getEl('dietaryFilters'),
  categoryJump: getEl('categoryJump'),
  categoriesContainer: getEl('categoriesContainer'),
  sourceLinkRow: getEl('sourceLinkRow'),
  disclaimerText: getEl('disclaimerText'),
  summaryMealName: getEl('summaryMealName'),
  totalCalories: getEl('totalCalories'),
  calorieGoalNote: getEl('calorieGoalNote'),
  ringProtein: getSvgCircle('ringProtein'),
  ringCarbs: getSvgCircle('ringCarbs'),
  ringFat: getSvgCircle('ringFat'),
  ringProteinRatio: getEl('ringProteinRatio'),
  valProtein: getEl('valProtein'),
  valCarbs: getEl('valCarbs'),
  valFat: getEl('valFat'),
  pctProtein: getEl('pctProtein'),
  pctCarbs: getEl('pctCarbs'),
  pctFat: getEl('pctFat'),
  barProtein: getEl('barProtein'),
  barCarbs: getEl('barCarbs'),
  barFat: getEl('barFat'),
  goalProteinLabel: getEl('goalProteinLabel'),
  goalCarbsLabel: getEl('goalCarbsLabel'),
  goalFatLabel: getEl('goalFatLabel'),
  itemCountTab: getEl('itemCountTab'),
  panelBreakdown: getEl('panelBreakdown'),
  panelLabel: getEl('panelLabel'),
  panelImpact: getEl('panelImpact'),
  panelSwaps: getEl('panelSwaps'),
  swapDot: getEl('swapDot'),
  valFiber: getEl('valFiber'),
  valSugar: getEl('valSugar'),
  valSodium: getEl('valSodium'),
  valSodiumWrap: getEl('valSodiumWrap'),
  valEfficiency: getEl('valEfficiency'),
  mobileCal: getEl('mobileCal'),
  mobileMacros: getEl('mobileMacros'),
  mobileItemCount: getEl('mobileItemCount'),
  nutritionColumn: getEl('nutritionColumn'),
  mobileBackdrop: getEl('mobileBackdrop'),
  toastContainer: getEl('toastContainer'),
};

function currentBrand(): BrandData {
  return BRANDS[state.brandId];
}

function currentDraft(): DraftMeal {
  const existing = state.drafts[state.brandId];
  if (existing) return existing;
  const firstFormat = currentBrand().formats[0];
  const created: DraftMeal = { format: firstFormat ? firstFormat.id : '', items: {} };
  state.drafts[state.brandId] = created;
  return created;
}

function currentFormat(): MealFormat {
  const b = currentBrand();
  const d = currentDraft();
  const match = b.formats.find((f) => f.id === d.format) ?? b.formats[0];
  if (!match) {
    throw new Error(`Brand ${b.id} defines no meal formats`);
  }
  return match;
}

function persistDrafts(): void {
  saveJSON(STORAGE_KEYS.drafts, state.drafts);
}

function showToast(message: string): void {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  els.toastContainer.appendChild(el);
  window.setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    window.setTimeout(() => el.remove(), 220);
  }, 2000);
}

function applyTheme(): void {
  document.body.dataset.theme = state.theme;
  els.iconTheme.innerHTML = state.theme === 'dark' ? ICONS.sun : ICONS.moon;
}

function initIcons(): void {
  els.logoMark.innerHTML = ICONS.bowl;
  els.iconSearch.innerHTML = ICONS.search;
  applyTheme();
}

function renderRestaurantTabs(): void {
  els.restaurantTabs.innerHTML = BRAND_ORDER.map((id) => {
    const b = BRANDS[id];
    const active = id === state.brandId;
    const draftItems = state.drafts[id]?.items ?? {};
    const count = Object.values(draftItems).filter((v) => v > 0).length;
    return `
      <button type="button" class="rest-tab ${active ? 'active' : ''}" data-brand-id="${id}" role="tab" aria-selected="${active}">
        <span class="rest-dot" style="background:${b.color}"></span>
        <span>${escapeHtml(b.name)}</span>
        ${count > 0 ? `<span class="rest-count" style="background:${b.color}">${count}</span>` : ''}
      </button>
    `;
  }).join('');
}

function renderHeroAndFormats(): void {
  const b = currentBrand();
  const d = currentDraft();
  document.body.dataset.brand = b.id;
  els.heroTitle.textContent = b.name;
  els.heroSubtitle.textContent = b.subtitle;
  els.disclaimerText.textContent = b.source.note ?? b.disclaimer;

  const label =
    b.source.type === 'Official PDF'
      ? `Official PDF${b.source.updated ? ` (${b.source.updated})` : ''}`
      : b.source.name;

  els.heroSourceWrap.innerHTML = `
    <a class="hero-source-pill" href="${escapeHtml(b.source.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(b.source.name)}">${escapeHtml(label)} ↗</a>
    <a class="hero-source-json" href="data/${escapeHtml(b.id)}.json" target="_blank" rel="noopener noreferrer" title="View raw JSON dataset">JSON</a>
  `;

  const extraAllergens =
    b.source.allergensUrl && b.source.allergensUrl !== b.source.url
      ? `<span class="source-sep">·</span><a class="source-link" href="${escapeHtml(b.source.allergensUrl)}" target="_blank" rel="noopener noreferrer">Allergens</a>`
      : '';

  els.sourceLinkRow.innerHTML = `
    <span class="source-badge">${escapeHtml(b.source.type)}</span>
    <a class="source-link" href="${escapeHtml(b.source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(b.source.name)} ↗</a>
    ${b.source.updated ? `<span class="source-sep">·</span><span>${escapeHtml(b.source.updated)}</span>` : ''}
    ${extraAllergens}
    <span class="source-sep">·</span>
    <a class="source-json-file" href="data/${escapeHtml(b.id)}.json" target="_blank" rel="noopener noreferrer">data/${escapeHtml(b.id)}.json</a>
  `;

  els.formatStrip.innerHTML = b.formats
    .map((f) => {
      const active = f.id === d.format;
      return `
        <button type="button" class="format-pill ${active ? 'active' : ''}" data-format-id="${f.id}" role="radio" aria-checked="${active}">
          <span class="fmt-name">${escapeHtml(f.name)}</span>
          <span class="fmt-note">${escapeHtml(f.note)}</span>
        </button>
      `;
    })
    .join('');
}

function renderPresets(): void {
  const b = currentBrand();
  const map = ITEM_MAPS[b.id];
  els.presetsList.innerHTML = b.presets
    .map((p) => {
      const { totals } = computeTotals(map, p.items);
      return `
        <button type="button" class="preset-card" data-preset-id="${p.id}">
          <div class="preset-card-top">
            <span class="preset-name">${escapeHtml(p.name)}</span>
            ${p.tag ? `<span class="preset-tag">${escapeHtml(p.tag)}</span>` : ''}
          </div>
          <span class="preset-desc">${escapeHtml(p.desc)}</span>
          <div class="preset-macros">
            <strong>${formatNum(totals.cal)} cal</strong> &middot; ${formatNum(totals.protein)}g P &middot; ${formatNum(totals.carbs)}g C &middot; ${formatNum(totals.fat)}g F
          </div>
        </button>
      `;
    })
    .join('');
}

function renderDietaryFilters(): void {
  const keys: readonly DietaryTag[] = ['gf', 'v', 'vg', 'df'];
  els.dietaryFilters.innerHTML = keys
    .map((k) => {
      const meta = DIETARY_META[k];
      const active = state.dietFilters.has(k);
      return `
        <button type="button" class="diet-chip ${active ? 'active' : ''}" data-diet="${k}" aria-pressed="${active}">
          <span>${meta.name}</span>
          <span class="diet-chip-code">${meta.label}</span>
        </button>
      `;
    })
    .join('');
}

function itemMatchesDiet(item: Ingredient): boolean {
  if (state.dietFilters.size === 0) return true;
  for (const req of state.dietFilters) {
    if (!item.tags.includes(req)) return false;
  }
  return true;
}

function sortItemsList(items: readonly Ingredient[]): Ingredient[] {
  const mode = state.sortBy;
  if (mode === 'default') return [...items];
  const arr = [...items];
  const eff = (it: Ingredient): number => (it.cal > 0 ? it.protein / it.cal : 0);

  switch (mode) {
    case 'cal-asc':
      return arr.sort((a, b) => a.cal - b.cal);
    case 'protein-desc':
      return arr.sort((a, b) => b.protein - a.protein || a.cal - b.cal);
    case 'eff-desc':
      return arr.sort((a, b) => eff(b) - eff(a) || b.protein - a.protein);
    case 'sodium-asc':
      return arr.sort((a, b) => a.sodium - b.sodium || a.cal - b.cal);
    case 'fiber-desc':
      return arr.sort((a, b) => b.fiber - a.fiber || a.cal - b.cal);
  }
}

function isDietaryTag(tag: string): tag is DietaryTag {
  return tag === 'gf' || tag === 'v' || tag === 'vg' || tag === 'df';
}

function isImpactMetric(value: string): value is ImpactMetric {
  return value === 'cal' || value === 'protein' || value === 'carbs' || value === 'fat' || value === 'sodium';
}

function isPanelTab(value: string): value is PanelTab {
  return value === 'breakdown' || value === 'label' || value === 'impact' || value === 'swaps';
}

function isSortOption(value: string): value is SortOption {
  return (
    value === 'default' ||
    value === 'cal-asc' ||
    value === 'protein-desc' ||
    value === 'eff-desc' ||
    value === 'sodium-asc' ||
    value === 'fiber-desc'
  );
}

function renderCategories(): void {
  const b = currentBrand();
  const d = currentDraft();
  const fmt = currentFormat();
  const hiddenSet = new Set<string>(fmt.hiddenCategories ?? []);
  const query = state.search.trim().toLowerCase();

  const activeCats = b.categories.filter((cat) => {
    if (!hiddenSet.has(cat.id) || state.showHiddenCats) return true;
    return cat.items.some((i) => (d.items[i.id] ?? 0) > 0);
  });
  const skippedCats = b.categories.filter(
    (cat) => hiddenSet.has(cat.id) && !activeCats.includes(cat),
  );

  els.categoryJump.innerHTML = activeCats
    .map((cat) => {
      const selectedInCat = cat.items.filter((item) => (d.items[item.id] ?? 0) > 0).length;
      return `
        <button type="button" class="jump-pill" data-jump-cat="${cat.id}">
          ${escapeHtml(cat.name)}${selectedInCat > 0 ? `<span class="jump-count">${selectedInCat}</span>` : ''}
        </button>
      `;
    })
    .join('');

  let totalMatches = 0;
  const html = activeCats
    .map((cat) => {
      const filtered = cat.items.filter(
        (item) =>
          !query ||
          item.name.toLowerCase().includes(query) ||
          cat.name.toLowerCase().includes(query),
      );
      if (filtered.length === 0) return '';
      const visibleItems = sortItemsList(filtered);
      totalMatches += visibleItems.length;

      const selectedInCat = cat.items.filter((item) => (d.items[item.id] ?? 0) > 0).length;
      const isSingle = cat.selectionMode === 'single';

      const cards = visibleItems
        .map((item) => {
          const mult = d.items[item.id];
          const selected = mult !== undefined && mult > 0;
          const matchesDiet = itemMatchesDiet(item);
          const effMult: PortionMultiplier = selected ? mult : 1;
          const hp = isHighProtein(item);

          const tagsHtml = [
            hp ? '<span class="diet-tag tag-hp">High Pro</span>' : '',
            ...item.tags.map((t) => {
              if (t === 'spicy') return '<span class="diet-tag tag-spicy">Spicy</span>';
              const meta = DIETARY_META[t];
              return `<span class="diet-tag tag-${t}" title="${meta.name}">${meta.label}</span>`;
            }),
          ].join('');

          const portionHtml = selected
            ? `<div class="portion-bar" data-portion-for="${item.id}" role="group" aria-label="Portion size">
                ${PORTION_MULTIPLIERS.map(
                  (m) => `<button type="button" class="portion-btn ${mult === m ? 'active' : ''}" data-mult="${m}" title="${formatPortion(m)}">${m}×</button>`,
                ).join('')}
              </div>`
            : '';

          return `
            <div
              class="ing-card ${selected ? 'selected' : ''} ${isSingle ? 'single-mode' : ''} ${!matchesDiet ? 'filtered-out' : ''}"
              data-ing-id="${item.id}"
              role="${isSingle ? 'radio' : 'button'}"
              tabindex="0"
              ${isSingle ? `aria-checked="${selected}"` : `aria-pressed="${selected}"`}
            >
              <div class="ing-card-top">
                <span class="ing-name">${escapeHtml(item.name)}</span>
                <span class="ing-check">${ICONS.check}</span>
              </div>
              <div class="ing-meta-row">
                <span class="ing-cal">${formatNum(item.cal * effMult)} <span>cal</span></span>
                <span class="ing-serving">${escapeHtml(item.serving)}${selected && mult !== 1 ? ` ×${mult}` : ''}</span>
              </div>
              <div class="ing-macros-mini">
                <span class="mini-m mini-p"><strong>${formatNum(item.protein * effMult)}g</strong> P</span>
                <span class="mini-m mini-c"><strong>${formatNum(item.carbs * effMult)}g</strong> C</span>
                <span class="mini-m mini-f"><strong>${formatNum(item.fat * effMult)}g</strong> F</span>
              </div>
              <div class="ing-tags">${tagsHtml}</div>
              ${portionHtml}
            </div>
          `;
        })
        .join('');

      return `
        <section class="category-section" id="cat-${cat.id}">
          <div class="category-header">
            <div class="category-title-group">
              <h2 class="category-title">${escapeHtml(cat.name)}</h2>
              ${isSingle ? '<span class="category-single-badge">Choose 1</span>' : ''}
              ${selectedInCat > 0 ? `<span class="category-selected-badge">${selectedInCat} selected</span>` : ''}
            </div>
            ${cat.hint ? `<span class="category-hint">${escapeHtml(cat.hint)}</span>` : ''}
          </div>
          <div class="ingredient-grid">${cards}</div>
        </section>
      `;
    })
    .join('');

  const hiddenBanner =
    skippedCats.length > 0 && !query
      ? `<div class="hidden-cat-banner">
           <span><strong>${skippedCats.map((c) => escapeHtml(c.name)).join(', ')}</strong> hidden for ${escapeHtml(fmt.name)}.</span>
           <button type="button" class="btn-subtle" id="btnToggleHiddenCats">Show anyway</button>
         </div>`
      : hiddenSet.size > 0 && state.showHiddenCats && !query
        ? `<div class="hidden-cat-banner">
             <span>Showing optional categories hidden by default for ${escapeHtml(fmt.name)}.</span>
             <button type="button" class="btn-subtle" id="btnToggleHiddenCats">Hide</button>
           </div>`
        : '';

  if (totalMatches === 0) {
    els.categoriesContainer.innerHTML = `
      <div class="empty-search">
        <strong>No ingredients matched “${escapeHtml(query)}”</strong>
        <p>Try a different search term or clear your filter.</p>
      </div>
    `;
  } else {
    els.categoriesContainer.innerHTML = html + hiddenBanner;
  }
}

function renderNutritionPanel(): void {
  const b = currentBrand();
  const d = currentDraft();
  const fmt = currentFormat();
  const { totals, lines } = computeTotals(ITEM_MAPS[b.id], d.items);
  const splits = macroSplits(totals);

  els.summaryMealName.textContent = `${b.name} · ${fmt.name}`;
  els.totalCalories.textContent = formatNum(totals.cal);
  const calPct = Math.round((totals.cal / DAILY_REFERENCE.cal) * 100);
  els.calorieGoalNote.textContent = `${calPct}% of 2,000 cal reference diet`;

  const C = 2 * Math.PI * 46;
  const pLen = (splits.p / 100) * C;
  const cLen = (splits.c / 100) * C;
  const fLen = (splits.f / 100) * C;

  els.ringProtein.setAttribute('stroke-dasharray', `${pLen} ${C}`);
  els.ringProtein.setAttribute('stroke-dashoffset', '0');
  els.ringCarbs.setAttribute('stroke-dasharray', `${cLen} ${C}`);
  els.ringCarbs.setAttribute('stroke-dashoffset', String(-pLen));
  els.ringFat.setAttribute('stroke-dasharray', `${fLen} ${C}`);
  els.ringFat.setAttribute('stroke-dashoffset', String(-(pLen + cLen)));
  els.ringProteinRatio.textContent = `${formatNum(totals.protein)}g`;

  els.valProtein.textContent = formatNum(totals.protein);
  els.valCarbs.textContent = formatNum(totals.carbs);
  els.valFat.textContent = formatNum(totals.fat);
  els.pctProtein.textContent = `${splits.p}%`;
  els.pctCarbs.textContent = `${splits.c}%`;
  els.pctFat.textContent = `${splits.f}%`;
  els.barProtein.style.width = `${Math.min(100, (totals.protein / DAILY_REFERENCE.protein) * 100)}%`;
  els.barCarbs.style.width = `${Math.min(100, (totals.carbs / DAILY_REFERENCE.carbs) * 100)}%`;
  els.barFat.style.width = `${Math.min(100, (totals.fat / DAILY_REFERENCE.fat) * 100)}%`;
  els.goalProteinLabel.textContent = `${formatNum(Math.round(totals.protein * 4))} cal`;
  els.goalCarbsLabel.textContent = `${formatNum(Math.round(totals.carbs * 4))} cal`;
  els.goalFatLabel.textContent = `${formatNum(Math.round(totals.fat * 9))} cal`;

  els.valFiber.textContent = formatNum(totals.fiber);
  els.valSugar.textContent = formatNum(totals.sugar);
  els.valSodium.textContent = formatNum(totals.sodium);
  els.valSodiumWrap.classList.remove('warn', 'danger');
  if (totals.sodium >= DAILY_REFERENCE.sodium) els.valSodiumWrap.classList.add('danger');
  else if (totals.sodium >= DAILY_REFERENCE.sodium * 0.7) els.valSodiumWrap.classList.add('warn');
  els.valEfficiency.textContent = formatNum(proteinEfficiency(totals), 1);

  els.itemCountTab.textContent = String(lines.length);
  els.mobileCal.textContent = `${formatNum(totals.cal)} cal`;
  els.mobileMacros.textContent = `${formatNum(totals.protein)}g P · ${formatNum(totals.carbs)}g C · ${formatNum(totals.fat)}g F`;
  els.mobileItemCount.textContent =
    lines.length === 0
      ? 'Start tapping ingredients to build'
      : `${lines.length} ingredient${lines.length === 1 ? '' : 's'} · tap for details`;

  els.panelBreakdown.classList.toggle('hidden', state.panelTab !== 'breakdown');
  els.panelLabel.classList.toggle('hidden', state.panelTab !== 'label');
  els.panelImpact.classList.toggle('hidden', state.panelTab !== 'impact');
  els.panelSwaps.classList.toggle('hidden', state.panelTab !== 'swaps');
  document.querySelectorAll<HTMLButtonElement>('.panel-tab').forEach((btn) => {
    const isActive = btn.dataset.tab === state.panelTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  const swaps = suggestSwaps(b, ITEM_MAPS[b.id], d.items);
  els.swapDot.classList.toggle('hidden', swaps.length === 0);

  renderBreakdownTab(lines);
  renderFdaLabelTab(totals, lines.length, fmt.name);
  renderImpactTab(totals, lines);
  renderSwapsTab(swaps);
}

function renderBreakdownTab(lines: readonly MealLine[]): void {
  if (lines.length === 0) {
    els.panelBreakdown.innerHTML = `
      <div class="meal-empty">
        <strong>Your meal is empty</strong>
        Tap any ingredient on the left or pick a preset to calculate nutrition.
      </div>
    `;
    return;
  }

  const sorted = [...lines].sort((a, b) => b.scaled.cal - a.scaled.cal);
  els.panelBreakdown.innerHTML = `
    <div class="meal-list">
      ${sorted
        .map(
          (l) => `
          <div class="meal-row">
            <div class="meal-row-info">
              <div class="meal-row-name">${escapeHtml(l.item.name)}</div>
              <div class="meal-row-meta">
                ${l.mult !== 1 ? `<span class="meal-row-portion">${formatPortion(l.mult)}</span> · ` : ''}
                ${formatNum(l.scaled.protein)}g P · ${formatNum(l.scaled.carbs)}g C · ${formatNum(l.scaled.fat)}g F
              </div>
            </div>
            <div class="meal-row-right">
              <span class="meal-row-cal">${formatNum(l.scaled.cal)}</span>
              <button type="button" class="meal-row-remove" data-remove-id="${l.item.id}" title="Remove ${escapeHtml(l.item.name)}" aria-label="Remove">&times;</button>
            </div>
          </div>
        `,
        )
        .join('')}
    </div>
  `;
}

function renderFdaLabelTab(totals: NutritionTotals, itemCount: number, formatName: string): void {
  els.panelLabel.innerHTML = `
    <div class="fda-label">
      <div class="fda-title">Nutrition Facts</div>
      <div class="fda-serving">
        <span>${escapeHtml(formatName)}</span>
        <strong>${itemCount} item${itemCount === 1 ? '' : 's'}</strong>
      </div>
      <div class="fda-cal-row">
        <div class="fda-cal-label">
          <small>Amount per meal</small>
          <strong>Calories</strong>
        </div>
        <div class="fda-cal-val">${formatNum(totals.cal)}</div>
      </div>
      <div class="fda-dv-head">% Daily Value*</div>
      <div class="fda-row"><span><strong>Total Fat</strong> ${formatNum(totals.fat, 1)}g</span><strong>${pctDV(totals.fat, 'fat')}%</strong></div>
      <div class="fda-row indent"><span>Saturated Fat ${formatNum(totals.satFat, 1)}g</span><strong>${pctDV(totals.satFat, 'satFat')}%</strong></div>
      <div class="fda-row"><span><strong>Cholesterol</strong> ${formatNum(totals.cholesterol)}mg</span><strong>${pctDV(totals.cholesterol, 'cholesterol')}%</strong></div>
      <div class="fda-row"><span><strong>Sodium</strong> ${formatNum(totals.sodium)}mg</span><strong>${pctDV(totals.sodium, 'sodium')}%</strong></div>
      <div class="fda-row"><span><strong>Total Carbohydrate</strong> ${formatNum(totals.carbs, 1)}g</span><strong>${pctDV(totals.carbs, 'carbs')}%</strong></div>
      <div class="fda-row indent"><span>Dietary Fiber ${formatNum(totals.fiber, 1)}g</span><strong>${pctDV(totals.fiber, 'fiber')}%</strong></div>
      <div class="fda-row indent"><span>Total Sugars ${formatNum(totals.sugar, 1)}g</span><span></span></div>
      <div class="fda-row thick-bottom"><span><strong>Protein</strong> ${formatNum(totals.protein, 1)}g</span><strong>${pctDV(totals.protein, 'protein')}%</strong></div>
      <div class="fda-footnote">
        * The % Daily Value (DV) tells you how much a nutrient contributes to a standard 2,000 calorie daily diet.
      </div>
    </div>
  `;
}

const IMPACT_METRICS = [
  { id: 'cal', label: 'Calories', unit: ' cal' },
  { id: 'protein', label: 'Protein', unit: 'g' },
  { id: 'carbs', label: 'Carbs', unit: 'g' },
  { id: 'fat', label: 'Fat', unit: 'g' },
  { id: 'sodium', label: 'Sodium', unit: 'mg' },
] as const satisfies readonly { readonly id: ImpactMetric; readonly label: string; readonly unit: string }[];

function renderImpactTab(totals: NutritionTotals, lines: readonly MealLine[]): void {
  const activeMeta = IMPACT_METRICS.find((m) => m.id === state.impactMetric) ?? IMPACT_METRICS[0];
  const totalVal = totals[activeMeta.id];

  const pillsHtml = `
    <div class="impact-metric-pills">
      ${IMPACT_METRICS.map(
        (m) => `
          <button type="button" class="impact-pill ${m.id === state.impactMetric ? 'active' : ''}" data-impact="${m.id}">
            ${m.label}
          </button>
        `,
      ).join('')}
    </div>
  `;

  if (lines.length === 0 || totalVal <= 0) {
    els.panelImpact.innerHTML = `${pillsHtml}<div class="meal-empty">Add ingredients to see which ones drive your ${activeMeta.label.toLowerCase()}.</div>`;
    return;
  }

  const top = [...lines]
    .filter((l) => l.scaled[activeMeta.id] > 0)
    .sort((a, b) => b.scaled[activeMeta.id] - a.scaled[activeMeta.id])
    .slice(0, 7);

  els.panelImpact.innerHTML = `
    ${pillsHtml}
    <div class="impact-list">
      ${top
        .map((l) => {
          const val = l.scaled[activeMeta.id];
          const pct = Math.round((val / totalVal) * 100);
          return `
            <div class="impact-row">
              <div class="impact-row-top">
                <span>${escapeHtml(l.item.name)}${l.mult !== 1 ? ` (${l.mult}×)` : ''}</span>
                <strong>${formatNum(val)}${activeMeta.unit} (${pct}%)</strong>
              </div>
              <div class="impact-bar-track">
                <div class="impact-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderSwapsTab(swaps: readonly MacroSwap[]): void {
  if (swaps.length === 0) {
    els.panelSwaps.innerHTML = `
      <div class="meal-empty">
        <strong>Already pretty dialed in!</strong>
        Add more ingredients to see lower-calorie, higher-protein, or lower-sodium swaps.
      </div>
    `;
    return;
  }

  els.panelSwaps.innerHTML = `
    <div class="swaps-list">
      ${swaps
        .map((s) => {
          const deltas: string[] = [];
          if (s.dCal < 0) deltas.push(`<span class="swap-delta">${s.dCal} cal</span>`);
          else if (s.dCal > 0) deltas.push(`<span>+${s.dCal} cal</span>`);
          if (s.dPro > 0) deltas.push(`<span class="swap-delta">+${s.dPro}g P</span>`);
          else if (s.dPro < 0) deltas.push(`<span>${s.dPro}g P</span>`);
          if (s.dSod <= -100) deltas.push(`<span class="swap-delta">${s.dSod}mg Na</span>`);
          return `
            <div class="swap-card">
              <div class="swap-info">
                <div class="swap-title">${escapeHtml(s.title)}</div>
                <div class="swap-meta">
                  ${deltas.join('')}
                  <span>${escapeHtml(s.reason)}</span>
                </div>
              </div>
              <button type="button" class="swap-apply" data-apply-swap="${escapeHtml(s.fromId)}|${escapeHtml(s.toId)}|${s.toMult}">Apply</button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderAll(): void {
  renderRestaurantTabs();
  renderHeroAndFormats();
  renderPresets();
  renderDietaryFilters();
  renderCategories();
  renderNutritionPanel();
}

function clearCurrentMeal(): void {
  const d = currentDraft();
  d.items = {};
  const fmt = currentFormat();
  for (const [id, mult] of Object.entries(fmt.autoItems)) {
    d.items[id] = mult;
  }
  persistDrafts();
  renderRestaurantTabs();
  renderCategories();
  renderNutritionPanel();
  showToast('Cleared meal ingredients');
}

function setMobileSheetOpen(open: boolean): void {
  els.nutritionColumn.classList.toggle('open', open);
  els.mobileBackdrop.classList.toggle('open', open);
}

function bindEvents(): void {
  els.restaurantTabs.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('[data-brand-id]');
    const nextId = btn?.dataset.brandId;
    if (!nextId || !isBrandId(nextId) || nextId === state.brandId) return;
    state.brandId = nextId;
    state.search = '';
    state.showHiddenCats = false;
    els.ingredientSearch.value = '';
    saveJSON(STORAGE_KEYS.activeBrand, nextId);
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.formatStrip.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('[data-format-id]');
    const nextFmtId = btn?.dataset.formatId;
    if (!nextFmtId) return;

    const b = currentBrand();
    const d = currentDraft();
    const prevFmt = b.formats.find((f) => f.id === d.format);
    const nextFmt = b.formats.find((f) => f.id === nextFmtId);
    if (!nextFmt || prevFmt === nextFmt) return;

    const prevAutoIds = Object.keys(prevFmt?.autoItems ?? {});
    const nextAutoEntries = Object.entries(nextFmt.autoItems);

    const firstPrevId = prevAutoIds[0];
    const firstNextEntry = nextAutoEntries[0];
    const keepSingleSwap =
      prevAutoIds.length === 1 &&
      nextAutoEntries.length === 1 &&
      firstPrevId !== undefined &&
      firstNextEntry !== undefined &&
      firstPrevId === firstNextEntry[0];

    if (keepSingleSwap && firstPrevId !== undefined && firstNextEntry !== undefined) {
      const cat = b.categories.find((c) => c.items.some((i) => i.id === firstPrevId));
      if (cat?.selectionMode === 'single') {
        const existingId = cat.items.find((i) => (d.items[i.id] ?? 0) > 0)?.id;
        d.items[existingId ?? firstNextEntry[0]] = firstNextEntry[1];
        d.format = nextFmt.id;
        state.showHiddenCats = false;
        persistDrafts();
        renderHeroAndFormats();
        renderRestaurantTabs();
        renderCategories();
        renderNutritionPanel();
        return;
      }
    }

    for (const id of prevAutoIds) {
      delete d.items[id];
      const cat = b.categories.find((c) => c.items.some((i) => i.id === id));
      if (cat?.selectionMode === 'single') {
        for (const item of cat.items) delete d.items[item.id];
      }
    }
    for (const [id, mult] of nextAutoEntries) {
      const cat = b.categories.find((c) => c.items.some((i) => i.id === id));
      if (cat?.selectionMode === 'single') {
        for (const item of cat.items) delete d.items[item.id];
      }
      d.items[id] = mult;
    }

    d.format = nextFmt.id;
    state.showHiddenCats = false;
    persistDrafts();
    renderHeroAndFormats();
    renderRestaurantTabs();
    renderCategories();
    renderNutritionPanel();
  });

  els.presetsList.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const card = target.closest<HTMLButtonElement>('[data-preset-id]');
    const presetId = card?.dataset.presetId;
    if (!presetId) return;

    const b = currentBrand();
    const preset = b.presets.find((p) => p.id === presetId);
    if (!preset) return;
    state.drafts[b.id] = { format: preset.format, items: { ...preset.items } };
    state.showHiddenCats = false;
    persistDrafts();
    renderHeroAndFormats();
    renderRestaurantTabs();
    renderCategories();
    renderNutritionPanel();
    showToast(`Loaded ${preset.name}`);
  });

  els.ingredientSearch.addEventListener('input', () => {
    state.search = els.ingredientSearch.value;
    renderCategories();
  });

  els.ingredientSort.addEventListener('change', () => {
    if (isSortOption(els.ingredientSort.value)) {
      state.sortBy = els.ingredientSort.value;
      renderCategories();
    }
  });

  els.dietaryFilters.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const chip = target.closest<HTMLButtonElement>('[data-diet]');
    const key = chip?.dataset.diet;
    if (!key || !isDietaryTag(key)) return;
    if (state.dietFilters.has(key)) state.dietFilters.delete(key);
    else state.dietFilters.add(key);
    renderDietaryFilters();
    renderCategories();
  });

  els.categoryJump.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const pill = target.closest<HTMLButtonElement>('[data-jump-cat]');
    const catId = pill?.dataset.jumpCat;
    if (!catId) return;
    document.getElementById(`cat-${catId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const handleIngredientInteraction = (e: Event): void => {
    const target = e.target as HTMLElement;
    if (target.id === 'btnToggleHiddenCats') {
      state.showHiddenCats = !state.showHiddenCats;
      renderCategories();
      return;
    }

    const portionBtn = target.closest<HTMLButtonElement>('[data-mult]');
    if (portionBtn) {
      e.stopPropagation();
      const wrap = portionBtn.closest<HTMLElement>('[data-portion-for]');
      const itemId = wrap?.dataset.portionFor;
      const mult = Number(portionBtn.dataset.mult);
      if (!itemId || !isPortionMultiplier(mult)) return;
      currentDraft().items[itemId] = mult;
      persistDrafts();
      renderCategories();
      renderNutritionPanel();
      return;
    }

    const card = target.closest<HTMLElement>('[data-ing-id]');
    const id = card?.dataset.ingId;
    if (!id) return;

    const b = currentBrand();
    const d = currentDraft();
    if ((d.items[id] ?? 0) > 0) {
      delete d.items[id];
    } else {
      const cat = b.categories.find((c) => c.items.some((i) => i.id === id));
      let nextMult: PortionMultiplier = 1;
      if (cat?.selectionMode === 'single') {
        for (const item of cat.items) {
          const existingMult = d.items[item.id];
          if (existingMult !== undefined && existingMult > 0) {
            nextMult = existingMult;
            delete d.items[item.id];
          }
        }
      }
      d.items[id] = nextMult;
    }
    persistDrafts();
    renderRestaurantTabs();
    renderCategories();
    renderNutritionPanel();
  };

  els.categoriesContainer.addEventListener('click', handleIngredientInteraction);
  els.categoriesContainer.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && target.matches('.ing-card')) {
      e.preventDefault();
      handleIngredientInteraction(e);
    }
  });

  getEl('btnClearMealPanel').addEventListener('click', clearCurrentMeal);

  document.querySelectorAll<HTMLButtonElement>('.panel-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab && isPanelTab(tab)) {
        state.panelTab = tab;
        renderNutritionPanel();
      }
    });
  });

  els.panelBreakdown.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('[data-remove-id]');
    const id = btn?.dataset.removeId;
    if (!id) return;
    delete currentDraft().items[id];
    persistDrafts();
    renderRestaurantTabs();
    renderCategories();
    renderNutritionPanel();
  });

  els.panelImpact.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('[data-impact]');
    const metric = btn?.dataset.impact;
    if (!metric || !isImpactMetric(metric)) return;
    state.impactMetric = metric;
    renderNutritionPanel();
  });

  els.panelSwaps.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLButtonElement>('[data-apply-swap]');
    const payload = btn?.dataset.applySwap;
    if (!payload) return;
    const [fromId, toId, toMultStr] = payload.split('|');
    const multNum = Number(toMultStr);
    if (!fromId || !toId || !isPortionMultiplier(multNum)) return;

    const d = currentDraft();
    if (fromId !== toId) delete d.items[fromId];
    d.items[toId] = multNum;
    persistDrafts();
    renderRestaurantTabs();
    renderCategories();
    renderNutritionPanel();
    const toItem = ITEM_MAPS[state.brandId][toId];
    showToast(`Applied swap: ${toItem ? toItem.name : toId}`);
  });

  getEl('btnCopySummary').addEventListener('click', async () => {
    const b = currentBrand();
    const fmt = currentFormat();
    const { totals, lines } = computeTotals(ITEM_MAPS[b.id], currentDraft().items);
    if (lines.length === 0) {
      showToast('Add ingredients to copy a summary');
      return;
    }
    const text = buildOrderSummaryText(b, fmt, lines, totals);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Nutrition summary copied!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Nutrition summary copied!');
    }
  });

  getEl('btnToggleTheme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveJSON(STORAGE_KEYS.theme, state.theme);
    applyTheme();
  });

  getEl('mobileSummaryBar').addEventListener('click', () => setMobileSheetOpen(true));
  getEl('mobileSheetClose').addEventListener('click', () => setMobileSheetOpen(false));
  els.mobileBackdrop.addEventListener('click', () => setMobileSheetOpen(false));

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement as HTMLElement | null)?.tagName;
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
      e.preventDefault();
      els.ingredientSearch.focus();
    } else if (e.key === 'Escape') {
      setMobileSheetOpen(false);
    }
  });
}

initIcons();
bindEvents();
renderAll();
