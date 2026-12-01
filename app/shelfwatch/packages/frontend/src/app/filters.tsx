import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

/** Page the shell shows. */
export type PageId = 'overview' | 'price' | 'promo' | 'assort' | 'lvlt' | 'product' | 'insights';

export interface Filters {
  /** ISO date (yyyy-mm-dd) of the selected week's Monday; empty until weeks load. */
  week: string;
  /** 'LV' | 'LT' */
  country: 'LV' | 'LT';
  category: string;
  myBrand: string;
  competitors: string[];
  /** product_sk for the drill-through page. */
  productSk: number | null;
}

interface FilterState extends Filters {
  page: PageId;
  setPage: (p: PageId) => void;
  set: (patch: Partial<Filters>) => void;
  openProduct: (sk: number) => void;
}

const FilterContext = createContext<FilterState | null>(null);

/** Noklusētais demo klients: LAIMA pret MILKA / PERGALE / KARL FAZER, šokolāde, Latvija. */
const DEFAULTS: Filters = {
  week: '',
  country: 'LV',
  category: 'Šokolāde',
  myBrand: 'LAIMA',
  competitors: ['MILKA', 'PERGALE', 'KARL FAZER'],
  productSk: null,
};

export function FilterProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [page, setPage] = useState<PageId>('overview');
  const value = useMemo<FilterState>(
    () => ({
      ...filters,
      page,
      setPage,
      set: (patch) => setFilters((f) => ({ ...f, ...patch })),
      openProduct: (sk) => {
        setFilters((f) => ({ ...f, productSk: sk }));
        setPage('product');
      },
    }),
    [filters, page]
  );
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters(): FilterState {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error('useFilters must be used inside FilterProvider');
  return ctx;
}

/** DAX string literal (escapes double quotes). */
export function daxStr(s: string): string {
  return `"${s.replace(/"/g, '""')}"`;
}

/** DAX list literal {"A","B"}. */
export function daxList(items: readonly string[]): string {
  return `{${items.map(daxStr).join(', ')}}`;
}

/** DAX date literal from yyyy-mm-dd. */
export function daxDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `DATE(${y}, ${m}, ${d})`;
}
