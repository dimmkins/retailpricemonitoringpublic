import { useMemo } from 'react';

import { MODEL } from '@/app/model';
import { daxDate, daxList, daxStr, useFilters, type Filters } from '@/app/filters';
import { useSemanticModelQuery } from '@/hooks/use-semantic-model-query';

import brandRetailer from './brand-retailer.dax?raw';
import delistings from './delistings.dax?raw';
import digest from './digest.dax?raw';
import insights from './insights.dax?raw';
import kpiCategory from './kpi-category.dax?raw';
import kpiMine from './kpi-mine.dax?raw';
import lvltBrands from './lvlt-brands.dax?raw';
import lvltKpi from './lvlt-kpi.dax?raw';
import lvltProducts from './lvlt-products.dax?raw';
import mineCategoryRetailer from './mine-category-retailer.dax?raw';
import mineRetailers from './mine-retailers.dax?raw';
import moves from './moves.dax?raw';
import newListings from './new-listings.dax?raw';
import oos from './oos.dax?raw';
import priceChanges from './price-changes.dax?raw';
import productHistory from './product-history.dax?raw';
import productInfo from './product-info.dax?raw';
import productList from './product-list.dax?raw';
import productNow from './product-now.dax?raw';
import promoMix from './promo-mix.dax?raw';
import trend from './trend.dax?raw';

/** Validated query templates (see scripts/gen-dax.py and scripts/validate-dax.mjs). */
const TEMPLATES = {
  brandRetailer, delistings, digest, insights, kpiCategory, kpiMine, lvltBrands, lvltKpi, lvltProducts,
  mineCategoryRetailer, mineRetailers, moves, newListings, oos, priceChanges, productHistory, productInfo,
  productList, productNow, promoMix, trend,
} as const;

export type QueryName = keyof typeof TEMPLATES;

export const RETAILERS_BY_COUNTRY: Record<'LV' | 'LT', string[]> = {
  LV: ['RIMI_LV', 'BARBORA_LV'],
  LT: ['RIMI_LT', 'BARBORA_LT', 'IKI_LT'],
};

export const RETAILER_LABEL: Record<string, string> = {
  RIMI_LV: 'Rimi LV', BARBORA_LV: 'Barbora LV', RIMI_LT: 'Rimi LT', BARBORA_LT: 'Barbora LT', IKI_LT: 'IKI LT',
};

export interface QueryOptions {
  /** Restrict to these retailer keys instead of the country's retailers. */
  retailers?: string[];
  /** Insight category filter: 'selected' (default) or 'all'. */
  insightCategory?: 'selected' | 'all';
  /** Product for drill-through queries. */
  productSk?: number | null;
  /** Skip the query (e.g. until a week is known). */
  enabled?: boolean;
}

function fill(template: string, f: Filters, o: QueryOptions): string {
  const set = [f.myBrand, ...f.competitors.filter((c) => c !== f.myBrand)];
  const rkeys = o.retailers?.length ? o.retailers : RETAILERS_BY_COUNTRY[f.country];
  const catCond = o.insightCategory === 'all'
    ? 'TRUE()'
    : `ISBLANK('Insight'[Category]) || 'Insight'[Category] = ${daxStr(f.category)}`;
  const values: Record<string, string> = {
    '@@WEEK@@': daxDate(f.week),
    '@@RKEYS@@': daxList(rkeys),
    '@@CAT@@': daxStr(f.category),
    '@@MINE@@': daxStr(f.myBrand),
    '@@SET@@': daxList(set),
    '@@SK@@': String(Math.trunc(o.productSk ?? f.productSk ?? -1)),
    '@@CATCOND@@': catCond,
  };
  let q = template;
  for (const [k, v] of Object.entries(values)) q = q.split(k).join(v);
  return q;
}

/** 'Product[Brand]' -> 'Brand', '[Listed]' -> 'Listed'. */
function shortName(raw: string): string {
  const m = raw.match(/\[([^\]]+)\]$/);
  return m ? m[1] : raw;
}

export type Row = Record<string, string | number | boolean | null>;

export interface ShelfResult {
  rows: Row[];
  isLoading: boolean;
  error: Error | undefined;
}

/** Runs a validated ShelfWatch query for the current filters and returns rows keyed by short column names. */
export function useShelf(name: QueryName, options: QueryOptions = {}): ShelfResult {
  const f = useFilters();
  const enabled = (options.enabled ?? true) && !!f.week && (!name.startsWith('product') || name === 'productList' || (options.productSk ?? f.productSk) != null);
  // Plain string: the query hook re-runs only when the text changes.
  const query = enabled ? fill(TEMPLATES[name], f, options) : '';
  const { data, isLoading, error } = useSemanticModelQuery({ connection: MODEL, query });
  const rows = useMemo<Row[]>(() => {
    if (data?.status !== 'success') return [];
    const names = data.table.columns.map((c) => shortName(c.name));
    return (data.table.rows as unknown[][]).map((r) => Object.fromEntries(names.map((n, i) => [n, r[i] as Row[string]])));
  }, [data]);
  const err = error ?? (data?.status === 'error' ? new Error('Query failed') : undefined);
  // Until the week list resolves, regions are still loading (not empty).
  const waitingForWeek = !f.week && (options.enabled ?? true);
  return { rows, isLoading: waitingForWeek || (enabled && (isLoading || (!data && !err))), error: err };
}

export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const str = (v: unknown): string => (v == null ? '' : String(v));
