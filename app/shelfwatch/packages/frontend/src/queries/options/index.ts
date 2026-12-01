import { daxStr } from '@/app/filters';

import weeks from './weeks.dax?raw';

/** Filter option lists for the top bar. */
export const optionsQueries = {
  /** All weeks, newest first. Columns: Week[Week Start], Week[Week Label]. */
  weeks,
  /** Categories present in the country's latest week. Columns: Product[Category], [Listed SKUs]. */
  categories: (country: string) => `
DEFINE
  VAR _country = TREATAS({${daxStr(country)}}, 'Retailer'[Country Code])
  VAR _week = TREATAS({TRUE()}, 'Week'[Is Latest])
EVALUATE
  SUMMARIZECOLUMNS('Product'[Category], _country, _week, "Listed SKUs", [Listed SKUs])
ORDER BY [Listed SKUs] DESC`,
  /** Brands in the country + category (latest week), biggest first. Columns: Product[Brand], [Listed SKUs]. */
  brands: (country: string, category: string) => `
DEFINE
  VAR _country = TREATAS({${daxStr(country)}}, 'Retailer'[Country Code])
  VAR _cat = TREATAS({${daxStr(category)}}, 'Product'[Category])
  VAR _week = TREATAS({TRUE()}, 'Week'[Is Latest])
EVALUATE
  TOPN(60, SUMMARIZECOLUMNS('Product'[Brand], _country, _cat, _week, "Listed SKUs", [Listed SKUs]), [Listed SKUs], DESC)
ORDER BY [Listed SKUs] DESC`,
};
